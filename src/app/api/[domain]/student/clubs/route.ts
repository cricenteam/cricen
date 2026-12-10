import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyStaffAllowed } from 'src/lib/notifications/service';
import { invalidateClubsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const hasAllowance = (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'));
    if (!hasAllowance) {
      return NextResponse.json({ success: false, error: 'Clubs module is not enabled.' }, { status: 403 });
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const studentId = session.id;
    const { searchParams } = new URL(request.url);
    const chatClubId = searchParams.get('chat_club_id');

    const clubsRes = await queryDb(
      `SELECT c.*,
              t.name AS moderator_name,
              m.role AS my_role,
              m.status AS my_membership_status,
              m.can_access_chat AS my_can_access_chat,
              m.joined_date AS my_joined_date,
              (SELECT COUNT(*)::int FROM website_student_club_members scm WHERE scm.club_id = c.id AND scm.status = 'active') AS total_members
       FROM website_clubs c
       LEFT JOIN website_teachers t ON t.id = c.moderator_teacher_id
       LEFT JOIN website_student_club_members m ON m.club_id = c.id AND m.student_id = $1
       WHERE c.website_id = $2 AND c.is_active = TRUE
       ORDER BY c.name ASC`,
      [studentId, website.id]
    );
    const clubs = clubsRes.rows;
    const myClubs = clubs.filter((c: any) => c.my_membership_status === 'active');
    const myClubIds = myClubs.map((c: any) => Number(c.id));

    let notices: any[] = [];
    let news: any[] = [];
    let chatMessages: any[] = [];

    if (myClubIds.length > 0) {
      const [noticesRes, newsRes] = await Promise.all([
        queryDb(
          `SELECT cn.*, c.name AS club_name
           FROM website_club_notices cn
           JOIN website_clubs c ON c.id = cn.club_id
           WHERE cn.website_id = $1 AND cn.club_id = ANY($2::bigint[]) AND cn.is_active = TRUE
           ORDER BY cn.published_date DESC, cn.id DESC LIMIT 30`,
          [website.id, myClubIds]
        ),
        queryDb(
          `SELECT cn.*, c.name AS club_name
           FROM website_club_news cn
           JOIN website_clubs c ON c.id = cn.club_id
           WHERE cn.website_id = $1 AND cn.club_id = ANY($2::bigint[]) AND cn.is_published = TRUE
           ORDER BY cn.published_date DESC, cn.id DESC LIMIT 30`,
          [website.id, myClubIds]
        ),
      ]);
      notices = noticesRes.rows;
      news = newsRes.rows;
    }

    if (chatClubId) {
      const parsedChatClubId = Number(chatClubId);
      const targetClub = myClubs.find((c: any) => Number(c.id) === parsedChatClubId);
      if (targetClub && targetClub.my_can_access_chat) {
        const msgsRes = await queryDb(
          `SELECT id, club_id, chat_id, sender_type, sender_id, sender_name, sender_photo, message, attachment_url, created_at
           FROM website_club_chat_messages
           WHERE website_id = $1 AND club_id = $2
           ORDER BY created_at ASC LIMIT 120`,
          [website.id, parsedChatClubId]
        );
        chatMessages = msgsRes.rows;
      }
    }

    const payload = {
      clubs,
      myClubs,
      isClubMember: myClubs.length > 0,
      notices,
      news,
      chatMessages,
    };

    return NextResponse.json({
      success: true,
      ...payload,
      payload,
    });
  } catch (error: any) {
    console.error('Error fetching student clubs:', error);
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
    const { club_id, action = 'join', message } = body;
    const parsedClubId = parseInt(club_id, 10);
    if (!parsedClubId || isNaN(parsedClubId)) {
      return NextResponse.json({ success: false, error: 'Valid Club ID is required.' }, { status: 400 });
    }

    if (action === 'send_message') {
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) {
        return NextResponse.json({ success: false, error: 'Message cannot be empty.' }, { status: 400 });
      }
      const memberCheck = await queryDb(
        `SELECT scm.can_access_chat, ch.id AS chat_id, ch.is_active AS chat_active
         FROM website_student_club_members scm
         LEFT JOIN website_club_chats ch ON ch.club_id = scm.club_id AND ch.website_id = scm.website_id
         WHERE scm.website_id = $1 AND scm.club_id = $2 AND scm.student_id = $3 AND scm.status = 'active'
         LIMIT 1`,
        [website.id, parsedClubId, session.id]
      );
      if (memberCheck.rows.length === 0 || !memberCheck.rows[0].can_access_chat) {
        return NextResponse.json({ success: false, error: 'Chat access not enabled for your membership.' }, { status: 403 });
      }
      if (!memberCheck.rows[0].chat_id || memberCheck.rows[0].chat_active === false) {
        return NextResponse.json({ success: false, error: 'Club chat room is currently inactive.' }, { status: 403 });
      }

      const ins = await queryDb(
        `INSERT INTO website_club_chat_messages (
           website_id, club_id, chat_id, sender_type, sender_id, sender_name, sender_photo, message
         ) VALUES ($1, $2, $3, 'student', $4, $5, $6, $7)
         RETURNING *`,
        [
          website.id,
          parsedClubId,
          memberCheck.rows[0].chat_id,
          session.id,
          session.name || 'Student',
          session.photo_url || session.photoUrl || null,
          cleanMessage,
        ]
      );
      await invalidateClubsCache(website.id);
      return NextResponse.json({ success: true, message: 'Message sent.', chat_message: ins.rows[0] });
    }

    const clubCheck = await queryDb(
      `SELECT id, name FROM website_clubs WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
      [parsedClubId, website.id]
    );
    if (clubCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Club not found or inactive in this institution.' }, { status: 404 });
    }

    const memberRes = await queryDb(
      `INSERT INTO website_student_club_members (
         website_id, club_id, student_id, role, status, joined_date
       ) VALUES ($1, $2, $3, 'member', 'active', CURRENT_DATE)
       ON CONFLICT (website_id, club_id, student_id) DO UPDATE
       SET status = 'active', updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [website.id, parsedClubId, session.id]
    );

    await notifyStaffAllowed({
      websiteId: website.id,
      moduleSlugs: ['club-members', 'clubs'],
      type: 'club_application',
      title: 'New Club Member Joined',
      message: `${session.name || 'Student'} joined ${clubCheck.rows[0].name}.`,
      link: '/staff-panel/club-members',
      referenceType: 'club_member',
      referenceId: memberRes.rows[0]?.id,
    });

    await invalidateClubsCache(website.id);
    return NextResponse.json({
      success: true,
      message: `Joined ${clubCheck.rows[0].name} successfully!`,
      membership: memberRes.rows[0],
    });
  } catch (error: any) {
    console.error('Error in student clubs POST:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const clubId = parseInt(searchParams.get('club_id') || '', 10);
    if (!clubId || isNaN(clubId)) {
      return NextResponse.json({ success: false, error: 'Valid Club ID is required.' }, { status: 400 });
    }

    await queryDb(
      `UPDATE website_student_club_members
       SET status = 'inactive', updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1 AND club_id = $2 AND student_id = $3`,
      [website.id, clubId, session.id]
    );

    await invalidateClubsCache(website.id);
    return NextResponse.json({ success: true, message: 'You have left the club.' });
  } catch (error: any) {
    console.error('Error leaving club:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
