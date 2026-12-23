import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { getAdminSession, hasAdminModulePermission, hashPassword } from 'src/lib/middleware/admin';
import { revokeAllOfficerSessions } from 'src/lib/middleware/officer';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { uploadImage, deleteImage, uploadProfilePhoto300x300, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { checkOfficerQuota } from 'src/lib/database/usageLimiter';
import { getWebsiteUrl } from 'src/lib/database/secret';
import {
    fetchOfficersCache,
    invalidateOfficersCache,
    invalidateOfficerPayrollsCache,
    invalidateDocumentsCache,
} from 'src/lib/redis/redisClient';

const VALID_DEPARTMENTS = [
    'Hall',
    'Library',
    'Club',
    'Accounts',
    'Administration',
    'General',
    'Hostel',
    'Inventory',
];

function parsePositiveInt(val: any): number | null {
    const parsed = Number.parseInt(String(val ?? ''), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseBoolFlag(val: any, defaultValue: boolean = true): boolean | undefined {
    if (val === undefined) return undefined;
    if (typeof val === 'boolean') return val;
    const normalized = String(val).trim().toLowerCase();
    if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') return false;
    if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') return true;
    return defaultValue;
}

async function verifyAdminOfficerAccess(request: any, context: any, action: 'view' | 'create' | 'edit' | 'delete' = 'view') {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
    }

    const creator = await getCreatorSession(request);
    if (creator) {
        return { website, isCreator: true, adminSession: null, admin: creator, allowed: true };
    }

    const allowedModules = action === 'view'
        ? ['officers', 'admin-payroll', 'sis', 'documents', 'officer-id-card-download', 'certificates']
        : ['officers', 'admin-payroll', 'sis'];

    let hasAllowance = false;
    for (const mod of allowedModules) {
        if (await hasTenantModuleAllowance(website, mod)) {
            hasAllowance = true;
            break;
        }
    }
    if (!hasAllowance) {
        return {
            error: "The 'officers' / 'admin-payroll' module is not included in this institution's subscription plan.",
            status: 403,
            code: 'MODULE_NOT_SUBSCRIBED',
            website,
        };
    }

    const adminSession = await getAdminSession(request);
    if (!adminSession) {
        return { error: 'Unauthorized: Admin credentials required.', status: 401, code: 'UNAUTHORIZED' };
    }
    const adminWebsiteId =
        adminSession?.website_id ||
        adminSession?.websiteId ||
        adminSession?.admin?.websiteId ||
        adminSession?.admin?.website_id;
    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const hasPerm = allowedModules.some((mod) => hasAdminModulePermission(adminSession, mod, action));
    if (!hasPerm) {
        return {
            error: `Forbidden: Insufficient privileges to ${action} officer records.`,
            status: 403,
            code: 'PERMISSION_DENIED',
            website,
            adminSession,
        };
    }
    return {
        website,
        isCreator: false,
        adminSession,
        admin: adminSession.admin || adminSession.user,
        allowed: true,
    };
}

function buildOfficerVerificationUrl(website: any, token: any, request: any) {
    const origin = getWebsiteUrl(website, request);
    return `${origin}/auth/access/officer/verify?token=${encodeURIComponent(token)}`;
}

async function parseOfficerRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    let body: any = {};
    let imageFile = null;
    if (contentType.includes('multipart/form-data') || contentType.includes('form-data')) {
        const formData = await request.formData();
        for (const [key, value] of formData.entries()) {
            if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function') {
                if (key === 'file' || key === 'photo' || key === 'image') {
                    imageFile = value;
                }
            } else {
                body[key] = value;
            }
        }
        if (typeof body.permissions === 'string') {
            try {
                body.permissions = JSON.parse(body.permissions);
            } catch {
                body.permissions = {};
            }
        }
    } else {
        body = await request.json().catch(() => ({}));
    }
    return { body, imageFile };
}

function computePayrollNetSalary(payroll: any): number {
    const gross =
        Number(payroll.basic_salary || 0) +
        Number(payroll.house_rent || 0) +
        Number(payroll.medical_allowance || 0) +
        Number(payroll.transport_allowance || 0) +
        Number(payroll.other_allowance || 0);
    const deductions =
        Number(payroll.provident_fund || 0) +
        Number(payroll.tax_deduction || 0) +
        Number(payroll.other_deductions || 0);
    return Math.max(0, gross - deductions);
}

