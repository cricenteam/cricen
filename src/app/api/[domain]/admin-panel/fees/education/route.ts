import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyEducationFeeAccess } from 'src/lib/middleware/education_fee_auth';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import {
  applyEducationFeeRuleToStudents,
  ensureEducationFeeTypes,
  invalidateAutoEducationFeeSync,
  parseNullableScopeId,
  syncAutoEducationFees,
  toIsoDateOnly,
} from 'src/lib/fees/educationFeeEngine';

function slugifyFeeTypeCode(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

async function resolveFeeTypeBinding(websiteId: number, feeTypeIdInput: any, feeTypeCodeInput: any) {
  await ensureEducationFeeTypes(websiteId);
  const parsedId = parseNullableScopeId(feeTypeIdInput);
  if (parsedId) {
    const byId = await queryDb(
      `SELECT id, code, name FROM website_education_fee_types WHERE id = $1 AND website_id = $2`,
      [parsedId, websiteId]
    );
    if (byId.rows.length > 0) {
      return byId.rows[0];
    }
  }
  const cleanCode = slugifyFeeTypeCode(feeTypeCodeInput || 'tuition');
  if (cleanCode) {
    const byCode = await queryDb(
      `SELECT id, code, name FROM website_education_fee_types WHERE website_id = $1 AND code = $2 LIMIT 1`,
      [websiteId, cleanCode]
    );
    if (byCode.rows.length > 0) {
      return byCode.rows[0];
    }
  }
  return null;
}

async function validateScopeReferences(
  websiteId: number,
  scope: {
    department_id: number | null;
    class_id: number | null;
    section_id: number | null;
    session_id: number | null;
    semester_id: number | null;
  }
) {
  if (scope.department_id) {
    const r = await queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [scope.department_id, websiteId]);
    if (r.rows.length === 0) return 'Selected department does not exist.';
  }
  if (scope.class_id) {
    const r = await queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [scope.class_id, websiteId]);
    if (r.rows.length === 0) return 'Selected class does not exist.';
  }
  if (scope.section_id) {
    const r = await queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [scope.section_id, websiteId]);
    if (r.rows.length === 0) return 'Selected section does not exist.';
  }
  if (scope.session_id) {
    const r = await queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [scope.session_id, websiteId]);
    if (r.rows.length === 0) return 'Selected session does not exist.';
  }
  if (scope.semester_id) {
    const r = await queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [scope.semester_id, websiteId]);
    if (r.rows.length === 0) return 'Selected semester does not exist.';
  }
  return null;
}

