import { queryDb } from 'src/lib/database/db';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { extractAllLayoutNodes } from 'src/lib/craft/converter';
import { getApiSourceSpec } from './apiDataSources';
import { buildCanonicalFeedEndpoint, normalizeHomeApiEndpoint } from './liveApiFetchCache';
import { sanitizeSafeUrl } from './validation';

type SupportedBatchResource =
    | 'notices'
    | 'events'
    | 'news'
    | 'courses'
    | 'teachers'
    | 'awards'
    | 'clubs'
    | 'admission-status'
    | 'institution-head'
    | 'institution-board'
    | 'officers'
    | 'academic-config';

interface BatchSpec {
    resource: SupportedBatchResource;
    endpointKey: string;
    limit: number;
    sort: 'asc' | 'desc';
    categoryId?: number | null;
}

const FEED_BLOCK_DEFAULTS: Record<string, { resource: SupportedBatchResource; baseEndpoint: string; defaultLimit: number; maxLimit?: number }> = {
    DynamicNoticesBlock: { resource: 'notices', baseEndpoint: 'home/notices?home=true', defaultLimit: 4 },
    DynamicEventsBlock: { resource: 'events', baseEndpoint: 'home/events?home=true&limit=6', defaultLimit: 3 },
    DynamicNewsBlock: { resource: 'news', baseEndpoint: 'home/news?home=true', defaultLimit: 3 },
    DynamicCoursesBlock: { resource: 'courses', baseEndpoint: 'home/courses?scope=public', defaultLimit: 6, maxLimit: 50 },
    DynamicTeachersBlock: { resource: 'teachers', baseEndpoint: 'home/teachers', defaultLimit: 4 },
    DynamicAwardsBlock: { resource: 'awards', baseEndpoint: 'home/awards', defaultLimit: 4 },
    DynamicClubsBlock: { resource: 'clubs', baseEndpoint: 'home/clubs', defaultLimit: 3 },
};

const RESOURCE_ALIAS_MAP: Record<string, SupportedBatchResource> = {
    notices: 'notices',
    'home/notices': 'notices',
    events: 'events',
    'home/events': 'events',
    news: 'news',
    'home/news': 'news',
    courses: 'courses',
    'home/courses': 'courses',
    teachers: 'teachers',
    'home/teachers': 'teachers',
    awards: 'awards',
    'home/awards': 'awards',
    clubs: 'clubs',
    'home/clubs': 'clubs',
    'admission-status': 'admission-status',
    'home/admission-status': 'admission-status',
    'public/admission-status': 'admission-status',
    'home/public/admission-status': 'admission-status',
    'institution-heads': 'institution-head',
    'home/institution-heads': 'institution-head',
    'institution-head': 'institution-head',
    'home/institution-head': 'institution-head',
    'board-members': 'institution-board',
    'home/board-members': 'institution-board',
    'institution-board': 'institution-board',
    'home/institution-board': 'institution-board',
    officers: 'officers',
    'home/officers': 'officers',
    'academic-config': 'academic-config',
    'home/academic-config': 'academic-config',
};

function clampLimit(val: unknown, fallback: number, maxCap = 100): number {
    if (val === undefined || val === null || val === '') return fallback;
    const str = String(val).trim().toLowerCase();
    if (str === 'all') return maxCap;
    const n = Number.parseInt(str, 10);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.min(maxCap, n);
}

function normalizeSort(val: unknown): 'asc' | 'desc' {
    return String(val || '').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
}

function parseCategoryId(val: unknown): number | null {
    if (val === undefined || val === null || val === '') return null;
    const str = String(val).trim();
    if (!/^\d+$/.test(str)) return null;
    const num = Number(str);
    return Number.isInteger(num) && num > 0 ? num : null;
}

function resolveResourceFromEndpoint(endpoint: string): SupportedBatchResource | null {
    const clean = endpoint.replace(/^\/+/, '').split('?')[0].toLowerCase();
    return RESOURCE_ALIAS_MAP[clean] || null;
}

