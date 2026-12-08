import { NextResponse } from 'next/server';
import { query } from 'src/lib/database/db';
import { verifyStaffClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { getStaffModuleActionPermissions } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

const CLASSROOM_MODULES = ['lms', 'routine', 'classrooms', 'classroom', 'classes', 'sis'];

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffClassroomAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const [classesRes, sessionsRes] = await Promise.all([
            academicConfig.use_class
                ? query(`SELECT id, name AS class_name, code
                         FROM website_classes
                         WHERE website_id = $1
                         ORDER BY name ASC`, [auth.website.id])
                : Promise.resolve({ rows: [] }),
            academicConfig.use_session
                ? query(`SELECT id, name AS session_name, (status = 'active') AS is_current
                         FROM website_sessions
                         WHERE website_id = $1
                         ORDER BY (status = 'active') DESC, name DESC`, [auth.website.id])
                : Promise.resolve({ rows: [] }),
        ]);
        const permissions = auth.actor?.type === 'officer'
            ? { canView: true, canCreate: true, canEdit: true, canDelete: true }
            : getStaffModuleActionPermissions(auth, CLASSROOM_MODULES);
        return NextResponse.json({
            success: true,
            academicConfig,
            locked: !academicConfig.use_class || !academicConfig.use_session,
            permissions,
            classes: classesRes.rows,
            sessions: sessionsRes.rows
        });
    }
    catch (error: any) {
        console.error('Error in staff classroom meta:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
