import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getAdminSession, hasAdminModulePermission, revokeAllAdminSessions } from 'src/lib/middleware/admin';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { hashPassword } from 'src/lib/middleware/creator';
import { invalidatePanelSessionsByTag, invalidateAdminModulesCache } from 'src/lib/redis/redisClient';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { checkAdminQuota } from 'src/lib/database/usageLimiter';
import { generateToken } from 'src/lib/utils/random';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { getClientIp, inspectMalwareAndAttacks } from 'src/lib/security/shield';

export const dynamic = 'force-dynamic';

async function getCallerCapabilities(request: any, context: any) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) return { error: 'Institution portal not found.', status: 404 };

  const [devView, devAdd, devEdit, devDel, adminSession] = await Promise.all([
    hasModulePermission(request, ['manage_admins', 'add_admin'], 'view'),
    hasModulePermission(request, 'add_admin', 'create'),
    hasModulePermission(request, 'manage_admins', 'edit'),
    hasModulePermission(request, 'manage_admins', 'delete'),
    getAdminSession(request),
  ]);

  const isAuthorizedDev = Boolean(devView.success || devAdd.success || devEdit.success);
  if (!isAuthorizedDev) {
    if (!adminSession) {
      return { error: 'Unauthorized: Authentication required.', status: 401 };
    }
    const adminSiteId = adminSession.website_id || adminSession.websiteId || adminSession.admin?.websiteId;
    if (adminSiteId && String(adminSiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    const canView =
      hasAdminModulePermission(adminSession, 'admins', 'view') ||
      hasAdminModulePermission(adminSession, 'admin-management', 'view') ||
      hasAdminModulePermission(adminSession, 'manage_admins', 'view') ||
      hasAdminModulePermission(adminSession, 'system', 'view') ||
      hasAdminModulePermission(adminSession, 'settings', 'view');
    if (!canView) {
      return { error: 'Forbidden: You do not have permission to view admin management.', status: 403 };
    }
  }

  return {
    website,
    adminSession,
    developerCapabilities: {
      isDeveloper: isAuthorizedDev,
      canAddAdmin: Boolean(devAdd.success),
      canManageAdmins: Boolean(devEdit.success),
      canDeleteAdmin: Boolean(devDel.success),
      developerId: devAdd.developer?.id || devEdit.developer?.id || devView.developer?.id || null,
    },
  };
}

export async function GET(request: any, context: any) {
  try {
    const access = await getCallerCapabilities(request, context);
    if ('error' in access) {
      return NextResponse.json({ success: false, error: access.error }, { status: access.status });
    }
    const { website, developerCapabilities } = access;
    const pkgId = website.subscription_package_id || website.package_id || null;

    const [adminsRes, permsRes, sessionsRes, modulesRes, payScalesRes] = await Promise.all([
      queryDb(
        `SELECT ws.id, ws.website_id, ws.name, ws.email, ws.number, ws.phone, ws.address,
                ws.is_active, ws.is_registered, ws.is_two_factor_enabled, ws.is_super_admin,
                ws.grade_id, ws.last_login_at, ws.username, ws.bio, ws.created_at, ws.updated_at,
                gp.name AS grade_name
         FROM website_admins ws
         LEFT JOIN website_admin_pay_scale gp ON gp.id = ws.grade_id
         WHERE ws.website_id = $1
         ORDER BY ws.id DESC`,
        [website.id]
      ),
      queryDb(
        `SELECT wmp.admin_id, cm.slug AS module_slug,
                COALESCE(wmp.control_module_id, wmp.website_module_id) AS website_module_id,
                wmp.can_view, wmp.can_create, wmp.can_edit, wmp.can_delete
         FROM website_modules_permissions wmp
         JOIN website_control_modules cm ON cm.id = COALESCE(wmp.control_module_id, wmp.website_module_id)
         WHERE wmp.website_id = $1`,
        [website.id]
      ),
      queryDb(
        `SELECT admin_id, COUNT(*)::int AS active_sessions
         FROM admin_sessions
         WHERE website_id = $1 AND is_active = TRUE AND expires_at > CURRENT_TIMESTAMP
         GROUP BY admin_id`,
        [website.id]
      ),
      pkgId
        ? queryDb(
            `SELECT cm.id, cm.name, cm.slug, cm.path, cm.category
             FROM package_control_modules pcm
             JOIN website_control_modules cm ON cm.id = pcm.control_module_id
             WHERE pcm.package_id = $1 AND cm.is_active = TRUE
             ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC`,
            [pkgId]
          )
        : queryDb(
            `SELECT id, name, slug, path, category FROM website_control_modules WHERE is_active = TRUE ORDER BY category ASC, display_order ASC, id ASC`
          ),
      queryDb(`SELECT id, name, code FROM website_admin_pay_scale WHERE website_id = $1 ORDER BY id ASC`, [website.id]),
    ]);

    const sessMap: Record<string, number> = {};
    for (const r of sessionsRes.rows) sessMap[String(r.admin_id)] = r.active_sessions;
    const permMap: Record<string, Record<string, any>> = {};
    for (const r of permsRes.rows) {
      if (!permMap[String(r.admin_id)]) permMap[String(r.admin_id)] = {};
      permMap[String(r.admin_id)][r.module_slug] = {
        can_view: Boolean(r.can_view),
        can_create: Boolean(r.can_create),
        can_edit: Boolean(r.can_edit),
        can_delete: Boolean(r.can_delete),
        website_module_id: r.website_module_id,
      };
    }

    return NextResponse.json({
      success: true,
      website: { id: website.id, name: website.name },
      admins: adminsRes.rows.map((a: any) => ({
        ...a,
        permissions: permMap[String(a.id)] || {},
        activeSessions: sessMap[String(a.id)] || 0,
      })),
      modules: modulesRes.rows,
      payScales: payScalesRes.rows,
      developerCapabilities,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to load admin directory.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const devAdd = await hasModulePermission(request, 'add_admin', 'create');
    if (!devAdd.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: Adding new Admin accounts is strictly restricted to an authorized Developer with explicit "add_admin" permission.',
        },
        { status: 403 }
      );
    }

    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const attack = await inspectMalwareAndAttacks(request, body);
    if (attack.isBlocked) return NextResponse.json({ success: false, error: attack.error }, { status: 403 });

    const cleanName = String(body.name || '').trim();
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const cleanNumber = String(body.number || body.phone || '').trim();
    if (!cleanName || !cleanEmail || !cleanNumber) {
      return NextResponse.json({ success: false, error: 'Name, email, and phone number are required.' }, { status: 400 });
    }

    const [emailAvail, phoneAvail] = await Promise.all([
      checkInstitutionEmailAvailability(website.id, cleanEmail),
      checkInstitutionPhoneAvailability(website.id, cleanNumber),
    ]);
    if (!emailAvail.available) return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
    if (!phoneAvail.available) return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });

    await checkAdminQuota(website.id, 1);

    const verificationToken = generateToken(32);
    const verificationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const hasCustomPwd = typeof body.password === 'string' && body.password.trim().length >= 6;
    const hashed = await hashPassword(hasCustomPwd ? body.password.trim() : generateToken(16));
    const isRegistered = Boolean(hasCustomPwd && body.markAsRegistered);
    const usernameCandidate = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') + '_' + Math.floor(Math.random() * 899 + 100);

    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO website_admins (
         website_id, name, email, number, phone, address, password,
         grade_id, bio, username, is_active, is_registered,
         verification_token, verification_token_expires, created_by_developer_id, permissions_updated_by_developer_id
       ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, TRUE, $10, $11, $12, $13, $13)
       RETURNING id, website_id, name, email, number, phone, address, is_active, is_registered, username, created_at`,
      [
        website.id,
        cleanName,
        cleanEmail,
        cleanNumber,
        body.address ? String(body.address).trim() : null,
        hashed,
        body.gradeId ? Number(body.gradeId) : null,
        body.bio ? String(body.bio).trim() : null,
        usernameCandidate,
        isRegistered,
        verificationToken,
        verificationExpires,
        devAdd.developer?.id || null,
      ]
    );
    const newAdmin = ins.rows[0];

    if (body.permissions && typeof body.permissions === 'object') {
      const modRes = await client.query(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
      const modMap = new Map<string, number>();
      for (const m of modRes.rows) {
        modMap.set(String(m.slug), Number(m.id));
        modMap.set(String(m.id), Number(m.id));
      }
      for (const [k, perm] of Object.entries(body.permissions as Record<string, any>)) {
        const modId = modMap.get(String(k));
        if (!modId || !perm) continue;
        const v = Boolean(perm.can_view ?? perm.view);
        const c = Boolean(perm.can_create ?? perm.create);
        const e = Boolean(perm.can_edit ?? perm.edit);
        const d = Boolean(perm.can_delete ?? perm.delete);
        if (!v && !c && !e && !d) continue;
        await client.query(
          `INSERT INTO website_modules_permissions (website_id, admin_id, control_module_id, website_module_id, can_view, can_create, can_edit, can_delete)
           VALUES ($1, $2, $3, $3, $4, $5, $6, $7)
           ON CONFLICT (admin_id, control_module_id) DO UPDATE SET
             can_view = EXCLUDED.can_view, can_create = EXCLUDED.can_create, can_edit = EXCLUDED.can_edit, can_delete = EXCLUDED.can_delete`,
          [website.id, newAdmin.id, modId, v, c, e, d]
        );
      }
    }
    await client.query('COMMIT');

    const origin = getWebsiteUrl(website, request);
    const setupUrl = `${origin}/auth/access/admin/verify?token=${encodeURIComponent(verificationToken)}`;
    const loginUrl = `${origin}/auth/access/admin/login`;
    const html = buildStyledEmail({
      title: isRegistered ? `${website.name} Admin Access Ready` : `${website.name} Admin Verification`,
      subtitle: 'Institutional Administration Portal',
      institutionName: website.name,
      recipientName: cleanName,
      bodyParagraphs: [
        isRegistered
          ? `Your administrator account at ${website.name} is active and ready for sign-in.`
          : `You have been added as an administrator for ${website.name}.`,
      ],
      steps: isRegistered
        ? [
            'Click "Open Admin Login" below to sign in.',
            `Log in using your email (${cleanEmail}) and password.`,
          ]
        : [
            'Click "Verify Your Admin Account" below to confirm your email and set your password.',
            'Sign in via the Admin Portal after verification completes.',
          ],
      expiryText: isRegistered ? undefined : 'Verification link valid for 7 days',
      actionUrl: isRegistered ? loginUrl : setupUrl,
      actionText: isRegistered ? 'Open Admin Login' : 'Verify Your Admin Account',
      footerNote: `Sent on behalf of ${website.name}.`,
    });
    await sendEmail({
      to: cleanEmail,
      toName: cleanName,
      fromName: website.name || undefined,
      subject: `Admin Verification - ${website.name}`,
      html,
      websiteId: website.id,
      recipientType: 'admin',
      recipientId: newAdmin.id,
      purpose: 'admin_verification',
      ip: getClientIp(request),
    }).catch(() => {});

    return NextResponse.json({ success: true, admin: newAdmin, message: `Admin "${newAdmin.name}" added.` }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error.message || 'Failed to add admin.' }, { status: error?.status || 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const client = await pool.connect();
  try {
    const devEdit = await hasModulePermission(request, 'manage_admins', 'edit');
    if (!devEdit.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: Granting or modifying admin permissions or accounts is strictly restricted to an authorized Developer with explicit "manage_admins" permission.',
        },
        { status: 403 }
      );
    }

    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const { action = 'update_permissions', adminId, permissions } = body;
    if (!adminId) return NextResponse.json({ success: false, error: 'adminId is required.' }, { status: 400 });

    const existing = await queryDb(`SELECT * FROM website_admins WHERE id = $1 AND website_id = $2 LIMIT 1`, [adminId, website.id]);
    if (existing.rows.length === 0) return NextResponse.json({ success: false, error: 'Admin not found.' }, { status: 404 });

    if (action === 'toggle_active') {
      const nextActive = !existing.rows[0].is_active;
      await queryDb(
        `UPDATE website_admins SET is_active = $1, permissions_updated_by_developer_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND website_id = $4`,
        [nextActive, devEdit.developer?.id || null, adminId, website.id]
      );
      if (!nextActive) await revokeAllAdminSessions(adminId, website.id);
      await invalidateAdminModulesCache(website.id, adminId);
      return NextResponse.json({ success: true, isActive: nextActive, message: `Admin ${nextActive ? 'activated' : 'deactivated'}.` });
    }

    if (action === 'update_permissions') {
      if (!permissions || typeof permissions !== 'object') {
        return NextResponse.json({ success: false, error: 'permissions map is required.' }, { status: 400 });
      }
      await client.query('BEGIN');
      const modRes = await client.query(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
      const modMap = new Map<string, number>();
      for (const m of modRes.rows) {
        modMap.set(String(m.slug), Number(m.id));
        modMap.set(String(m.id), Number(m.id));
      }

      await client.query(`DELETE FROM website_modules_permissions WHERE website_id = $1 AND admin_id = $2`, [website.id, adminId]);
      for (const [k, perm] of Object.entries(permissions as Record<string, any>)) {
        const modId = modMap.get(String(k));
        if (!modId || !perm) continue;
        const v = Boolean(perm.can_view ?? perm.view);
        const c = Boolean(perm.can_create ?? perm.create);
        const e = Boolean(perm.can_edit ?? perm.edit);
        const d = Boolean(perm.can_delete ?? perm.delete);
        if (!v && !c && !e && !d) continue;
        await client.query(
          `INSERT INTO website_modules_permissions (website_id, admin_id, control_module_id, website_module_id, can_view, can_create, can_edit, can_delete)
           VALUES ($1, $2, $3, $3, $4, $5, $6, $7)`,
          [website.id, adminId, modId, v, c, e, d]
        );
      }
      await client.query(
        `UPDATE website_admins SET permissions_updated_by_developer_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
        [devEdit.developer?.id || null, adminId, website.id]
      );
      await client.query('COMMIT');
      await Promise.all([
        invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
        invalidateAdminModulesCache(website.id, adminId),
      ]);
      return NextResponse.json({ success: true, message: 'Admin module permissions updated.' });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error.message || 'Update failed.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const devDel = await hasModulePermission(request, 'manage_admins', 'delete');
    if (!devDel.success) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only authorized Developers with "manage_admins" delete permission can remove Admin accounts.' },
        { status: 403 }
      );
    }
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    const adminId = new URL(request.url).searchParams.get('adminId');
    if (!adminId) return NextResponse.json({ success: false, error: 'adminId is required.' }, { status: 400 });
    await queryDb(`DELETE FROM website_admins WHERE id = $1 AND website_id = $2`, [adminId, website.id]);
    await Promise.all([
      invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
      invalidateAdminModulesCache(website.id, adminId),
    ]);
    return NextResponse.json({ success: true, message: 'Admin deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Delete failed.' }, { status: 500 });
  }
}
