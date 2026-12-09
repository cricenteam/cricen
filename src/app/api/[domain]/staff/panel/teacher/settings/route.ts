import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getTeacherActionPermissions, verifyTeacherStaffAccess } from 'src/lib/middleware/teacher-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
    fetchTeacherSettingsCache,
    invalidateTeacherSettingsCache,
    invalidateTeachersCache,
} from 'src/lib/redis/redisClient';

const SETTINGS_MODULES = ['teacher-settings'];

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'view', SETTINGS_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const academicConfig = await getWebsiteAcademicConfig(website);

        const cached = await fetchTeacherSettingsCache(website.id, async () => {
            let settingsRes = await queryDb(
                `SELECT * FROM website_teacher_settings WHERE website_id = $1 LIMIT 1`,
                [website.id]
            );
            if (settingsRes.rows.length === 0) {
                settingsRes = await queryDb(
                    `INSERT INTO website_teacher_settings (
                       website_id, require_verification, enable_two_factor, allow_password_recovery,
                       max_daily_periods, check_in_grace_minutes, default_probation_months, id_card_prefix
                     ) VALUES ($1, TRUE, FALSE, TRUE, 6, 15, 6, 'FAC-')
                     ON CONFLICT (website_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
                     RETURNING *`,
                    [website.id]
                );
            }

            const [statsRes, desigCountRes, deptCountRes] = await Promise.all([
                queryDb(
                    `SELECT
                       COUNT(*)::int AS total_teachers,
                       COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_teachers,
                       COUNT(*) FILTER (WHERE is_active = FALSE)::int AS inactive_teachers,
                       COUNT(*) FILTER (WHERE is_registered = TRUE)::int AS registered_teachers
                     FROM website_teachers
                     WHERE website_id = $1`,
                    [website.id]
                ),
                queryDb(
                    `SELECT COUNT(*)::int AS total_designations
                     FROM website_teacher_designation
                     WHERE website_id = $1 AND is_active = TRUE`,
                    [website.id]
                ),
                academicConfig.use_department
                    ? queryDb(`SELECT COUNT(*)::int AS total_departments FROM website_departments WHERE website_id = $1 AND is_active = TRUE`, [website.id])
                    : Promise.resolve({ rows: [{ total_departments: 0 }] }),
            ]);

            const baseStats = statsRes.rows[0] || {
                total_teachers: 0,
                active_teachers: 0,
                inactive_teachers: 0,
                registered_teachers: 0,
            };

            return {
                settings: settingsRes.rows[0],
                stats: {
                    ...baseStats,
                    total_designations: desigCountRes.rows[0]?.total_designations || 0,
                    total_departments: deptCountRes.rows[0]?.total_departments || 0,
                },
            };
        });

        return NextResponse.json({
            success: true,
            settings: cached.settings,
            stats: cached.stats,
            academicConfig,
            permissions: getTeacherActionPermissions(auth, SETTINGS_MODULES),
        });
    } catch (error: any) {
        console.error('Error fetching teacher settings:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch settings.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'edit', SETTINGS_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const {
            require_verification = true,
            enable_two_factor = false,
            allow_password_recovery = true,
            max_daily_periods = 6,
            check_in_grace_minutes = 15,
            default_probation_months = 6,
            id_card_prefix = 'FAC-',
            custom_rules = {},
        } = body;

        const cleanPrefix = String(id_card_prefix || 'FAC-').trim().slice(0, 50) || 'FAC-';

        const upsertRes = await queryDb(
            `INSERT INTO website_teacher_settings (
               website_id, require_verification, enable_two_factor, allow_password_recovery,
               max_daily_periods, check_in_grace_minutes, default_probation_months, id_card_prefix, custom_rules,
               updated_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
             ON CONFLICT (website_id) DO UPDATE SET
               require_verification = EXCLUDED.require_verification,
               enable_two_factor = EXCLUDED.enable_two_factor,
               allow_password_recovery = EXCLUDED.allow_password_recovery,
               max_daily_periods = EXCLUDED.max_daily_periods,
               check_in_grace_minutes = EXCLUDED.check_in_grace_minutes,
               default_probation_months = EXCLUDED.default_probation_months,
               id_card_prefix = EXCLUDED.id_card_prefix,
               custom_rules = EXCLUDED.custom_rules,
               updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
                website.id,
                Boolean(require_verification),
                Boolean(enable_two_factor),
                Boolean(allow_password_recovery),
                Math.max(1, Math.min(24, parseInt(max_daily_periods, 10) || 6)),
                Math.max(0, Math.min(180, parseInt(check_in_grace_minutes, 10) || 15)),
                Math.max(0, Math.min(60, parseInt(default_probation_months, 10) || 6)),
                cleanPrefix,
                JSON.stringify(custom_rules || {}),
            ]
        );

        await Promise.all([
            invalidateTeacherSettingsCache(website.id),
            invalidateTeachersCache(website.id),
        ]);

        return NextResponse.json({
            success: true,
            settings: upsertRes.rows[0],
            message: 'Teacher settings updated successfully.',
        });
    } catch (error: any) {
        console.error('Error saving teacher settings:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to save settings.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    return POST(request, context);
}
