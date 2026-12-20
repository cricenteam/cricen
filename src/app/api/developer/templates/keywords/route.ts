import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { queryDb } from 'src/lib/database/db';
import { DATA_CATEGORIES, getDefaultMergeTagsForTask, TemplateMergeTag } from 'src/lib/templates/mergeTags';
import { resolveTaskConfig, ALL_TASKS } from 'src/lib/templates/templateTables';

const TASK_SCHEMA_TABLES: Record<string, string[]> = {
  student_id_card: ['websites', 'website_students', 'website_student_info', 'website_student_guardians', 'website_student_ids', 'website_departments', 'website_classes', 'website_semesters', 'website_sessions', 'website_sections'],
  teacher_id_card: ['websites', 'website_teachers', 'website_teacher_designation', 'website_teacher_ids', 'website_departments'],
  officer_id_card: ['websites', 'website_officers', 'website_officer_ids'],
  club_member_card: ['websites', 'website_clubs', 'website_student_club_members', 'website_club_member_ids', 'website_students', 'website_student_info'],
  developer_id_card: ['developers', 'developer_roles'],
  certificate: ['websites', 'website_student_certificates', 'website_students', 'website_student_info', 'website_teachers', 'website_officers', 'website_departments', 'website_classes'],
  tc: ['websites', 'website_student_tcs', 'website_students', 'website_student_info', 'website_student_guardians', 'website_classes', 'website_sessions'],
  testimonial: ['websites', 'website_student_testimonials', 'website_students', 'website_student_info', 'website_student_guardians', 'website_classes', 'website_sessions'],
  admit_card: ['websites', 'website_exams', 'website_students', 'website_student_info', 'website_admissions', 'website_admission_applicants'],
  payment_receipt: ['websites', 'website_fee_payments', 'website_students', 'website_student_info', 'website_classes'],
};

const SKIP_COLS = new Set(['password_hash', 'password', 'secret_key', 'api_secret', 'token']);

export async function GET(request: any) {
  try {
    const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'view');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const { searchParams } = new URL(request.url);
    const taskOrCategory = searchParams.get('task') || searchParams.get('category') || 'student_id_card';
    const task = resolveTaskConfig(taskOrCategory) || ALL_TASKS[0];
    const baseTags = getDefaultMergeTagsForTask(task.key);
    const seenTags = new Set(baseTags.map((t) => t.tag));

    const targetTables = TASK_SCHEMA_TABLES[task.category] || TASK_SCHEMA_TABLES.student_id_card;
    let dbKeywords: TemplateMergeTag[] = [];

    try {
      const colRes = await queryDb(
        `SELECT table_name, column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = ANY($1::text[])
         ORDER BY table_name ASC, ordinal_position ASC`,
        [targetTables]
      );

      for (const row of colRes.rows || []) {
        const col = String(row.column_name || '').trim();
        if (!col || SKIP_COLS.has(col) || col === 'id' || col === 'website_id') continue;
        const tag = `{{${col}}}`;
        if (seenTags.has(tag)) continue;
        seenTags.add(tag);

        const prettyTable = String(row.table_name || '')
          .replace(/^website_/, '')
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        const prettyCol = col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

        dbKeywords.push({
          tag,
          label: `${prettyCol} (${prettyTable})`,
          category: 'database',
          sample: row.data_type?.includes('date') || col.includes('date') ? '2026-12-14' : prettyCol,
        });
      }
    } catch {
      dbKeywords = [];
    }

    const keywords = [...baseTags, ...dbKeywords];
    const categories = [
      ...DATA_CATEGORIES,
      ...(dbKeywords.length > 0 ? [{ id: 'database', label: 'DB Table Columns' }] : []),
    ];

    return NextResponse.json({
      success: true,
      task_key: task.key,
      category: task.category,
      tables: targetTables,
      categories,
      keywords,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load template keywords' }, { status: 500 });
  }
}
