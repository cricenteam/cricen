import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const config = await getWebsiteAcademicConfig(website.id);
        const [deptsRes, classesRes, sectionsRes, sessionsRes, semestersRes] = await Promise.all([
            config.use_department ? queryDb(`SELECT name FROM website_departments WHERE website_id = $1 LIMIT 2`, [website.id]) : Promise.resolve({ rows: [] }),
            config.use_class ? queryDb(`SELECT name FROM website_classes WHERE website_id = $1 LIMIT 2`, [website.id]) : Promise.resolve({ rows: [] }),
            config.use_section ? queryDb(`SELECT name FROM website_sections WHERE website_id = $1 LIMIT 2`, [website.id]) : Promise.resolve({ rows: [] }),
            config.use_session ? queryDb(`SELECT name FROM website_sessions WHERE website_id = $1 LIMIT 2`, [website.id]) : Promise.resolve({ rows: [] }),
            config.use_semester ? queryDb(`SELECT name FROM website_semesters WHERE website_id = $1 LIMIT 2`, [website.id]) : Promise.resolve({ rows: [] }),
        ]);
        const buildRow = (idx: number, reg: string, roll: string) => {
            const row: any = {
                'Registration No': reg,
                'Roll No': roll,
                'Student Type': idx === 0 ? 'regular' : 'regular',
            };
            if (config.use_department) {
                row[config.labels?.department || 'Department'] = deptsRes.rows[idx]?.name || deptsRes.rows[0]?.name || 'Science';
            }
            if (config.use_session) {
                row[config.labels?.session || 'Session'] = sessionsRes.rows[idx]?.name || sessionsRes.rows[0]?.name || '2026-2027';
            }
            if (config.use_semester) {
                row[config.labels?.semester || 'Semester'] = semestersRes.rows[idx]?.name || semestersRes.rows[0]?.name || '1st Semester';
            }
            if (config.use_class) {
                row[config.labels?.class || 'Class'] = classesRes.rows[idx]?.name || classesRes.rows[0]?.name || 'Class 10';
            }
            if (config.use_section) {
                row[config.labels?.section || 'Section'] = sectionsRes.rows[idx]?.name || sectionsRes.rows[0]?.name || (idx === 0 ? 'Section A' : 'Section B');
            }
            return row;
        };
        const data = [
            buildRow(0, '2026-001', '101'),
            buildRow(1, '2026-002', '102'),
        ];
        const worksheet = XLSX.utils.json_to_sheet(data);
        worksheet['!cols'] = Object.keys(data[0]).map(() => ({ wch: 20 }));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Students_Template');
        const buf = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        return new NextResponse(buf, {
            status: 200,
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': 'attachment; filename="student_registration_template.xlsx"',
            },
        });
    }
    catch (error: any) {
        console.error('Error generating student registration template:', error);
        return NextResponse.json({ success: false, error: 'Failed to generate spreadsheet template.' }, { status: 500 });
    }
}
