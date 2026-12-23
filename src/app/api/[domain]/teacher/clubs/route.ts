import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateClubsCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROLES = new Set(['member', 'executive', 'president', 'vice_president', 'general_secretary', 'secretary', 'treasurer', 'moderator', 'lead']);
const ALLOWED_STATUSES = new Set(['active', 'pending', 'inactive', 'rejected']);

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

async function verifyTeacherModerator(request: any, context: any) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Institution not found.', status: 404 };
  }
  const hasAllowance = (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'));
  if (!hasAllowance) {
    return { error: 'Clubs module is not enabled.', status: 403 };
  }
  const session = await getTeacherSession(request);
  if (!session) {
    return { error: 'Unauthorized: Please sign in.', status: 401 };
  }
  const teaWebsiteId = session.website_id || session.websiteId || session.teacher?.website_id;
  if (teaWebsiteId && String(teaWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
  }
  const teacherId = session.id || session.teacherId || session.teacher?.id;
  const teaRes = await queryDb(
    `SELECT id, name, photo_url, is_active FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
    [teacherId, website.id]
  );
  if (teaRes.rows.length === 0 || !teaRes.rows[0].is_active) {
    return { error: 'Active teacher profile not found.', status: 403 };
  }
  const teacher = teaRes.rows[0];
  const clubsRes = await queryDb(
    `SELECT c.*,
            ch.id AS chat_id, ch.title AS chat_title, ch.is_active AS chat_is_active,
            COALESCE((SELECT COUNT(*) FROM website_student_club_members scm WHERE scm.club_id = c.id AND scm.status = 'active'), 0)::int AS member_count
     FROM website_clubs c
     LEFT JOIN website_club_chats ch ON ch.club_id = c.id
     WHERE c.website_id = $1 AND c.moderator_teacher_id = $2
     ORDER BY c.name ASC`,
    [website.id, teacher.id]
  );
  return { website, teacher, clubs: clubsRes.rows };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyTeacherModerator(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, clubs = [] } = auth;
    if (!teacher) {
      return NextResponse.json({ success: false, error: 'Teacher profile not found.' }, { status: 403 });
    }
    const isClubAdmin = clubs.length > 0;
    const { searchParams } = new URL(request.url);
    const checkOnly = searchParams.get('check') === '1';

    if (checkOnly || !isClubAdmin) {
      return NextResponse.json({
        success: true,
        isClubAdmin,
        clubs,
        payload: { isClubAdmin, clubs },
      });
    }

    const clubId = searchParams.get('club_id') ? Number(searchParams.get('club_id')) : Number(clubs[0].id);
    const ownedClub = clubs.find((c: any) => Number(c.id) === clubId) || clubs[0];
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const [membersRes, newsRes, noticesRes, msgsRes, studentsRes] = await Promise.all([
      queryDb(
        `SELECT scm.*,
                s.registration_no, s.roll_no,
                COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
                COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
                d.name AS department_name, cl.name AS class_name, sec.name AS section_name, ses.name AS session_name
         FROM website_student_club_members scm
         JOIN website_students s ON s.id = scm.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         LEFT JOIN website_departments d ON d.id = s.department_id
         LEFT JOIN website_classes cl ON cl.id = s.class_id
         LEFT JOIN website_sections sec ON sec.id = s.section_id
         LEFT JOIN website_sessions ses ON ses.id = s.session_id
         WHERE scm.website_id = $1 AND scm.club_id = $2
         ORDER BY scm.status ASC, scm.joined_date DESC`,
        [website.id, ownedClub.id]
      ),
      queryDb(
        `SELECT * FROM website_club_news WHERE website_id = $1 AND club_id = $2 ORDER BY published_date DESC, id DESC LIMIT 50`,
        [website.id, ownedClub.id]
      ),
      queryDb(
        `SELECT * FROM website_club_notices WHERE website_id = $1 AND club_id = $2 ORDER BY published_date DESC, id DESC LIMIT 50`,
        [website.id, ownedClub.id]
      ),
      queryDb(
        `SELECT * FROM website_club_chat_messages WHERE website_id = $1 AND club_id = $2 ORDER BY created_at ASC LIMIT 120`,
        [website.id, ownedClub.id]
      ),
      queryDb(
        `SELECT s.id, s.registration_no, s.roll_no,
                COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                d.name AS department_name, cl.name AS class_name, ses.name AS session_name
         FROM website_students s
         LEFT JOIN website_student_info i ON i.student_id = s.id
         LEFT JOIN website_departments d ON d.id = s.department_id
         LEFT JOIN website_classes cl ON cl.id = s.class_id
         LEFT JOIN website_sessions ses ON ses.id = s.session_id
         WHERE s.website_id = $1
           AND COALESCE(i.is_active, TRUE) = TRUE
           AND NOT EXISTS (
             SELECT 1 FROM website_student_exits wse
             WHERE wse.student_id = s.id AND wse.website_id = s.website_id
           )
         ORDER BY name ASC LIMIT 120`,
        [website.id]
      ),
    ]);

    const payload = {
      isClubAdmin: true,
      teacher,
      clubs,
      selectedClub: ownedClub,
      members: membersRes.rows,
      news: newsRes.rows,
      notices: noticesRes.rows,
      messages: msgsRes.rows,
      students: studentsRes.rows,
      academicConfig,
    };

    return NextResponse.json({
      success: true,
      ...payload,
      payload,
    });
  } catch (error: any) {
    console.error('Error fetching teacher clubs:', error);
    return NextResponse.json({ success: false, error: 'Failed to load club workspace.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyTeacherModerator(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, clubs = [] } = auth;
    if (!teacher) {
      return NextResponse.json({ success: false, error: 'Teacher profile not found.' }, { status: 403 });
    }
    const clubIds = new Set(clubs.map((c: any) => Number(c.id)));

    const contentType = request.headers.get('content-type') || '';
    let body: any = {};
    if (contentType.includes('multipart/form-data')) {
      const fd = await request.formData();
      for (const [k, v] of fd.entries()) {
        body[k] = v;
      }
    } else {
      body = await request.json().catch(() => ({}));
    }

    const clubId = Number(body.club_id || clubs[0]?.id);
    if (!clubId || !clubIds.has(clubId)) {
      return NextResponse.json({ success: false, error: 'Forbidden: You are not the moderator of this club.' }, { status: 403 });
    }

    const action = String(body.action || '').trim();

    if (action === 'add_member' || action === 'update_member') {
      const studentId = Number(body.student_id);
      const memberId = Number(body.member_id || body.id);
      const role = String(body.role || 'member').toLowerCase().trim();
      const status = String(body.status || 'active').toLowerCase().trim();
      const canChat = body.can_access_chat !== false && body.can_access_chat !== 'false';
      if (!ALLOWED_ROLES.has(role) || !ALLOWED_STATUSES.has(status)) {
        return NextResponse.json({ success: false, error: 'Invalid role or status.' }, { status: 400 });
      }
      if (memberId) {
        const upd = await queryDb(
          `UPDATE website_student_club_members SET role = $1, status = $2, can_access_chat = $3, updated_at = CURRENT_TIMESTAMP
           WHERE id = $4 AND club_id = $5 AND website_id = $6 RETURNING *`,
          [role, status, canChat, memberId, clubId, website.id]
        );
        await invalidateClubsCache(website.id);
        return NextResponse.json({ success: true, message: 'Member updated.', member: upd.rows[0] });
      }
      if (!studentId) {
        return NextResponse.json({ success: false, error: 'Student is required.' }, { status: 400 });
      }
      const ins = await queryDb(
        `INSERT INTO website_student_club_members (website_id, club_id, student_id, role, status, can_access_chat, joined_date)
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE)
         ON CONFLICT (website_id, club_id, student_id) DO UPDATE
         SET role = EXCLUDED.role, status = EXCLUDED.status, can_access_chat = EXCLUDED.can_access_chat, updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [website.id, clubId, studentId, role, status, canChat]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Member added to club.', member: ins.rows[0] });
    }

    if (action === 'remove_member') {
      const memberId = Number(body.member_id || body.id);
      if (!memberId) return NextResponse.json({ success: false, error: 'Member ID required.' }, { status: 400 });
      await queryDb(`DELETE FROM website_student_club_members WHERE id = $1 AND club_id = $2 AND website_id = $3`, [
        memberId,
        clubId,
        website.id,
      ]);
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Member removed.' });
    }

    if (action === 'save_notice') {
      const title = String(body.title || '').trim();
      const description = body.description || '';
      const noticeId = Number(body.notice_id || body.id);
      if (!title) return NextResponse.json({ success: false, error: 'Notice title required.' }, { status: 400 });
      if (noticeId) {
        const upd = await queryDb(
          `UPDATE website_club_notices SET title = $1, description = $2, attachment_url = COALESCE($3, attachment_url), updated_at = CURRENT_TIMESTAMP
           WHERE id = $4 AND club_id = $5 AND website_id = $6 RETURNING *`,
          [title, description, body.attachment_url?.trim() || null, noticeId, clubId, website.id]
        );
        await invalidateClubsCache(website.id);
        return NextResponse.json({ success: true, message: 'Club notice updated.', notice: upd.rows[0] });
      }
      const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;
      const ins = await queryDb(
        `INSERT INTO website_club_notices (website_id, club_id, title, slug, description, attachment_url, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE) RETURNING *`,
        [website.id, clubId, title, slug, description, body.attachment_url?.trim() || null]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Club notice published.', notice: ins.rows[0] });
    }

    if (action === 'delete_notice') {
      const noticeId = Number(body.notice_id || body.id);
      await queryDb(`DELETE FROM website_club_notices WHERE id = $1 AND club_id = $2 AND website_id = $3`, [
        noticeId,
        clubId,
        website.id,
      ]);
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Notice deleted.' });
    }

    if (action === 'save_news') {
      const title = String(body.title || '').trim();
      const summary = body.summary || '';
      const content = body.content || '';
      const newsId = Number(body.news_id || body.id);
      if (!title || !content) return NextResponse.json({ success: false, error: 'Title and content required.' }, { status: 400 });

      let imageUrl = body.image_url?.trim() || null;
      const imageFile = body.imageFile || body.file;
      if (imageFile && typeof imageFile === 'object' && imageFile.size > 0) {
        const up = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(website.id).images.clubs);
        imageUrl = up.secure_url || up.url;
      }

      if (newsId) {
        const upd = await queryDb(
          `UPDATE website_club_news
           SET title = $1, summary = $2, content = $3, image_url = COALESCE($4, image_url), updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND club_id = $6 AND website_id = $7 RETURNING *`,
          [title, summary, content, imageUrl, newsId, clubId, website.id]
        );
        await invalidateClubsCache(website.id);
        return NextResponse.json({ success: true, message: 'Club news updated.', news: upd.rows[0] });
      }

      const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;
      const ins = await queryDb(
        `INSERT INTO website_club_news (website_id, club_id, title, slug, summary, content, image_url, is_published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE) RETURNING *`,
        [website.id, clubId, title, slug, summary, content, imageUrl]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Club news published.', news: ins.rows[0] });
    }

    if (action === 'delete_news') {
      const newsId = Number(body.news_id || body.id);
      await queryDb(`DELETE FROM website_club_news WHERE id = $1 AND club_id = $2 AND website_id = $3`, [
        newsId,
        clubId,
        website.id,
      ]);
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'News article deleted.' });
    }

    if (action === 'send_message' || action === 'toggle_chat') {
      const clubRow = clubs.find((c: any) => Number(c.id) === clubId);
      if (!clubRow) {
        return NextResponse.json({ success: false, error: 'Club not found.' }, { status: 404 });
      }
      let chatId = clubRow?.chat_id;
      if (!chatId) {
        const ch = await queryDb(
          `INSERT INTO website_club_chats (website_id, club_id, title, is_active, created_by_teacher_id)
           VALUES ($1, $2, $3, TRUE, $4)
           ON CONFLICT (website_id, club_id) DO UPDATE SET is_active = TRUE RETURNING id`,
          [website.id, clubId, `${clubRow.name} Chat Box`, teacher.id]
        );
        chatId = ch.rows[0].id;
        await queryDb(`UPDATE website_clubs SET has_chat_box = TRUE WHERE id = $1`, [clubId]);
      }

      if (action === 'toggle_chat') {
        const nextActive = body.is_active !== undefined ? Boolean(body.is_active) : !clubRow?.chat_is_active;
        await queryDb(`UPDATE website_club_chats SET is_active = $1 WHERE id = $2`, [nextActive, chatId]);
        await invalidateClubsCache(website.id);
        return NextResponse.json({ success: true, is_active: nextActive, message: `Chat ${nextActive ? 'activated' : 'paused'}.` });
      }

      const msgText = String(body.message || '').trim();
      if (!msgText) return NextResponse.json({ success: false, error: 'Message text required.' }, { status: 400 });
      const ins = await queryDb(
        `INSERT INTO website_club_chat_messages (website_id, club_id, chat_id, sender_type, sender_id, sender_name, sender_photo, message)
         VALUES ($1, $2, $3, 'teacher', $4, $5, $6, $7) RETURNING *`,
        [website.id, clubId, chatId, teacher.id, teacher.name || 'Club Moderator', teacher.photo_url || null, msgText]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, chat_message: ins.rows[0] });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in teacher clubs POST:', error);
    return NextResponse.json({ success: false, error: 'Failed to process club operation.' }, { status: 500 });
  }
}
