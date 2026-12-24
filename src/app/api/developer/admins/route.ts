import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { hashPassword } from 'src/lib/middleware/creator';
import { revokeAllAdminSessions } from 'src/lib/middleware/admin';
import { invalidatePanelSessionsByTag, invalidateAdminModulesCache } from 'src/lib/redis/redisClient';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { generateToken } from 'src/lib/utils/random';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { checkAdminQuota } from 'src/lib/database/usageLimiter';
import { getClientIp, inspectMalwareAndAttacks } from 'src/lib/security/shield';

export const dynamic = 'force-dynamic';

async function loadPackageAllowedControlModules(website: any) {
  const pkgId = website.subscription_package_id || website.package_id || null;
  if (pkgId) {
    const pkgMods = await queryDb(
      `SELECT cm.id, cm.name, cm.slug, cm.path, cm.category, cm.icon, cm.description
       FROM package_control_modules pcm
       JOIN website_control_modules cm ON cm.id = pcm.control_module_id
       WHERE pcm.package_id = $1 AND cm.is_active = TRUE
       ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC`,
      [pkgId]
    );
    if (pkgMods.rows.length > 0) return pkgMods.rows;
  }
  const allMods = await queryDb(
    `SELECT id, name, slug, path, category, icon, description
     FROM website_control_modules
     WHERE is_active = TRUE
     ORDER BY category ASC, display_order ASC, id ASC`
  );
  return allMods.rows;
}

async function fetchDeveloperCapabilities(request: any) {
  const [addAuth, editAuth, delAuth] = await Promise.all([
    hasModulePermission(request, 'add_admin', 'create'),
    hasModulePermission(request, 'manage_admins', 'edit'),
    hasModulePermission(request, 'manage_admins', 'delete'),
  ]);
  return {
    canAddAdmin: Boolean(addAuth.success),
    canManageAdmins: Boolean(editAuth.success),
    canDeleteAdmin: Boolean(delAuth.success),
    developerId: addAuth.developer?.id || editAuth.developer?.id || null,
  };
}

