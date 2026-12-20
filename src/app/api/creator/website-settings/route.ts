import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession, invalidateWebsiteCache } from 'src/lib/middleware/creator';
import { normalizeWebsiteFont } from 'src/lib/themes/fonts';
import { ensureWebsiteCustomThemeExtracted } from 'src/lib/themes/themeService';
import { normalizeLocale } from 'src/lib/i18n/dictionaries';
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const websiteIdParam = searchParams.get('websiteId') || searchParams.get('id');
        if (!websiteIdParam) {
            return NextResponse.json({ success: false, error: 'websiteId query parameter is required' }, { status: 400 });
        }
        const websiteId = Number(websiteIdParam);
        const ownerCheck = await queryDb('SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1', [websiteId, sessionCreator.id]);
        if (ownerCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Website not owned by creator' }, { status: 403 });
        }
        const res = await queryDb(`SELECT w.*, 
              w.id AS website_id,
              w.name AS website_name, 
              w.name AS site_title,
              ('Excellence in ' || COALESCE(w.institution_type, 'Education')) AS tagline,
              ('Excellence in ' || COALESCE(w.institution_type, 'Education')) AS motto,
              '' AS mission,
              '' AS vision,
              '' AS history,
              '' AS map_url,
              COALESCE(w.facebook_url, '') AS facebook_url,
              COALESCE(w.twitter_url, '') AS twitter_url,
              COALESCE(w.instagram_url, '') AS instagram_url,
              COALESCE(w.youtube_url, '') AS youtube_url,
              COALESCE(w.linkedin_url, '') AS linkedin_url,
              (CASE WHEN w.status = 'active' AND w.is_maintenance_mode = false THEN true ELSE false END) AS is_published
       FROM websites w
       WHERE w.id = $1
       LIMIT 1`, [websiteId]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, settings: res.rows[0] });
    }
    catch (error: any) {
        console.error('Website Settings GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator session required' }, { status: 401 });
        }
        const body = await request.json();
        const websiteId = Number(body.websiteId || body.website_id || body.id);
        if (!websiteId) {
            return NextResponse.json({ success: false, error: 'websiteId is required' }, { status: 400 });
        }
        const ownerCheck = await queryDb('SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1', [websiteId, sessionCreator.id]);
        if (ownerCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Website not owned by creator' }, { status: 403 });
        }
        const websiteUpdates: any[] = [];
        const websiteValues: any[] = [];
        let wIdx = 1;
        if (body.site_title || body.name || body.website_name) {
            websiteUpdates.push(`name = $${wIdx++}`);
            websiteValues.push((body.site_title || body.name || body.website_name).trim());
        }
        if (body.primary_color) {
            websiteUpdates.push(`primary_color = $${wIdx++}`);
            websiteValues.push(body.primary_color);
        }
        if (body.secondary_color) {
            websiteUpdates.push(`secondary_color = $${wIdx++}`);
            websiteValues.push(body.secondary_color);
        }
        if (body.theme_id !== undefined) {
            websiteUpdates.push(`theme_id = $${wIdx++}`);
            websiteValues.push(body.theme_id ? Number(body.theme_id) : null);
        }
        if (body.default_language !== undefined) {
            websiteUpdates.push(`default_language = $${wIdx++}`);
            websiteValues.push(normalizeLocale(body.default_language));
        }
        if (body.font_family !== undefined || body.fontFamily !== undefined) {
            websiteUpdates.push(`font_family = $${wIdx++}`);
            websiteValues.push(normalizeWebsiteFont(body.font_family ?? body.fontFamily, 'Inter'));
        }
        if (body.heading_font !== undefined || body.headingFont !== undefined) {
            websiteUpdates.push(`heading_font = $${wIdx++}`);
            websiteValues.push(normalizeWebsiteFont(body.heading_font ?? body.headingFont, 'Inter'));
        }
        if (body.is_published !== undefined) {
            websiteUpdates.push(`status = $${wIdx++}`);
            websiteValues.push(body.is_published ? 'active' : 'suspended');
        }
        const contactPhone = body.contact_phone !== undefined ? body.contact_phone : body.contactPhone;
        if (contactPhone !== undefined) {
            websiteUpdates.push(`contact_phone = $${wIdx++}`);
            websiteValues.push(contactPhone || null);
        }
        const contactEmail = body.contact_email !== undefined ? body.contact_email : body.contactEmail;
        if (contactEmail !== undefined) {
            websiteUpdates.push(`contact_email = $${wIdx++}`);
            websiteValues.push(contactEmail || null);
        }
        if (body.address !== undefined) {
            websiteUpdates.push(`address = $${wIdx++}`);
            websiteValues.push(body.address || null);
        }
        if (body.institution_type !== undefined || body.institutionType !== undefined) {
            websiteUpdates.push(`institution_type = $${wIdx++}`);
            websiteValues.push(body.institution_type || body.institutionType || null);
        }
        if (body.eiin_number !== undefined || body.eiinNumber !== undefined) {
            websiteUpdates.push(`eiin_number = $${wIdx++}`);
            websiteValues.push(body.eiin_number || body.eiinNumber || null);
        }
        if (body.facebook_url !== undefined || body.facebookUrl !== undefined) {
            const fbVal = body.facebook_url !== undefined ? body.facebook_url : body.facebookUrl;
            websiteUpdates.push(`facebook_url = $${wIdx++}`);
            websiteValues.push(fbVal ? String(fbVal).trim() : null);
        }
        if (body.twitter_url !== undefined || body.twitterUrl !== undefined) {
            const twVal = body.twitter_url !== undefined ? body.twitter_url : body.twitterUrl;
            websiteUpdates.push(`twitter_url = $${wIdx++}`);
            websiteValues.push(twVal ? String(twVal).trim() : null);
        }
        if (body.instagram_url !== undefined || body.instagramUrl !== undefined) {
            const igVal = body.instagram_url !== undefined ? body.instagram_url : body.instagramUrl;
            websiteUpdates.push(`instagram_url = $${wIdx++}`);
            websiteValues.push(igVal ? String(igVal).trim() : null);
        }
        if (body.youtube_url !== undefined || body.youtubeUrl !== undefined) {
            const ytVal = body.youtube_url !== undefined ? body.youtube_url : body.youtubeUrl;
            websiteUpdates.push(`youtube_url = $${wIdx++}`);
            websiteValues.push(ytVal ? String(ytVal).trim() : null);
        }
        if (body.linkedin_url !== undefined || body.linkedinUrl !== undefined) {
            const liVal = body.linkedin_url !== undefined ? body.linkedin_url : body.linkedinUrl;
            websiteUpdates.push(`linkedin_url = $${wIdx++}`);
            websiteValues.push(liVal ? String(liVal).trim() : null);
        }
        if (websiteUpdates.length > 0) {
            websiteValues.push(websiteId);
            await queryDb(`UPDATE websites SET ${websiteUpdates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${wIdx}`, websiteValues).catch((err: any) => console.warn('Websites update notice:', err.message));
        }
        const refreshed = await queryDb(`SELECT w.*, 
              w.id AS website_id,
              w.name AS website_name, 
              w.name AS site_title,
              ('Excellence in ' || COALESCE(w.institution_type, 'Education')) AS tagline,
              ('Excellence in ' || COALESCE(w.institution_type, 'Education')) AS motto,
              '' AS mission,
              '' AS vision,
              '' AS history,
              '' AS map_url,
              COALESCE(w.facebook_url, '') AS facebook_url,
              COALESCE(w.twitter_url, '') AS twitter_url,
              COALESCE(w.instagram_url, '') AS instagram_url,
              COALESCE(w.youtube_url, '') AS youtube_url,
              COALESCE(w.linkedin_url, '') AS linkedin_url,
              (CASE WHEN w.status = 'active' AND w.is_maintenance_mode = false THEN true ELSE false END) AS is_published
       FROM websites w
       WHERE w.id = $1
       LIMIT 1`, [websiteId]);
        await invalidateWebsiteCache(websiteId);
        return NextResponse.json({
            success: true,
            settings: refreshed.rows[0] || {},
            message: 'Website settings updated successfully',
        });
    }
    catch (error: any) {
        console.error('Website Settings POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
