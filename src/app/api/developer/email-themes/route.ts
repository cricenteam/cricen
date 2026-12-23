import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
  ensureStarterCommunicationThemes,
  invalidateCommunicationThemesCache,
} from 'src/lib/communications/themeRenderer';

export const dynamic = 'force-dynamic';

const EmailThemeSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, 'Theme name must be at least 2 characters').max(150),
  slug: z.string().trim().max(150).optional(),
  audience_scope: z.enum(['all', 'creators', 'subscribers', 'developers', 'leads', 'institutions']).default('all'),
  category: z.string().trim().min(2).max(80).default('general'),
  description: z.string().trim().max(1000).optional().nullable(),
  html_template: z.string().trim().min(20, 'HTML template must not be empty'),
  text_template: z.string().trim().optional().nullable(),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Invalid hex color').default('#2457E8'),
  accent_color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Invalid hex color').default('#16B9F5'),
  header_logo_position: z.enum(['left', 'center', 'right']).default('left'),
  footer_text: z.string().trim().max(500).optional().nullable(),
  is_default: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
});

function toSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function GET(request: any) {
  try {
    const auth = await hasModulePermission(request, ['email-themes', 'themes', 'emails'], 'view');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
    }
    await ensureStarterCommunicationThemes();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const category = (searchParams.get('category') || '').trim();
    const audienceScope = (searchParams.get('audience_scope') || '').trim();

    const where: string[] = [];
    const params: any[] = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(`(name ILIKE $${params.length} OR slug ILIKE $${params.length} OR description ILIKE $${params.length})`);
    }
    if (category && category !== 'all') {
      params.push(category);
      where.push(`LOWER(category) = LOWER($${params.length})`);
    }
    if (audienceScope && audienceScope !== 'all_filter') {
      params.push(audienceScope);
      where.push(`audience_scope = $${params.length}`);
    }

    const sql = `
      SELECT id, name, slug, audience_scope, category, description, html_template, text_template,
             primary_color, accent_color, header_logo_position, footer_text, thumbnail_url,
             is_default, is_active, created_by_developer_id, created_at, updated_at
      FROM platform_email_themes
      ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY is_default DESC, id DESC
    `;
    const res = await queryDb(sql, params);
    return NextResponse.json({
      success: true,
      themes: res.rows,
      total: res.rows.length,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to load email themes' }, { status: 500 });
  }
}

export async function POST(request: any) {
  try {
    const auth = await hasModulePermission(request, ['email-themes', 'themes', 'emails'], 'create');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
    }
    const body = await request.json().catch(() => ({}));
    const parsed = EmailThemeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const baseSlug = toSlug(d.slug || d.name) || `email-theme-${Date.now()}`;
    const existingSlug = await queryDb(`SELECT id FROM platform_email_themes WHERE slug = $1 LIMIT 1`, [baseSlug]);
    const finalSlug = existingSlug.rows.length > 0 ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    if (d.is_default) {
      await queryDb(`UPDATE platform_email_themes SET is_default = FALSE`);
    }

    const devId = auth.developer?.id ? Number(auth.developer.id) : null;
    const inserted = await queryDb(
      `INSERT INTO platform_email_themes (
         name, slug, audience_scope, category, description, html_template, text_template,
         primary_color, accent_color, header_logo_position, footer_text,
         is_default, is_active, created_by_developer_id, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        d.name,
        finalSlug,
        d.audience_scope,
        d.category,
        d.description || null,
        d.html_template,
        d.text_template || null,
        d.primary_color,
        d.accent_color,
        d.header_logo_position,
        d.footer_text || null,
        d.is_default,
        d.is_active,
        devId,
      ]
    );

    await invalidateCommunicationThemesCache();
    return NextResponse.json({ success: true, theme: inserted.rows[0] }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to create email theme' }, { status: 500 });
  }
}

export async function PUT(request: any) {
  try {
    const auth = await hasModulePermission(request, ['email-themes', 'themes', 'emails'], 'edit');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
    }
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid theme ID is required.' }, { status: 400 });
    }

    if (body.action === 'set_default') {
      await queryDb(`UPDATE platform_email_themes SET is_default = FALSE`);
      const res = await queryDb(
        `UPDATE platform_email_themes
         SET is_default = TRUE, is_active = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Email theme not found.' }, { status: 404 });
      }
      await invalidateCommunicationThemesCache();
      return NextResponse.json({ success: true, theme: res.rows[0] });
    }

    if (body.action === 'toggle_active') {
      const res = await queryDb(
        `UPDATE platform_email_themes
         SET is_active = NOT is_active, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Email theme not found.' }, { status: 404 });
      }
      await invalidateCommunicationThemesCache();
      return NextResponse.json({ success: true, theme: res.rows[0] });
    }

    const parsed = EmailThemeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }
    const d = parsed.data;
    if (d.is_default) {
      await queryDb(`UPDATE platform_email_themes SET is_default = FALSE WHERE id <> $1`, [id]);
    }

    const updated = await queryDb(
      `UPDATE platform_email_themes
       SET name = $1,
           audience_scope = $2,
           category = $3,
           description = $4,
           html_template = $5,
           text_template = $6,
           primary_color = $7,
           accent_color = $8,
           header_logo_position = $9,
           footer_text = $10,
           is_default = $11,
           is_active = $12,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $13
       RETURNING *`,
      [
        d.name,
        d.audience_scope,
        d.category,
        d.description || null,
        d.html_template,
        d.text_template || null,
        d.primary_color,
        d.accent_color,
        d.header_logo_position,
        d.footer_text || null,
        d.is_default,
        d.is_active,
        id,
      ]
    );
    if (updated.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Email theme not found.' }, { status: 404 });
    }
    await invalidateCommunicationThemesCache();
    return NextResponse.json({ success: true, theme: updated.rows[0] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to update email theme' }, { status: 500 });
  }
}

export async function DELETE(request: any) {
  try {
    const auth = await hasModulePermission(request, ['email-themes', 'themes', 'emails'], 'delete');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid theme ID is required.' }, { status: 400 });
    }

    const totalRes = await queryDb(`SELECT COUNT(*)::int AS total FROM platform_email_themes`);
    if (Number(totalRes.rows[0]?.total || 0) <= 1) {
      return NextResponse.json({ success: false, error: 'Cannot delete the last remaining email theme.' }, { status: 400 });
    }

    const targetRes = await queryDb(`SELECT is_default FROM platform_email_themes WHERE id = $1 LIMIT 1`, [id]);
    if (targetRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Email theme not found.' }, { status: 404 });
    }

    await queryDb(`DELETE FROM platform_email_themes WHERE id = $1`, [id]);
    if (targetRes.rows[0]?.is_default) {
      await queryDb(
        `UPDATE platform_email_themes
         SET is_default = TRUE
         WHERE id = (SELECT id FROM platform_email_themes ORDER BY id ASC LIMIT 1)`
      );
    }

    await invalidateCommunicationThemesCache();
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to delete email theme' }, { status: 500 });
  }
}
