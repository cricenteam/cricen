import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

export interface DefaultFeeTypeDef {
  code: string;
  name: string;
  description: string;
  is_recurring: boolean;
}

export const DEFAULT_EDUCATION_FEE_TYPES: DefaultFeeTypeDef[] = [
  { code: 'tuition', name: 'Monthly Tuition Fee', description: 'Recurring tuition or course instruction fee.', is_recurring: true },
  { code: 'admission', name: 'Admission Fee', description: 'One-time admission or registration charge.', is_recurring: false },
  { code: 'session', name: 'Session / Development Fee', description: 'Annual session and institutional development charge.', is_recurring: true },
  { code: 'semester', name: 'Semester Fee', description: 'Per-semester enrollment and academic service fee.', is_recurring: true },
  { code: 'lab', name: 'Computer / Science Lab Fee', description: 'Laboratory equipment and practical session charge.', is_recurring: true },
  { code: 'library', name: 'Library Fee', description: 'Library access, reading room, and book circulation fee.', is_recurring: true },
  { code: 'sports', name: 'Sports & Cultural Fee', description: 'Co-curricular, sports, and student activities fee.', is_recurring: true },
  { code: 'transport', name: 'Transport Fee', description: 'Institutional shuttle or bus transportation fee.', is_recurring: true },
  { code: 'hostel', name: 'Hostel Accommodation Fee', description: 'Residence hall seat and facility charges.', is_recurring: true },
  { code: 'others', name: 'Other Educational Charges', description: 'Miscellaneous institutional or academic charges.', is_recurring: false },
];

export const EDUCATION_FEE_FREQUENCIES = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'term', label: 'Per Term / Semester' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Annual / Yearly' },
  { id: 'one_time', label: 'One Time' },
];

const autoSyncLastRun = new Map<number, number>();
const AUTO_SYNC_COOLDOWN_MS = 15_000;

export function invalidateAutoEducationFeeSync(websiteId: number) {
  autoSyncLastRun.delete(websiteId);
}

export function parseNullableScopeId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'all' || val === 'none' || val === 'null') {
    return null;
  }
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function toIsoDateOnly(val: any): string | null {
  if (val === undefined || val === null || val === '') return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str) return null;
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export async function ensureEducationFeeTypes(websiteId: number) {
  const existingRes = await queryDb(
    `SELECT * FROM website_education_fee_types WHERE website_id = $1 ORDER BY (status = 'active') DESC, id ASC`,
    [websiteId]
  );

  if (existingRes.rows.length === 0) {
    for (const item of DEFAULT_EDUCATION_FEE_TYPES) {
      await queryDb(
        `INSERT INTO website_education_fee_types (website_id, name, code, description, is_recurring, status)
         VALUES ($1, $2, $3, $4, $5, 'active')
         ON CONFLICT (website_id, code) DO NOTHING`,
        [websiteId, item.name, item.code, item.description, item.is_recurring]
      );
    }
    const seededRes = await queryDb(
      `SELECT * FROM website_education_fee_types WHERE website_id = $1 ORDER BY (status = 'active') DESC, id ASC`,
      [websiteId]
    );
    return seededRes.rows;
  }

  return existingRes.rows;
}

export function getBillingCycleLabel(rule: any, referenceDate = new Date()): string {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const month = monthNames[referenceDate.getMonth()];
  const year = referenceDate.getFullYear();
  const freq = String(rule?.frequency || 'monthly').toLowerCase();

  if (freq === 'monthly') {
    return `${month} ${year}`;
  }
  if (freq === 'quarterly') {
    const q = Math.floor(referenceDate.getMonth() / 3) + 1;
    return `Q${q} ${year}`;
  }
  if (freq === 'term') {
    if (rule?.semester_name) {
      return rule?.session_name ? `${rule.semester_name} (${rule.session_name})` : String(rule.semester_name);
    }
    if (rule?.session_name) {
      return `Term - ${rule.session_name}`;
    }
    return `${referenceDate.getMonth() < 6 ? 'Spring' : 'Fall'} ${year}`;
  }
  if (freq === 'yearly') {
    return rule?.session_name ? `Annual - ${rule.session_name}` : `Annual ${year}`;
  }
  if (freq === 'one_time') {
    return rule?.session_name ? `One-Time (${rule.session_name})` : 'One-Time';
  }
  return `${month} ${year}`;
}