function collectBatchSpecs(node: any, out: Map<string, BatchSpec>, depth = 0): void {
    if (depth === 0 && node && typeof node === 'object') {
        const flatNodes = extractAllLayoutNodes(node);
        for (const fn of flatNodes) {
            const blockType = fn.type;
            const props = fn.props;
            if (!blockType || !props) continue;
            if (blockType === 'AdmissionCtaBlock') {
                const endpointKey = 'home/admission-status';
                if (!out.has(endpointKey)) {
                    out.set(endpointKey, { resource: 'admission-status', endpointKey, limit: 5, sort: 'desc' });
                }
            } else if (FEED_BLOCK_DEFAULTS[blockType]) {
                const def = FEED_BLOCK_DEFAULTS[blockType];
                const maxCap = def.maxLimit || 100;
                const limit = clampLimit(props.limit, def.defaultLimit, maxCap);
                const sort = normalizeSort(props.sort);
                const categoryId = def.resource === 'courses' ? parseCategoryId(props.categoryId) : null;
                const endpointKey = buildCanonicalFeedEndpoint(def.baseEndpoint, props.customEndpoint, {
                    limit, sort, categoryId, maxLimit: maxCap,
                });
                const resolvedResource = resolveResourceFromEndpoint(endpointKey) || def.resource;
                if (endpointKey && !out.has(endpointKey)) {
                    out.set(endpointKey, { resource: resolvedResource, endpointKey, limit, sort, categoryId });
                }
            } else if (blockType === 'DynamicApiCollectionBlock') {
                const spec = getApiSourceSpec(props.sourceKey);
                const rawEp = normalizeHomeApiEndpoint(
                    props.sourceKey === 'custom'
                        ? String(props.customEndpoint || 'home/notices')
                        : String(spec?.endpoint || 'home/notices')
                );
                const limit = clampLimit(props.limit, 24);
                const sort = normalizeSort(props.sort);
                const endpointKey = buildCanonicalFeedEndpoint(rawEp, null, { limit, sort });
                const resolvedResource = resolveResourceFromEndpoint(endpointKey);
                if (resolvedResource && endpointKey && !out.has(endpointKey)) {
                    out.set(endpointKey, { resource: resolvedResource, endpointKey, limit, sort });
                }
                if (resolvedResource && rawEp && !out.has(rawEp)) {
                    out.set(rawEp, { resource: resolvedResource, endpointKey: rawEp, limit, sort });
                }
            }
        }
        return;
    }
    if (depth > 20 || !node) return;
    if (Array.isArray(node)) {
        for (const item of node) collectBatchSpecs(item, out, depth + 1);
        return;
    }
    if (typeof node !== 'object') return;

    const blockType = typeof node.type === 'string' ? node.type : '';
    const props = node.props && typeof node.props === 'object' ? node.props : null;

    if (blockType && props) {
        if (blockType === 'AdmissionCtaBlock') {
            const endpointKey = 'home/admission-status';
            if (!out.has(endpointKey)) {
                out.set(endpointKey, {
                    resource: 'admission-status',
                    endpointKey,
                    limit: 5,
                    sort: 'desc',
                });
            }
        } else if (FEED_BLOCK_DEFAULTS[blockType]) {
            const def = FEED_BLOCK_DEFAULTS[blockType];
            const maxCap = def.maxLimit || 100;
            const limit = clampLimit(props.limit, def.defaultLimit, maxCap);
            const sort = normalizeSort(props.sort);
            const categoryId = def.resource === 'courses' ? parseCategoryId(props.categoryId) : null;
            const endpointKey = buildCanonicalFeedEndpoint(def.baseEndpoint, props.customEndpoint, {
                limit,
                sort,
                categoryId,
                maxLimit: maxCap,
            });
            const resolvedResource = resolveResourceFromEndpoint(endpointKey) || def.resource;
            if (endpointKey && !out.has(endpointKey)) {
                out.set(endpointKey, { resource: resolvedResource, endpointKey, limit, sort, categoryId });
            }
        } else if (blockType === 'DynamicApiCollectionBlock') {
            const spec = getApiSourceSpec(props.sourceKey);
            const rawEp = normalizeHomeApiEndpoint(
                props.sourceKey === 'custom'
                    ? String(props.customEndpoint || 'home/notices')
                    : String(spec?.endpoint || 'home/notices')
            );
            const limit = clampLimit(props.limit, 24);
            const sort = normalizeSort(props.sort);
            const endpointKey = buildCanonicalFeedEndpoint(rawEp, null, { limit, sort });
            const resolvedResource = resolveResourceFromEndpoint(endpointKey);
            if (resolvedResource && endpointKey && !out.has(endpointKey)) {
                out.set(endpointKey, { resource: resolvedResource, endpointKey, limit, sort });
            }
            if (resolvedResource && rawEp && !out.has(rawEp)) {
                out.set(rawEp, { resource: resolvedResource, endpointKey: rawEp, limit, sort });
            }
        }
    }

    if (props) {
        for (const val of Object.values(props)) {
            if (Array.isArray(val) || (val && typeof val === 'object')) {
                collectBatchSpecs(val, out, depth + 1);
            }
        }
    }

    if (Array.isArray(node.content)) collectBatchSpecs(node.content, out, depth + 1);
    if (node.zones && typeof node.zones === 'object') {
        for (const zoneArr of Object.values(node.zones)) {
            collectBatchSpecs(zoneArr, out, depth + 1);
        }
    }
}

