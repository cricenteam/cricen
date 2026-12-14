import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { SITE_NAME, getBaseUrl } from 'src/lib/database/secret';
import {
    COMPREHENSIVE_DEVELOPER_TAGS,
    COMPREHENSIVE_OFFICER_TAGS,
    COMPREHENSIVE_STUDENT_TAGS,
    COMPREHENSIVE_TEACHER_TAGS,
    TemplateMergeTag,
} from 'src/lib/templates/mergeTags';
import { resolveTaskConfig } from 'src/lib/templates/templateTables';

export const dynamic = 'force-dynamic';

export interface AddableThingItem {
    id: string;
    label: string;
    category: 'identity' | 'contact' | 'organization' | 'media' | 'security' | 'layout';
    componentType: string;
    tag?: string;
    sample?: string;
    defaultProps: Record<string, any>;
}

function buildAddableThings(taskKey: string, tags: TemplateMergeTag[]): AddableThingItem[] {
    const clean = String(taskKey || '').toLowerCase();
    const isDev = clean.includes('developer');
    const isTeacher = clean.includes('teacher');
    const isOfficer = clean.includes('officer');

    const photoTag = isDev
        ? '{{developer_photo}}'
        : isTeacher
            ? '{{teacher_photo}}'
            : isOfficer
                ? '{{officer_photo}}'
                : '{{student_photo}}';

    const nameTag = isDev
        ? '{{developer_name}}'
        : isTeacher
            ? '{{teacher_name}}'
            : isOfficer
                ? '{{officer_name}}'
                : '{{student_name}}';

    const logoTag = isDev ? '{{company_logo}}' : '{{institution_logo}}';
    const orgTag = isDev ? '{{company_name}}' : '{{institution_name}}';
    const roleTag = isDev ? '{{role_name}}' : isTeacher || isOfficer ? '{{designation}}' : '{{class_name}}';

    const fixedVisualBlocks: AddableThingItem[] = [
        {
            id: 'add-section-box',
            label: 'Flex / Band Container',
            category: 'layout',
            componentType: 'IdSectionBox',
            defaultProps: {
                layoutDirection: 'flex flex-row',
                justifyContent: 'justify-between',
                alignItems: 'items-center',
                gapPx: 6,
                paddingCss: '6px 10px',
                widthMode: 'w-full',
                bgColor: '#f8fafc',
                content: [],
            },
        },
        {
            id: 'add-columns-row',
            label: 'Multi-Column Grid Row',
            category: 'layout',
            componentType: 'IdColumnsBlock',
            defaultProps: {
                columns: 2,
                templateColumns: '76px 1fr',
                gapPx: 8,
                rowGapPx: 3,
                paddingCss: '6px 10px',
                alignItems: 'center',
                col_0: [],
                col_1: [],
            },
        },
        {
            id: 'add-photo-frame',
            label: 'Profile Photo Frame',
            category: 'media',
            componentType: 'IdPhoto',
            tag: photoTag,
            defaultProps: {
                photoUrl: photoTag,
                fallbackText: nameTag,
                widthPx: 68,
                heightPx: 80,
                borderColor: '#0ea5e9',
                borderWidth: 2,
                borderRadius: 8,
                objectFit: 'cover',
                align: 'center',
            },
        },
        {
            id: 'add-logo-box',
            label: isDev ? 'Company Logo' : 'Institution Logo',
            category: 'media',
            componentType: 'IdLogo',
            tag: logoTag,
            defaultProps: {
                logoUrl: logoTag,
                widthPx: 26,
                heightPx: 26,
                borderRadius: 6,
                bgColor: '#ffffff',
                padding: 2,
            },
        },
        {
            id: 'add-qr-code',
            label: 'Verification QR Code',
            category: 'security',
            componentType: 'IdQrCode',
            tag: '{{qr_code}}',
            defaultProps: {
                value: '{{qr_code}}',
                sizePx: 48,
                fgColor: '#0f172a',
                bgColor: '#ffffff',
                showCaption: true,
                align: 'center',
            },
        },
        {
            id: 'add-barcode',
            label: 'ID Barcode Strip',
            category: 'security',
            componentType: 'IdBarcode',
            tag: '{{barcode}}',
            defaultProps: {
                value: '{{barcode}}',
                widthCss: '148px',
                heightPx: 30,
                barColor: '#0f172a',
                bgColor: '#ffffff',
                showText: true,
            },
        },
        {
            id: 'add-role-badge',
            label: 'Role / Status Badge',
            category: 'layout',
            componentType: 'IdFieldBadge',
            tag: roleTag,
            defaultProps: {
                label: roleTag,
                bgColor: '#4f46e5',
                textColor: '#ffffff',
                borderColor: 'transparent',
                fontSize: 7.5,
                fontWeight: '800',
                paddingCss: '2px 8px',
                borderRadius: 999,
                align: 'center',
            },
        },
        {
            id: 'add-divider-line',
            label: 'Divider Line',
            category: 'layout',
            componentType: 'IdDividerLine',
            defaultProps: {
                thicknessPx: 1,
                marginY: 4,
                color: '#cbd5e1',
                styleType: 'solid',
                showLine: true,
            },
        },
        {
            id: 'add-shape-star',
            label: 'Shape: Star',
            category: 'layout',
            componentType: 'IdShapeBlock',
            defaultProps: {
                shapeType: 'star', starPoints: 5, widthCss: '44px', heightCss: '44px', bgColor: '#f59e0b', borderColor: '#b45309', borderWidth: 1, align: 'center', content: [],
            },
        },
        {
            id: 'add-shape-round',
            label: 'Shape: Round / Circle',
            category: 'layout',
            componentType: 'IdShapeBlock',
            defaultProps: {
                shapeType: 'round', widthCss: '54px', heightCss: '54px', bgColor: '#e0f2fe', borderColor: '#0284c7', borderWidth: 1, align: 'center', content: [],
            },
        },
        {
            id: 'add-shape-square',
            label: 'Shape: Square Box',
            category: 'layout',
            componentType: 'IdShapeBlock',
            defaultProps: {
                shapeType: 'square', widthCss: '54px', heightCss: '54px', borderRadiusPx: 10, bgColor: '#f1f5f9', borderColor: '#cbd5e1', borderWidth: 1, align: 'center', content: [],
            },
        },
        {
            id: 'add-shape-rect',
            label: 'Shape: Rectangle Box',
            category: 'layout',
            componentType: 'IdShapeBlock',
            defaultProps: {
                shapeType: 'rectangle', widthCss: '100%', heightCss: '42px', borderRadiusPx: 12, bgColor: '#f8fafc', borderColor: '#cbd5e1', borderWidth: 1, align: 'center', content: [],
            },
        },
        {
            id: 'add-signature',
            label: 'Authorized Signature',
            category: 'security',
            componentType: 'IdSignature',
            tag: '{{signatory_title}}',
            defaultProps: {
                label: '{{signatory_title}}',
                lineWidthPx: 100,
                lineColor: '#334155',
                textColor: '#0f172a',
                fontSize: 7.5,
                align: 'center',
            },
        },
        {
            id: 'add-kv-table',
            label: 'Multi-Field Info Table',
            category: 'identity',
            componentType: 'IdKeyValueTable',
            defaultProps: {
                rowsText: isDev
                    ? 'ID|{{developer_id}}\nTeam|{{department}}\nPhone|{{phone}}\nValid|{{valid_upto}}'
                    : 'Card No|{{card_number}}\nPhone|{{phone}}\nBlood|{{blood_group}}\nValid|{{valid_upto}}',
                fontSize: 8,
                labelColor: '#64748b',
                valueColor: '#0f172a',
                rowGap: 2,
                showDividers: true,
            },
        },
    ];

    const tagFields: AddableThingItem[] = tags
        .filter((t) => !['_photo', '_logo'].some((s) => t.tag.includes(s)) && t.tag !== '{{qr_code}}' && t.tag !== '{{barcode}}')
        .map((t, idx) => {
            const catMap: Record<string, AddableThingItem['category']> = {
                academic: 'identity',
                personal: 'identity',
                guardian: 'contact',
                contact: 'contact',
                address: 'contact',
                institution: 'organization',
            };
            const isName = t.tag === nameTag || t.tag === orgTag;
            return {
                id: `add-tag-${idx}-${t.tag.replace(/[^a-z0-9]/gi, '')}`,
                label: t.label,
                category: catMap[t.category] || 'identity',
                componentType: isName ? 'IdText' : 'IdKeyValueRow',
                tag: t.tag,
                sample: t.sample,
                defaultProps: isName
                    ? {
                          fieldTag: t.tag,
                          text: t.tag,
                          fontSize: 11,
                          fontWeight: '800',
                          color: '#0f172a',
                          align: 'left',
                      }
                    : {
                          label: t.label.split('(')[0].trim().slice(0, 14),
                          fieldTag: t.tag,
                          value: t.tag,
                          fontSize: 8,
                          labelColor: '#64748b',
                          valueColor: '#0f172a',
                          labelWidth: '56px',
                          showDivider: true,
                      },
            };
        });

    return [...fixedVisualBlocks, ...tagFields];
}

