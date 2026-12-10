import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { invalidateClubsCache } from 'src/lib/redis/redisClient';

const MODERATOR_ROLES = `('moderator', 'president', 'vice_president', 'general_secretary', 'secretary', 'treasurer', 'executive', 'lead')`;

function slugify(text: any) {
  return (
    String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `post-${Date.now()}`
  );
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const clubsRes = await queryDb(
      `SELECT c.id, c.name, COALESCE(c.slug, '') AS slug, c.description, c.category,
              m.role AS moderator_designation, m.joined_date
       FROM website_clubs c
       JOIN website_student_club_members m ON m.club_id = c.id AND m.student_id = $1
       WHERE c.website_id = $2
         AND c.is_active = TRUE
         AND m.status = 'active'
         AND LOWER(m.role) IN ${MODERATOR_ROLES}
       ORDER BY c.name ASC`,
      [session.id, website.id]
    );

    const isClubModerator = clubsRes.rows.length > 0;
    const clubs: any[] = [];
    for (const club of clubsRes.rows) {
      const [newsRes, noticesRes] = await Promise.all([
        queryDb(
          `SELECT id, title, slug, summary, content, image_url, published_date, is_published, created_at
           FROM website_club_news WHERE club_id = $1 AND website_id = $2 ORDER BY created_at DESC LIMIT 30`,
          [club.id, website.id]
        ),
        queryDb(
          `SELECT id, title, slug, description, attachment_url, published_date, is_active, created_at
           FROM website_club_notices WHERE club_id = $1 AND website_id = $2 ORDER BY created_at DESC LIMIT 30`,
          [club.id, website.id]
        ),
      ]);
      clubs.push({ ...club, news: newsRes.rows, notices: noticesRes.rows });
    }

    const payload = { isClubModerator, clubs };
    return NextResponse.json({
      success: true,
      isClubModerator,
      clubs,
      payload,
    });
  } catch (error: any) {
    console.error('Error in student clubs moderator API:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { action = 'manage_news', club_id, news_id, notice_id, title, summary, content, image, image_url } = body;
    const parsedClubId = parseInt(club_id, 10);
    if (!parsedClubId || isNaN(parsedClubId)) {
      return NextResponse.json({ success: false, error: 'Valid Club ID is required.' }, { status: 400 });
    }

    const modCheck = await queryDb(
      `SELECT m.id, m.role
       FROM website_student_club_members m
       JOIN website_clubs c ON c.id = m.club_id
       WHERE m.club_id = $1 AND m.student_id = $2 AND c.website_id = $3
         AND m.status = 'active'
         AND LOWER(m.role) IN ${MODERATOR_ROLES}
       LIMIT 1`,
      [parsedClubId, session.id, website.id]
    );
    if (modCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Moderator privileges required.' }, { status: 403 });
    }

    if (action === 'delete_news') {
      const parsedNewsId = parseInt(news_id, 10);
      if (!parsedNewsId) return NextResponse.json({ success: false, error: 'Valid news ID required.' }, { status: 400 });
      await queryDb(`DELETE FROM website_club_news WHERE id = $1 AND club_id = $2 AND website_id = $3`, [
        parsedNewsId,
        parsedClubId,
        website.id,
      ]);
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Club news post deleted successfully.' });
    }

    if (action === 'delete_notice') {
      const parsedNoticeId = parseInt(notice_id, 10);
      if (!parsedNoticeId) return NextResponse.json({ success: false, error: 'Valid notice ID required.' }, { status: 400 });
      await queryDb(`DELETE FROM website_club_notices WHERE id = $1 AND club_id = $2 AND website_id = $3`, [
        parsedNoticeId,
        parsedClubId,
        website.id,
      ]);
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Club notice deleted successfully.' });
    }

    if (action === 'manage_notice') {
      if (!title?.trim()) return NextResponse.json({ success: false, error: 'Notice title is required.' }, { status: 400 });
      if (notice_id) {
        const upd = await queryDb(
          `UPDATE website_club_notices
           SET title = $1, description = $2, updated_at = CURRENT_TIMESTAMP
           WHERE id = $3 AND club_id = $4 AND website_id = $5
           RETURNING *`,
          [title.trim(), content || body.description || '', parseInt(notice_id, 10), parsedClubId, website.id]
        );
        await invalidateClubsCache(website.id);
        return NextResponse.json({ success: true, message: 'Notice updated.', notice: upd.rows[0] });
      }
      const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;
      const ins = await queryDb(
        `INSERT INTO website_club_notices (website_id, club_id, title, slug, description, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING *`,
        [website.id, parsedClubId, title.trim(), slug, content || body.description || '']
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Notice published.', notice: ins.rows[0] });
    }

    if (!title?.trim() || !content) {
      return NextResponse.json({ success: false, error: 'Title and content are required.' }, { status: 400 });
    }

    const finalImageUrl = image_url?.trim() || (typeof image === 'string' && /^https?:\/\//i.test(image) ? image.trim() : null);

    if (news_id) {
      const parsedNewsId = parseInt(news_id, 10);
      const updateRes = await queryDb(
        `UPDATE website_club_news
         SET title = $1, summary = COALESCE($2, summary), content = $3, image_url = COALESCE($4, image_url), updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND club_id = $6 AND website_id = $7
         RETURNING *`,
        [title.trim(), summary || null, content.trim(), finalImageUrl, parsedNewsId, parsedClubId, website.id]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Club news article updated successfully!',
        article: updateRes.rows[0],
      });
    }

    const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;
    const insertRes = await queryDb(
      `INSERT INTO website_club_news (
         website_id, club_id, title, slug, summary, content, image_url, is_published
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
       RETURNING *`,
      [website.id, parsedClubId, title.trim(), slug, summary || null, content.trim(), finalImageUrl]
    );

    await invalidateClubsCache(website.id);
    return NextResponse.json({
      success: true,
      message: 'Club news article published successfully!',
      article: insertRes.rows[0],
    });
  } catch (error: any) {
    console.error('Error saving club post by student moderator:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