async function queryBatchSpec(websiteId: number, spec: BatchSpec): Promise<any> {
    const dir = spec.sort === 'asc' ? 'ASC' : 'DESC';

    switch (spec.resource) {
        case 'admission-status': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(
                    `SELECT COUNT(*)::int AS total
                     FROM website_admissions
                     WHERE website_id = $1
                       AND is_published = TRUE
                       AND status IN ('open', 'upcoming')
                       AND (end_date IS NULL OR end_date >= CURRENT_DATE)`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT a.id, a.website_id, a.title, a.description, a.start_date, a.end_date,
                            a.exam_date, a.result_date, a.capacity, a.status, a.selection_method,
                            a.is_result_published,
                            d.name AS department_name,
                            c.name AS class_name,
                            s.name AS session_name
                     FROM website_admissions a
                     LEFT JOIN website_departments d ON d.id = a.department_id
                     LEFT JOIN website_classes c ON c.id = a.class_id
                     LEFT JOIN website_sessions s ON s.id = a.session_id
                     WHERE a.website_id = $1
                       AND a.is_published = TRUE
                       AND a.status IN ('open', 'upcoming')
                       AND (a.end_date IS NULL OR a.end_date >= CURRENT_DATE)
                     ORDER BY (a.status = 'open') DESC, a.end_date ASC, a.id DESC
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = rowsRes.rows || [];
            const total = Number(countRes.rows[0]?.total || 0);
            const hasOpen = rows.some((r: any) => r.status === 'open');
            const hasUpcoming = rows.some((r: any) => r.status === 'upcoming');
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                status: hasOpen ? 'open' : hasUpcoming ? 'upcoming' : 'closed',
                hasOpen,
                hasUpcoming,
                activeWindow: rows[0] || null,
                circulars: rows,
            };
        }

        case 'notices': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(
                    `SELECT COUNT(*)::int AS total
                     FROM website_notices
                     WHERE website_id = $1
                       AND is_active = TRUE
                       AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
                       AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT id, website_id, title, slug, pdf_url, pdf_id, file_name, file_size, drive_url,
                            COALESCE(pdf_url, drive_url) AS file_url,
                            description, target_audience, is_pinned, published_date, expiry_date, views_count,
                            is_active, created_at, updated_at
                     FROM website_notices
                     WHERE website_id = $1
                       AND is_active = TRUE
                       AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
                       AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
                     ORDER BY is_pinned DESC, published_date ${dir}, id ${dir}
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = rowsRes.rows || [];
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                notices: rows,
                payload: { notices: rows },
                total,
            };
        }

        case 'events': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_events WHERE website_id = $1 AND is_active = true`, [websiteId]),
                queryDb(
                    `SELECT id, website_id, title, slug, description, location, event_date, end_date,
                            image, image_id, is_applicable, is_active, created_at, updated_at,
                            COALESCE(e.interested_count, (SELECT COUNT(*)::int FROM website_events_interested wei WHERE wei.event_id = e.id), 0)::int AS interested_count,
                            COALESCE((SELECT COUNT(*) FROM website_events_applicants ea WHERE ea.event_id = e.id), 0)::int AS applicant_count,
                            false AS is_interested, false AS is_registered
                     FROM website_events e
                     WHERE e.website_id = $1 AND e.is_active = true
                     ORDER BY
                       CASE WHEN e.event_date >= CURRENT_DATE THEN 0 ELSE 1 END ASC,
                       e.event_date ${dir},
                       e.id ${dir}
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = rowsRes.rows || [];
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                events: rows,
                payload: { events: rows },
                total,
            };
        }

        case 'news': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_news WHERE website_id = $1 AND is_published = true`, [websiteId]),
                queryDb(
                    `SELECT n.id, n.title, n.slug, n.summary, n.content, n.category,
                            n.published_date, n.is_published, n.created_at, n.updated_at,
                            COALESCE(
                              (SELECT img.image_url FROM website_news_images img
                               WHERE img.news_id = n.id AND img.website_id = n.website_id
                               ORDER BY img.is_cover DESC, img.display_order ASC, img.id ASC LIMIT 1),
                              null
                            ) AS image,
                            COALESCE(
                              (SELECT json_agg(json_build_object('id', img.id, 'image_url', img.image_url, 'caption', img.caption, 'is_cover', img.is_cover) ORDER BY img.display_order ASC)
                               FROM website_news_images img WHERE img.news_id = n.id AND img.website_id = n.website_id),
                              '[]'::json
                            ) AS images
                     FROM website_news n
                     WHERE n.website_id = $1 AND n.is_published = true
                     ORDER BY n.published_date ${dir}, n.id ${dir}
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = rowsRes.rows || [];
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                news: rows,
                payload: { news: rows },
                total,
            };
        }

        case 'courses': {
            const whereParams: any[] = [websiteId];
            let whereSql = `
              FROM website_courses c
              LEFT JOIN website_subjects s ON c.subject_id = s.id
              LEFT JOIN website_classes cl ON c.class_id = cl.id
              LEFT JOIN website_currencies cur ON c.currency_id = cur.id
              LEFT JOIN website_teachers t ON c.instructor_id = t.id
              WHERE c.website_id = $1 AND c.is_published = TRUE AND c.audience IN ('public', 'both')
            `;
            if (spec.categoryId) {
                whereParams.push(spec.categoryId);
                whereSql += ` AND (c.class_id = $${whereParams.length} OR c.subject_id = $${whereParams.length})`;
            }
            const listParams = [...whereParams, spec.limit];
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, whereParams),
                queryDb(
                    `SELECT c.id, c.title, c.slug, c.description, c.price, c.is_free, c.currency_code,
                            c.seat_limit, c.payment_gateway_account_id,
                            c.audience, c.level, c.duration_label, c.thumbnail_url, c.created_at,
                            s.name AS subject_name, cl.name AS class_name,
                            cur.symbol AS currency_symbol,
                            t.name AS primary_teacher_name,
                            (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS enrolled_count,
                            (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id AND cc.is_published = TRUE) AS lessons_count
                     ${whereSql}
                     ORDER BY c.created_at ${dir}, c.id ${dir}
                     LIMIT $${listParams.length}`,
                    listParams
                ),
            ]);
            const rows = (rowsRes.rows || []).map((r: any) => {
                const seatLimit = r.seat_limit !== null && r.seat_limit !== undefined ? Number(r.seat_limit) : null;
                const enrolled = Number(r.enrolled_count || 0);
                return {
                    ...r,
                    thumbnail_url: r.thumbnail_url ? sanitizeSafeUrl(r.thumbnail_url, '', { allowDataImage: true }) : null,
                    seats_remaining: seatLimit !== null ? Math.max(0, seatLimit - enrolled) : null,
                };
            });
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                courses: rows,
                myEnrollments: [],
                total,
            };
        }

        case 'teachers': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_teachers WHERE website_id = $1 AND is_active = true`, [websiteId]),
                queryDb(
                    `SELECT t.id, t.website_id, t.name, t.email, t.number, t.gender, t.blood_group,
                            t.joining_date, t.photo_url, t.photo_url AS image, t.designation_id,
                            des.title AS designation_title, des.title AS designation, des.display_order,
                            COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
                     FROM website_teachers t
                     LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                     WHERE t.website_id = $1 AND t.is_active = true
                     ORDER BY des.display_order ASC NULLS LAST, t.name ${dir}
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = (rowsRes.rows || []).map((r: any) => ({
                ...r,
                photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
                image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
            }));
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                teachers: rows,
                payload: { teachers: rows },
                total,
            };
        }

        case 'awards': {
            const rowsRes = await queryDb(
                `SELECT a.id, a.title, a.slug, a.description, a.year, a.issuer,
                        a.is_active, a.created_at, a.updated_at,
                        COALESCE(ai.image_url, null) AS image,
                        COALESCE(ai.image_url, null) AS image_url,
                        ai.caption
                 FROM website_awards a
                 LEFT JOIN website_award_images ai ON ai.award_id = a.id AND ai.website_id = a.website_id
                 WHERE a.website_id = $1 AND a.is_active = true
                 ORDER BY a.year DESC NULLS LAST, a.id ${dir}
                 LIMIT $2`,
                [websiteId, spec.limit]
            );
            const rows = rowsRes.rows || [];
            return {
                success: true,
                data: rows,
                meta: { total: rows.length, limit: spec.limit, offset: 0, hasMore: false },
                awards: rows,
                recognitions: rows,
                payload: { awards: rows, recognitions: rows },
                total: rows.length,
            };
        }

        case 'clubs': {
            const rowsRes = await queryDb(
                `SELECT c.id, c.website_id, c.name,
                        COALESCE(NULLIF(c.slug, ''), LOWER(REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) AS slug,
                        c.motto, c.category, c.description, c.logo_url, c.logo_url AS image,
                        c.moderator_teacher_id, c.is_active, c.created_at, c.updated_at,
                        t.name AS moderator_teacher_name, t.photo_url AS moderator_photo_url
                 FROM website_clubs c
                 LEFT JOIN website_teachers t ON t.id = c.moderator_teacher_id
                 WHERE c.website_id = $1 AND c.is_active = TRUE
                 ORDER BY c.name ${dir}
                 LIMIT $2`,
                [websiteId, spec.limit]
            );
            const rows = rowsRes.rows || [];
            return {
                success: true,
                data: rows,
                meta: { total: rows.length, limit: spec.limit, offset: 0, hasMore: false },
                clubs: rows,
                payload: { clubs: rows },
                total: rows.length,
            };
        }

        case 'institution-head': {
            const rowsRes = await queryDb(
                `SELECT h.id, h.website_id, h.teacher_id, h.title, h.message,
                        h.start_date, h.end_date, h.is_active, h.created_at, h.updated_at,
                        t.name, t.name AS full_name, t.email, COALESCE(t.phone, t.number) AS phone,
                        COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username,
                        COALESCE(des.title, 'Faculty') AS designation,
                        COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS photo_url,
                        COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS image
                 FROM website_institution_heads h
                 JOIN website_teachers t ON t.id = h.teacher_id AND t.website_id = h.website_id
                 LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                 WHERE h.website_id = $1 AND h.is_active = TRUE AND t.is_active = TRUE
                 ORDER BY h.start_date ${dir} NULLS LAST, h.id ${dir}
                 LIMIT $2`,
                [websiteId, spec.limit]
            );
            const rows = (rowsRes.rows || []).map((r: any) => ({
                ...r,
                photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
                image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
            }));
            return {
                success: true,
                data: rows,
                meta: { total: rows.length, limit: spec.limit, offset: 0, hasMore: false },
                head: rows[0] || null,
                heads: rows,
                payload: { head: rows[0] || null, heads: rows },
            };
        }

        case 'institution-board': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_institution_board WHERE website_id = $1 AND is_active = TRUE`, [websiteId]),
                queryDb(
                    `SELECT b.id, b.website_id, b.teacher_id,
                            COALESCE(NULLIF(b.full_name, ''), t.name) AS full_name,
                            COALESCE(NULLIF(b.full_name, ''), t.name) AS name,
                            b.designation, b.organization,
                            COALESCE(NULLIF(b.email, ''), t.email) AS email,
                            COALESCE(NULLIF(b.phone, ''), t.phone, t.number) AS phone,
                            b.bio,
                            COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS photo_url,
                            COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS image,
                            b.sort_order, b.is_active,
                            CASE WHEN t.id IS NOT NULL THEN COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) ELSE NULL END AS teacher_username
                     FROM website_institution_board b
                     LEFT JOIN website_teachers t ON t.id = b.teacher_id AND t.website_id = b.website_id AND t.is_active = TRUE
                     WHERE b.website_id = $1 AND b.is_active = TRUE
                     ORDER BY b.sort_order ASC, b.id ASC
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = (rowsRes.rows || []).map((r: any) => ({
                ...r,
                photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
                image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
            }));
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                board_members: rows,
                payload: { board_members: rows },
            };
        }

        case 'officers': {
            const [countRes, rowsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_officers WHERE website_id = $1 AND is_active = TRUE`, [websiteId]),
                queryDb(
                    `SELECT id, website_id, name, email, phone, department, designation, bio,
                            photo_url, photo_url AS image, joining_date,
                            COALESCE(NULLIF(username, ''), NULLIF(split_part(email, '@', 1), ''), id::text) AS username
                     FROM website_officers
                     WHERE website_id = $1 AND is_active = TRUE
                     ORDER BY name ${dir}, id ${dir}
                     LIMIT $2`,
                    [websiteId, spec.limit]
                ),
            ]);
            const rows = (rowsRes.rows || []).map((r: any) => ({
                ...r,
                photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
                image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
            }));
            const total = Number(countRes.rows[0]?.total || 0);
            return {
                success: true,
                data: rows,
                meta: { total, limit: spec.limit, offset: 0, hasMore: rows.length < total },
                officers: rows,
                payload: { officers: rows },
            };
        }

        case 'academic-config': {
            const academicConfig = await getWebsiteAcademicConfig(websiteId);
            const primaryCol = academicConfig.primary_col || 'class';
            const [deptRes, classRes] = await Promise.all([
                primaryCol === 'department'
                    ? queryDb(
                        `SELECT id, name, COALESCE(NULLIF(slug, ''), NULLIF(short_name, ''), NULLIF(code, ''), id::text) AS slug,
                                COALESCE(NULLIF(short_name, ''), code) AS short_name, code, description
                         FROM website_departments
                         WHERE website_id = $1 AND is_active = TRUE
                         ORDER BY order_no ASC, name ASC LIMIT $2`,
                        [websiteId, spec.limit]
                    )
                    : Promise.resolve({ rows: [] }),
                primaryCol === 'class'
                    ? queryDb(
                        `SELECT id, name, COALESCE(NULLIF(slug, ''), NULLIF(short_name, ''), NULLIF(code, ''), id::text) AS slug,
                                COALESCE(NULLIF(short_name, ''), code) AS short_name, code, max_seats, description
                         FROM website_classes
                         WHERE website_id = $1
                         ORDER BY name ASC LIMIT $2`,
                        [websiteId, spec.limit]
                    )
                    : Promise.resolve({ rows: [] }),
            ]);
            const departments = deptRes.rows || [];
            const classes = classRes.rows || [];
            const primaryItems = primaryCol === 'department' ? departments : classes;
            return {
                success: true,
                data: primaryItems,
                meta: { total: primaryItems.length, limit: spec.limit, offset: 0, hasMore: false },
                academic_config: academicConfig,
                primary_col: primaryCol,
                primary_items: primaryItems,
                departments: primaryCol === 'department' ? departments : [],
                classes: primaryCol === 'class' ? classes : [],
                payload: {
                    academic_config: academicConfig,
                    primary_col: primaryCol,
                    primary_items: primaryItems,
                    departments: primaryCol === 'department' ? departments : [],
                    classes: primaryCol === 'class' ? classes : [],
                },
            };
        }
    }
}