export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }

        const { searchParams } = new URL(request.url);
        const taskParam = searchParams.get('task') || searchParams.get('category') || 'developer_id';
        const resolved = resolveTaskConfig(taskParam);
        const taskKey = resolved?.key || taskParam;
        const clean = String(taskKey).toLowerCase();
        const baseUrl = getBaseUrl(request);

        let tags: TemplateMergeTag[] = COMPREHENSIVE_STUDENT_TAGS;
        let records: Array<{ id: string | number; label: string; subtitle?: string; replacements: Record<string, string> }> = [];

        if (clean.includes('developer')) {
            tags = COMPREHENSIVE_DEVELOPER_TAGS;
            const devRes = await queryDb(`
                SELECT d.id, d.name, d.email, d.phone, d.bio, d.github_profile, d.linkedin_profile,
                       d.is_active, d.created_at,
                       r.name AS role_name, r.slug AS role_slug,
                       did.id AS issued_id, did.card_number, did.designation, did.department,
                       did.blood_group, did.emergency_contact, did.photo_url,
                       did.issue_date, did.expiry_date, did.valid_upto, did.barcode_data, did.qr_data, did.card_status
                FROM developers d
                LEFT JOIN developer_roles r ON d.role_id = r.id
                LEFT JOIN LATERAL (
                    SELECT * FROM developer_ids di
                    WHERE di.developer_id = d.id
                    ORDER BY di.id DESC
                    LIMIT 1
                ) did ON TRUE
                ORDER BY d.id ASC
                LIMIT 25
            `);

            records = (devRes.rows || []).map((row: any) => {
                const devCode = `DEV-${String(row.id).padStart(4, '0')}`;
                const cardNo = row.card_number || `DEV-2026-${String(row.id).padStart(4, '0')}`;
                const joinDate = row.created_at ? new Date(row.created_at).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
                const issueDate = row.issue_date ? new Date(row.issue_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });

                return {
                    id: row.id,
                    label: row.name,
                    subtitle: `${row.role_name || 'Developer'} • ${cardNo}`,
                    replacements: {
                        '{{developer_name}}': row.name || 'Developer',
                        '{{developer_id}}': devCode,
                        '{{role_name}}': row.role_name || 'Software Engineer',
                        '{{designation}}': row.designation || row.role_name || 'Software Engineer',
                        '{{department}}': row.department || 'Platform Engineering',
                        '{{card_number}}': cardNo,
                        '{{joining_date}}': joinDate,
                        '{{issue_date}}': issueDate,
                        '{{valid_upto}}': row.valid_upto || '31 Dec 2028',
                        '{{card_status}}': String(row.card_status || (row.is_active ? 'ACTIVE' : 'INACTIVE')).toUpperCase(),
                        '{{barcode}}': row.barcode_data || `*${cardNo.replace(/[^A-Z0-9]/gi, '')}*`,
                        '{{qr_code}}': row.qr_data || `${baseUrl}/developer?id=${encodeURIComponent(cardNo)}`,
                        '{{developer_photo}}': row.photo_url || '',
                        '{{blood_group}}': row.blood_group || 'O+',
                        '{{bio}}': row.bio || 'Platform Engineering Team',
                        '{{email}}': row.email || '',
                        '{{phone}}': row.phone || '',
                        '{{emergency_contact}}': row.emergency_contact || row.phone || '—',
                        '{{github_profile}}': row.github_profile || '—',
                        '{{linkedin_profile}}': row.linkedin_profile || '—',
                        '{{company_name}}': SITE_NAME,
                        '{{company_logo}}': '/icon.png',
                        '{{website_url}}': baseUrl,
                        '{{signatory_title}}': 'Chief Executive Officer',
                    },
                };
            });
        } else if (clean.includes('teacher')) {
            tags = COMPREHENSIVE_TEACHER_TAGS;
            const teacherRes = await queryDb(`
                SELECT t.id, t.name, t.email, COALESCE(t.phone, t.number) AS phone,
                       td.title AS designation, CONCAT('FAC-', t.id) AS employee_id, t.blood_group,
                       t.joining_date, t.photo_url, w.name AS website_name, w.logo AS logo_url, w.address,
                       COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS domain
                FROM website_teachers t
                LEFT JOIN website_teacher_designation td ON td.id = t.designation_id
                LEFT JOIN websites w ON w.id = t.website_id
                ORDER BY t.id DESC
                LIMIT 10
            `).catch(() => ({ rows: [] }));

            if (teacherRes.rows.length > 0) {
                records = teacherRes.rows.map((r: any) => ({
                    id: r.id,
                    label: r.name || `Teacher #${r.id}`,
                    subtitle: r.website_name || 'Faculty',
                    replacements: {
                        '{{teacher_name}}': r.name || 'Dr. Michael Vance',
                        '{{designation}}': r.designation || 'Senior Lecturer',
                        '{{department}}': 'Academic Faculty',
                        '{{teacher_id}}': r.employee_id || `FAC-${r.id}`,
                        '{{employee_id}}': r.employee_id || `FAC-${r.id}`,
                        '{{joining_date}}': r.joining_date ? new Date(r.joining_date).toLocaleDateString() : '15 Aug 2021',
                        '{{card_number}}': `TCH-${String(r.id).padStart(4, '0')}`,
                        '{{valid_upto}}': '31 Dec 2028',
                        '{{barcode}}': `*TCH${r.id}*`,
                        '{{qr_code}}': `https://${r.domain || 'school.edu'}/verify/TCH-${r.id}`,
                        '{{blood_group}}': r.blood_group || 'A+',
                        '{{teacher_photo}}': r.photo_url || '',
                        '{{email}}': r.email || '',
                        '{{phone}}': r.phone || '',
                        '{{emergency_contact}}': r.phone || '',
                        '{{institution_name}}': r.website_name || SITE_NAME,
                        '{{institution_logo}}': r.logo_url || '/icon.png',
                        '{{institution_address}}': r.address || 'Main Campus',
                        '{{signatory_title}}': 'Principal / Dean',
                    },
                }));
            }
        } else if (clean.includes('officer')) {
            tags = COMPREHENSIVE_OFFICER_TAGS;
            const officerRes = await queryDb(`
                SELECT o.id, o.name, o.email, o.phone, o.designation, o.department, CONCAT('OFF-', o.id) AS employee_id, o.blood_group,
                       o.joining_date, o.photo_url, w.name AS website_name, w.logo AS logo_url, w.address,
                       COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS domain
                FROM website_officers o
                LEFT JOIN websites w ON w.id = o.website_id
                ORDER BY o.id DESC
                LIMIT 10
            `).catch(() => ({ rows: [] }));

            if (officerRes.rows.length > 0) {
                records = officerRes.rows.map((r: any) => ({
                    id: r.id,
                    label: r.name || `Officer #${r.id}`,
                    subtitle: r.website_name || 'Officer',
                    replacements: {
                        '{{officer_name}}': r.name || 'Sarah Jenkins',
                        '{{designation}}': r.designation || 'Administrative Officer',
                        '{{department}}': r.department || 'Administration',
                        '{{employee_id}}': r.employee_id || `OFF-${r.id}`,
                        '{{officer_id}}': r.employee_id || `OFF-${r.id}`,
                        '{{joining_date}}': r.joining_date ? new Date(r.joining_date).toLocaleDateString() : '01 Feb 2022',
                        '{{card_number}}': `OFF-${String(r.id).padStart(4, '0')}`,
                        '{{valid_upto}}': '31 Dec 2028',
                        '{{barcode}}': `*OFF${r.id}*`,
                        '{{qr_code}}': `https://${r.domain || 'school.edu'}/verify/OFF-${r.id}`,
                        '{{blood_group}}': r.blood_group || 'B+',
                        '{{officer_photo}}': r.photo_url || '',
                        '{{email}}': r.email || '',
                        '{{phone}}': r.phone || '',
                        '{{emergency_contact}}': r.phone || '',
                        '{{institution_name}}': r.website_name || SITE_NAME,
                        '{{institution_logo}}': r.logo_url || '/icon.png',
                        '{{institution_address}}': r.address || 'Main Campus',
                        '{{signatory_title}}': 'Registrar / Director',
                    },
                }));
            }
        } else {
            tags = COMPREHENSIVE_STUDENT_TAGS;
            const studentRes = await queryDb(`
                SELECT s.id, s.registration_no, s.roll_no,
                       COALESCE(i.name, i.data->>'name') AS name,
                       COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
                       COALESCE(i.number, i.phone, i.data->>'number') AS phone,
                       c.name AS class_name, sec.name AS section_name,
                       p.image_url AS photo_url,
                       g.data->>'father_name' AS father_name,
                       w.name AS website_name, w.logo AS logo_url, w.address,
                       COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS domain
                FROM website_students s
                LEFT JOIN website_student_info i ON i.student_id = s.id
                LEFT JOIN website_classes c ON c.id = s.class_id
                LEFT JOIN website_sections sec ON sec.id = s.section_id
                LEFT JOIN website_student_pictures p ON p.student_id = s.id AND p.is_primary = TRUE
                LEFT JOIN website_student_guardians g ON g.student_id = s.id
                LEFT JOIN websites w ON w.id = s.website_id
                ORDER BY s.id DESC
                LIMIT 10
            `).catch(() => ({ rows: [] }));

            if (studentRes.rows.length > 0) {
                records = studentRes.rows.map((r: any) => ({
                    id: r.id,
                    label: r.name || `Student #${r.id}`,
                    subtitle: r.registration_no || r.website_name || 'Student',
                    replacements: {
                        '{{student_name}}': r.name || 'Student',
                        '{{registration_no}}': r.registration_no || `REG-${r.id}`,
                        '{{roll_no}}': r.roll_no || String(r.id),
                        '{{class_name}}': r.class_name || 'Class 10',
                        '{{section_name}}': r.section_name || 'Section A',
                        '{{father_name}}': r.father_name || '—',
                        '{{blood_group}}': r.blood_group || 'O+',
                        '{{student_photo}}': r.photo_url || '',
                        '{{phone}}': r.phone || '',
                        '{{emergency_contact}}': r.phone || '',
                        '{{card_number}}': `STU-${String(r.id).padStart(5, '0')}`,
                        '{{valid_upto}}': '31 Dec 2027',
                        '{{barcode}}': `*${r.registration_no || r.id}*`,
                        '{{qr_code}}': `https://${r.domain || 'school.edu'}/verify/${r.registration_no || r.id}`,
                        '{{institution_name}}': r.website_name || SITE_NAME,
                        '{{institution_logo}}': r.logo_url || '/icon.png',
                        '{{institution_address}}': r.address || 'Main Campus',
                        '{{signatory_title}}': 'Principal',
                    },
                }));
            }
        }

        if (records.length === 0) {
            const sampleReplacements: Record<string, string> = {};
            for (const t of tags) {
                sampleReplacements[t.tag] = t.sample;
            }
            sampleReplacements['{{company_name}}'] = SITE_NAME;
            sampleReplacements['{{company_logo}}'] = '/icon.png';
            sampleReplacements['{{institution_name}}'] = SITE_NAME;
            sampleReplacements['{{institution_logo}}'] = '/icon.png';
            records = [
                {
                    id: 'sample-1',
                    label: `Sample (${resolved?.title || taskKey})`,
                    subtitle: 'Demo Preview Data',
                    replacements: sampleReplacements,
                },
            ];
        }

        const addableThings = buildAddableThings(taskKey, tags);

        return NextResponse.json({
            success: true,
            taskKey,
            records,
            mergeTags: tags,
            addableThings,
        });
    } catch (error: any) {
        console.error('Error loading ID card API data:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