export function resolveRuleDueDate(rule: any, overrideLastDay?: string | null, referenceDate = new Date()): string {
  const explicitLastDay = toIsoDateOnly(overrideLastDay) || toIsoDateOnly(rule?.last_day);
  if (explicitLastDay) return explicitLastDay;

  const year = referenceDate.getFullYear();
  const monthIdx = referenceDate.getMonth();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const dueDay = Math.min(Math.max(parseInt(String(rule?.due_day_of_month || 10), 10) || 10, 1), daysInMonth);
  const mm = String(monthIdx + 1).padStart(2, '0');
  const dd = String(dueDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export interface StudentScopeFilter {
  department_id?: number | null;
  class_id?: number | null;
  section_id?: number | null;
  session_id?: number | null;
  semester_id?: number | null;
}

export async function findStudentsByAcademicScope(websiteId: number, scope: StudentScopeFilter) {
  let sql = `
    SELECT s.id,
           s.registration_no,
           s.roll_no,
           s.department_id,
           s.class_id,
           s.section_id,
           s.session_id,
           s.semester_id,
           COALESCE(i.name, i.data->>'name', 'Student') AS name,
           COALESCE(i.email, i.data->>'email') AS email,
           COALESCE(i.number, i.phone, i.data->>'number', i.data->>'phone') AS phone,
           wd.name AS department_name,
           wc.name AS class_name,
           wsec.name AS section_name,
           wses.name AS session_name,
           wsem.name AS semester_name
    FROM website_students s
    LEFT JOIN website_student_info i ON i.student_id = s.id
    LEFT JOIN website_departments wd ON wd.id = s.department_id
    LEFT JOIN website_classes wc ON wc.id = s.class_id
    LEFT JOIN website_sections wsec ON wsec.id = s.section_id
    LEFT JOIN website_sessions wses ON wses.id = s.session_id
    LEFT JOIN website_semesters wsem ON wsem.id = s.semester_id
    WHERE s.website_id = $1
  `;
  const params: any[] = [websiteId];

  if (scope.department_id) {
    params.push(scope.department_id);
    sql += ` AND s.department_id = $${params.length}`;
  }
  if (scope.class_id) {
    params.push(scope.class_id);
    sql += ` AND s.class_id = $${params.length}`;
  }
  if (scope.section_id) {
    params.push(scope.section_id);
    sql += ` AND s.section_id = $${params.length}`;
  }
  if (scope.session_id) {
    params.push(scope.session_id);
    sql += ` AND s.session_id = $${params.length}`;
  }
  if (scope.semester_id) {
    params.push(scope.semester_id);
    sql += ` AND s.semester_id = $${params.length}`;
  }

  sql += ` ORDER BY s.roll_no ASC NULLS LAST, s.id ASC`;
  const res = await queryDb(sql, params);
  return res.rows;
}

export async function applyEducationFeeRuleToStudents(options: {
  websiteId: number;
  rule: any;
  monthName?: string;
  applyFrom?: string | null;
  lastDay?: string | null;
  customAmount?: any;
  fineAmount?: any;
  notes?: string;
  actorName?: string;
  overrideScope?: StudentScopeFilter;
}) {
  const {
    websiteId,
    rule,
    monthName,
    applyFrom,
    lastDay,
    customAmount,
    fineAmount,
    notes,
    actorName = 'Admin',
    overrideScope = {},
  } = options;

  const scope: StudentScopeFilter = {
    department_id: overrideScope.department_id !== undefined ? parseNullableScopeId(overrideScope.department_id) : parseNullableScopeId(rule.department_id),
    class_id: overrideScope.class_id !== undefined ? parseNullableScopeId(overrideScope.class_id) : parseNullableScopeId(rule.class_id),
    section_id: overrideScope.section_id !== undefined ? parseNullableScopeId(overrideScope.section_id) : parseNullableScopeId(rule.section_id),
    session_id: overrideScope.session_id !== undefined ? parseNullableScopeId(overrideScope.session_id) : parseNullableScopeId(rule.session_id),
    semester_id: overrideScope.semester_id !== undefined ? parseNullableScopeId(overrideScope.semester_id) : parseNullableScopeId(rule.semester_id),
  };

  const students = await findStudentsByAcademicScope(websiteId, scope);
  const cycleLabel = monthName && String(monthName).trim()
    ? String(monthName).trim()
    : getBillingCycleLabel(rule);

  const effectiveApplyFrom = toIsoDateOnly(applyFrom) || toIsoDateOnly(rule.apply_from) || toIsoDateOnly(new Date());
  const effectiveLastDay = resolveRuleDueDate(rule, lastDay);
  const finalAmount = customAmount !== undefined && customAmount !== '' && customAmount !== null
    ? parseFloat(customAmount)
    : parseFloat(rule.amount);
  const initialFine = parseFloat(fineAmount || 0) || 0;

  let createdCount = 0;
  let skippedCount = 0;
  const newlyCreatedBills: Array<{ student: any; invoiceNo: string; amount: number; dueDate: string }> = [];
  const datePrefix = new Date().toISOString().slice(2, 7).replace('-', '');

  for (const stu of students) {
    const existing = await queryDb(
      `SELECT id FROM website_education_fee_payments
       WHERE website_id = $1 AND student_id = $2 AND education_fee_id = $3 AND month_name = $4
       LIMIT 1`,
      [websiteId, stu.id, rule.id, cycleLabel]
    );
    if (existing.rows.length > 0) {
      skippedCount++;
      continue;
    }

    const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const invoiceNo = `INV-${datePrefix}-${stu.id}-${randomSuffix}`;

    await queryDb(
      `INSERT INTO website_education_fee_payments (
        website_id,
        education_fee_id,
        fee_type_id,
        student_id,
        department_id,
        class_id,
        section_id,
        session_id,
        semester_id,
        invoice_no,
        title,
        fee_type,
        month_name,
        amount,
        fine_amount,
        paid_amount,
        due_date,
        apply_from,
        last_day,
        payment_status,
        notes,
        received_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 0.00, $16, $17, $18, 'unpaid', $19, $20)`,
      [
        websiteId,
        rule.id,
        rule.fee_type_id || null,
        stu.id,
        stu.department_id || scope.department_id || null,
        stu.class_id || scope.class_id || null,
        stu.section_id || scope.section_id || null,
        stu.session_id || scope.session_id || null,
        stu.semester_id || scope.semester_id || null,
        invoiceNo,
        rule.fee_title,
        rule.fee_type_code || rule.fee_type || 'tuition',
        cycleLabel,
        finalAmount,
        initialFine,
        effectiveLastDay,
        effectiveApplyFrom,
        effectiveLastDay,
        notes ? String(notes).trim() : null,
        actorName,
      ]
    );
    createdCount++;
    newlyCreatedBills.push({
      student: stu,
      invoiceNo,
      amount: finalAmount + initialFine,
      dueDate: effectiveLastDay,
    });
  }

  await queryDb(
    `UPDATE website_education_fees
     SET last_applied_at = CURRENT_TIMESTAMP,
         last_applied_cycle = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND website_id = $3`,
    [cycleLabel, rule.id, websiteId]
  );

  if (newlyCreatedBills.length > 0) {
    const currency = rule.currency || 'BDT';
    for (const bill of newlyCreatedBills) {
      await dispatchCommunicationByPurpose({
        websiteId,
        purpose: 'education_fee_due',
        recipientType: 'student',
        recipientId: bill.student.id,
        recipientName: bill.student.name,
        email: bill.student.email,
        phone: bill.student.phone,
        subject: `${rule.fee_title} (${cycleLabel}) Due`,
        message: `Your education fee "${rule.fee_title}" for ${cycleLabel} (${currency} ${bill.amount.toFixed(2)}, Invoice: ${bill.invoiceNo}) is due by ${bill.dueDate}.`,
        variables: {
          title: `${rule.fee_title} (${cycleLabel})`,
          invoice_no: bill.invoiceNo,
          amount: `${currency} ${bill.amount.toFixed(2)}`,
          due_date: bill.dueDate,
        },
        manualTrigger: true,
      }).catch(() => {});
    }
  }

  return {
    createdCount,
    skippedCount,
    totalStudents: students.length,
    cycleLabel,
  };
}

export async function syncAutoEducationFees(
  websiteId: number,
  options: { force?: boolean; actorName?: string } = {}
) {
  const { force = false, actorName = 'System Auto-Apply' } = options;
  const now = Date.now();
  const lastRun = autoSyncLastRun.get(websiteId) || 0;
  if (!force && now - lastRun < AUTO_SYNC_COOLDOWN_MS) {
    return { ran: false, rulesProcessed: 0, createdCount: 0, skippedCount: 0 };
  }
  autoSyncLastRun.set(websiteId, now);

  const cfgRes = await queryDb(
    `SELECT trigger_mode FROM website_fee_trigger_configs WHERE website_id = $1 AND fee_domain = 'education_fees' LIMIT 1`,
    [websiteId]
  ).catch(() => ({ rows: [] as any[] }));
  if (cfgRes.rows[0] && cfgRes.rows[0].trigger_mode === 'manual' && !force) {
    return { ran: false, rulesProcessed: 0, createdCount: 0, skippedCount: 0 };
  }

  const rulesRes = await queryDb(
    `SELECT f.*,
            ft.code AS fee_type_code,
            s.name AS session_name,
            sem.name AS semester_name
     FROM website_education_fees f
     LEFT JOIN website_education_fee_types ft ON ft.id = f.fee_type_id AND ft.website_id = f.website_id
     LEFT JOIN website_sessions s ON s.id = f.session_id AND s.website_id = f.website_id
     LEFT JOIN website_semesters sem ON sem.id = f.semester_id AND sem.website_id = f.website_id
     WHERE f.website_id = $1
       AND f.status = 'active'
       AND f.apply_mode = 'auto'
       AND (f.apply_from IS NULL OR f.apply_from <= CURRENT_DATE)
       AND (f.last_day IS NULL OR f.last_day >= CURRENT_DATE)
     ORDER BY f.id ASC`,
    [websiteId]
  );

  let createdCount = 0;
  let skippedCount = 0;

  for (const rule of rulesRes.rows) {
    const res = await applyEducationFeeRuleToStudents({
      websiteId,
      rule,
      actorName,
    });
    createdCount += res.createdCount;
    skippedCount += res.skippedCount;
  }

  return {
    ran: true,
    rulesProcessed: rulesRes.rows.length,
    createdCount,
    skippedCount,
  };
}
