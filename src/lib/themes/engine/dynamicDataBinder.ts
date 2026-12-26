import { createHash } from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from '../validation';
import {
    DEMO_ADMISSION_STATUS,
    DEMO_AWARDS,
    DEMO_CLUBS,
    DEMO_COURSES,
    DEMO_EVENTS,
    DEMO_NEWS,
    DEMO_NOTICES,
    DEMO_TEACHERS,
} from '../previewFixtures';
import { getCatalogEndpointSpec, normalizeApiBindingPath } from './apiCatalog';
import { extractIncludedPartials } from './templateEngine';
import { DataBindingSpec, ThemeFileRecord } from './types';

function interpolateParamString(raw: string, params: Record<string, string>): string {
    return String(raw || '').replace(/\{\{\s*params\.([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
        String(params?.[key] ?? '')
    );
}

function clampLimit(val: unknown, fallback = 10): number {
    if (val === undefined || val === null || val === '') return fallback;
    const raw = String(val).trim().toLowerCase();
    if (raw === 'all') return 100;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return fallback;
    return Math.min(100, parsed);
}

function clampOffset(val: unknown): number {
    const parsed = Number.parseInt(String(val ?? 0), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function normalizeSort(val: unknown): 'ASC' | 'DESC' {
    return String(val || '').trim().toLowerCase() === 'asc' ? 'ASC' : 'DESC';
}

function collectAllBindings(
    pageFile: ThemeFileRecord,
    allFiles: ThemeFileRecord[],
    params: Record<string, string>
): Array<DataBindingSpec & { resolvedApi: string; resolvedFilters: Record<string, any> }> {
    const filesToInspect: ThemeFileRecord[] = [pageFile];
    const layoutFile =
        (pageFile.layout_file_id
            ? allFiles.find((f) => Number(f.id) === Number(pageFile.layout_file_id) && f.file_kind === 'layout')
            : undefined) ||
        allFiles.find((f) => f.file_kind === 'layout' && `${f.folder_path}/${f.file_name}`.toLowerCase() === 'layouts/main.tpl') ||
        allFiles.find((f) => f.file_kind === 'layout');

    if (layoutFile) filesToInspect.push(layoutFile);

    const visited = new Set<string>();
    const partials = [
        ...extractIncludedPartials(pageFile.content || '', allFiles, visited),
        ...(layoutFile ? extractIncludedPartials(layoutFile.content || '', allFiles, visited) : []),
    ];
    filesToInspect.push(...partials);

    const seenAlias = new Map<string, DataBindingSpec & { resolvedApi: string; resolvedFilters: Record<string, any> }>();

    for (const file of filesToInspect) {
        const list = Array.isArray(file.data_bindings) ? file.data_bindings : [];
        for (const rawBinding of list) {
            if (!rawBinding || !rawBinding.as || !rawBinding.api) continue;
            const resolvedApi = normalizeApiBindingPath(interpolateParamString(rawBinding.api, params));
            const resolvedFilters: Record<string, any> = {};
            for (const [fk, fv] of Object.entries(rawBinding.filters || {})) {
                resolvedFilters[fk] =
                    typeof fv === 'string' ? interpolateParamString(fv, params) : fv;
            }
            seenAlias.set(rawBinding.as, {
                ...rawBinding,
                resolvedApi,
                resolvedFilters,
            });
        }
    }

    return Array.from(seenAlias.values());
}

function resolveCleanResourcePath(resolvedApi: string): string {
    const raw = resolvedApi.split('?')[0].toLowerCase().replace(/^\/+/, '');
    if (raw.startsWith('home/')) return raw.slice('home/'.length);
    if (raw === 'public/notices' || raw.startsWith('public/notices/')) return raw.slice('public/'.length);
    if (raw === 'public/courses' || raw.startsWith('public/courses/')) return raw.slice('public/'.length);
    return raw;
}

function resolvePreviewFixtureBinding(
    resolvedApi: string,
    filters: Record<string, any>,
    single?: boolean
): any {
    const clean = resolveCleanResourcePath(resolvedApi);
    const limit = clampLimit(filters.limit, 10);
    const dir = normalizeSort(filters.sort);

    const slice = (arr: any[]) => {
        const ordered = dir === 'ASC' ? [...arr].reverse() : [...arr];
        return ordered.slice(0, Math.min(ordered.length, limit));
    };

    if (clean === 'notices') return slice(DEMO_NOTICES);
    if (clean.startsWith('notices/')) {
        const slug = decodeURIComponent(clean.slice('notices/'.length));
        return DEMO_NOTICES.find((n) => n.slug === slug || String(n.id) === slug) || DEMO_NOTICES[0];
    }
    if (clean === 'courses') return slice(DEMO_COURSES);
    if (clean === 'events') return slice(DEMO_EVENTS);
    if (clean.startsWith('events/')) {
        const slug = decodeURIComponent(clean.slice('events/'.length));
        return DEMO_EVENTS.find((e) => e.slug === slug || String(e.id) === slug) || DEMO_EVENTS[0];
    }
    if (clean === 'news') return slice(DEMO_NEWS);
    if (clean.startsWith('news/')) {
        const slug = decodeURIComponent(clean.slice('news/'.length));
        return DEMO_NEWS.find((n) => n.slug === slug || String(n.id) === slug) || DEMO_NEWS[0];
    }
    if (clean === 'teachers') return slice(DEMO_TEACHERS);
    if (clean.startsWith('teachers/')) return DEMO_TEACHERS[0];
    if (clean === 'awards') return slice(DEMO_AWARDS);
    if (clean.startsWith('awards/')) return DEMO_AWARDS[0];
    if (clean === 'clubs') return slice(DEMO_CLUBS);
    if (clean.startsWith('clubs/')) return DEMO_CLUBS[0];
    if (clean === 'public/admission-status') {
        return single ? DEMO_ADMISSION_STATUS.activeWindow : DEMO_ADMISSION_STATUS.data;
    }

    const spec = getCatalogEndpointSpec(clean);
    if (spec?.samplePayload) {
        if (Array.isArray(spec.samplePayload.data)) {
            return single ? spec.samplePayload.data[0] || null : slice(spec.samplePayload.data);
        }
        return spec.samplePayload;
    }
    return single ? null : [];
}

async function resolveDbBinding(
    websiteId: number,
    website: Record<string, any>,
    resolvedApi: string,
    filters: Record<string, any>,
    single?: boolean
): Promise<any> {
    const [pathOnly, inlineQs = ''] = resolvedApi.split('?');
    const clean = resolveCleanResourcePath(pathOnly);
    const mergedFilters: Record<string, any> = { ...filters };
    if (inlineQs) {
        const usp = new URLSearchParams(inlineQs);
        usp.forEach((v, k) => {
            if (!(k in mergedFilters)) mergedFilters[k] = v;
        });
    }

    const limit = clampLimit(mergedFilters.limit, 10);
    const offset = clampOffset(mergedFilters.offset);
    const dir = normalizeSort(mergedFilters.sort);
    const search = String(mergedFilters.search || '').trim();

    if (clean === 'notices') {
        const params: any[] = [websiteId];
        let sql = `
            SELECT id, website_id, title, slug, pdf_url, drive_url,
                   COALESCE(pdf_url, drive_url) AS file_url, file_name,
                   description, target_audience, is_pinned, published_date, expiry_date, views_count
            FROM website_notices
            WHERE website_id = $1
              AND is_active = TRUE
              AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
              AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
        `;
        if (mergedFilters.audience && String(mergedFilters.audience).toLowerCase() !== 'all') {
            params.push(String(mergedFilters.audience).trim());
            sql += ` AND LOWER(COALESCE(target_audience, 'all')) = LOWER($${params.length})`;
        }
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (title ILIKE $${params.length} OR slug ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
        }
        params.push(limit, offset);
        sql += ` ORDER BY is_pinned DESC, published_date ${dir}, id ${dir} LIMIT $${params.length - 1} OFFSET $${params.length}`;
        const res = await queryDb(sql, params);
        const rows = (res.rows || []).map((r: any) => ({
            ...r,
            file_url: r.file_url ? sanitizeSafeUrl(r.file_url, '') : '',
        }));
        return single ? rows[0] || null : rows;
    }

    if (clean.startsWith('notices/')) {
        const slugOrId = decodeURIComponent(clean.slice('notices/'.length));
        const isNum = /^\d+$/.test(slugOrId);
        const res = await queryDb(
            `SELECT id, website_id, title, slug, pdf_url, drive_url,
                    COALESCE(pdf_url, drive_url) AS file_url, file_name,
                    description, target_audience, is_pinned, published_date, expiry_date, views_count
             FROM website_notices
             WHERE website_id = $1
               AND is_active = TRUE
               AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
               AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
               AND (LOWER(slug) = LOWER($2) OR ($3 = TRUE AND id = $4::bigint))
             LIMIT 1`,
            [websiteId, slugOrId, isNum, isNum ? Number(slugOrId) : -1]
        );
        const row = res.rows[0] || null;
        if (row && row.file_url) row.file_url = sanitizeSafeUrl(row.file_url, '');
        return row;
    }

    if (clean === 'announcements') {
        const res = await queryDb(
            `SELECT id, title, description, expire_date, image, style_config, show_title, show_description, is_active, created_at
             FROM website_announcements
             WHERE website_id = $1 AND is_active = TRUE AND (expire_date IS NULL OR expire_date > CURRENT_TIMESTAMP)
             ORDER BY created_at ${dir}, id ${dir} LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => ({ rows: [] }));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'events') {
        const params: any[] = [websiteId];
        let sql = `SELECT id, title, slug, description, location, event_date, end_date, image, is_applicable, interested_count
                   FROM website_events WHERE website_id = $1 AND is_active = TRUE`;
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
        }
        params.push(limit, offset);
        sql += ` ORDER BY CASE WHEN event_date >= CURRENT_DATE THEN 0 ELSE 1 END ASC, event_date ${dir}, id ${dir} LIMIT $${params.length - 1} OFFSET $${params.length}`;
        const res = await queryDb(sql, params);
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean.startsWith('events/')) {
        const slugOrId = decodeURIComponent(clean.slice('events/'.length));
        const isNum = /^\d+$/.test(slugOrId);
        const res = await queryDb(
            `SELECT id, title, slug, description, location, event_date, end_date, image, is_applicable
             FROM website_events
             WHERE website_id = $1 AND is_active = TRUE AND (LOWER(slug) = LOWER($2) OR ($3 = TRUE AND id = $4::bigint))
             LIMIT 1`,
            [websiteId, slugOrId, isNum, isNum ? Number(slugOrId) : -1]
        );
        return res.rows[0] || null;
    }

    if (clean === 'news') {
        const params: any[] = [websiteId];
        let sql = `
            SELECT n.id, n.title, n.slug, n.summary, n.content, n.category, n.published_date,
                   (SELECT img.image_url FROM website_news_images img WHERE img.news_id = n.id AND img.website_id = n.website_id ORDER BY img.is_cover DESC, img.id ASC LIMIT 1) AS image
            FROM website_news n
            WHERE n.website_id = $1 AND n.is_published = TRUE
        `;
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (n.title ILIKE $${params.length} OR COALESCE(n.summary, '') ILIKE $${params.length})`;
        }
        params.push(limit, offset);
        sql += ` ORDER BY n.published_date ${dir}, n.id ${dir} LIMIT $${params.length - 1} OFFSET $${params.length}`;
        const res = await queryDb(sql, params);
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean.startsWith('news/')) {
        const slugOrId = decodeURIComponent(clean.slice('news/'.length));
        const isNum = /^\d+$/.test(slugOrId);
        const res = await queryDb(
            `SELECT n.id, n.title, n.slug, n.summary, n.content, n.category, n.published_date,
                    (SELECT img.image_url FROM website_news_images img WHERE img.news_id = n.id AND img.website_id = n.website_id ORDER BY img.is_cover DESC, img.id ASC LIMIT 1) AS image
             FROM website_news n
             WHERE n.website_id = $1 AND n.is_published = TRUE AND (LOWER(n.slug) = LOWER($2) OR ($3 = TRUE AND n.id = $4::bigint))
             LIMIT 1`,
            [websiteId, slugOrId, isNum, isNum ? Number(slugOrId) : -1]
        );
        return res.rows[0] || null;
    }

    if (clean === 'courses') {
        const params: any[] = [websiteId];
        let sql = `
            SELECT c.id, c.title, c.slug, c.description, c.price, c.is_free, c.currency_code,
                   c.seat_limit, c.level, c.duration_label, c.thumbnail_url, c.created_at,
                   s.name AS subject_name, cl.name AS class_name, cur.symbol AS currency_symbol,
                   t.name AS primary_teacher_name
            FROM website_courses c
            LEFT JOIN website_subjects s ON c.subject_id = s.id
            LEFT JOIN website_classes cl ON c.class_id = cl.id
            LEFT JOIN website_currencies cur ON c.currency_id = cur.id
            LEFT JOIN website_teachers t ON c.instructor_id = t.id
            WHERE c.website_id = $1 AND c.is_published = TRUE AND c.audience IN ('public', 'both')
        `;
        if (mergedFilters.categoryId && /^\d+$/.test(String(mergedFilters.categoryId))) {
            params.push(Number(mergedFilters.categoryId));
            sql += ` AND (c.class_id = $${params.length} OR c.subject_id = $${params.length})`;
        }
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (c.title ILIKE $${params.length} OR COALESCE(c.description, '') ILIKE $${params.length})`;
        }
        params.push(limit, offset);
        sql += ` ORDER BY c.created_at ${dir}, c.id ${dir} LIMIT $${params.length - 1} OFFSET $${params.length}`;
        const res = await queryDb(sql, params);
        const rows = (res.rows || []).map((r: any) => ({
            ...r,
            thumbnail_url: r.thumbnail_url ? sanitizeSafeUrl(r.thumbnail_url, '') : '',
        }));
        return single ? rows[0] || null : rows;
    }

    if (clean === 'teachers') {
        const params: any[] = [websiteId];
        let sql = `
            SELECT t.id, t.name, t.photo_url, t.photo_url AS image, des.title AS designation,
                   COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
            FROM website_teachers t
            LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
            WHERE t.website_id = $1 AND t.is_active = TRUE
        `;
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (t.name ILIKE $${params.length} OR COALESCE(des.title, '') ILIKE $${params.length})`;
        }
        params.push(limit, offset);
        sql += ` ORDER BY des.display_order ASC NULLS LAST, t.name ${dir} LIMIT $${params.length - 1} OFFSET $${params.length}`;
        const res = await queryDb(sql, params);
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'admission-status' || clean === 'admissions' || clean === 'public/admission-status') {
        const res = await queryDb(
            `SELECT id, title, description, start_date, end_date, exam_date, result_date, status, is_published, created_at
             FROM website_admissions
             WHERE website_id = $1 AND is_published = TRUE AND status IN ('open', 'upcoming')
               AND (end_date IS NULL OR end_date >= CURRENT_DATE)
             ORDER BY (status = 'open') DESC, end_date ASC, id DESC
             LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        );
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'departments' || clean === 'department-info') {
        const cfg = website?.academic_config || website?.academicConfig || {};
        const primaryCol = cfg.primary_col || (cfg.use_department ? 'department' : 'class');
        if (primaryCol !== 'department') {
            return single ? null : [];
        }
        const res = await queryDb(
            `SELECT d.id, d.name, d.code, d.slug, d.short_name, COALESCE(di.description, d.description) AS description, di.motto, di.summary
             FROM website_departments d
             LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
             WHERE d.website_id = $1 AND d.is_active = TRUE ORDER BY d.order_no ASC, d.id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => queryDb(`SELECT id, name, code, slug, description FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, id ASC LIMIT $2 OFFSET $3`, [websiteId, limit, offset]));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'classes' || clean === 'class-info') {
        const cfg = website?.academic_config || website?.academicConfig || {};
        const primaryCol = cfg.primary_col || (cfg.use_department ? 'department' : 'class');
        if (primaryCol !== 'class') {
            return single ? null : [];
        }
        const res = await queryDb(
            `SELECT c.id, c.name, c.code, c.slug, c.short_name, COALESCE(ci.description, c.description) AS description, ci.motto, ci.summary
             FROM website_classes c
             LEFT JOIN website_class_information ci ON ci.class_id = c.id AND ci.website_id = c.website_id
             WHERE c.website_id = $1 ORDER BY c.name ASC, c.id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => queryDb(`SELECT id, name, code, description FROM website_classes WHERE website_id = $1 ORDER BY name ASC, id ASC LIMIT $2 OFFSET $3`, [websiteId, limit, offset]));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'academic-expenses') {
        const res = await queryDb(
            `SELECT id, title, expense_type, frequency, amount, currency, description, is_featured, display_order
             FROM website_academic_expenses
             WHERE website_id = $1 AND status = 'active'
             ORDER BY is_featured DESC, display_order ASC, id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => ({ rows: [] }));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'institution-heads' || clean === 'institution-head') {
        const res = await queryDb(
            `SELECT h.id, h.teacher_id, h.title, h.message, h.start_date, h.end_date, h.is_active,
                    t.name, t.email, COALESCE(t.phone, t.number) AS phone, t.photo_url AS image, des.title AS designation
             FROM website_institution_heads h
             JOIN website_teachers t ON t.id = h.teacher_id AND t.website_id = h.website_id
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
             WHERE h.website_id = $1 AND h.is_active = TRUE
             ORDER BY h.id DESC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => ({ rows: [] }));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'clubs') {
        const res = await queryDb(
            `SELECT id, name, slug, motto, category, description, logo_url AS image FROM website_clubs WHERE website_id = $1 AND is_active = TRUE ORDER BY name ${dir} LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        );
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'awards') {
        const res = await queryDb(
            `SELECT a.id, a.title, a.slug, a.description, a.year, a.issuer FROM website_awards a WHERE a.website_id = $1 AND a.is_active = TRUE ORDER BY a.year DESC NULLS LAST LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        );
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'faqs') {
        const res = await queryDb(
            `SELECT id, question, answer, category FROM website_faqs WHERE website_id = $1 AND is_active = TRUE ORDER BY display_order ASC, id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        );
        return res.rows || [];
    }

    if (clean === 'policies') {
        const res = await queryDb(
            `SELECT id, title, slug, content, category FROM website_policies WHERE website_id = $1 AND is_published = TRUE ORDER BY id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        );
        return res.rows || [];
    }

    if (clean === 'abouts' || clean === 'missions' || clean === 'visions' || clean === 'histories' || clean === 'milestones' || clean === 'facilities' || clean === 'collaborations' || clean === 'board-members') {
        if (clean === 'board-members') {
            const res = await queryDb(
                `SELECT b.id, b.teacher_id, COALESCE(t.name, b.full_name) AS name, b.designation,
                        COALESCE(t.photo_url, b.photo_url) AS image, b.bio, b.organization, b.sort_order
                 FROM website_institution_board b
                 LEFT JOIN website_teachers t ON t.id = b.teacher_id AND t.website_id = b.website_id
                 WHERE b.website_id = $1 AND b.is_active = TRUE
                 ORDER BY b.sort_order ASC, b.id ASC LIMIT $2 OFFSET $3`,
                [websiteId, limit, offset]
            ).catch(() =>
                queryDb(`SELECT * FROM website_board_members WHERE website_id = $1 ORDER BY id ASC LIMIT $2 OFFSET $3`, [websiteId, limit, offset]).catch(() => ({ rows: [] }))
            );
            return single ? res.rows[0] || null : res.rows || [];
        }
        const tableMap: Record<string, string> = {
            abouts: 'website_abouts',
            missions: 'website_missions',
            visions: 'website_visions',
            histories: 'website_histories',
            milestones: 'website_milestons',
            facilities: 'website_facilities',
            collaborations: 'website_collaborations',
        };
        const tbl = tableMap[clean];
        const res = await queryDb(
            `SELECT * FROM ${tbl} WHERE website_id = $1 ORDER BY id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => ({ rows: [] }));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'officers') {
        const res = await queryDb(
            `SELECT id, name, designation, department, email, phone, photo_url AS image, bio
             FROM website_officers WHERE website_id = $1 AND is_active = TRUE
             ORDER BY name ${dir}, id ASC LIMIT $2 OFFSET $3`,
            [websiteId, limit, offset]
        ).catch(() => ({ rows: [] }));
        return single ? res.rows[0] || null : res.rows || [];
    }

    if (clean === 'stats') {
        const cfg = website?.academic_config || website?.academicConfig || {};
        const primaryCol = cfg.primary_col || (cfg.use_department ? 'department' : 'class');
        const [stu, tch, cls, dep] = await Promise.all([
            queryDb(`SELECT COUNT(*)::int AS c FROM website_students WHERE website_id = $1`, [websiteId]),
            queryDb(`SELECT COUNT(*)::int AS c FROM website_teachers WHERE website_id = $1 AND is_active = TRUE`, [websiteId]),
            primaryCol === 'class' ? queryDb(`SELECT COUNT(*)::int AS c FROM website_classes WHERE website_id = $1`, [websiteId]) : Promise.resolve({ rows: [{ c: 0 }] }),
            primaryCol === 'department' ? queryDb(`SELECT COUNT(*)::int AS c FROM website_departments WHERE website_id = $1 AND is_active = TRUE`, [websiteId]) : Promise.resolve({ rows: [{ c: 0 }] }),
        ]);
        return {
            totalStudents: Number(stu.rows[0]?.c || 0),
            totalTeachers: Number(tch.rows[0]?.c || 0),
            totalClasses: primaryCol === 'class' ? Number(cls.rows[0]?.c || 0) : 0,
            totalDepartments: primaryCol === 'department' ? Number(dep.rows[0]?.c || 0) : 0,
        };
    }

    if (clean === 'contact' || clean === 'website-settings') {
        return {
            school_name: website?.name || '',
            email: website?.contact_email || '',
            phone: website?.contact_phone || '',
            address: website?.address || '',
            motto: website?.settings?.motto || '',
        };
    }

    if (clean === 'academic-config') {
        return website?.academic_config || website?.academicConfig || {};
    }

    return single ? null : [];
}

/**
 * Resolves all data bindings across the page, its assigned layout, and all nested partials
 * in one parallel Promise.all batch, scoped strictly to `website.id` and Redis-cached under `website:${websiteId}`.
 */
export async function resolveDynamicBindings(opts: {
    website: Record<string, any>;
    pageFile: ThemeFileRecord;
    allFiles: ThemeFileRecord[];
    params: Record<string, string>;
    isPreview?: boolean;
}): Promise<Record<string, any>> {
    const { website, pageFile, allFiles, params, isPreview = false } = opts;
    const specs = collectAllBindings(pageFile, allFiles, params);
    if (specs.length === 0) return {};

    const websiteId = Number(website?.id || 0);

    const results = await Promise.all(
        specs.map(async (b) => {
            if (isPreview || !websiteId) {
                return {
                    as: b.as,
                    value: resolvePreviewFixtureBinding(b.resolvedApi, b.resolvedFilters, b.single),
                };
            }
            const hash = createHash('sha1')
                .update(`${b.resolvedApi}:${JSON.stringify(b.resolvedFilters)}:${Boolean(b.single)}`)
                .digest('hex')
                .slice(0, 16);
            const cacheKey = `website:${websiteId}:binding:${hash}`;
            const value = await fetchWithCache(
                cacheKey,
                () => resolveDbBinding(websiteId, website, b.resolvedApi, b.resolvedFilters, b.single),
                90
            );
            return { as: b.as, value };
        })
    );

    const out: Record<string, any> = {};
    for (const r of results) {
        out[r.as] = r.value;
    }
    return out;
}
