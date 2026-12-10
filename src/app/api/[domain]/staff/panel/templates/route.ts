import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { resolveTaskConfig, ALL_TASKS } from 'src/lib/templates/templateTables';
import {
    extractDocumentTemplateForWebsite,
    generateStarterDocumentPuckData,
    hasValidPuckContent,
} from 'src/lib/templates/documentPuckService';
import { fetchTemplatesCache, invalidateTemplatesCache } from 'src/lib/redis/redisClient';

const TEMPLATE_MODULES = [
    'documents',
    'student-id-card-templates',
    'student-id-card-templets',
    'student-id-card-download',
    'admission-admit-card-templates',
    'admission-admit-card-download',
    'admit-card-templates',
    'admit-card-templets',
    'exam-admit-cards',
    'exam-admit-card-download',
    'teacher-id-card-templates',
    'teacher-id-card-download',
    'officer-id-card-templates',
    'officer-id-card-download',
    'officer-id-card',
    'club-member-card-templates',
    'club-member-card-download',
    'tc-templates',
    'testimonial-templates',
    'certificate-templates',
    'payment-receipt-templates',
    'poster-templates',
    'posters',
    'tc',
    'testimonials',
    'certificates',
    'payment-receipt',
];

async function verifyStaffAccess(request: any, context: any, action: string = 'view') {
    return verifyStaffModuleAccess(request, context, TEMPLATE_MODULES, action);
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const categoryOrTask = searchParams.get('category') || searchParams.get('task') || 'student_id_card';
        const recordIdParam = searchParams.get('id');
        const task = resolveTaskConfig(categoryOrTask) || ALL_TASKS[0];
        if (!task.websiteTable) {
            return NextResponse.json({ success: false, error: `Template category "${task.category}" is a platform developer module.` }, { status: 400 });
        }

        const cached = await fetchTemplatesCache(website.id, `tpl:${task.category}:${recordIdParam || 'all'}`, async () => {
        if (recordIdParam && Number(recordIdParam) > 0) {
            const singleRes = await queryDb(
                `SELECT wt.*, '${task.category}' AS category, '${task.key}' AS task_key,
                        st.puck_data AS system_puck_data, st.puck_back_data AS system_puck_back_data,
                        st.html_content AS system_html, st.html_back_content AS system_html_back, st.css_content AS system_css,
                        st.available_merge_tags
                 FROM ${task.websiteTable} wt
                 LEFT JOIN ${task.systemTable} st ON wt.system_template_id = st.id
                 WHERE wt.id = $1 AND wt.website_id = $2
                 LIMIT 1`,
                [Number(recordIdParam), website.id]
            );
            if (!singleRes.rows.length) {
                return { notFound: true };
            }
            const r = singleRes.rows[0];
            return {
                success: true,
                category: task.category,
                task_key: task.key,
                record: {
                    ...r,
                    puck_data: hasValidPuckContent(r.custom_puck_data) ? r.custom_puck_data : r.system_puck_data,
                    puck_back_data: hasValidPuckContent(r.custom_puck_back_data) ? r.custom_puck_back_data : r.system_puck_back_data,
                    dimension_width: r.dimension_width || task.defaultWidth,
                    dimension_height: r.dimension_height || task.defaultHeight,
                    dimension_unit: r.dimension_unit || task.defaultUnit || 'mm',
                },
            };
        }

        const [sysRes, webAllRes] = await Promise.all([
            queryDb(
                `SELECT id, name, slug, '${task.category}' AS category, '${task.key}' AS task_key, description,
                        dimension_width, dimension_height, dimension_unit,
                        puck_data, puck_back_data,
                        fabric_data, fabric_back_data, html_content, html_back_content, css_content,
                        available_merge_tags, is_system_default
                 FROM ${task.systemTable}
                 WHERE is_active = TRUE
                 ORDER BY is_system_default DESC, id ASC`
            ),
            queryDb(
                `SELECT wt.id, wt.website_id, wt.system_template_id, wt.name, wt.description,
                        '${task.category}' AS category, '${task.key}' AS task_key,
                        wt.is_default, wt.is_active,
                        wt.dimension_width, wt.dimension_height, wt.dimension_unit,
                        wt.custom_puck_data, wt.custom_puck_back_data,
                        wt.custom_fabric_data, wt.custom_fabric_back_data,
                        wt.custom_html, wt.custom_html_back, wt.custom_css, wt.custom_variables,
                        st.puck_data AS system_puck_data, st.puck_back_data AS system_puck_back_data,
                        st.fabric_data AS system_fabric_data, st.fabric_back_data AS system_fabric_back_data,
                        st.html_content AS system_html, st.html_back_content AS system_html_back, st.css_content AS system_css,
                        st.dimension_width AS system_width, st.dimension_height AS system_height, st.dimension_unit AS system_unit,
                        st.available_merge_tags,
                        wt.updated_at, wt.created_at
                 FROM ${task.websiteTable} wt
                 LEFT JOIN ${task.systemTable} st ON wt.system_template_id = st.id
                 WHERE wt.website_id = $1
                 ORDER BY wt.is_default DESC, wt.updated_at DESC, wt.id DESC`,
                [website.id]
            ),
        ]);

        const websiteTemplates = (webAllRes.rows || []).map((row: any) => ({
            ...row,
            puck_data: hasValidPuckContent(row.custom_puck_data) ? row.custom_puck_data : row.system_puck_data,
            puck_back_data: hasValidPuckContent(row.custom_puck_back_data) ? row.custom_puck_back_data : row.system_puck_back_data,
            html_content: row.custom_html || row.system_html,
            html_back_content: row.custom_html_back || row.system_html_back,
            css_content: row.custom_css || row.system_css,
            dimension_width: row.dimension_width || row.system_width || task.defaultWidth,
            dimension_height: row.dimension_height || row.system_height || task.defaultHeight,
            dimension_unit: row.dimension_unit || row.system_unit || task.defaultUnit || 'mm',
        }));

        const defaultRow = websiteTemplates.find((w: any) => w.is_default) || websiteTemplates[0] || null;
        let activeTemplate: any = null;
        if (defaultRow) {
            activeTemplate = {
                id: defaultRow.id,
                system_template_id: defaultRow.system_template_id,
                name: defaultRow.name,
                category: defaultRow.category,
                puck_data: defaultRow.puck_data,
                puck_back_data: defaultRow.puck_back_data,
                custom_puck_data: defaultRow.custom_puck_data,
                custom_puck_back_data: defaultRow.custom_puck_back_data,
                fabric_data: defaultRow.custom_fabric_data || defaultRow.system_fabric_data,
                fabric_back_data: defaultRow.custom_fabric_back_data || defaultRow.system_fabric_back_data,
                html_content: defaultRow.html_content,
                html_back_content: defaultRow.html_back_content,
                css_content: defaultRow.css_content,
                custom_variables: defaultRow.custom_variables || {},
                dimension_width: defaultRow.dimension_width,
                dimension_height: defaultRow.dimension_height,
                dimension_unit: defaultRow.dimension_unit,
                available_merge_tags: defaultRow.available_merge_tags || [],
            };
        } else if (sysRes.rows.length > 0) {
            const defaultSys = sysRes.rows[0];
            activeTemplate = {
                system_template_id: defaultSys.id,
                name: defaultSys.name,
                category: defaultSys.category,
                puck_data: defaultSys.puck_data,
                puck_back_data: defaultSys.puck_back_data,
                fabric_data: defaultSys.fabric_data,
                fabric_back_data: defaultSys.fabric_back_data,
                html_content: defaultSys.html_content,
                html_back_content: defaultSys.html_back_content,
                css_content: defaultSys.css_content,
                custom_variables: {},
                dimension_width: defaultSys.dimension_width,
                dimension_height: defaultSys.dimension_height,
                dimension_unit: defaultSys.dimension_unit,
                available_merge_tags: defaultSys.available_merge_tags || [],
            };
        }

        let classAssignments: any[] = [];
        if (task.category === 'student_id_card') {
            try {
                const classRes = await queryDb(
                    `SELECT c.id AS class_id, c.name AS class_name, c.code AS class_code,
                            ct.system_template_id,
                            st.name AS system_template_name,
                            st.dimension_width, st.dimension_height, st.dimension_unit
                     FROM website_classes c
                     LEFT JOIN website_class_student_id_templates ct ON ct.class_id = c.id AND ct.website_id = c.website_id
                     LEFT JOIN system_student_id_templates st ON st.id = ct.system_template_id
                     WHERE c.website_id = $1
                     ORDER BY c.name ASC, c.id ASC`,
                    [website.id]
                );
                classAssignments = classRes.rows;
            } catch (err: any) {
                console.warn('Error fetching class template assignments:', err);
            }
        }

        return {
            success: true,
            category: task.category,
            task_key: task.key,
            system_templates: sysRes.rows,
            website_templates: websiteTemplates,
            active_template: activeTemplate,
            class_assignments: classAssignments,
        };
        }, 120);
        if ((cached as any)?.notFound) {
            return NextResponse.json({ success: false, error: 'Website template not found' }, { status: 404 });
        }
        return NextResponse.json(cached);
    } catch (error: any) {
        console.error('Error in staff templates GET:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, staffSession } = auth;
        const body = await request.json();
        const staffId = auth.staff?.id || staffSession?.staff?.id || staffSession?.staff_id || staffSession?.id || null;

        if (body.action === 'assign_classes' || Array.isArray(body.class_assignments)) {
            const assignments = body.class_assignments || body.assignments || [];
            for (const item of assignments) {
                const classId = item.class_id;
                const sysId = item.system_template_id;
                if (!classId) continue;
                if (sysId && String(sysId) !== 'default' && Number(sysId) > 0) {
                    await queryDb(
                        `INSERT INTO website_class_student_id_templates (website_id, class_id, system_template_id, updated_at)
                         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
                         ON CONFLICT (website_id, class_id)
                         DO UPDATE SET system_template_id = EXCLUDED.system_template_id, updated_at = CURRENT_TIMESTAMP`,
                        [website.id, classId, Number(sysId)]
                    );
                } else {
                    await queryDb(
                        `DELETE FROM website_class_student_id_templates WHERE website_id = $1 AND class_id = $2`,
                        [website.id, classId]
                    );
                }
            }
            await invalidateTemplatesCache(website.id);
            return NextResponse.json({
                success: true,
                message: 'Class-specific student ID card templates updated successfully!',
            });
        }

        if (body.action === 'assign_class' && body.class_id) {
            const classId = body.class_id;
            const sysId = body.system_template_id;
            if (sysId && String(sysId) !== 'default' && Number(sysId) > 0) {
                await queryDb(
                    `INSERT INTO website_class_student_id_templates (website_id, class_id, system_template_id, updated_at)
                     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
                     ON CONFLICT (website_id, class_id)
                     DO UPDATE SET system_template_id = EXCLUDED.system_template_id, updated_at = CURRENT_TIMESTAMP`,
                    [website.id, classId, Number(sysId)]
                );
            } else {
                await queryDb(
                    `DELETE FROM website_class_student_id_templates WHERE website_id = $1 AND class_id = $2`,
                    [website.id, classId]
                );
            }
            await invalidateTemplatesCache(website.id);
            return NextResponse.json({
                success: true,
                message: 'Class template assignment updated successfully!',
            });
        }

        const categoryOrTask = body.category || body.task || 'student_id_card';
        const task = resolveTaskConfig(categoryOrTask) || ALL_TASKS[0];
        if (!task.websiteTable) {
            return NextResponse.json({ success: false, error: `Template category "${task.category}" is a platform developer module.` }, { status: 400 });
        }

        if (body.action === 'extract_template') {
            const devAuth = await hasModulePermission(request, ['templates', 'developer-id'], 'create');
            if (!devAuth.success) {
                return NextResponse.json({
                    success: false,
                    error: 'Only authorized developers can create or customize templates. Staff can select from existing templates.',
                }, { status: 403 });
            }
            const sysId = Number(body.system_template_id);
            if (!sysId) {
                return NextResponse.json({ success: false, error: 'system_template_id is required' }, { status: 400 });
            }
            const extracted = await extractDocumentTemplateForWebsite({
                websiteId: Number(website.id),
                task,
                systemTemplateId: sysId,
                staffId,
                customName: body.name,
                setDefault: Boolean(body.set_default),
            });
            await invalidateTemplatesCache(website.id);
            return NextResponse.json({
                success: true,
                message: `Extracted "${extracted.name}" for your institution!`,
                record: extracted,
            }, { status: 201 });
        }

        if (body.action === 'create_custom') {
            const devAuth = await hasModulePermission(request, ['templates', 'developer-id'], 'create');
            if (!devAuth.success) {
                return NextResponse.json({
                    success: false,
                    error: 'Only authorized developers can create or customize templates. Staff can select from existing templates.',
                }, { status: 403 });
            }
            const rawName = (body.name || `${task.title} Custom`).trim();
            let finalName = rawName;
            const dup = await queryDb(
                `SELECT id FROM ${task.websiteTable} WHERE website_id = $1 AND name = $2 LIMIT 1`,
                [website.id, finalName]
            );
            if (dup.rows.length > 0) {
                finalName = `${rawName} #${Date.now().toString(36).slice(-3)}`;
            }
            const setDefault = Boolean(body.set_default);
            if (setDefault) {
                await queryDb(`UPDATE ${task.websiteTable} SET is_default = FALSE WHERE website_id = $1`, [website.id]);
            }
            const puckFront = body.custom_puck_data || generateStarterDocumentPuckData(task.key, 'front');
            const puckBack = task.supportsBackSide
                ? (body.custom_puck_back_data || generateStarterDocumentPuckData(task.key, 'back'))
                : { root: { props: {} }, content: [], zones: {} };

            const ins = await queryDb(
                `INSERT INTO ${task.websiteTable} (
                    website_id, name, description, is_active, is_default,
                    dimension_width, dimension_height, dimension_unit,
                    custom_puck_data, custom_puck_back_data, created_by_staff_id
                ) VALUES ($1,$2,$3,TRUE,$4,$5,$6,$7,$8,$9,$10)
                RETURNING *`,
                [
                    website.id,
                    finalName,
                    body.description || '',
                    setDefault,
                    Number(body.dimension_width || task.defaultWidth),
                    Number(body.dimension_height || task.defaultHeight),
                    body.dimension_unit || task.defaultUnit || 'mm',
                    JSON.stringify(puckFront),
                    JSON.stringify(puckBack),
                    staffId,
                ]
            );
            await invalidateTemplatesCache(website.id);
            return NextResponse.json({
                success: true,
                message: `Custom template "${finalName}" created!`,
                record: ins.rows[0],
            }, { status: 201 });
        }

        if (body.action === 'set_default' && body.website_template_id) {
            const wId = Number(body.website_template_id);
            await queryDb(`UPDATE ${task.websiteTable} SET is_default = FALSE WHERE website_id = $1`, [website.id]);
            const res = await queryDb(
                `UPDATE ${task.websiteTable} SET is_default = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2 RETURNING *`,
                [wId, website.id]
            );
            if (!res.rows.length) {
                return NextResponse.json({ success: false, error: 'Website template not found' }, { status: 404 });
            }
            await invalidateTemplatesCache(website.id);
            return NextResponse.json({
                success: true,
                message: `"${res.rows[0].name}" activated as institution default!`,
                active_template: res.rows[0],
            });
        }

        const systemTemplateId = body.system_template_id;
        if (!systemTemplateId) {
            return NextResponse.json({ success: false, error: 'System template ID or website template ID is required.' }, { status: 400 });
        }
        const sysRes = await queryDb(`SELECT * FROM ${task.systemTable} WHERE id = $1 LIMIT 1`, [Number(systemTemplateId)]);
        if (sysRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: `System template not found in ${task.systemTable}.` }, { status: 404 });
        }
        const sysTpl = sysRes.rows[0];
        await queryDb(`UPDATE ${task.websiteTable} SET is_default = FALSE WHERE website_id = $1`, [website.id]);
        const puckFront = hasValidPuckContent(sysTpl.puck_data)
            ? sysTpl.puck_data
            : generateStarterDocumentPuckData(task.key, 'front');
        const puckBack = task.supportsBackSide && hasValidPuckContent(sysTpl.puck_back_data)
            ? sysTpl.puck_back_data
            : { root: { props: {} }, content: [], zones: {} };

        const res = await queryDb(
            `INSERT INTO ${task.websiteTable} (
                website_id, system_template_id, name, description, is_active, is_default,
                dimension_width, dimension_height, dimension_unit,
                custom_puck_data, custom_puck_back_data,
                created_by_staff_id
            )
            VALUES ($1, $2, $3, $4, TRUE, TRUE, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (website_id, name)
            DO UPDATE SET
              system_template_id = EXCLUDED.system_template_id,
              is_default = TRUE,
              updated_at = CURRENT_TIMESTAMP
            RETURNING id, website_id, system_template_id, name, is_default`,
            [
                website.id,
                sysTpl.id,
                sysTpl.name,
                sysTpl.description || '',
                sysTpl.dimension_width || task.defaultWidth,
                sysTpl.dimension_height || task.defaultHeight,
                sysTpl.dimension_unit || task.defaultUnit || 'mm',
                JSON.stringify(puckFront),
                JSON.stringify(puckBack),
                staffId,
            ]
        );
        await invalidateTemplatesCache(website.id);
        return NextResponse.json({
            success: true,
            message: `Template "${sysTpl.name}" activated as default ${task.title}!`,
            active_template: res.rows[0],
        });
    } catch (error: any) {
        console.error('Error activating staff template:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const devAuth = await hasModulePermission(request, ['templates', 'developer-id'], 'edit');
        if (!devAuth.success) {
            return NextResponse.json({
                success: false,
                error: 'Only authorized developers can redesign or edit card and certificate templates.',
            }, { status: 403 });
        }
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const templateId = body.id;
        const categoryOrTask = body.category || body.task;
        const task = resolveTaskConfig(categoryOrTask) || ALL_TASKS[0];
        if (!task.websiteTable) {
            return NextResponse.json({ success: false, error: `Template category "${task.category}" is a platform developer module.` }, { status: 400 });
        }

        if (!templateId) {
            return NextResponse.json({ success: false, error: 'Template record ID is required.' }, { status: 400 });
        }

        const customPuckData = body.custom_puck_data !== undefined ? body.custom_puck_data : body.puck_data;
        const customPuckBackData = body.custom_puck_back_data !== undefined ? body.custom_puck_back_data : body.puck_back_data;

        const res = await queryDb(
            `UPDATE ${task.websiteTable}
             SET name = COALESCE($1, name),
                 description = COALESCE($2, description),
                 dimension_width = COALESCE($3, dimension_width),
                 dimension_height = COALESCE($4, dimension_height),
                 dimension_unit = COALESCE($5, dimension_unit),
                 custom_puck_data = COALESCE($6, custom_puck_data),
                 custom_puck_back_data = COALESCE($7, custom_puck_back_data),
                 custom_html = COALESCE($8, custom_html),
                 custom_html_back = COALESCE($9, custom_html_back),
                 custom_css = COALESCE($10, custom_css),
                 custom_fabric_data = COALESCE($11, custom_fabric_data),
                 custom_fabric_back_data = COALESCE($12, custom_fabric_back_data),
                 custom_variables = COALESCE($13, custom_variables),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $14 AND website_id = $15
             RETURNING *`,
            [
                body.name ? String(body.name).trim() : null,
                body.description !== undefined ? body.description : null,
                body.dimension_width !== undefined ? Number(body.dimension_width) : null,
                body.dimension_height !== undefined ? Number(body.dimension_height) : null,
                body.dimension_unit || null,
                customPuckData !== undefined ? JSON.stringify(customPuckData) : null,
                customPuckBackData !== undefined ? JSON.stringify(customPuckBackData) : null,
                body.custom_html ?? null,
                body.custom_html_back ?? null,
                body.custom_css ?? null,
                body.custom_fabric_data ? JSON.stringify(body.custom_fabric_data) : null,
                body.custom_fabric_back_data ? JSON.stringify(body.custom_fabric_back_data) : null,
                body.custom_variables ? JSON.stringify(body.custom_variables) : null,
                Number(templateId),
                website.id,
            ]
        );
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Template not found for this institution.' }, { status: 404 });
        }
        await invalidateTemplatesCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Template customizations saved successfully.',
            record: res.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating staff template:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const devAuth = await hasModulePermission(request, ['templates', 'developer-id'], 'delete');
        if (!devAuth.success) {
            return NextResponse.json({
                success: false,
                error: 'Only authorized developers can delete templates.',
            }, { status: 403 });
        }
        const auth = await verifyStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = Number(searchParams.get('id'));
        const task = resolveTaskConfig(searchParams.get('category') || searchParams.get('task')) || ALL_TASKS[0];
        if (!id) {
            return NextResponse.json({ success: false, error: 'Template ID is required.' }, { status: 400 });
        }
        const res = await queryDb(
            `DELETE FROM ${task.websiteTable} WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, website.id]
        );
        if (!res.rows.length) {
            return NextResponse.json({ success: false, error: 'Template not found.' }, { status: 404 });
        }
        await invalidateTemplatesCache(website.id);
        return NextResponse.json({ success: true, id });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
