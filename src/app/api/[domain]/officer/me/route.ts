import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import {
  getOfficerSession,
  comparePassword,
  hashPassword,
} from 'src/lib/middleware/officer';

export async function GET(request: any) {
  try {
    const session = await getOfficerSession(request);
    if (!session || !session.officer) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active officer session not found.' },
        { status: 401 }
      );
    }
    return NextResponse.json({
      success: true,
      officer: session.officer,
      permissions: session.permissions,
      allowedModules: session.allowedModules,
      payload: {
        officer: session.officer,
        permissions: session.permissions,
        allowedModules: session.allowedModules,
      },
      paylod: {
        officer: session.officer,
        permissions: session.permissions,
        allowedModules: session.allowedModules,
      },
    });
  } catch (error: any) {
    console.error('Error in officer /me route:', error);
    return NextResponse.json(
      { success: false, error: 'Internal Server Error retrieving profile.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    const session = await getOfficerSession(request);
    if (!session || !session.officer) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active officer session required.' },
        { status: 401 }
      );
    }

    const officer = session.officer;
    const websiteId = website?.id || session.website_id || officer.website_id;
    const body = await request.json().catch(() => ({}));
    const {
      phone,
      address,
      permanent_address,
      bio,
      is_two_factor_enabled,
      oldPassword,
      newPassword,
    } = body;

    if (oldPassword || newPassword) {
      if (!oldPassword || !newPassword || String(newPassword).length < 6) {
        return NextResponse.json(
          { success: false, error: 'Current password and a new password (min 6 chars) are required.' },
          { status: 400 }
        );
      }

      const pwRes = await queryDb(
        `SELECT password FROM website_officers WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [officer.id, websiteId]
      );
      if (pwRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Officer record not found.' }, { status: 404 });
      }
      const validPw = await comparePassword(String(oldPassword), pwRes.rows[0].password);
      if (!validPw) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 400 });
      }
      const nextHash = await hashPassword(String(newPassword));
      await queryDb(
        `UPDATE website_officers SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
        [nextHash, officer.id, websiteId]
      );
      return NextResponse.json({ success: true, message: 'Password updated successfully.' });
    }

    const updRes = await queryDb(
      `UPDATE website_officers
       SET phone = COALESCE($1, phone),
           address = COALESCE($2, address),
           permanent_address = COALESCE($3, permanent_address),
           bio = COALESCE($4, bio),
           is_two_factor_enabled = COALESCE($5, is_two_factor_enabled),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND website_id = $7
       RETURNING id, name, email, phone, department, designation, address, permanent_address, bio, is_two_factor_enabled`,
      [
        phone !== undefined ? String(phone).trim() : null,
        address !== undefined ? String(address).trim() : null,
        permanent_address !== undefined ? String(permanent_address).trim() : null,
        bio !== undefined ? String(bio).trim() : null,
        is_two_factor_enabled !== undefined ? Boolean(is_two_factor_enabled) : null,
        officer.id,
        websiteId,
      ]
    );

    if (updRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Officer record not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Officer profile updated successfully.',
      officer: updRes.rows[0],
    });
  } catch (error: any) {
    console.error('Error in officer PUT /me route:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update officer profile.' },
      { status: 500 }
    );
  }
}

export { PUT as PATCH };