function shouldTriggerAutoRuleNow(rule: any): boolean {
  if (rule.status !== 'active' || rule.apply_mode !== 'auto') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  const fromStr = toIsoDateOnly(rule.apply_from);
  const lastStr = toIsoDateOnly(rule.last_day);
  if (fromStr && fromStr > todayStr) return false;
  if (lastStr && lastStr < todayStr) return false;
  return true;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const { searchParams } = new URL(request.url);

    const forceSync = searchParams.get('sync_auto') === '1';
    const [feeTypeRows, academicConfig, autoSyncSummary] = await Promise.all([
      ensureEducationFeeTypes(website.id),
      getWebsiteAcademicConfig(website.id),
      syncAutoEducationFees(website.id, { force: forceSync, actorName: actor?.name || 'System Auto-Apply' }),
    ]);

    const departmentId = parseNullableScopeId(searchParams.get('department_id'));
    const classId = parseNullableScopeId(searchParams.get('class_id'));
    const sectionId = parseNullableScopeId(searchParams.get('section_id'));
    const sessionId = parseNullableScopeId(searchParams.get('session_id'));
    const semesterId = parseNullableScopeId(searchParams.get('semester_id'));
    const feeTypeFilter = searchParams.get('fee_type');
    const feeTypeIdFilter = parseNullableScopeId(searchParams.get('fee_type_id'));
    const applyMode = searchParams.get('apply_mode');
    const status = searchParams.get('status');

    let queryText = `
      SELECT f.*,
             d.name AS department_name,
             c.name AS class_name,
             sec.name AS section_name,
             s.name AS session_name,
             sem.name AS semester_name,
             ft.name AS fee_type_name,
             ft.code AS fee_type_code,
             ft.is_recurring AS fee_type_is_recurring,
             (SELECT COUNT(*)::int FROM website_education_fee_payments p WHERE p.education_fee_id = f.id) AS generated_dues_count
      FROM website_education_fees f
      LEFT JOIN website_departments d ON d.id = f.department_id AND d.website_id = f.website_id
      LEFT JOIN website_classes c ON c.id = f.class_id AND c.website_id = f.website_id
      LEFT JOIN website_sections sec ON sec.id = f.section_id AND sec.website_id = f.website_id
      LEFT JOIN website_sessions s ON s.id = f.session_id AND s.website_id = f.website_id
      LEFT JOIN website_semesters sem ON sem.id = f.semester_id AND sem.website_id = f.website_id
      LEFT JOIN website_education_fee_types ft ON ft.id = f.fee_type_id AND ft.website_id = f.website_id
      WHERE f.website_id = $1
    `;
    const params: any[] = [website.id];
    let paramIdx = 2;

    if (departmentId) {
      queryText += ` AND f.department_id = $${paramIdx++}`;
      params.push(departmentId);
    }
    if (classId) {
      queryText += ` AND f.class_id = $${paramIdx++}`;
      params.push(classId);
    }
    if (sectionId) {
      queryText += ` AND f.section_id = $${paramIdx++}`;
      params.push(sectionId);
    }
    if (sessionId) {
      queryText += ` AND f.session_id = $${paramIdx++}`;
      params.push(sessionId);
    }
    if (semesterId) {
      queryText += ` AND f.semester_id = $${paramIdx++}`;
      params.push(semesterId);
    }
    if (feeTypeIdFilter) {
      queryText += ` AND f.fee_type_id = $${paramIdx++}`;
      params.push(feeTypeIdFilter);
    } else if (feeTypeFilter && feeTypeFilter !== 'all') {
      queryText += ` AND f.fee_type = $${paramIdx++}`;
      params.push(feeTypeFilter);
    }
    if (applyMode && applyMode !== 'all') {
      queryText += ` AND f.apply_mode = $${paramIdx++}`;
      params.push(applyMode);
    }
    if (status && status !== 'all') {
      queryText += ` AND f.status = $${paramIdx++}`;
      params.push(status);
    }

    queryText += ` ORDER BY f.id DESC`;
    const [res, triggerRes] = await Promise.all([
      queryDb(queryText, params),
      queryDb(`SELECT * FROM website_fee_trigger_configs WHERE website_id = $1 AND fee_domain = 'education_fees' LIMIT 1`, [website.id]).catch(() => ({ rows: [] })),
    ]);

    return NextResponse.json({
      success: true,
      data: res.rows,
      feeTypes: feeTypeRows,
      academicConfig,
      enabledDimensions: getEnabledAcademicDimensions(academicConfig),
      autoSyncSummary,
      triggerConfig: triggerRes.rows[0] || {
        website_id: Number(website.id),
        fee_domain: 'education_fees',
        trigger_mode: 'manual',
        auto_notify_email: true,
        auto_notify_sms: true,
        default_due_day: 10,
      },
    });
  } catch (error: any) {
    console.error('Error fetching education fee configurations:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to list education fees.' },
      { status: 500 }
    );
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const body = await request.json().catch(() => ({}));

    if (body.action === 'toggle_trigger_mode') {
      const nextMode = body.trigger_mode === 'auto' ? 'auto' : 'manual';
      const up = await queryDb(
        `INSERT INTO website_fee_trigger_configs (
           website_id, fee_domain, trigger_mode, auto_notify_email, auto_notify_sms, default_due_day
         ) VALUES ($1, 'education_fees', $2, $3, $4, $5)
         ON CONFLICT (website_id, fee_domain) DO UPDATE SET
           trigger_mode = EXCLUDED.trigger_mode,
           auto_notify_email = EXCLUDED.auto_notify_email,
           auto_notify_sms = EXCLUDED.auto_notify_sms,
           default_due_day = EXCLUDED.default_due_day,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          nextMode,
          body.auto_notify_email !== undefined ? Boolean(body.auto_notify_email) : true,
          body.auto_notify_sms !== undefined ? Boolean(body.auto_notify_sms) : true,
          Math.min(Math.max(parseInt(String(body.default_due_day || 10), 10) || 10, 1), 31),
        ]
      );
      if (nextMode === 'auto') {
        await syncAutoEducationFees(website.id, { force: true, actorName: actor?.name || 'Admin' }).catch(() => {});
      }
      return NextResponse.json({
        success: true,
        message: `Education fee trigger mode set to ${nextMode.toUpperCase()}.`,
        triggerConfig: up.rows[0],
      });
    }

    if (body.resource === 'fee_type') {
      const name = String(body.name || '').trim();
      const rawCode = body.code ? String(body.code) : name;
      const code = slugifyFeeTypeCode(rawCode);
      const description = body.description ? String(body.description).trim() : null;
      const isRecurring = body.is_recurring !== undefined ? Boolean(body.is_recurring) : true;
      const status = body.status === 'inactive' ? 'inactive' : 'active';

      if (!name || !code) {
        return NextResponse.json({ success: false, error: 'Fee type name and code are required.' }, { status: 400 });
      }

      const dup = await queryDb(
        `SELECT id FROM website_education_fee_types WHERE website_id = $1 AND LOWER(code) = LOWER($2) LIMIT 1`,
        [website.id, code]
      );
      if (dup.rows.length > 0) {
        return NextResponse.json({ success: false, error: `Fee type code "${code}" already exists.` }, { status: 409 });
      }

      const ins = await queryDb(
        `INSERT INTO website_education_fee_types (website_id, name, code, description, is_recurring, status)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [website.id, name, code, description, isRecurring, status]
      );
      return NextResponse.json({
        success: true,
        message: `Education fee type "${name}" created successfully.`,
        data: ins.rows[0],
      });
    }

    const {
      department_id,
      class_id,
      section_id,
      session_id,
      semester_id,
      fee_type_id,
      fee_type = 'tuition',
      fee_title,
      frequency = 'monthly',
      amount,
      late_fee = 0,
      due_day_of_month = 10,
      apply_mode = 'manual',
      apply_from,
      last_day,
      description = '',
      status = 'active',
    } = body;

    if (!fee_title || !String(fee_title).trim()) {
      return NextResponse.json({ success: false, error: 'Fee title is required.' }, { status: 400 });
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 0) {
      return NextResponse.json({ success: false, error: 'Fee amount must be a valid non-negative number.' }, { status: 400 });
    }

    const scope = {
      department_id: parseNullableScopeId(department_id),
      class_id: parseNullableScopeId(class_id),
      section_id: parseNullableScopeId(section_id),
      session_id: parseNullableScopeId(session_id),
      semester_id: parseNullableScopeId(semester_id),
    };

    const scopeErr = await validateScopeReferences(website.id, scope);
    if (scopeErr) {
      return NextResponse.json({ success: false, error: scopeErr }, { status: 404 });
    }

    const normalizedApplyMode = apply_mode === 'auto' ? 'auto' : 'manual';
    const applyFromDate = toIsoDateOnly(apply_from);
    const lastDayDate = toIsoDateOnly(last_day);

    if (normalizedApplyMode === 'auto' && !applyFromDate) {
      return NextResponse.json(
        { success: false, error: 'Activation trigger date (Apply From) is required for automatic fee rules.' },
        { status: 400 }
      );
    }
    if (applyFromDate && lastDayDate && lastDayDate < applyFromDate) {
      return NextResponse.json(
        { success: false, error: 'Last Day cannot be earlier than Apply From date.' },
        { status: 400 }
      );
    }

    const resolvedType = await resolveFeeTypeBinding(website.id, fee_type_id, fee_type);
    const effectiveFeeTypeCode = resolvedType?.code || slugifyFeeTypeCode(fee_type) || 'tuition';
    const effectiveFeeTypeId = resolvedType?.id || null;
    const normalizedStatus = status === 'inactive' ? 'inactive' : 'active';

    const insertRes = await queryDb(
      `INSERT INTO website_education_fees (
        website_id, department_id, class_id, section_id, session_id, semester_id,
        fee_type_id, fee_title, fee_type, frequency, amount, late_fee, due_day_of_month,
        apply_mode, apply_from, last_day, description, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *`,
      [
        website.id,
        scope.department_id,
        scope.class_id,
        scope.section_id,
        scope.session_id,
        scope.semester_id,
        effectiveFeeTypeId,
        String(fee_title).trim(),
        effectiveFeeTypeCode,
        frequency,
        numAmount,
        parseFloat(late_fee || 0) || 0,
        Math.min(Math.max(parseInt(String(due_day_of_month || 10), 10) || 10, 1), 31),
        normalizedApplyMode,
        applyFromDate,
        lastDayDate,
        description ? String(description).trim() : null,
        normalizedStatus,
      ]
    );

    const createdRule = insertRes.rows[0];
    invalidateAutoEducationFeeSync(website.id);

    let autoApplyResult: any = null;
    if (shouldTriggerAutoRuleNow(createdRule)) {
      const enrichedRes = await queryDb(
        `SELECT f.*, ft.code AS fee_type_code, s.name AS session_name, sem.name AS semester_name
         FROM website_education_fees f
         LEFT JOIN website_education_fee_types ft ON ft.id = f.fee_type_id AND ft.website_id = f.website_id
         LEFT JOIN website_sessions s ON s.id = f.session_id AND s.website_id = f.website_id
         LEFT JOIN website_semesters sem ON sem.id = f.semester_id AND sem.website_id = f.website_id
         WHERE f.id = $1`,
        [createdRule.id]
      );
      if (enrichedRes.rows.length > 0) {
        autoApplyResult = await applyEducationFeeRuleToStudents({
          websiteId: website.id,
          rule: enrichedRes.rows[0],
          actorName: actor?.name || 'System Auto-Apply',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: autoApplyResult
        ? `Fee rule created & automatically applied to ${autoApplyResult.createdCount} student(s).`
        : 'Education fee rule created successfully.',
      data: createdRule,
      autoApplyResult,
    });
  } catch (error: any) {
    console.error('Error creating education fee:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create fee configuration.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'edit');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const body = await request.json().catch(() => ({}));

    if (body.action === 'toggle_trigger_mode') {
      const nextMode = body.trigger_mode === 'auto' ? 'auto' : 'manual';
      const up = await queryDb(
        `INSERT INTO website_fee_trigger_configs (
           website_id, fee_domain, trigger_mode, auto_notify_email, auto_notify_sms, default_due_day
         ) VALUES ($1, 'education_fees', $2, $3, $4, $5)
         ON CONFLICT (website_id, fee_domain) DO UPDATE SET
           trigger_mode = EXCLUDED.trigger_mode,
           auto_notify_email = EXCLUDED.auto_notify_email,
           auto_notify_sms = EXCLUDED.auto_notify_sms,
           default_due_day = EXCLUDED.default_due_day,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          nextMode,
          body.auto_notify_email !== undefined ? Boolean(body.auto_notify_email) : true,
          body.auto_notify_sms !== undefined ? Boolean(body.auto_notify_sms) : true,
          Math.min(Math.max(parseInt(String(body.default_due_day || 10), 10) || 10, 1), 31),
        ]
      );
      if (nextMode === 'auto') {
        await syncAutoEducationFees(website.id, { force: true, actorName: actor?.name || 'Admin' }).catch(() => {});
      }
      return NextResponse.json({
        success: true,
        message: `Education fee trigger mode set to ${nextMode.toUpperCase()}.`,
        triggerConfig: up.rows[0],
      });
    }

    if (body.resource === 'fee_type') {
      const id = parseNullableScopeId(body.id);
      if (!id) {
        return NextResponse.json({ success: false, error: 'Fee type ID is required.' }, { status: 400 });
      }
      const existingType = await queryDb(
        `SELECT * FROM website_education_fee_types WHERE id = $1 AND website_id = $2`,
        [id, website.id]
      );
      if (existingType.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Fee type not found.' }, { status: 404 });
      }
      const curr = existingType.rows[0];
      const name = body.name ? String(body.name).trim() : curr.name;
      const description = body.description !== undefined ? (body.description ? String(body.description).trim() : null) : curr.description;
      const isRecurring = body.is_recurring !== undefined ? Boolean(body.is_recurring) : curr.is_recurring;
      const status = body.status === 'inactive' ? 'inactive' : body.status === 'active' ? 'active' : curr.status;

      const updatedType = await queryDb(
        `UPDATE website_education_fee_types
         SET name = $1, description = $2, is_recurring = $3, status = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND website_id = $6
         RETURNING *`,
        [name, description, isRecurring, status, id, website.id]
      );
      return NextResponse.json({
        success: true,
        message: 'Education fee type updated successfully.',
        data: updatedType.rows[0],
      });
    }

    const {
      id,
      department_id,
      class_id,
      section_id,
      session_id,
      semester_id,
      fee_type_id,
      fee_type,
      fee_title,
      frequency,
      amount,
      late_fee,
      due_day_of_month,
      apply_mode,
      apply_from,
      last_day,
      description,
      status,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Fee configuration ID is required.' }, { status: 400 });
    }
    const existing = await queryDb(
      `SELECT * FROM website_education_fees WHERE id = $1 AND website_id = $2`,
      [id, website.id]
    );
    if (existing.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Fee structure not found.' }, { status: 404 });
    }
    const current = existing.rows[0];
    const numAmount = amount !== undefined ? parseFloat(amount) : parseFloat(current.amount);
    if (isNaN(numAmount) || numAmount < 0) {
      return NextResponse.json({ success: false, error: 'Fee amount must be a valid non-negative number.' }, { status: 400 });
    }

    const scope = {
      department_id: department_id !== undefined ? parseNullableScopeId(department_id) : parseNullableScopeId(current.department_id),
      class_id: class_id !== undefined ? parseNullableScopeId(class_id) : parseNullableScopeId(current.class_id),
      section_id: section_id !== undefined ? parseNullableScopeId(section_id) : parseNullableScopeId(current.section_id),
      session_id: session_id !== undefined ? parseNullableScopeId(session_id) : parseNullableScopeId(current.session_id),
      semester_id: semester_id !== undefined ? parseNullableScopeId(semester_id) : parseNullableScopeId(current.semester_id),
    };

    const scopeErr = await validateScopeReferences(website.id, scope);
    if (scopeErr) {
      return NextResponse.json({ success: false, error: scopeErr }, { status: 404 });
    }

    const nextApplyMode = apply_mode !== undefined ? (apply_mode === 'auto' ? 'auto' : 'manual') : current.apply_mode;
    const nextApplyFrom = apply_from !== undefined ? toIsoDateOnly(apply_from) : toIsoDateOnly(current.apply_from);
    const nextLastDay = last_day !== undefined ? toIsoDateOnly(last_day) : toIsoDateOnly(current.last_day);

    if (nextApplyMode === 'auto' && !nextApplyFrom) {
      return NextResponse.json(
        { success: false, error: 'Activation trigger date (Apply From) is required for automatic fee rules.' },
        { status: 400 }
      );
    }
    if (nextApplyFrom && nextLastDay && nextLastDay < nextApplyFrom) {
      return NextResponse.json(
        { success: false, error: 'Last Day cannot be earlier than Apply From date.' },
        { status: 400 }
      );
    }

    const resolvedType = (fee_type_id !== undefined || fee_type !== undefined)
      ? await resolveFeeTypeBinding(website.id, fee_type_id ?? current.fee_type_id, fee_type ?? current.fee_type)
      : null;

    const nextFeeTypeId = resolvedType?.id ?? (fee_type_id !== undefined ? parseNullableScopeId(fee_type_id) : current.fee_type_id);
    const nextFeeTypeCode = resolvedType?.code ?? (fee_type ? slugifyFeeTypeCode(fee_type) : current.fee_type);

    const updateRes = await queryDb(
      `UPDATE website_education_fees
       SET department_id = $1,
           class_id = $2,
           section_id = $3,
           session_id = $4,
           semester_id = $5,
           fee_type_id = $6,
           fee_title = COALESCE($7, fee_title),
           fee_type = COALESCE($8, fee_type),
           frequency = COALESCE($9, frequency),
           amount = $10,
           late_fee = $11,
           due_day_of_month = $12,
           apply_mode = $13,
           apply_from = $14,
           last_day = $15,
           description = $16,
           status = COALESCE($17, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $18 AND website_id = $19
       RETURNING *`,
      [
        scope.department_id,
        scope.class_id,
        scope.section_id,
        scope.session_id,
        scope.semester_id,
        nextFeeTypeId,
        fee_title ? String(fee_title).trim() : current.fee_title,
        nextFeeTypeCode,
        frequency || current.frequency,
        numAmount,
        late_fee !== undefined ? (parseFloat(late_fee || 0) || 0) : current.late_fee,
        due_day_of_month !== undefined
          ? Math.min(Math.max(parseInt(String(due_day_of_month || 10), 10) || 10, 1), 31)
          : current.due_day_of_month,
        nextApplyMode,
        nextApplyFrom,
        nextLastDay,
        description !== undefined ? (description ? String(description).trim() : null) : current.description,
        status || current.status,
        id,
        website.id,
      ]
    );

    const updatedRule = updateRes.rows[0];
    invalidateAutoEducationFeeSync(website.id);

    let autoApplyResult: any = null;
    if (shouldTriggerAutoRuleNow(updatedRule)) {
      const enrichedRes = await queryDb(
        `SELECT f.*, ft.code AS fee_type_code, s.name AS session_name, sem.name AS semester_name
         FROM website_education_fees f
         LEFT JOIN website_education_fee_types ft ON ft.id = f.fee_type_id AND ft.website_id = f.website_id
         LEFT JOIN website_sessions s ON s.id = f.session_id AND s.website_id = f.website_id
         LEFT JOIN website_semesters sem ON sem.id = f.semester_id AND sem.website_id = f.website_id
         WHERE f.id = $1`,
        [updatedRule.id]
      );
      if (enrichedRes.rows.length > 0) {
        autoApplyResult = await applyEducationFeeRuleToStudents({
          websiteId: website.id,
          rule: enrichedRes.rows[0],
          actorName: actor?.name || 'System Auto-Apply',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: autoApplyResult
        ? `Fee rule updated & auto-applied (${autoApplyResult.createdCount} new dues).`
        : 'Education fee rule updated successfully.',
      data: updatedRule,
      autoApplyResult,
    });
  } catch (error: any) {
    console.error('Error updating education fee:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update fee configuration.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const resource = searchParams.get('resource');
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Configuration ID is required.' }, { status: 400 });
    }

    if (resource === 'fee_type') {
      const inUseRes = await queryDb(
        `SELECT COUNT(*)::int AS cnt FROM website_education_fees WHERE fee_type_id = $1 AND website_id = $2`,
        [id, website.id]
      );
      if ((inUseRes.rows[0]?.cnt || 0) > 0) {
        await queryDb(
          `UPDATE website_education_fee_types SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
          [id, website.id]
        );
        return NextResponse.json({
          success: true,
          message: 'Fee type is referenced by existing rules; deactivated instead of deleted.',
          deactivated: true,
        });
      }
      await queryDb(`DELETE FROM website_education_fee_types WHERE id = $1 AND website_id = $2`, [id, website.id]);
      return NextResponse.json({
        success: true,
        message: 'Education fee type deleted successfully.',
      });
    }

    const paymentsCheck = await queryDb(
      `SELECT COUNT(*)::int AS count FROM website_education_fee_payments WHERE education_fee_id = $1 AND website_id = $2`,
      [id, website.id]
    );
    if (paymentsCheck.rows[0].count > 0) {
      await queryDb(
        `UPDATE website_education_fees SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [id, website.id]
      );
      return NextResponse.json({
        success: true,
        message: 'Fee structure has historical records; it was deactivated instead of deleted.',
        deactivated: true,
      });
    }

    await queryDb(`DELETE FROM website_education_fees WHERE id = $1 AND website_id = $2`, [id, website.id]);
    return NextResponse.json({
      success: true,
      message: 'Education fee structure deleted successfully.',
    });
  } catch (error: any) {
    console.error('Error deleting education fee:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete fee configuration.' },
      { status: 500 }
    );
  }
}
