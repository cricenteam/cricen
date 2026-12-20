import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { ALL_TASKS, resolveTaskConfig } from 'src/lib/templates/templateTables';
async function findTemplateRecord(id: any, optionalCategoryOrTask: any) {
    const numericId = Number(id);
    if (isNaN(numericId))
        return null;
    if (optionalCategoryOrTask) {
        const specificTask = resolveTaskConfig(optionalCategoryOrTask);
        if (specificTask) {
            const res = await queryDb(`SELECT id, name, slug, '${specificTask.category}' AS category, '${specificTask.key}' AS task_key,
                description, dimension_width, dimension_height, dimension_unit,
                puck_data, puck_back_data,
                fabric_data, fabric_back_data, html_content, html_back_content, css_content,
                available_merge_tags, is_active, is_system_default, created_at, updated_at
         FROM ${specificTask.systemTable}
         WHERE id = $1 LIMIT 1`, [numericId]);
            if (res.rows.length > 0) {
                return { task: specificTask, record: res.rows[0] };
            }
        }
    }
    for (const t of ALL_TASKS) {
        const res = await queryDb(`SELECT id, name, slug, '${t.category}' AS category, '${t.key}' AS task_key,
              description, dimension_width, dimension_height, dimension_unit,
              puck_data, puck_back_data,
              fabric_data, fabric_back_data, html_content, html_back_content, css_content,
              available_merge_tags, is_active, is_system_default, created_at, updated_at
       FROM ${t.systemTable}
       WHERE id = $1 LIMIT 1`, [numericId]);
        if (res.rows.length > 0) {
            return { task: t, record: res.rows[0] };
        }
    }
    return null;
}
export async function GET(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const params = await context.params;
        const id = params?.id;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Template ID is required' }, { status: 400 });
        }
        const { searchParams } = new URL(request.url);
        const categoryOrTask = searchParams.get('category') || searchParams.get('task');
        const found = await findTemplateRecord(id, categoryOrTask);
        if (!found) {
            return NextResponse.json({ success: false, error: 'Template not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, record: found.record, task: found.task });
    }
    catch (error: any) {
        console.error('Error fetching template detail:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: 403 });
        }
        const params = await context.params;
        const id = params?.id;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Template ID is required' }, { status: 400 });
        }
        const { searchParams } = new URL(request.url);
        const categoryOrTask = searchParams.get('category') || searchParams.get('task');
        const found = await findTemplateRecord(id, categoryOrTask);
        if (!found) {
            return NextResponse.json({ success: false, error: 'Template not found' }, { status: 404 });
        }
        const { task, record: current } = found;
        const body = await request.json();
        const name = body.name !== undefined ? (body.name || '').trim() : current.name;
        const description = body.description !== undefined ? body.description : current.description;
        const dimensionWidth = body.dimension_width !== undefined ? Number(body.dimension_width) : current.dimension_width;
        const dimensionHeight = body.dimension_height !== undefined ? Number(body.dimension_height) : current.dimension_height;
        const dimensionUnit = body.dimension_unit !== undefined ? body.dimension_unit : current.dimension_unit;
        const fabricData = body.fabric_data !== undefined ? body.fabric_data : current.fabric_data;
        const fabricBackData = body.fabric_back_data !== undefined ? body.fabric_back_data : current.fabric_back_data;
        const puckData = body.puck_data !== undefined ? body.puck_data : current.puck_data;
        const puckBackData = body.puck_back_data !== undefined ? body.puck_back_data : current.puck_back_data;
        const htmlContent = body.html_content !== undefined ? body.html_content : current.html_content;
        const htmlBackContent = body.html_back_content !== undefined ? body.html_back_content : current.html_back_content;
        const cssContent = body.css_content !== undefined ? body.css_content : current.css_content;
        const availableMergeTags = body.available_merge_tags !== undefined ? body.available_merge_tags : current.available_merge_tags;
        const isActive = body.is_active !== undefined ? Boolean(body.is_active) : current.is_active;
        const res = await queryDb(`UPDATE ${task.systemTable}
       SET name = $1, description = $2,
           dimension_width = $3, dimension_height = $4, dimension_unit = $5,
           puck_data = $6, puck_back_data = $7,
           fabric_data = $8, fabric_back_data = $9, html_content = $10, html_back_content = $11,
           css_content = $12, available_merge_tags = $13, is_active = $14, updated_at = CURRENT_TIMESTAMP
       WHERE id = $15
       RETURNING id, name, slug, '${task.category}' AS category, '${task.key}' AS task_key,
                 dimension_width, dimension_height, dimension_unit, puck_data, puck_back_data, is_active, updated_at`, [
            name,
            description,
            dimensionWidth,
            dimensionHeight,
            dimensionUnit,
            JSON.stringify(puckData || {}),
            JSON.stringify(puckBackData || {}),
            JSON.stringify(fabricData),
            JSON.stringify(fabricBackData),
            htmlContent,
            htmlBackContent,
            cssContent,
            JSON.stringify(availableMergeTags),
            isActive,
            Number(id),
        ]);
        return NextResponse.json({
            success: true,
            message: 'Template updated successfully.',
            record: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating template:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: 403 });
        }
        const params = await context.params;
        const id = params?.id;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Template ID is required' }, { status: 400 });
        }
        const { searchParams } = new URL(request.url);
        const categoryOrTask = searchParams.get('category') || searchParams.get('task');
        const found = await findTemplateRecord(id, categoryOrTask);
        if (!found) {
            return NextResponse.json({ success: false, error: 'Template not found or already deleted' }, { status: 404 });
        }
        const { task } = found;
        const res = await queryDb(`DELETE FROM ${task.systemTable} WHERE id = $1 RETURNING id, name, slug`, [Number(id)]);
        return NextResponse.json({
            success: true,
            message: 'Template deleted successfully',
            deleted: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error deleting template:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: 403 });
        }
        const params = await context.params;
        const id = params?.id;
        const { searchParams } = new URL(request.url);
        const categoryOrTask = searchParams.get('category') || searchParams.get('task');
        const found = await findTemplateRecord(id, categoryOrTask);
        if (!found) {
            return NextResponse.json({ success: false, error: 'Source template not found' }, { status: 404 });
        }
        const { task, record: src } = found;
        const cloneSlug = `${src.slug}-copy-${Math.floor(1000 + Math.random() * 9000)}`;
        const cloneName = `${src.name} (Copy)`;
        const res = await queryDb(`INSERT INTO ${task.systemTable}
       (name, slug, description, dimension_width, dimension_height, dimension_unit,
        puck_data, puck_back_data, fabric_data, fabric_back_data, html_content, css_content, available_merge_tags, is_active, is_system_default, created_by_developer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, FALSE, $14)
       RETURNING id, name, slug, '${task.category}' AS category, '${task.key}' AS task_key,
                 dimension_width, dimension_height, dimension_unit, is_active`, [
            cloneName,
            cloneSlug,
            src.description,
            src.dimension_width,
            src.dimension_height,
            src.dimension_unit,
            JSON.stringify(src.puck_data || {}),
            JSON.stringify(src.puck_back_data || {}),
            JSON.stringify(src.fabric_data || {}),
            JSON.stringify(src.fabric_back_data || {}),
            src.html_content || '',
            src.css_content || '',
            JSON.stringify(src.available_merge_tags || []),
            auth.developer?.id || null,
        ]);
        return NextResponse.json({
            success: true,
            message: 'Template duplicated successfully in dedicated table',
            record: res.rows[0],
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Error duplicating template:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