/**
 * Inspects a page's Puck JSONB tree and fetches all required dynamic datasets
 * in a single parallel PostgreSQL Promise.all batch scoped by websiteId.
 */
export async function resolvePageBatchData(
    websiteId: number,
    puckData: any,
    domainSlugs: string | string[]
): Promise<Record<string, any>> {
    if (!websiteId || !puckData) return {};

    const specsMap = new Map<string, BatchSpec>();
    collectBatchSpecs(puckData, specsMap);
    if (specsMap.size === 0) return {};

    const slugs = Array.from(
        new Set(
            (Array.isArray(domainSlugs) ? domainSlugs : [domainSlugs])
                .map((s) => String(s || '').trim())
                .filter(Boolean)
        )
    );

    const specs = Array.from(specsMap.values());
    const results = await Promise.all(
        specs.map(async (spec) => {
            try {
                const payload = await queryBatchSpec(websiteId, spec);
                return { spec, payload };
            } catch (err) {
                console.error(`SSR batch resolver error for ${spec.resource}:`, err);
                return { spec, payload: null };
            }
        })
    );

    const out: Record<string, any> = {};
    for (const { spec, payload } of results) {
        if (!payload) continue;
        out[`/api/${spec.endpointKey}`] = payload;
        for (const s of slugs) {
            out[`/api/${encodeURIComponent(s)}/${spec.endpointKey}`] = payload;
        }
    }
    return out;
}
