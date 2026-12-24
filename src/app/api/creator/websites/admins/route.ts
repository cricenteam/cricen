import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession, hashPassword } from 'src/lib/middleware/creator';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { revokeAllAdminSessions } from 'src/lib/middleware/admin';
import { invalidatePanelSessionsByTag, invalidateAdminModulesCache } from 'src/lib/redis/redisClient';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { generateToken } from 'src/lib/utils/random';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { checkAdminQuota } from 'src/lib/database/usageLimiter';
import { getClientIp, getUserAgent, inspectMalwareAndAttacks, checkRateLimit, } from 'src/lib/security/shield';
async function verifyWebsiteOwnership(websiteId: any, sessionCreator: any, creatorIdParam: any) {
    if (!sessionCreator?.id && !sessionCreator?.isDeveloper) {
        return null;
    }
    const cId = sessionCreator?.isDeveloper ? (creatorIdParam || sessionCreator?.id) : sessionCreator?.id;
    if (!cId || !websiteId)
        return null;
    const res = await queryDb(`SELECT id, creator_id, name, slug, 
            COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.is_primary = TRUE LIMIT 1), slug) AS subdomain,
            (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain,
            (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain_verified,
            primary_color, contact_email 
     FROM websites 
     WHERE id = $1 AND creator_id = $2 LIMIT 1`, [websiteId, cId]);
    return res.rows[0] || null;
}
function buildAdminVerificationUrl(website: any, token: any, request: any) {
    const origin = getWebsiteUrl(website, request);
    return `${origin}/auth/access/admin/verify?token=${encodeURIComponent(token)}`;
}
function buildAdminLoginUrl(website: any, request: any) {
    const origin = getWebsiteUrl(website, request);
    return `${origin}/auth/access/admin/login`;
}
async function sendAdminVerificationEmail({
    website,
    admin,
    verificationToken,
    request,
    isResend = false,
    isRegistered = false,
    ip = null,
}: any) {
    const setupUrl = buildAdminVerificationUrl(website, verificationToken, request);
    const loginUrl = buildAdminLoginUrl(website, request);
    const primaryUrl = isRegistered ? loginUrl : setupUrl;
    const primaryLabel = isRegistered ? 'Open Admin Portal Login' : 'Verify Your Account';
    const messageLine = isResend
        ? `A new verification link has been issued for your admin account at ${website.name}.`
        : `You have been registered as a admin member at ${website.name}.`;
    const instructionLine = isRegistered
        ? 'Click the button below to access your admin portal login.'
        : 'Click the verification button below to confirm your admin identity and configure your portal password.';
    const html = buildStyledEmail({
        title: isRegistered ? `${website.name} Admin Access Ready` : (isResend ? 'Verify Your Admin Account' : `${website.name} Admin Account Verification`),
        subtitle: 'Institutional Administration Portal',
        institutionName: website.name,
        recipientName: admin.name,
        bodyParagraphs: [messageLine, instructionLine],
        steps: isRegistered
            ? [
                'Click "Open Admin Portal Login" below.',
                `Sign in using your email (${admin.email}) and password.`,
            ]
            : [
                'Click "Verify Your Account" below to open the Admin Verification page.',
                'Set your password and activate your Admin Portal access.',
            ],
        expiryText: isRegistered ? undefined : 'Verification link valid for 7 days',
        actionUrl: primaryUrl,
        actionText: primaryLabel,
        footerNote: `Sent on behalf of ${website.name}.`,
    });
    const text = isRegistered
        ? `Dear ${admin.name},\n\n${messageLine}\n\n${instructionLine}\n${loginUrl}`
        : `Dear ${admin.name},\n\n${messageLine}\n\n${instructionLine}\n${setupUrl}\n\nThis verification link is valid for 7 days.`;
    await sendEmail({
        to: admin.email,
        toName: admin.name,
        fromName: website.name || undefined,
        subject: isResend ? `Verify Your Admin Account - ${website.name}` : `Admin Account Verification - ${website.name}`,
        html,
        text,
        websiteId: website.id,
        recipientType: 'admin',
        recipientId: admin.id,
        purpose: 'admin_verification',
        ip,
    });
    return { setupUrl, loginUrl };
}
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        const devAuth = await hasModulePermission(request, ['manage_admins', 'add_admin'], 'view');
        const { searchParams } = new URL(request.url);
        const websiteId = searchParams.get('websiteId') || searchParams.get('id');
        const creatorId = searchParams.get('creatorId') || sessionCreator?.id;
        if (!websiteId) {
            return NextResponse.json({ success: false, error: 'websiteId is required.' }, { status: 400 });
        }
        let website: any = null;
        if (devAuth.success) {
            const devSiteRes = await queryDb(
                `SELECT id, creator_id, name, slug, primary_color, contact_email FROM websites WHERE id = $1 LIMIT 1`,
                [websiteId]
            );
            website = devSiteRes.rows[0] || null;
        } else {
            website = await verifyWebsiteOwnership(websiteId, sessionCreator, creatorId);
        }
        if (!website) {
            return NextResponse.json({ success: false, error: 'Unauthorized or website not found.' }, { status: 403 });
        }
        const adminsRes = await queryDb(`SELECT ws.id, ws.website_id, ws.name, ws.email, ws.number, ws.phone, ws.address,
              ws.is_active, ws.is_registered, ws.is_two_factor_enabled, ws.grade_id,
              ws.failed_login_attempts, ws.locked_until, ws.last_login_at,
              ws.date_of_birth, ws.gender, ws.nid_number, ws.bio, ws.username,
              ws.created_at, ws.updated_at,
              gp.name AS grade_name, gp.basic_salary, gp.allowance
       FROM website_admins ws
       LEFT JOIN website_admin_pay_scale gp ON gp.id = ws.grade_id
       WHERE ws.website_id = $1
       ORDER BY ws.id DESC`, [websiteId]);
        const permsRes = await queryDb(`SELECT wmp.admin_id, cm.slug AS module_slug, COALESCE(wmp.control_module_id, wmp.website_module_id) AS website_module_id,
              wmp.can_view, wmp.can_create, wmp.can_edit, wmp.can_delete,
              cm.name AS module_name, cm.icon AS module_icon
       FROM website_modules_permissions wmp
       JOIN website_control_modules cm ON cm.id = COALESCE(wmp.control_module_id, wmp.website_module_id)
       WHERE wmp.website_id = $1`, [websiteId]);
        const sessionsRes = await queryDb(`SELECT admin_id, COUNT(*)::int AS active_sessions
       FROM admin_sessions
       WHERE website_id = $1 AND is_active = TRUE AND expires_at > CURRENT_TIMESTAMP
       GROUP BY admin_id`, [websiteId]);
        const sessionCountMap: any = {};
        for (const row of sessionsRes.rows) {
            sessionCountMap[row.admin_id] = row.active_sessions;
        }
        const permsMap: any = {};
        for (const p of permsRes.rows) {
            if (!permsMap[p.admin_id])
                permsMap[p.admin_id] = {};
            permsMap[p.admin_id][p.module_slug] = {
                can_view: Boolean(p.can_view),
                can_create: Boolean(p.can_create),
                can_edit: Boolean(p.can_edit),
                can_delete: Boolean(p.can_delete),
                module_name: p.module_name,
                website_module_id: p.website_module_id,
                module_icon: p.module_icon,
            };
        }
        const admins = adminsRes.rows.map((s: any) => ({
            ...s,
            permissions: permsMap[s.id] || {},
            activeSessions: sessionCountMap[s.id] || 0,
        }));
        let modulesRes = await queryDb(`SELECT DISTINCT cm.id, cm.name, cm.slug, cm.description, cm.icon, cm.is_active
       FROM website_control_modules cm
       JOIN package_control_modules pcm ON pcm.control_module_id = cm.id
       JOIN subscriptions s ON s.package_id = pcm.package_id
       JOIN websites w ON (w.subscription_id = s.id OR s.website_id = w.id)
       WHERE w.id = $1 AND cm.is_active = TRUE
       ORDER BY cm.id ASC`, [websiteId]);
        if (modulesRes.rows.length === 0) {
            modulesRes = await queryDb(`SELECT id, name, slug, description, icon, is_active
         FROM website_control_modules
         WHERE is_active = TRUE
         ORDER BY id ASC`);
        }
        const payScalesRes = await queryDb(`SELECT id, name, basic_salary, allowance
       FROM website_admin_pay_scale
       WHERE website_id = $1
       ORDER BY name ASC`, [websiteId]).catch(() => ({ rows: [] }));
        return NextResponse.json({
            success: true,
            admins,
            modules: modulesRes.rows,
            payScales: payScalesRes.rows,
            website,
        });
    }
    catch (error: any) {
        console.error('Creator admin GET error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const devAuth = await hasModulePermission(request, ['add_admin'], 'create');
        if (!devAuth.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Forbidden: Adding new Admin accounts is restricted exclusively to authorized Developers with "add_admin" permission.',
                },
                { status: 403 }
            );
        }
        const body = await request.json();
        const attackInspection = await inspectMalwareAndAttacks(request, body);
        if (attackInspection.isBlocked) {
            return NextResponse.json({ success: false, error: attackInspection.error }, { status: attackInspection.status || 403 });
        }
        const { websiteId, name, email, number, address, password, gradeId, bio, permissions, sendInvite, } = body;
        const cleanName = (name || '').trim();
        const cleanEmail = (email || '').trim().toLowerCase();
        const cleanNumber = (number || body.phone || '').trim();
        if (!websiteId) {
            return NextResponse.json({ success: false, error: 'Website ID is required.' }, { status: 400 });
        }
        if (!cleanName) {
            return NextResponse.json({ success: false, error: 'Admin member full name is required.' }, { status: 400 });
        }
        if (!cleanEmail) {
            return NextResponse.json({ success: false, error: 'Admin member email address is required.' }, { status: 400 });
        }
        if (!cleanNumber) {
            return NextResponse.json({ success: false, error: 'Admin member contact phone number is required.' }, { status: 400 });
        }
        const siteRes = await queryDb(
            `SELECT id, creator_id, name, slug,
                    COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.is_primary = TRUE LIMIT 1), slug) AS subdomain,
                    (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain,
                    (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain_verified,
                    primary_color, contact_email
             FROM websites WHERE id = $1 LIMIT 1`,
            [websiteId]
        );
        const website: any = siteRes.rows[0] || null;
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found.' }, { status: 404 });
        }
        const emailAvail = await checkInstitutionEmailAvailability(websiteId, cleanEmail);
        if (!emailAvail.available) {
            return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
        }
        const phoneAvail = await checkInstitutionPhoneAvailability(websiteId, cleanNumber);
        if (!phoneAvail.available) {
            return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
        }
        try {
            await checkAdminQuota(websiteId, 1);
        } catch (quotaErr: any) {
            return NextResponse.json(
                { success: false, error: quotaErr.message, quotaExceeded: true },
                { status: quotaErr.status || 403 }
            );
        }
        const verificationToken = generateToken(32);
        const verificationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        let hashedPassword = null;
        let isRegistered = false;
        if (password && password.trim().length >= 6) {
            hashedPassword = await hashPassword(password.trim());
            isRegistered = Boolean(body.markAsRegistered ?? false);
        }
        else {
            hashedPassword = await hashPassword(generateToken(16));
            isRegistered = false;
        }
        const usernameCandidate = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') + '_' + Math.floor(Math.random() * 899 + 100);
        const insertAdmin = await queryDb(`INSERT INTO website_admins (
        website_id, name, email, number, phone, address, password,
        grade_id, bio, username, is_active, is_registered,
        failed_login_attempts, locked_until,
        verification_token, verification_token_expires
      )
      VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, TRUE, $10, 0, NULL, $11, $12)
      RETURNING id, website_id, name, email, number, phone, address, is_active, is_registered,
                is_two_factor_enabled, grade_id, date_of_birth, gender, nid_number, bio, username,
                created_at, updated_at`, [
            websiteId,
            cleanName,
            cleanEmail,
            cleanNumber,
            address ? address.trim() : null,
            hashedPassword,
            gradeId ? Number(gradeId) : null,
            bio ? bio.trim() : null,
            usernameCandidate,
            isRegistered,
            verificationToken,
            verificationExpires,
        ]);
        const newAdmin = insertAdmin.rows[0];
        if (permissions && typeof permissions === 'object') {
            const allModulesRes = await queryDb(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
            const modIdMap: any = {};
            allModulesRes.rows.forEach((m: any) => {
                modIdMap[m.slug] = m.id;
                modIdMap[m.id] = m.id;
            });
            const permRows: any[] = [];
            for (const [moduleKey, perm] of Object.entries(permissions as Record<string, any>)) {
                if (!perm)
                    continue;
                const controlModuleId = modIdMap[moduleKey] || (Number.isInteger(Number(moduleKey)) ? Number(moduleKey) : null);
                if (!controlModuleId)
                    continue;
                permRows.push({
                    controlModuleId: Number(controlModuleId),
                    can_view: Boolean(perm.can_view ?? perm.view),
                    can_create: Boolean(perm.can_create ?? perm.create),
                    can_edit: Boolean(perm.can_edit ?? perm.edit),
                    can_delete: Boolean(perm.can_delete ?? perm.delete),
                });
            }
            if (permRows.length > 0) {
                const ctrlIds = permRows.map((r: any) => r.controlModuleId);
                const views = permRows.map((r: any) => r.can_view);
                const creates = permRows.map((r: any) => r.can_create);
                const edits = permRows.map((r: any) => r.can_edit);
                const deletes = permRows.map((r: any) => r.can_delete);
                await queryDb(`INSERT INTO website_modules_permissions (
            website_id, admin_id, control_module_id, website_module_id,
            can_view, can_create, can_edit, can_delete
          )
          SELECT 
            $1, $2, t.ctrl_id, t.ctrl_id, t.can_v, t.can_c, t.can_e, t.can_d
          FROM unnest(
            $3::bigint[],
            $4::boolean[],
            $5::boolean[],
            $6::boolean[],
            $7::boolean[]
          ) AS t(ctrl_id, can_v, can_c, can_e, can_d)
          ON CONFLICT (admin_id, control_module_id) DO UPDATE SET
            website_module_id = EXCLUDED.website_module_id,
            can_view = EXCLUDED.can_view,
            can_create = EXCLUDED.can_create,
            can_edit = EXCLUDED.can_edit,
            can_delete = EXCLUDED.can_delete,
            updated_at = CURRENT_TIMESTAMP`, [websiteId, newAdmin.id, ctrlIds, views, creates, edits, deletes]);
            }
        }
        const setupUrl = buildAdminVerificationUrl(website, verificationToken, request);
        let emailSent = false;
        let emailError = null;
        try {
            await sendAdminVerificationEmail({
                website,
                admin: newAdmin,
                verificationToken,
                request,
                isResend: false,
                isRegistered,
                ip: getClientIp(request),
            });
            emailSent = true;
        }
        catch (err: any) {
            console.warn('Notice sending admin verification email:', err.message);
            emailError = err.message;
        }
        return NextResponse.json({
            success: true,
            message: `Admin member "${newAdmin.name}" created successfully.${emailSent ? ' Verification email sent.' : (emailError ? ` (Email delivery notice: ${emailError})` : '')}`,
            admin: newAdmin,
            inviteSent: emailSent,
            emailSent,
            smsSent: false,
            setupUrl,
        });
    }
    catch (error: any) {
        console.error('Creator admin POST error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any) {
    try {
        const devAuth = await hasModulePermission(request, ['manage_admins'], 'edit');
        if (!devAuth.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Forbidden: Modifying admin accounts or module permissions is restricted exclusively to authorized Developers with "manage_admins" permission.',
                },
                { status: 403 }
            );
        }
        const body = await request.json();
        const attackInspection = await inspectMalwareAndAttacks(request, body);
        if (attackInspection.isBlocked) {
            return NextResponse.json({ success: false, error: attackInspection.error }, { status: attackInspection.status || 403 });
        }
        const { action = 'update_profile', adminId, websiteId } = body;
        if (!adminId || !websiteId) {
            return NextResponse.json({ success: false, error: 'adminId and websiteId are required.' }, { status: 400 });
        }
        const siteRes = await queryDb(
            `SELECT id, creator_id, name, slug,
                    COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.is_primary = TRUE LIMIT 1), slug) AS subdomain,
                    (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain,
                    (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain_verified,
                    primary_color, contact_email
             FROM websites WHERE id = $1 LIMIT 1`,
            [websiteId]
        );
        const website: any = siteRes.rows[0] || null;
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found.' }, { status: 404 });
        }
        if (action === 'resend_verification') {
            const newToken = generateToken(32);
            const newExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            const updAdmin = await queryDb(`UPDATE website_admins
         SET verification_token = $1,
             verification_token_expires = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND website_id = $4
         RETURNING *`, [newToken, newExpires, adminId, websiteId]);
            if (updAdmin.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Admin member not found.' }, { status: 404 });
            }
            const admin = updAdmin.rows[0];
            const setupUrl = buildAdminVerificationUrl(website, newToken, request);
            let emailSent = false;
            let emailError = null;
            try {
                await sendAdminVerificationEmail({
                    website,
                    admin,
                    verificationToken: newToken,
                    request,
                    isResend: true,
                    isRegistered: Boolean(admin.is_registered),
                    ip: getClientIp(request),
                });
                emailSent = true;
            }
            catch (err: any) {
                console.warn('Notice resending verification email:', err.message);
                emailError = err.message;
            }
            return NextResponse.json({
                success: true,
                message: emailSent
                    ? `Verification email sent successfully to ${admin.email}.`
                    : `Generated verification link (Email delivery notice: ${emailError || 'Failed to dispatch'}).`,
                setupUrl,
                emailSent,
            });
        }
        if (action === 'toggle_active') {
            const currentRes = await queryDb(`SELECT is_active FROM website_admins WHERE id = $1 AND website_id = $2`, [adminId, websiteId]);
            if (currentRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Admin member not found.' }, { status: 404 });
            }
            const newActive = !currentRes.rows[0].is_active;
            await queryDb(`UPDATE website_admins SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`, [newActive, adminId, websiteId]);
            if (!newActive) {
                await revokeAllAdminSessions(adminId, websiteId);
            }
            return NextResponse.json({
                success: true,
                isActive: newActive,
                message: `Admin member is now ${newActive ? 'Active' : 'Inactive'}.`,
            });
        }
        if (action === 'update_permissions') {
            const { permissions } = body;
            if (!permissions || typeof permissions !== 'object') {
                return NextResponse.json({ success: false, error: 'Permissions matrix is required.' }, { status: 400 });
            }
            const allModulesRes = await queryDb(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
            const modIdMap: any = {};
            allModulesRes.rows.forEach((m: any) => {
                modIdMap[m.slug] = m.id;
                modIdMap[m.id] = m.id;
            });
            const permRows: any[] = [];
            for (const [moduleKey, perm] of Object.entries(permissions as Record<string, any>)) {
                if (!perm)
                    continue;
                const controlModuleId = modIdMap[moduleKey] || (Number.isInteger(Number(moduleKey)) ? Number(moduleKey) : null);
                if (!controlModuleId)
                    continue;
                permRows.push({
                    controlModuleId: Number(controlModuleId),
                    can_view: Boolean(perm.can_view ?? perm.view),
                    can_create: Boolean(perm.can_create ?? perm.create),
                    can_edit: Boolean(perm.can_edit ?? perm.edit),
                    can_delete: Boolean(perm.can_delete ?? perm.delete),
                });
            }
            if (permRows.length > 0) {
                const ctrlIds = permRows.map((r: any) => r.controlModuleId);
                const views = permRows.map((r: any) => r.can_view);
                const creates = permRows.map((r: any) => r.can_create);
                const edits = permRows.map((r: any) => r.can_edit);
                const deletes = permRows.map((r: any) => r.can_delete);
                await queryDb(`INSERT INTO website_modules_permissions (
            website_id, admin_id, control_module_id, website_module_id,
            can_view, can_create, can_edit, can_delete
          )
          SELECT 
            $1, $2, t.ctrl_id, t.ctrl_id, t.can_v, t.can_c, t.can_e, t.can_d
          FROM unnest(
            $3::bigint[],
            $4::boolean[],
            $5::boolean[],
            $6::boolean[],
            $7::boolean[]
          ) AS t(ctrl_id, can_v, can_c, can_e, can_d)
          ON CONFLICT (admin_id, control_module_id) DO UPDATE SET
            website_module_id = EXCLUDED.website_module_id,
            can_view = EXCLUDED.can_view,
            can_create = EXCLUDED.can_create,
            can_edit = EXCLUDED.can_edit,
            can_delete = EXCLUDED.can_delete,
            updated_at = CURRENT_TIMESTAMP`, [websiteId, adminId, ctrlIds, views, creates, edits, deletes]);
            }
            await Promise.all([
                invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
                invalidateAdminModulesCache(websiteId, adminId),
            ]);
            return NextResponse.json({
                success: true,
                message: 'Module permissions updated successfully.',
            });
        }
        if (action === 'revoke_sessions') {
            await revokeAllAdminSessions(adminId, websiteId);
            return NextResponse.json({
                success: true,
                message: 'All active sessions for this admin member have been terminated.',
            });
        }
        if (action === 'reset_password') {
            const { newPassword } = body;
            if (!newPassword || newPassword.length < 6) {
                return NextResponse.json({ success: false, error: 'Password must be at least 6 characters.' }, { status: 400 });
            }
            const hashed = await hashPassword(newPassword);
            await queryDb(`UPDATE website_admins 
         SET password = $1, 
             failed_login_attempts = 0,
             locked_until = NULL,
             updated_at = CURRENT_TIMESTAMP 
         WHERE id = $2 AND website_id = $3`, [hashed, adminId, websiteId]);
            await revokeAllAdminSessions(adminId, websiteId);
            return NextResponse.json({ success: true, message: 'Password reset successfully.' });
        }
        const { name, email, number, address, gradeId, bio } = body;
        const cleanNumber = number !== undefined || body.phone !== undefined ? (number || body.phone || '').trim() : undefined;
        const cleanName = name !== undefined ? name.trim() : undefined;
        const cleanEmail = email !== undefined ? email.trim().toLowerCase() : undefined;
        if (cleanName !== undefined && !cleanName) {
            return NextResponse.json({ success: false, error: 'Admin member name cannot be empty.' }, { status: 400 });
        }
        if (cleanEmail !== undefined && !cleanEmail) {
            return NextResponse.json({ success: false, error: 'Admin member email address cannot be empty.' }, { status: 400 });
        }
        if (cleanNumber !== undefined && !cleanNumber) {
            return NextResponse.json({ success: false, error: 'Admin member phone number cannot be empty.' }, { status: 400 });
        }
        if (cleanEmail) {
            const emailAvail = await checkInstitutionEmailAvailability(websiteId, cleanEmail, {
                excludeRole: 'admin',
                excludeId: adminId,
            });
            if (!emailAvail.available) {
                return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
            }
        }
        if (cleanNumber) {
            const phoneAvail = await checkInstitutionPhoneAvailability(websiteId, cleanNumber, {
                excludeRole: 'admin',
                excludeId: adminId,
            });
            if (!phoneAvail.available) {
                return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
            }
        }
        const updRes = await queryDb(`UPDATE website_admins
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           number = COALESCE($3, number),
           phone = COALESCE($3, phone),
           address = COALESCE($4, address),
           grade_id = $5,
           bio = COALESCE($6, bio),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND website_id = $8
       RETURNING id, website_id, name, email, number, phone, address, is_active, is_registered,
                 is_two_factor_enabled, grade_id, date_of_birth, gender, nid_number, bio, username,
                 created_at, updated_at`, [
            cleanName || null,
            cleanEmail || null,
            cleanNumber || null,
            address ? address.trim() : null,
            gradeId ? Number(gradeId) : null,
            bio ? bio.trim() : null,
            adminId,
            websiteId,
        ]);
        return NextResponse.json({
            success: true,
            message: 'Admin profile updated successfully.',
            admin: updRes.rows[0],
        });
    }
    catch (error: any) {
        console.error('Creator admin PUT error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any) {
    try {
        const devAuth = await hasModulePermission(request, ['manage_admins'], 'delete');
        if (!devAuth.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Forbidden: Removing admin accounts is restricted exclusively to authorized Developers with "manage_admins" permission.',
                },
                { status: 403 }
            );
        }
        const { searchParams } = new URL(request.url);
        const adminId = searchParams.get('adminId') || searchParams.get('id');
        const websiteId = searchParams.get('websiteId');
        if (!adminId || !websiteId) {
            return NextResponse.json({ success: false, error: 'adminId and websiteId are required.' }, { status: 400 });
        }
        await queryDb(`DELETE FROM website_admins WHERE id = $1 AND website_id = $2`, [adminId, websiteId]);
        await Promise.all([
            invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
            invalidateAdminModulesCache(websiteId, adminId),
        ]);
        return NextResponse.json({
            success: true,
            message: 'Admin member removed successfully.',
        });
    }
    catch (error: any) {
        console.error('Creator admin DELETE error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