export async function GET(request: any) {
  try {
    const auth = await hasModulePermission(request, ['manage_admins', 'add_admin'], 'view');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
    }

    const { searchParams } = new URL(request.url);
    const websiteId = searchParams.get('websiteId');
    const websitesRes = await queryDb(
      `SELECT w.id, w.name, w.slug, w.status, w.is_verified,
              (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1) AS primary_domain,
              (SELECT COUNT(*)::int FROM website_admins wa WHERE wa.website_id = w.id) AS admin_count
       FROM websites w
       ORDER BY w.id DESC
       LIMIT 200`
    );

    const capabilities = await fetchDeveloperCapabilities(request);

    if (!websiteId) {
      return NextResponse.json({
        success: true,
        websites: websitesRes.rows,
        capabilities,
      });
    }

    const siteRes = await queryDb(
      `SELECT w.*, s.package_id AS subscription_package_id
       FROM websites w
       LEFT JOIN subscriptions s ON s.id = w.subscription_id
       WHERE w.id = $1
       LIMIT 1`,
      [websiteId]
    );
    if (siteRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Website not found.' }, { status: 404 });
    }
    const website = siteRes.rows[0];

    const [adminsRes, permsRes, sessionsRes, payScalesRes, modules] = await Promise.all([
      queryDb(
        `SELECT ws.id, ws.website_id, ws.name, ws.email, ws.number, ws.phone, ws.address,
                ws.is_active, ws.is_registered, ws.is_two_factor_enabled, ws.is_super_admin,
                ws.grade_id, ws.last_login_at, ws.username, ws.bio, ws.created_at, ws.updated_at,
                ws.created_by_developer_id, ws.permissions_updated_by_developer_id,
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
      queryDb(`SELECT id, name, code FROM website_admin_pay_scale WHERE website_id = $1 ORDER BY id ASC`, [website.id]),
      loadPackageAllowedControlModules(website),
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
      websites: websitesRes.rows,
      website: { id: website.id, name: website.name, slug: website.slug },
      admins: adminsRes.rows.map((a: any) => ({
        ...a,
        permissions: permMap[String(a.id)] || {},
        activeSessions: sessMap[String(a.id)] || 0,
      })),
      modules,
      payScales: payScalesRes.rows,
      capabilities,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to load developer admin management.' }, { status: 500 });
  }
}

export async function POST(request: any) {
  const client = await pool.connect();
  try {
    const auth = await hasModulePermission(request, 'add_admin', 'create');
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Explicit Developer "add_admin" permission is required to add an Admin account.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const attackInspection = await inspectMalwareAndAttacks(request, body);
    if (attackInspection.isBlocked) {
      return NextResponse.json({ success: false, error: attackInspection.error }, { status: 403 });
    }

    const { websiteId, name, email, number, phone, address, password, gradeId, bio, permissions, markAsRegistered } = body;
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanNumber = String(number || phone || '').trim();
    if (!websiteId || !cleanName || !cleanEmail || !cleanNumber) {
      return NextResponse.json({ success: false, error: 'websiteId, name, email, and phone number are required.' }, { status: 400 });
    }

    const siteRes = await queryDb(
      `SELECT id, name, slug, custom_domain, custom_domain_verified, primary_color, contact_email,
              COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.is_primary = TRUE LIMIT 1), slug) AS subdomain
       FROM websites WHERE id = $1 LIMIT 1`,
      [websiteId]
    );
    if (siteRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Website not found.' }, { status: 404 });
    }
    const website = siteRes.rows[0];

    const [emailAvail, phoneAvail] = await Promise.all([
      checkInstitutionEmailAvailability(website.id, cleanEmail),
      checkInstitutionPhoneAvailability(website.id, cleanNumber),
    ]);
    if (!emailAvail.available) return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
    if (!phoneAvail.available) return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });

    await checkAdminQuota(website.id, 1);

    const verificationToken = generateToken(32);
    const verificationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const hasCustomPwd = typeof password === 'string' && password.trim().length >= 6;
    const hashedPassword = await hashPassword(hasCustomPwd ? password.trim() : generateToken(16));
    const isRegistered = Boolean(hasCustomPwd && markAsRegistered);
    const usernameCandidate = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') + '_' + Math.floor(Math.random() * 899 + 100);

    await client.query('BEGIN');
    const insAdmin = await client.query(
      `INSERT INTO website_admins (
         website_id, name, email, number, phone, address, password,
         grade_id, bio, username, is_active, is_registered,
         verification_token, verification_token_expires, created_by_developer_id, permissions_updated_by_developer_id
       ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, TRUE, $10, $11, $12, $13, $13)
       RETURNING id, website_id, name, email, number, phone, address, is_active, is_registered, grade_id, username, created_at`,
      [
        website.id,
        cleanName,
        cleanEmail,
        cleanNumber,
        address ? String(address).trim() : null,
        hashedPassword,
        gradeId ? Number(gradeId) : null,
        bio ? String(bio).trim() : null,
        usernameCandidate,
        isRegistered,
        verificationToken,
        verificationExpires,
        auth.developer?.id || null,
      ]
    );
    const newAdmin = insAdmin.rows[0];

    if (permissions && typeof permissions === 'object') {
      const modRes = await client.query(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
      const modIdMap = new Map<string, number>();
      for (const m of modRes.rows) {
        modIdMap.set(String(m.slug), Number(m.id));
        modIdMap.set(String(m.id), Number(m.id));
      }
      for (const [key, perm] of Object.entries(permissions as Record<string, any>)) {
        const modId = modIdMap.get(String(key));
        if (!modId || !perm) continue;
        const v = Boolean(perm.can_view ?? perm.view);
        const c = Boolean(perm.can_create ?? perm.create);
        const e = Boolean(perm.can_edit ?? perm.edit);
        const d = Boolean(perm.can_delete ?? perm.delete);
        if (!v && !c && !e && !d) continue;
        await client.query(
          `INSERT INTO website_modules_permissions (
             website_id, admin_id, control_module_id, website_module_id,
             can_view, can_create, can_edit, can_delete
           ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7)
           ON CONFLICT (admin_id, control_module_id) DO UPDATE SET
             can_view = EXCLUDED.can_view, can_create = EXCLUDED.can_create,
             can_edit = EXCLUDED.can_edit, can_delete = EXCLUDED.can_delete,
             updated_at = CURRENT_TIMESTAMP`,
          [website.id, newAdmin.id, modId, v, c, e, d]
        );
      }
    }
    await client.query('COMMIT');

    const origin = getWebsiteUrl(website, request);
    const setupUrl = `${origin}/auth/access/admin/verify?token=${encodeURIComponent(verificationToken)}`;
    const loginUrl = `${origin}/auth/access/admin/login`;
    const html = buildStyledEmail({
      title: isRegistered ? `${website.name} Admin Portal Ready` : `${website.name} — Verify Admin Account`,
      subtitle: 'Institutional Administration Access',
      institutionName: website.name,
      recipientName: cleanName,
      bodyParagraphs: [
        isRegistered
          ? `Your administrator account at ${website.name} is active and ready to sign in.`
          : `You have been added as an institutional administrator at ${website.name}. Complete verification before signing in.`,
      ],
      steps: isRegistered
        ? [
            'Click "Open Admin Login" below to open your institution Admin Portal.',
            `Sign in using your registered email (${cleanEmail}) and password.`,
          ]
        : [
            'Click "Verify Your Admin Account" below to confirm your identity.',
            'Choose your Admin Portal password on the verification page.',
            'After verification, sign in through the Admin Access page.',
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
      subject: `Admin Account Provisioned - ${website.name}`,
      html,
      websiteId: website.id,
      recipientType: 'admin',
      recipientId: newAdmin.id,
      purpose: 'admin_verification',
      ip: getClientIp(request),
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Admin "${newAdmin.name}" provisioned by authorized Developer.`,
      admin: newAdmin,
      setupUrl,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error.message || 'Failed to add admin.' }, { status: error?.status || 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any) {
  const client = await pool.connect();
  try {
    const auth = await hasModulePermission(request, 'manage_admins', 'edit');
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Explicit Developer "manage_admins" permission is required to modify admin accounts or permissions.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { action = 'update_permissions', websiteId, adminId, permissions } = body;
    if (!websiteId || !adminId) {
      return NextResponse.json({ success: false, error: 'websiteId and adminId are required.' }, { status: 400 });
    }

    const adminRes = await queryDb(`SELECT * FROM website_admins WHERE id = $1 AND website_id = $2 LIMIT 1`, [adminId, websiteId]);
    if (adminRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Admin account not found for this website.' }, { status: 404 });
    }

    if (action === 'toggle_active') {
      const nextActive = !adminRes.rows[0].is_active;
      await queryDb(
        `UPDATE website_admins SET is_active = $1, permissions_updated_by_developer_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND website_id = $4`,
        [nextActive, auth.developer?.id || null, adminId, websiteId]
      );
      if (!nextActive) await revokeAllAdminSessions(adminId, websiteId);
      await invalidateAdminModulesCache(websiteId, adminId);
      return NextResponse.json({ success: true, isActive: nextActive, message: `Admin status set to ${nextActive ? 'Active' : 'Inactive'}.` });
    }

    if (action === 'revoke_sessions') {
      await revokeAllAdminSessions(adminId, websiteId);
      return NextResponse.json({ success: true, message: 'All active admin sessions revoked.' });
    }

    if (action === 'update_permissions') {
      if (!permissions || typeof permissions !== 'object') {
        return NextResponse.json({ success: false, error: 'permissions object is required.' }, { status: 400 });
      }
      await client.query('BEGIN');
      const modRes = await client.query(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
      const modIdMap = new Map<string, number>();
      for (const m of modRes.rows) {
        modIdMap.set(String(m.slug), Number(m.id));
        modIdMap.set(String(m.id), Number(m.id));
      }

      // Sync permissions cleanly inside transaction
      await client.query(`DELETE FROM website_modules_permissions WHERE website_id = $1 AND admin_id = $2`, [websiteId, adminId]);
      for (const [key, perm] of Object.entries(permissions as Record<string, any>)) {
        const modId = modIdMap.get(String(key));
        if (!modId || !perm) continue;
        const v = Boolean(perm.can_view ?? perm.view);
        const c = Boolean(perm.can_create ?? perm.create);
        const e = Boolean(perm.can_edit ?? perm.edit);
        const d = Boolean(perm.can_delete ?? perm.delete);
        if (!v && !c && !e && !d) continue;
        await client.query(
          `INSERT INTO website_modules_permissions (
             website_id, admin_id, control_module_id, website_module_id,
             can_view, can_create, can_edit, can_delete
           ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7)`,
          [websiteId, adminId, modId, v, c, e, d]
        );
      }
      await client.query(
        `UPDATE website_admins SET permissions_updated_by_developer_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
        [auth.developer?.id || null, adminId, websiteId]
      );
      await client.query('COMMIT');
      await Promise.all([
        invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
        invalidateAdminModulesCache(websiteId, adminId),
      ]);
      return NextResponse.json({ success: true, message: 'Admin module permissions updated cleanly.' });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error.message || 'Failed to update admin.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any) {
  try {
    const auth = await hasModulePermission(request, 'manage_admins', 'delete');
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Explicit Developer "manage_admins" delete permission is required.' },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);
    const websiteId = searchParams.get('websiteId');
    const adminId = searchParams.get('adminId');
    if (!websiteId || !adminId) {
      return NextResponse.json({ success: false, error: 'websiteId and adminId are required.' }, { status: 400 });
    }
    await queryDb(`DELETE FROM website_admins WHERE id = $1 AND website_id = $2`, [adminId, websiteId]);
    await Promise.all([
      invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
      invalidateAdminModulesCache(websiteId, adminId),
    ]);
    return NextResponse.json({ success: true, message: 'Admin account deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Delete failed.' }, { status: 500 });
  }
}
