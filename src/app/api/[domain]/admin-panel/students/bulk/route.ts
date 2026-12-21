import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getWebsiteHeadcountUsageAndLimits } from 'src/lib/database/usageLimiter';
import { invalidateStudentsCache, invalidateStudentVerifyCache } from 'src/lib/redis/redisClient';
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const contentType = request.headers.get('content-type') || '';
        let rawRows: any[] = [];
        let bodyOptions: any = {};
        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            const file = formData.get('file');
            if (!file || typeof file === 'string') {
                return NextResponse.json({ success: false, error: 'Excel or CSV file is required.' }, { status: 400 });
            }
            const buffer = Buffer.from(await file.arrayBuffer());
            const workbook = XLSX.read(buffer, { type: 'buffer' });
            const firstSheetName = workbook.SheetNames[0];
            if (!firstSheetName) {
                return NextResponse.json({ success: false, error: 'Spreadsheet has no sheets.' }, { status: 400 });
            }
            const worksheet = workbook.Sheets[firstSheetName];
            rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
        }
        else {
            const body = await request.json();
            bodyOptions = body || {};
            rawRows = Array.isArray(body.students) ? body.students : (Array.isArray(body) ? body : []);
        }
        const defaultStudentType = String(bodyOptions.student_type || 'regular').toLowerCase() === 'irregular' ? 'irregular' : 'regular';
        const bulkAssignFee = Boolean(bodyOptions.assign_admission_fee || (bodyOptions.admission_fee_amount && Number(bodyOptions.admission_fee_amount) > 0));
        const bulkFeeAmount = bulkAssignFee ? Number(bodyOptions.admission_fee_amount || 0) : 0;
        const bulkFeeTitle = String(bodyOptions.admission_fee_title || 'Student Admission Fee').trim();
        const bulkFeeCurrency = String(bodyOptions.admission_fee_currency || 'BDT').trim().toUpperCase();
        if (!rawRows || rawRows.length === 0) {
            return NextResponse.json({ success: false, error: 'No student records found to import.' }, { status: 400 });
        }
        const config = await getWebsiteAcademicConfig(website.id);
        const deptLabel = config.labels?.department || 'Department';
        const classLabel = config.labels?.class || 'Class';
        const sectionLabel = config.labels?.section || 'Section';
        const sessionLabel = config.labels?.session || 'Session';
        const semesterLabel = config.labels?.semester || 'Semester';
        const [deptsRes, classesRes, sectionsRes, sessionsRes, semestersRes] = await Promise.all([
            queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1`, [website.id]),
            queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1`, [website.id]),
            queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1`, [website.id]),
            queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1`, [website.id]),
            queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1`, [website.id]),
        ]);
        const deptsList = deptsRes.rows;
        const classesList = classesRes.rows;
        const sectionsList = sectionsRes.rows;
        const sessionsList = sessionsRes.rows;
        const semestersList = semestersRes.rows;
        const pickCell = (row: any, keys: string[]) => {
            for (const key of keys) {
                if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
                    return row[key];
                }
            }
            const lowerEntries = Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v]);
            for (const key of keys) {
                const match = lowerEntries.find(([lk]) => lk === key.trim().toLowerCase());
                if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
                    return match[1];
                }
            }
            return '';
        };
        const findDepartmentId = (val: any) => {
            if (!val)
                return null;
            const str = String(val).trim().toLowerCase();
            const found = deptsList.find((d: any) => (d.code && d.code.toLowerCase() === str) || d.name.toLowerCase() === str || String(d.id) === str);
            return found ? found.id : null;
        };
        const findClassId = (val: any) => {
            if (!val)
                return null;
            const str = String(val).trim().toLowerCase();
            const found = classesList.find((c: any) => (c.code && c.code.toLowerCase() === str) || c.name.toLowerCase() === str || String(c.id) === str);
            return found ? found.id : null;
        };
        const findSectionId = (val: any) => {
            if (!val)
                return null;
            const str = String(val).trim().toLowerCase();
            const found = sectionsList.find((s: any) => s.name.toLowerCase() === str || String(s.id) === str);
            return found ? found.id : null;
        };
        const findSessionId = (val: any) => {
            if (!val)
                return null;
            const str = String(val).trim().toLowerCase();
            const found = sessionsList.find((s: any) => s.name.toLowerCase() === str || String(s.id) === str);
            return found ? found.id : null;
        };
        const findSemesterId = (val: any) => {
            if (!val)
                return null;
            const str = String(val).trim().toLowerCase();
            const found = semestersList.find((s: any) => (s.code && s.code.toLowerCase() === str) || s.name.toLowerCase() === str || String(s.id) === str);
            return found ? found.id : null;
        };
        const results: { total: number; successful: number; failed: number; created: any[]; errors: any[] } = {
            total: rawRows.length,
            successful: 0,
            failed: 0,
            created: [],
            errors: [],
        };
        const headcountLimits = await getWebsiteHeadcountUsageAndLimits(website.id);
        if (headcountLimits.studentsRemaining <= 0) {
            return NextResponse.json(
                {
                    success: false,
                    quotaExceeded: true,
                    error: `Students limit reached (${headcountLimits.activeStudents}/${headcountLimits.maxStudents} active under "${headcountLimits.packageName}" plan). Please upgrade your package to bulk import more students.`,
                },
                { status: 403 }
            );
        }
        const seenRegistrations = new Set<string>();
        for (let i = 0; i < rawRows.length; i++) {
            const row = rawRows[i];
            const rowIdx = i + 1;
            if (headcountLimits.activeStudents + results.successful >= headcountLimits.maxStudents) {
                results.failed++;
                results.errors.push({
                    row: rowIdx,
                    error: `Package student limit (${headcountLimits.maxStudents}) reached. Remaining rows skipped.`,
                });
                continue;
            }
            const rawReg = String(pickCell(row, ['Registration No', 'Registration Number', 'Registration', 'registration_no', 'reginumber', 'Reg No']) || '').trim().replace(/^REG-?/i, '');
            const deptInput = pickCell(row, [deptLabel, 'Department', 'Department Name', 'department_id', 'department']);
            const classInput = pickCell(row, [classLabel, 'Class', 'Class Code', 'Class Name', 'class_id', 'class']);
            const sectionInput = pickCell(row, [sectionLabel, 'Section', 'Section Name', 'section_id', 'section']);
            const sessionInput = pickCell(row, [sessionLabel, 'Academic Year', 'Session', 'Session Name', 'session_id', 'session']);
            const semesterInput = pickCell(row, [semesterLabel, 'Semester', 'Semester Name', 'Semester Code', 'semester_id', 'semester']);
            const rollNo = String(pickCell(row, ['Roll No', 'Roll Number', 'Roll', 'roll_no']) || '').trim() || null;
            if (!rawReg) {
                results.failed++;
                results.errors.push({ row: rowIdx, error: 'Registration number is missing.' });
                continue;
            }
            const resolvedClassId = config.use_class ? findClassId(classInput) : null;
            if (config.use_class && config.require_class && !resolvedClassId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${classLabel} "${classInput || 'Blank'}" could not be matched.` });
                continue;
            }
            if (config.use_class && classInput && !resolvedClassId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${classLabel} "${classInput}" could not be matched.` });
                continue;
            }
            const explicitDeptId = config.use_department ? findDepartmentId(deptInput) : null;
            if (config.use_department && deptInput && !explicitDeptId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${deptLabel} "${deptInput}" could not be matched.` });
                continue;
            }
            const resolvedDeptId = config.use_department ? explicitDeptId : null;
            if (config.use_department && config.require_department && !resolvedDeptId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${deptLabel} is required.` });
                continue;
            }
            const explicitSessionId = config.use_session ? findSessionId(sessionInput) : null;
            if (config.use_session && sessionInput && !explicitSessionId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${sessionLabel} "${sessionInput}" could not be matched.` });
                continue;
            }
            const resolvedSessionId = config.use_session ? explicitSessionId : null;
            if (config.use_session && config.require_session && !resolvedSessionId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${sessionLabel} is required.` });
                continue;
            }
            const explicitSemesterId = config.use_semester ? findSemesterId(semesterInput) : null;
            if (config.use_semester && semesterInput && !explicitSemesterId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${semesterLabel} "${semesterInput}" could not be matched.` });
                continue;
            }
            const resolvedSemesterId = config.use_semester ? explicitSemesterId : null;
            if (config.use_semester && config.require_semester && !resolvedSemesterId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${semesterLabel} is required.` });
                continue;
            }
            const resolvedSectionId = config.use_section ? findSectionId(sectionInput) : null;
            if (config.use_section && sectionInput && !resolvedSectionId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${sectionLabel} "${sectionInput}" could not be matched.` });
                continue;
            }
            if (config.use_section && config.require_section && !resolvedSectionId) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: rawReg, error: `${sectionLabel} is required.` });
                continue;
            }
            const regNo = rawReg;
            const normReg = regNo.toLowerCase();
            if (seenRegistrations.has(normReg)) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: regNo, error: 'Duplicate registration number in batch. Student registration must be unique.' });
                continue;
            }
            const regCheck = await queryDb(
                `SELECT id FROM website_students
                 WHERE website_id = $1
                   AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2))
                 LIMIT 1`,
                [website.id, regNo]
            );
            if (regCheck.rows.length > 0) {
                results.failed++;
                results.errors.push({ row: rowIdx, registration_no: regNo, error: 'Registration number already exists. Student registration must be unique.' });
                continue;
            }
            seenRegistrations.add(normReg);
            try {
                const rowTypeRaw = String(pickCell(row, ['Student Type', 'student_type', 'Type']) || defaultStudentType).trim().toLowerCase();
                const rowStudentType = rowTypeRaw === 'irregular' ? 'irregular' : 'regular';
                const rowFeeRequired = bulkAssignFee && bulkFeeAmount > 0;
                const insertRes = await queryDb(`INSERT INTO website_students (
              website_id, department_id, session_id, semester_id, class_id, section_id,
              registration_no, roll_no, is_completed, student_type,
              admission_fee_required, admission_fee_amount, admission_fee_paid
           )
           VALUES (
              $1, $2, $3, $4, $5, $6,
              $7, $8, FALSE, $9, $10, $11, FALSE
           )
           RETURNING id, registration_no, roll_no, department_id, class_id, section_id, session_id, semester_id, student_type, is_completed, admission_fee_required, admission_fee_amount`, [
                    website.id,
                    resolvedDeptId,
                    resolvedSessionId,
                    resolvedSemesterId,
                    resolvedClassId,
                    resolvedSectionId,
                    regNo,
                    rollNo || null,
                    rowStudentType,
                    rowFeeRequired,
                    rowFeeRequired ? bulkFeeAmount : 0,
                ]);
                const newStudent = insertRes.rows[0];
                if (rowFeeRequired) {
                    const invNo = `ADM-${Date.now().toString(36).toUpperCase()}-${newStudent.id}`;
                    const feeRes = await queryDb(
                        `INSERT INTO website_education_fee_payments (
                            website_id, student_id, department_id, session_id, semester_id, class_id, section_id,
                            invoice_no, title, fee_type, amount, fine_amount, paid_amount, payment_status, currency
                         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'admission', $10, 0, 0, 'unpaid', $11)
                         RETURNING id`,
                        [
                            website.id,
                            newStudent.id,
                            resolvedDeptId,
                            resolvedSessionId,
                            resolvedSemesterId,
                            resolvedClassId,
                            resolvedSectionId,
                            invNo,
                            bulkFeeTitle,
                            bulkFeeAmount,
                            bulkFeeCurrency,
                        ]
                    );
                    if (feeRes.rows[0]?.id) {
                        await queryDb(`UPDATE website_students SET admission_fee_payment_id = $1 WHERE id = $2 AND website_id = $3`, [feeRes.rows[0].id, newStudent.id, website.id]);
                    }
                }
                results.successful++;
                results.created.push({
                    row: rowIdx,
                    id: newStudent.id,
                    registration_no: newStudent.registration_no,
                    roll_no: newStudent.roll_no,
                    is_completed: newStudent.is_completed,
                });
            }
            catch (insertErr: any) {
                results.failed++;
                const isUniqueErr = insertErr?.code === '23505';
                results.errors.push({
                    row: rowIdx,
                    registration_no: regNo,
                    error: isUniqueErr
                        ? 'Registration number already exists. Student registration must be unique.'
                        : (insertErr.message || 'Database insert failed.'),
                });
            }
        }
        if (results.successful > 0) {
            await Promise.all([
                invalidateStudentsCache(website.id),
                invalidateStudentVerifyCache(website.id),
            ]);
        }
        return NextResponse.json({
            success: true,
            message: `Batch import complete. Successfully imported ${results.successful} of ${results.total} students.`,
            payload: results,
        });
    }
    catch (error: any) {
        console.error('Error in bulk student import:', error);
        return NextResponse.json({ success: false, error: 'Bulk import failed: ' + error.message }, { status: 500 });
    }
}