async function loadPackageControlModules(website: any) {
    if (Array.isArray(website.allowed_control_modules) && website.allowed_control_modules.length > 0) {
        const res = await queryDb(
            `SELECT id, name, slug, description, icon, is_active
             FROM website_control_modules
             WHERE is_active = TRUE AND slug = ANY($1::text[])
             ORDER BY id ASC`,
            [website.allowed_control_modules]
        );
        if (res.rows.length > 0) return res.rows;
    }

    let pkgRes = await queryDb(
        `SELECT DISTINCT cm.id, cm.name, cm.slug, cm.description, cm.icon, cm.is_active
         FROM website_control_modules cm
         JOIN package_control_modules pcm ON pcm.control_module_id = cm.id
         JOIN subscriptions s ON s.package_id = pcm.package_id
         JOIN websites w ON (w.subscription_id = s.id OR s.website_id = w.id)
         WHERE w.id = $1 AND s.status IN ('active', 'trialing') AND cm.is_active = TRUE
         ORDER BY cm.id ASC`,
        [website.id]
    );
    if (pkgRes.rows.length === 0) {
        pkgRes = await queryDb(
            `SELECT id, name, slug, description, icon, is_active
             FROM website_control_modules
             WHERE is_active = TRUE
             ORDER BY id ASC`
        );
    }
    return pkgRes.rows;
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminOfficerAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const rawId = searchParams.get('id');
        const email = searchParams.get('email')?.trim() || '';
        const search = searchParams.get('search')?.trim()?.toLowerCase() || '';
        const department = searchParams.get('department')?.trim() || '';
        const status = searchParams.get('status') || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
        const offset = (page - 1) * limit;

        if (rawId || email) {
            let parsedId: number | null = null;
            if (rawId) {
                parsedId = parsePositiveInt(rawId);
                if (!parsedId) {
                    return NextResponse.json({ success: false, error: 'Invalid officer ID.' }, { status: 400 });
                }
            }

            const cacheKey = parsedId ? `single:id:${parsedId}` : `single:email:${email.toLowerCase()}`;
            const officer = await fetchOfficersCache(website.id, cacheKey, async () => {
                let singleQuery = `
                    SELECT wo.id, wo.website_id, wo.name, wo.email, wo.phone, wo.department,
                           wo.designation, wo.nid_number, wo.gender, wo.blood_group, wo.date_of_birth,
                           wo.religion, wo.address, wo.permanent_address, wo.joining_date, wo.salary,
                           wo.photo_url, wo.photo_id, wo.is_active, wo.is_registered, wo.is_two_factor_enabled,
                           wo.bio, wo.username, wo.created_at, wo.updated_at,
                           os.payroll_id,
                           op.title AS payroll_title,
                           op.grade_code AS payroll_grade_code,
                           op.basic_salary AS payroll_basic_salary,
                           (COALESCE(op.basic_salary, 0) + COALESCE(op.house_rent, 0) + COALESCE(op.medical_allowance, 0) + COALESCE(op.transport_allowance, 0) + COALESCE(op.other_allowance, 0)) AS payroll_gross_salary,
                           ((COALESCE(op.basic_salary, 0) + COALESCE(op.house_rent, 0) + COALESCE(op.medical_allowance, 0) + COALESCE(op.transport_allowance, 0) + COALESCE(op.other_allowance, 0)) -
                            (COALESCE(op.provident_fund, 0) + COALESCE(op.tax_deduction, 0) + COALESCE(op.other_deductions, 0))) AS payroll_net_salary
                    FROM website_officers wo
                    LEFT JOIN website_officer_salaries os ON os.officer_id = wo.id AND os.website_id = wo.website_id
                    LEFT JOIN website_officer_payrolls op ON op.id = os.payroll_id AND op.website_id = wo.website_id
                    WHERE wo.website_id = $1
                `;
                const singleParams: any[] = [website.id];
                if (parsedId) {
                    singleParams.push(parsedId);
                    singleQuery += ` AND wo.id = $2 LIMIT 1`;
                } else {
                    singleParams.push(email);
                    singleQuery += ` AND LOWER(wo.email) = LOWER($2) LIMIT 1`;
                }
                const singleRes = await queryDb(singleQuery, singleParams);
                if (singleRes.rows.length === 0) return null;

                const row = singleRes.rows[0];
                const permsRes = await queryDb(
                    `SELECT COALESCE(wop.control_module_id, wop.website_module_id) AS website_module_id,
                            wop.can_view, wop.can_create, wop.can_edit, wop.can_delete,
                            cm.name AS module_name, cm.slug AS module_slug, cm.icon AS module_icon
                     FROM website_officer_permissions wop
                     JOIN website_control_modules cm ON cm.id = COALESCE(wop.control_module_id, wop.website_module_id)
                     WHERE wop.website_id = $1 AND wop.officer_id = $2`,
                    [website.id, row.id]
                );
                row.permissions = {};
                permsRes.rows.forEach((p: any) => {
                    row.permissions[p.module_slug] = {
                        website_module_id: p.website_module_id,
                        module_name: p.module_name,
                        module_slug: p.module_slug,
                        module_icon: p.module_icon,
                        can_view: Boolean(p.can_view),
                        can_create: Boolean(p.can_create),
                        can_edit: Boolean(p.can_edit),
                        can_delete: Boolean(p.can_delete),
                    };
                });
                return row;
            });

            if (!officer) {
                return NextResponse.json({ success: false, error: 'Officer not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, officer, payload: { officer } });
        }

        const listCacheKey = `list:${page}:${limit}:${department}:${status}:${search}`;
        const listPayload = await fetchOfficersCache(website.id, listCacheKey, async () => {
            const packageModules = await loadPackageControlModules(website);
            const whereClauses = ['wo.website_id = $1'];
            const params: any[] = [website.id];
            let paramIndex = 2;

            if (search) {
                whereClauses.push(
                    `(LOWER(wo.name) LIKE $${paramIndex} OR LOWER(wo.email) LIKE $${paramIndex} OR wo.phone LIKE $${paramIndex} OR LOWER(wo.designation) LIKE $${paramIndex})`
                );
                params.push(`%${search}%`);
                paramIndex++;
            }
            if (department && department !== 'all') {
                whereClauses.push(`wo.department = $${paramIndex}`);
                params.push(department);
                paramIndex++;
            }
            if (status === 'active') {
                whereClauses.push(`wo.is_active = TRUE AND wo.is_registered = TRUE`);
            } else if (status === 'pending') {
                whereClauses.push(`wo.is_registered = FALSE`);
            } else if (status === 'inactive') {
                whereClauses.push(`wo.is_active = FALSE`);
            }

            const whereStr = whereClauses.join(' AND ');
            const countRes = await queryDb(`SELECT COUNT(*)::int AS count FROM website_officers wo WHERE ${whereStr}`, params);
            const total = countRes.rows[0]?.count || 0;

            const statsRes = await queryDb(
                `SELECT
                    COUNT(*)::int AS total_officers,
                    COUNT(*) FILTER (WHERE is_active = TRUE AND is_registered = TRUE)::int AS active_officers,
                    COUNT(*) FILTER (WHERE is_registered = FALSE)::int AS pending_officers,
                    COUNT(*) FILTER (WHERE is_active = FALSE)::int AS inactive_officers,
                    COUNT(DISTINCT department)::int AS total_departments
                 FROM website_officers
                 WHERE website_id = $1`,
                [website.id]
            );
            const stats = statsRes.rows[0] || {
                total_officers: 0,
                active_officers: 0,
                pending_officers: 0,
                inactive_officers: 0,
                total_departments: 0,
            };

            const listQuery = `
                SELECT wo.id, wo.website_id, wo.name, wo.email, wo.phone, wo.department,
                       wo.designation, wo.nid_number, wo.gender, wo.blood_group, wo.date_of_birth,
                       wo.religion, wo.address, wo.permanent_address, wo.joining_date, wo.salary,
                       wo.photo_url, wo.photo_id, wo.is_active, wo.is_registered,
                       wo.is_two_factor_enabled, wo.bio, wo.username, wo.created_at, wo.updated_at,
                       wo.verification_token, wo.verification_token_expires,
                       os.payroll_id,
                       op.title AS payroll_title,
                       op.grade_code AS payroll_grade_code,
                       op.basic_salary AS payroll_basic_salary,
                       (COALESCE(op.basic_salary, 0) + COALESCE(op.house_rent, 0) + COALESCE(op.medical_allowance, 0) + COALESCE(op.transport_allowance, 0) + COALESCE(op.other_allowance, 0)) AS payroll_gross_salary,
                       ((COALESCE(op.basic_salary, 0) + COALESCE(op.house_rent, 0) + COALESCE(op.medical_allowance, 0) + COALESCE(op.transport_allowance, 0) + COALESCE(op.other_allowance, 0)) -
                        (COALESCE(op.provident_fund, 0) + COALESCE(op.tax_deduction, 0) + COALESCE(op.other_deductions, 0))) AS payroll_net_salary
                FROM website_officers wo
                LEFT JOIN website_officer_salaries os ON os.officer_id = wo.id AND os.website_id = wo.website_id
                LEFT JOIN website_officer_payrolls op ON op.id = os.payroll_id AND op.website_id = wo.website_id
                WHERE ${whereStr}
                ORDER BY wo.is_active DESC, wo.id DESC
                LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
            `;
            const officersRes = await queryDb(listQuery, [...params, limit, offset]);

            const sessionsRes = await queryDb(
                `SELECT officer_id, COUNT(*)::int AS active_sessions
                 FROM website_officer_login_sessions
                 WHERE website_id = $1 AND is_active = TRUE AND expires_at > CURRENT_TIMESTAMP
                 GROUP BY officer_id`,
                [website.id]
            );
            const sessionsMap: Record<number, number> = {};
            for (const s of sessionsRes.rows) {
                sessionsMap[s.officer_id] = s.active_sessions;
            }
            const officers = officersRes.rows.map((o: any) => ({
                ...o,
                activeSessions: sessionsMap[o.id] || 0,
            }));

            return {
                officers,
                packageModules,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit) || 1,
                },
                stats: {
                    total: stats.total_officers || total,
                    active: stats.active_officers || 0,
                    pending: stats.pending_officers || 0,
                    inactive: stats.inactive_officers || 0,
                    departments: stats.total_departments || 0,
                },
                rawStats: stats,
            };
        });

        return NextResponse.json({
            success: true,
            officers: listPayload.officers,
            packageModules: listPayload.packageModules,
            pagination: listPayload.pagination,
            stats: listPayload.stats,
            payload: {
                officers: listPayload.officers,
                packageModules: listPayload.packageModules,
                stats: listPayload.rawStats,
            },
        });
    } catch (error: any) {
        console.error('Error fetching officers roster:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch officers roster.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminOfficerAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { body, imageFile } = await parseOfficerRequest(request);
        const {
            name,
            email,
            phone,
            department = 'General',
            designation = 'Officer',
            nid_number = null,
            gender = 'male',
            blood_group = null,
            date_of_birth = null,
            religion = null,
            address = null,
            permanent_address = null,
            joining_date = null,
            salary = 0.0,
            payroll_id = null,
            photo_url = null,
            photo_id = null,
            password = null,
            is_active = true,
            bio = null,
            permissions = {},
        } = body;

        if (!name || !String(name).trim()) {
            return NextResponse.json({ success: false, error: 'Officer full name is required.' }, { status: 400 });
        }
        if (!email || !String(email).trim()) {
            return NextResponse.json({ success: false, error: 'Officer email address is required.' }, { status: 400 });
        }
        if (!phone || !String(phone).trim()) {
            return NextResponse.json({ success: false, error: 'Officer contact phone number is required.' }, { status: 400 });
        }

        const trimmedEmail = String(email).trim().toLowerCase();
        const trimmedPhone = String(phone).trim();
        const trimmedDept = department ? String(department).trim() : 'General';
        if (!VALID_DEPARTMENTS.includes(trimmedDept)) {
            return NextResponse.json(
                { success: false, error: `Invalid department "${trimmedDept}". Allowed: ${VALID_DEPARTMENTS.join(', ')}.` },
                { status: 400 }
            );
        }

        const [emailAvail, phoneAvail] = await Promise.all([
            checkInstitutionEmailAvailability(website.id, trimmedEmail),
            checkInstitutionPhoneAvailability(website.id, trimmedPhone),
        ]);
        if (!emailAvail.available) {
            return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
        }
        if (!phoneAvail.available) {
            return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
        }
        try {
            await checkOfficerQuota(website.id, 1);
        } catch (quotaErr: any) {
            return NextResponse.json(
                { success: false, error: quotaErr.message, quotaExceeded: true },
                { status: quotaErr.status || 403 }
            );
        }

        let finalSalary = Math.max(0, Number(salary) || 0);
        let selectedPayroll: any = null;
        const targetPayrollId = payroll_id ?? body.payrollId ?? null;
        if (
            targetPayrollId &&
            String(targetPayrollId).trim() !== '' &&
            String(targetPayrollId) !== '0' &&
            String(targetPayrollId) !== 'none' &&
            String(targetPayrollId) !== 'null'
        ) {
            const parsedPayrollId = parsePositiveInt(targetPayrollId);
            if (!parsedPayrollId) {
                return NextResponse.json({ success: false, error: 'Invalid payroll scale ID.' }, { status: 400 });
            }
            const payrollCheck = await queryDb(
                `SELECT id, title, grade_code, basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                        provident_fund, tax_deduction, other_deductions, is_active
                 FROM website_officer_payrolls
                 WHERE id = $1 AND website_id = $2 LIMIT 1`,
                [parsedPayrollId, website.id]
            );
            if (payrollCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected officer payroll scale not found.' }, { status: 404 });
            }
            if (!payrollCheck.rows[0].is_active) {
                return NextResponse.json({ success: false, error: 'Selected officer payroll scale is inactive.' }, { status: 400 });
            }
            selectedPayroll = payrollCheck.rows[0];
            finalSalary = computePayrollNetSalary(selectedPayroll);
        }

        let uploadedPhotoUrl = photo_url?.trim() || null;
        let uploadedPhotoId = photo_id?.trim() || null;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(website.id).images.officers);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload officer photo.' }, { status: 500 });
            }
            uploadedPhotoUrl = uploadRes.secure_url;
            uploadedPhotoId = uploadRes.publicId || null;
        }

        const rawPass = password && String(password).trim()
            ? String(password).trim()
            : `Officer@${Math.floor(100000 + Math.random() * 900000)}`;
        const hashedPassword = await hashPassword(rawPass);
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const activeFlag = parseBoolFlag(is_active, true) ?? true;

        const insertOfficerRes = await queryDb(
            `INSERT INTO website_officers (
                website_id, name, email, phone, department, designation, nid_number,
                gender, blood_group, date_of_birth, religion, address, permanent_address,
                joining_date, salary, photo_url, photo_id, password, is_active, is_registered,
                verification_token, verification_token_expires, bio
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                $8, $9, $10, $11, $12, $13,
                COALESCE($14::date, CURRENT_DATE), $15, $16, $17, $18, $19, FALSE,
                $20, CURRENT_TIMESTAMP + INTERVAL '7 days', $21
            ) RETURNING *`,
            [
                website.id,
                String(name).trim(),
                trimmedEmail,
                trimmedPhone,
                trimmedDept,
                designation?.trim() || 'Officer',
                nid_number?.trim() || null,
                ['male', 'female', 'other'].includes(gender) ? gender : 'male',
                blood_group?.trim() || null,
                date_of_birth || null,
                religion?.trim() || null,
                address?.trim() || null,
                permanent_address?.trim() || null,
                joining_date || null,
                finalSalary,
                uploadedPhotoUrl,
                uploadedPhotoId,
                hashedPassword,
                activeFlag,
                verificationToken,
                bio?.trim() || null,
            ]
        );
        const createdOfficer = insertOfficerRes.rows[0];

        if (selectedPayroll) {
            await queryDb(
                `INSERT INTO website_officer_salaries (
                    website_id, officer_id, payroll_id, effective_date, status, remarks
                ) VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), 'active', 'Assigned on officer registration')
                ON CONFLICT (website_id, officer_id) DO UPDATE SET
                    payroll_id = EXCLUDED.payroll_id,
                    effective_date = EXCLUDED.effective_date,
                    status = EXCLUDED.status,
                    remarks = EXCLUDED.remarks,
                    updated_at = CURRENT_TIMESTAMP`,
                [website.id, createdOfficer.id, selectedPayroll.id, joining_date || null]
            );
            createdOfficer.payroll_id = selectedPayroll.id;
            createdOfficer.payroll_title = selectedPayroll.title;
            createdOfficer.payroll_grade_code = selectedPayroll.grade_code;
            createdOfficer.payroll_basic_salary = selectedPayroll.basic_salary;
        }

        if (permissions && typeof permissions === 'object') {
            const allMods = await queryDb(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
            const modMap: Record<string, number> = {};
            allMods.rows.forEach((m: any) => {
                modMap[m.slug] = m.id;
                modMap[String(m.id)] = m.id;
            });
            for (const [key, perm] of Object.entries(permissions as Record<string, any>)) {
                const p = perm as any;
                const moduleId =
                    modMap[key] ||
                    modMap[String(p.website_module_id ?? '')] ||
                    modMap[String(p.control_module_id ?? '')] ||
                    modMap[p.module_slug];
                if (moduleId) {
                    const canView = p.can_view !== undefined ? Boolean(p.can_view) : true;
                    const canCreate = Boolean(p.can_create);
                    const canEdit = Boolean(p.can_edit);
                    const canDelete = Boolean(p.can_delete);
                    await queryDb(
                        `INSERT INTO website_officer_permissions (
                            website_id, officer_id, control_module_id, website_module_id, can_view, can_create, can_edit, can_delete
                        ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7)
                        ON CONFLICT (officer_id, control_module_id) DO UPDATE SET
                            website_module_id = EXCLUDED.website_module_id,
                            can_view = EXCLUDED.can_view,
                            can_create = EXCLUDED.can_create,
                            can_edit = EXCLUDED.can_edit,
                            can_delete = EXCLUDED.can_delete`,
                        [website.id, createdOfficer.id, moduleId, canView, canCreate, canEdit, canDelete]
                    );
                }
            }
        }

        await Promise.all([
            invalidateOfficersCache(website.id),
            invalidateOfficerPayrollsCache(website.id),
            invalidateDocumentsCache(website.id),
        ]);

        const verificationUrl = buildOfficerVerificationUrl(website, verificationToken, request);
        let emailSent = false;
        let emailError = null;
        try {
            const emailHtml = buildStyledEmail({
                title: 'Officer Account Verification',
                institutionName: website.name,
                bodyHtml: `
                  <p style="margin: 0 0 14px 0;">Dear ${String(name).trim()},</p>
                  <p style="margin: 0 0 14px 0;">You have been registered as an officer (${designation?.trim() || 'Officer'} - ${trimmedDept}) at ${website.name}.</p>
                  <p style="margin: 0;">Click the verification button below to confirm your account and configure your portal password.</p>
                `,
                actionUrl: verificationUrl,
                actionText: 'Verify Your Account',
                footerNote: 'This verification link is valid for 7 days.',
            });
            await sendEmail({
                to: trimmedEmail,
                toName: String(name).trim(),
                fromName: website.name || undefined,
                subject: `${website.name} - Verify Your Officer Account`,
                html: emailHtml,
                text: `Dear ${String(name).trim()},\n\nYou have been registered as an officer at ${website.name}.\n\nClick the link below to verify your account and configure your portal password:\n${verificationUrl}\n\nThis verification link is valid for 7 days.`,
                websiteId: website.id,
                recipientType: 'officer',
                recipientId: createdOfficer.id,
                purpose: 'officer_verification',
            });
            emailSent = true;
        } catch (mailErr: any) {
            emailError = mailErr.message;
            console.warn('[Admin Officer Create] Email dispatch note:', mailErr.message);
        }

        delete createdOfficer.password;
        delete createdOfficer.two_factor_code;
        delete createdOfficer.two_factor_expires;

        return NextResponse.json(
            {
                success: true,
                officer: createdOfficer,
                verificationUrl,
                emailSent,
                emailError: emailSent ? null : emailError,
                message: emailSent
                    ? 'Officer created successfully! Verification invitation has been dispatched to their email.'
                    : 'Officer created successfully. Verification link generated.',
            },
            { status: 201 }
        );
    } catch (error: any) {
        console.error('Error creating officer:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to create officer.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyAdminOfficerAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { body, imageFile } = await parseOfficerRequest(request);
        const {
            id,
            name,
            email,
            phone,
            department,
            designation,
            nid_number,
            gender,
            blood_group,
            date_of_birth,
            religion,
            address,
            permanent_address,
            joining_date,
            salary,
            payroll_id,
            photo_url,
            photo_id,
            password,
            is_active,
            bio,
            permissions,
        } = body;

        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid officer ID is required for updating.' }, { status: 400 });
        }

        const checkRes = await queryDb(
            `SELECT id, password, photo_id FROM website_officers WHERE website_id = $1 AND id = $2 LIMIT 1`,
            [website.id, parsedId]
        );
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Officer not found or access denied.' }, { status: 404 });
        }
        const currentOfficer = checkRes.rows[0];

        if (email && String(email).trim()) {
            const emailAvail = await checkInstitutionEmailAvailability(website.id, String(email).trim(), {
                excludeRole: 'officer',
                excludeId: parsedId,
            });
            if (!emailAvail.available) {
                return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
            }
        }
        if (phone && String(phone).trim()) {
            const phoneAvail = await checkInstitutionPhoneAvailability(website.id, String(phone).trim(), {
                excludeRole: 'officer',
                excludeId: parsedId,
            });
            if (!phoneAvail.available) {
                return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
            }
        }

        let validDept: string | null = null;
        if (department !== undefined) {
            const trimmedDept = String(department).trim();
            if (!VALID_DEPARTMENTS.includes(trimmedDept)) {
                return NextResponse.json(
                    { success: false, error: `Invalid department "${trimmedDept}". Allowed: ${VALID_DEPARTMENTS.join(', ')}.` },
                    { status: 400 }
                );
            }
            validDept = trimmedDept;
        }

        const targetPayrollId = payroll_id !== undefined ? payroll_id : body.payrollId;
        let selectedPayroll: any = null;
        let computedSalary: number | undefined = undefined;
        if (targetPayrollId !== undefined) {
            if (
                targetPayrollId &&
                String(targetPayrollId).trim() !== '' &&
                String(targetPayrollId) !== '0' &&
                String(targetPayrollId) !== 'null' &&
                String(targetPayrollId) !== 'none'
            ) {
                const parsedPayrollId = parsePositiveInt(targetPayrollId);
                if (!parsedPayrollId) {
                    return NextResponse.json({ success: false, error: 'Invalid payroll scale ID.' }, { status: 400 });
                }
                const payrollCheck = await queryDb(
                    `SELECT id, title, grade_code, basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                            provident_fund, tax_deduction, other_deductions
                     FROM website_officer_payrolls WHERE id = $1 AND website_id = $2 LIMIT 1`,
                    [parsedPayrollId, website.id]
                );
                if (payrollCheck.rows.length === 0) {
                    return NextResponse.json({ success: false, error: 'Target payroll scale not found.' }, { status: 404 });
                }
                selectedPayroll = payrollCheck.rows[0];
                computedSalary = computePayrollNetSalary(selectedPayroll);
            } else {
                computedSalary = 0.0;
            }
        }

        let nextPhotoUrl = photo_url !== undefined ? (photo_url?.trim() || null) : undefined;
        let nextPhotoId = photo_id !== undefined ? (photo_id?.trim() || null) : undefined;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(website.id).images.officers);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement officer photo.' }, { status: 500 });
            }
            nextPhotoUrl = uploadRes.secure_url;
            nextPhotoId = uploadRes.publicId || null;
        } else if (nextPhotoUrl === null && photo_id === undefined) {
            nextPhotoId = null;
        }

        let passwordHash = currentOfficer.password;
        if (password && String(password).trim()) {
            passwordHash = await hashPassword(String(password).trim());
        }

        const finalSalaryToUpdate =
            computedSalary !== undefined
                ? computedSalary
                : salary !== undefined && salary !== null && salary !== ''
                    ? Math.max(0, Number(salary) || 0)
                    : null;

        const parsedIsActive = parseBoolFlag(is_active, true);

        const updateRes = await queryDb(
            `UPDATE website_officers SET
                name = COALESCE($1, name),
                email = COALESCE($2, email),
                phone = COALESCE($3, phone),
                department = COALESCE($4, department),
                designation = COALESCE($5, designation),
                nid_number = CASE WHEN $6::boolean THEN $7 ELSE nid_number END,
                gender = COALESCE($8, gender),
                blood_group = CASE WHEN $9::boolean THEN $10 ELSE blood_group END,
                date_of_birth = CASE WHEN $11::boolean THEN $12::date ELSE date_of_birth END,
                religion = CASE WHEN $13::boolean THEN $14 ELSE religion END,
                address = CASE WHEN $15::boolean THEN $16 ELSE address END,
                permanent_address = CASE WHEN $17::boolean THEN $18 ELSE permanent_address END,
                joining_date = COALESCE($19::date, joining_date),
                salary = COALESCE($20, salary),
                photo_url = CASE WHEN $21::boolean THEN $22 ELSE photo_url END,
                photo_id = CASE WHEN $23::boolean THEN $24 ELSE photo_id END,
                password = $25,
                is_active = COALESCE($26, is_active),
                bio = CASE WHEN $27::boolean THEN $28 ELSE bio END,
                updated_at = CURRENT_TIMESTAMP
             WHERE website_id = $29 AND id = $30
             RETURNING *`,
            [
                name?.trim() || null,
                email?.trim()?.toLowerCase() || null,
                phone?.trim() || null,
                validDept,
                designation?.trim() || null,
                nid_number !== undefined,
                nid_number !== undefined ? nid_number?.trim() || null : null,
                gender && ['male', 'female', 'other'].includes(gender) ? gender : null,
                blood_group !== undefined,
                blood_group !== undefined ? blood_group?.trim() || null : null,
                date_of_birth !== undefined,
                date_of_birth !== undefined ? date_of_birth || null : null,
                religion !== undefined,
                religion !== undefined ? religion?.trim() || null : null,
                address !== undefined,
                address !== undefined ? address?.trim() || null : null,
                permanent_address !== undefined,
                permanent_address !== undefined ? permanent_address?.trim() || null : null,
                joining_date || null,
                finalSalaryToUpdate,
                nextPhotoUrl !== undefined,
                nextPhotoUrl ?? null,
                nextPhotoId !== undefined,
                nextPhotoId ?? null,
                passwordHash,
                parsedIsActive !== undefined ? parsedIsActive : null,
                bio !== undefined,
                bio !== undefined ? bio?.trim() || null : null,
                website.id,
                parsedId,
            ]
        );

        const updatedOfficer = updateRes.rows[0];

        if (currentOfficer.photo_id && nextPhotoId !== undefined && currentOfficer.photo_id !== nextPhotoId) {
            deleteImage(currentOfficer.photo_id).catch(() => {});
        }

        if (targetPayrollId !== undefined) {
            if (selectedPayroll) {
                await queryDb(
                    `INSERT INTO website_officer_salaries (
                        website_id, officer_id, payroll_id, effective_date, status, remarks
                    ) VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), 'active', 'Updated from officer profile')
                    ON CONFLICT (website_id, officer_id) DO UPDATE SET
                        payroll_id = EXCLUDED.payroll_id,
                        effective_date = COALESCE(EXCLUDED.effective_date, website_officer_salaries.effective_date),
                        status = 'active',
                        remarks = 'Updated from officer profile',
                        updated_at = CURRENT_TIMESTAMP`,
                    [website.id, parsedId, selectedPayroll.id, joining_date || null]
                );
                updatedOfficer.payroll_id = selectedPayroll.id;
                updatedOfficer.payroll_title = selectedPayroll.title;
                updatedOfficer.payroll_grade_code = selectedPayroll.grade_code;
                updatedOfficer.payroll_basic_salary = selectedPayroll.basic_salary;
            } else {
                await queryDb(`DELETE FROM website_officer_salaries WHERE website_id = $1 AND officer_id = $2`, [website.id, parsedId]);
                updatedOfficer.payroll_id = null;
                updatedOfficer.payroll_title = null;
                updatedOfficer.payroll_grade_code = null;
                updatedOfficer.payroll_basic_salary = null;
            }
        }

        if (permissions && typeof permissions === 'object') {
            const allMods = await queryDb(`SELECT id, slug FROM website_control_modules WHERE is_active = TRUE`);
            const modMap: Record<string, number> = {};
            allMods.rows.forEach((m: any) => {
                modMap[m.slug] = m.id;
                modMap[String(m.id)] = m.id;
            });
            for (const [key, perm] of Object.entries(permissions as Record<string, any>)) {
                const p = perm as any;
                const moduleId =
                    modMap[key] ||
                    modMap[String(p.website_module_id ?? '')] ||
                    modMap[String(p.control_module_id ?? '')] ||
                    modMap[p.module_slug];
                if (moduleId) {
                    const canView = p.can_view !== undefined ? Boolean(p.can_view) : true;
                    const canCreate = Boolean(p.can_create);
                    const canEdit = Boolean(p.can_edit);
                    const canDelete = Boolean(p.can_delete);
                    await queryDb(
                        `INSERT INTO website_officer_permissions (
                            website_id, officer_id, control_module_id, website_module_id, can_view, can_create, can_edit, can_delete
                        ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7)
                        ON CONFLICT (officer_id, control_module_id) DO UPDATE SET
                            website_module_id = EXCLUDED.website_module_id,
                            can_view = EXCLUDED.can_view,
                            can_create = EXCLUDED.can_create,
                            can_edit = EXCLUDED.can_edit,
                            can_delete = EXCLUDED.can_delete`,
                        [website.id, parsedId, moduleId, canView, canCreate, canEdit, canDelete]
                    );
                }
            }
        }

        if (parsedIsActive === false) {
            await revokeAllOfficerSessions(parsedId, website.id);
        }

        await Promise.all([
            invalidateOfficersCache(website.id),
            invalidateOfficerPayrollsCache(website.id),
            invalidateDocumentsCache(website.id),
        ]);

        delete updatedOfficer.password;
        delete updatedOfficer.two_factor_code;
        delete updatedOfficer.two_factor_expires;

        return NextResponse.json({
            success: true,
            officer: updatedOfficer,
            message: 'Officer profile and payroll updated successfully.',
        });
    } catch (error: any) {
        console.error('Error updating officer:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to update officer.' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminOfficerAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const parsedId = parsePositiveInt(searchParams.get('id'));
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid officer ID is required.' }, { status: 400 });
        }

        await revokeAllOfficerSessions(parsedId, website.id);
        const deleteRes = await queryDb(
            `DELETE FROM website_officers WHERE website_id = $1 AND id = $2 RETURNING id, name, photo_id`,
            [website.id, parsedId]
        );
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Officer not found or already deleted.' }, { status: 404 });
        }
        if (deleteRes.rows[0].photo_id) {
            deleteImage(deleteRes.rows[0].photo_id).catch(() => {});
        }

        await Promise.all([
            invalidateOfficersCache(website.id),
            invalidateOfficerPayrollsCache(website.id),
            invalidateDocumentsCache(website.id),
        ]);

        return NextResponse.json({
            success: true,
            message: `Officer ${deleteRes.rows[0].name} removed successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting officer:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete officer.' }, { status: 500 });
    }
}
