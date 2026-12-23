import crypto from 'crypto';
import { pool, queryDb } from 'src/lib/database/db';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

export type HostelGender = 'male' | 'female' | 'co-ed';

export function normalizeHostelGender(val: unknown): HostelGender | null {
  const s = String(val || '').toLowerCase().trim();
  if (!s) return null;
  if (['m', 'male', 'boy', 'boys'].includes(s)) return 'male';
  if (['f', 'female', 'girl', 'girls'].includes(s)) return 'female';
  if (['co-ed', 'coed', 'both', 'mixed'].includes(s)) return 'co-ed';
  return null;
}

export function getHostelBillingPeriod(
  billingCycle: string = 'monthly',
  referenceDate: Date = new Date()
): { periodKey: string; label: string; dueDate: string } {
  const year = referenceDate.getFullYear();
  const monthIdx = referenceDate.getMonth();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const mm = String(monthIdx + 1).padStart(2, '0');
  const cycle = String(billingCycle || 'monthly').toLowerCase().trim();

  if (cycle === 'quarterly') {
    const q = Math.floor(monthIdx / 3) + 1;
    return {
      periodKey: `${year}-Q${q}`,
      label: `Q${q} ${year}`,
      dueDate: `${year}-${mm}-10`,
    };
  }
  if (cycle === 'yearly') {
    return {
      periodKey: `${year}-ANNUAL`,
      label: `Annual ${year}`,
      dueDate: `${year}-${mm}-10`,
    };
  }
  return {
    periodKey: `${year}-${mm}`,
    label: `${monthNames[monthIdx]} ${year}`,
    dueDate: `${year}-${mm}-10`,
  };
}

export function computeDueDateForCycle(dueDay: number = 10, referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const monthIdx = referenceDate.getMonth();
  const maxDay = new Date(year, monthIdx + 1, 0).getDate();
  const safeDay = Math.min(Math.max(Number(dueDay) || 10, 1), maxDay);
  const mm = String(monthIdx + 1).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export interface AllocateHostelSeatParams {
  websiteId: number;
  seatId: number;
  studentId: number;
  sessionId?: number | null;
  allocatedDate?: string;
  endDate?: string | null;
  feeMonthly?: number | string | null;
  remarks?: string | null;
  actorType: 'admin' | 'teacher' | 'officer' | 'creator';
  actorId?: number | null;
  actorName?: string | null;
  websiteCurrency?: string;
  forcePendingWithoutFee?: boolean;
}

export async function allocateVacantHostelSeat(params: AllocateHostelSeatParams) {
  const {
    websiteId,
    seatId,
    studentId,
    sessionId = null,
    allocatedDate = new Date().toISOString().split('T')[0],
    endDate = null,
    feeMonthly = null,
    remarks = null,
    actorType,
    actorId = null,
    actorName = 'Campus Authority',
    websiteCurrency = 'BDT',
  } = params;

  if (endDate && allocatedDate && String(endDate) < String(allocatedDate)) {
    throw new Error('End date cannot be earlier than allocation date.');
  }

  const client = await pool.connect();
  let committedResult: any = null;
  try {
    await client.query('BEGIN');

    const seatRes = await client.query(
      `SELECT s.id, s.seat_number, s.status, s.is_active AS seat_active,
              s.hostel_id, s.room_id,
              r.room_number, r.room_type, r.rent_monthly, r.is_active AS room_active,
              h.name AS hostel_name, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee, h.is_active AS hostel_active
       FROM website_hostel_seats s
       JOIN website_hostel_rooms r ON s.room_id = r.id
       JOIN website_hostels h ON s.hostel_id = h.id
       WHERE s.website_id = $1 AND s.id = $2
       FOR UPDATE OF s`,
      [websiteId, seatId]
    );

    if (seatRes.rows.length === 0) {
      throw Object.assign(new Error('Hostel seat not found.'), { statusCode: 404 });
    }
    const seat = seatRes.rows[0];

    if (!seat.hostel_active || !seat.room_active || !seat.seat_active) {
      throw Object.assign(new Error('Cannot allocate an inactive hostel, room, or seat.'), { statusCode: 409 });
    }
    if (seat.status !== 'vacant') {
      throw Object.assign(
        new Error(`Seat "${seat.seat_number}" is currently "${seat.status}" and cannot be allocated.`),
        { statusCode: 409 }
      );
    }

    const stuRes = await client.query(
      `SELECT s.id, s.registration_no, s.roll_no, s.session_id,
              COALESCE(info.name, info.data->>'name', 'Student') AS name,
              COALESCE(info.email, info.data->>'email') AS email,
              COALESCE(info.number, info.phone, info.data->>'number', info.data->>'phone') AS phone,
              COALESCE(info.gender, info.data->>'gender') AS gender
       FROM website_students s
       LEFT JOIN website_student_info info ON s.id = info.student_id
       WHERE s.website_id = $1 AND s.id = $2
       LIMIT 1`,
      [websiteId, studentId]
    );
    if (stuRes.rows.length === 0) {
      throw Object.assign(new Error('Student record not found.'), { statusCode: 404 });
    }
    const student = stuRes.rows[0];

    const hostelGender = normalizeHostelGender(seat.hostel_gender);
    const studentGender = normalizeHostelGender(student.gender);
    if (hostelGender && hostelGender !== 'co-ed' && studentGender && hostelGender !== studentGender) {
      throw Object.assign(
        new Error(
          `Gender restriction: ${student.name || student.registration_no} (${student.gender}) cannot be assigned to ${seat.hostel_name} (${seat.hostel_gender}).`
        ),
        { statusCode: 400 }
      );
    }

    const existingActive = await client.query(
      `SELECT a.id, a.status, h.name AS hostel_name, r.room_number, s.seat_number
       FROM website_hostel_allocations a
       JOIN website_hostels h ON a.hostel_id = h.id
       JOIN website_hostel_rooms r ON a.room_id = r.id
       JOIN website_hostel_seats s ON a.seat_id = s.id
       WHERE a.website_id = $1 AND a.student_id = $2 AND a.status IN ('pending', 'allocated')
       LIMIT 1`,
      [websiteId, studentId]
    );
    if (existingActive.rows.length > 0) {
      const prev = existingActive.rows[0];
      throw Object.assign(
        new Error(
          `Student already has an active/pending seat in ${prev.hostel_name}, Room ${prev.room_number}, Seat ${prev.seat_number} (${prev.status}). Unallocate first.`
        ),
        { statusCode: 409 }
      );
    }

    const admFeeRes = await client.query(
      `SELECT id, title, amount, currency
       FROM website_hostel_admission_fees
       WHERE website_id = $1 AND hostel_id = $2 AND is_active = TRUE
         AND room_type IN ($3, 'all')
       ORDER BY CASE WHEN room_type = $3 THEN 0 ELSE 1 END, id DESC
       LIMIT 1`,
      [websiteId, seat.hostel_id, seat.room_type || 'standard']
    );
    const admFee = admFeeRes.rows[0] || null;
    const admAmount = admFee ? Number(admFee.amount || 0) : 0;

    const recurringRuleRes = await client.query(
      `SELECT id, amount, currency
       FROM website_hostel_fees
       WHERE website_id = $1 AND hostel_id = $2 AND is_active = TRUE
         AND room_type IN ($3, 'all')
       ORDER BY CASE WHEN room_type = $3 THEN 0 ELSE 1 END, id DESC
       LIMIT 1`,
      [websiteId, seat.hostel_id, seat.room_type || 'standard']
    );
    const recurringRule = recurringRuleRes.rows[0] || null;

    const rawFee =
      feeMonthly !== undefined && feeMonthly !== '' && feeMonthly !== null
        ? parseFloat(String(feeMonthly))
        : (Number(recurringRule?.amount || 0) || parseFloat(seat.rent_monthly || 0) || parseFloat(seat.hostel_monthly_fee || 0));
    const finalFee = Number.isFinite(rawFee) ? Math.max(0, rawFee) : 0;

    // Require payment step whenever an active admission fee rule > 0 exists
    const requiresAdmissionPayment = Boolean(admFee && admAmount > 0);
    const initialAllocationStatus = requiresAdmissionPayment ? 'pending' : 'allocated';
    const initialSeatStatus = requiresAdmissionPayment ? 'pending' : 'allocated';

    const insertAlloc = await client.query(
      `INSERT INTO website_hostel_allocations (
         website_id, hostel_id, room_id, seat_id, student_id, session_id,
         admission_fee_id, admission_fee_paid, hostel_fee_id,
         allocated_date, billing_started_at, end_date, status, fee_monthly, remarks,
         allocated_by_admin_id, allocated_by_teacher_id, currency
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9,
         $10, $11, $12, $13, $14, $15,
         $16, $17, $18
       )
       RETURNING *`,
      [
        websiteId,
        seat.hostel_id,
        seat.room_id,
        seat.id,
        studentId,
        sessionId || student.session_id || null,
        admFee?.id || null,
        !requiresAdmissionPayment,
        recurringRule?.id || null,
        allocatedDate,
        requiresAdmissionPayment ? null : new Date(),
        endDate || null,
        initialAllocationStatus,
        finalFee,
        remarks?.trim() || null,
        actorType === 'admin' ? actorId : null,
        actorType === 'teacher' ? actorId : null,
        admFee?.currency || recurringRule?.currency || websiteCurrency,
      ]
    );
    const allocation = insertAlloc.rows[0];

    await client.query(
      `UPDATE website_hostel_seats SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
      [initialSeatStatus, seat.id, websiteId]
    );

    await client.query(
      `UPDATE website_hostel_applications
       SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1 AND student_id = $2 AND status IN ('pending', 'approved')`,
      [websiteId, studentId]
    );

    let admissionInvoice: any = null;
    if (requiresAdmissionPayment && admFee) {
      const datePrefix = new Date().toISOString().slice(2, 7).replace('-', '');
      const invoiceNo = `HADM-${datePrefix}-${allocation.id}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const invRes = await client.query(
        `INSERT INTO website_hostel_fee_payments (
           website_id, allocation_id, student_id, hostel_id, room_id, seat_id,
           hostel_admission_fee_id, fee_category, invoice_no, title,
           amount, fine_amount, paid_amount, currency, due_date, payment_status,
           notes, received_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, 'admission_fee', $8, $9,
           $10, 0.00, 0.00, $11, CURRENT_DATE + INTERVAL '7 days', 'unpaid',
           $12, $13
         )
         ON CONFLICT (website_id, allocation_id) WHERE fee_category = 'admission_fee' AND allocation_id IS NOT NULL
         DO NOTHING
         RETURNING *`,
        [
          websiteId,
          allocation.id,
          studentId,
          seat.hostel_id,
          seat.room_id,
          seat.id,
          admFee.id,
          invoiceNo,
          admFee.title || `Hostel Seat Admission Fee (${seat.hostel_name})`,
          admAmount,
          admFee.currency || websiteCurrency,
          `Payable before seat allocation confirmation for Seat ${seat.seat_number}, Room ${seat.room_number}.`,
          actorName || 'Campus Authority',
        ]
      );
      admissionInvoice = invRes.rows[0] || null;
    }

    await client.query('COMMIT');
    committedResult = {
      allocation,
      admissionInvoice,
      requiresAdmissionPayment,
      seat,
      student,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // Send notification asynchronously/safely outside transaction
  if (committedResult?.student && committedResult.requiresAdmissionPayment && committedResult.admissionInvoice) {
    const { student, seat, admissionInvoice } = committedResult;
    const msg = `Your seat ${seat.seat_number} (Room ${seat.room_number}, ${seat.hostel_name}) is reserved as PENDING. Pay Hostel Admission Fee (${admissionInvoice.currency} ${Number(admissionInvoice.amount).toFixed(2)}, Invoice: ${admissionInvoice.invoice_no}) to activate your seat.`;
    await dispatchCommunicationByPurpose({
      websiteId,
      purpose: 'hostel_fee',
      recipientType: 'student',
      recipientId: student.id,
      recipientName: student.name,
      email: student.email,
      phone: student.phone,
      subject: `Hostel Seat Reserved (Payment Required) — ${seat.hostel_name}`,
      message: msg,
      variables: {
        invoice_no: admissionInvoice.invoice_no,
        amount: `${admissionInvoice.currency} ${Number(admissionInvoice.amount).toFixed(2)}`,
        hostel_name: seat.hostel_name,
        seat_number: seat.seat_number,
        room_number: seat.room_number,
      },
      manualTrigger: true,
    }).catch(() => {});
  }

  return committedResult;
}

export async function confirmPendingAllocationInTx(
  client: any,
  { websiteId, allocationId }: { websiteId: number; allocationId: number }
) {
  const allocRes = await client.query(
    `SELECT * FROM website_hostel_allocations
     WHERE website_id = $1 AND id = $2
     FOR UPDATE`,
    [websiteId, allocationId]
  );
  if (allocRes.rows.length === 0) return null;
  const alloc = allocRes.rows[0];
  if (alloc.status === 'allocated' && alloc.admission_fee_paid) {
    return alloc;
  }

  const updatedAlloc = await client.query(
    `UPDATE website_hostel_allocations
     SET status = 'allocated',
         admission_fee_paid = TRUE,
         billing_started_at = COALESCE(billing_started_at, CURRENT_TIMESTAMP),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND website_id = $2
     RETURNING *`,
    [allocationId, websiteId]
  );

  await client.query(
    `UPDATE website_hostel_seats
     SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND website_id = $2`,
    [alloc.seat_id, websiteId]
  );

  return updatedAlloc.rows[0] || alloc;
}

export async function unallocateHostelSeatTx(params: {
  websiteId: number;
  allocationId: number;
  vacatedDate?: string;
  reason?: string | null;
  actorType: 'admin' | 'teacher' | 'officer' | 'creator';
  actorId?: number | null;
  cancelAction?: 'vacated' | 'cancelled';
}) {
  const {
    websiteId,
    allocationId,
    vacatedDate = new Date().toISOString().split('T')[0],
    reason = null,
    actorType,
    actorId = null,
    cancelAction = 'vacated',
  } = params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const allocRes = await client.query(
      `SELECT a.*, s.seat_number, r.room_number, h.name AS hostel_name
       FROM website_hostel_allocations a
       JOIN website_hostel_seats s ON a.seat_id = s.id
       JOIN website_hostel_rooms r ON a.room_id = r.id
       JOIN website_hostels h ON a.hostel_id = h.id
       WHERE a.website_id = $1 AND a.id = $2
       FOR UPDATE OF a`,
      [websiteId, allocationId]
    );
    if (allocRes.rows.length === 0) {
      throw Object.assign(new Error('Hostel allocation not found.'), { statusCode: 404 });
    }
    const alloc = allocRes.rows[0];
    if (!['pending', 'allocated'].includes(alloc.status)) {
      throw Object.assign(new Error(`Allocation is already "${alloc.status}".`), { statusCode: 400 });
    }

    const updated = await client.query(
      `UPDATE website_hostel_allocations
       SET status = $1,
           vacated_date = $2,
           end_date = $2,
           vacated_by_admin_id = $3,
           vacated_by_teacher_id = $4,
           vacate_reason = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND website_id = $7
       RETURNING *`,
      [
        cancelAction,
        vacatedDate,
        actorType === 'admin' ? actorId : null,
        actorType === 'teacher' ? actorId : null,
        reason?.trim() || null,
        allocationId,
        websiteId,
      ]
    );

    await client.query(
      `UPDATE website_hostel_seats
       SET status = 'vacant', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2`,
      [alloc.seat_id, websiteId]
    );

    await client.query('COMMIT');
    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function generateHostelRecurringBills(options: {
  websiteId: number;
  hostelFeeId?: number | null;
  hostelId?: number | null;
  actorName?: string;
  forceManual?: boolean;
}) {
  const { websiteId, hostelFeeId = null, hostelId = null, actorName = 'Campus Authority', forceManual = false } = options;

  const triggerRes = await queryDb(
    `SELECT trigger_mode, auto_notify_email, auto_notify_sms
     FROM website_fee_trigger_configs
     WHERE website_id = $1 AND fee_domain = 'hostel_fees'
     LIMIT 1`,
    [websiteId]
  ).catch(() => ({ rows: [] as any[] }));
  const triggerCfg = triggerRes.rows[0] || { trigger_mode: 'manual', auto_notify_email: true, auto_notify_sms: true };

  if (!forceManual && triggerCfg.trigger_mode !== 'auto') {
    return { ran: false, rulesProcessed: 0, createdCount: 0, skippedCount: 0 };
  }

  const feeParams: any[] = [websiteId];
  let whereSql = `WHERE f.website_id = $1 AND f.is_active = TRUE`;
  if (hostelFeeId) {
    feeParams.push(hostelFeeId);
    whereSql += ` AND f.id = $${feeParams.length}`;
  }
  if (hostelId) {
    feeParams.push(hostelId);
    whereSql += ` AND f.hostel_id = $${feeParams.length}`;
  }
  if (!forceManual) {
    whereSql += ` AND f.apply_mode = 'auto' AND (f.apply_from IS NULL OR f.apply_from <= CURRENT_DATE) AND (f.last_day IS NULL OR f.last_day >= CURRENT_DATE)`;
  }

  const rulesRes = await queryDb(
    `SELECT f.*, h.name AS hostel_name
     FROM website_hostel_fees f
     JOIN website_hostels h ON h.id = f.hostel_id AND h.website_id = f.website_id
     ${whereSql}
     ORDER BY f.id ASC`,
    feeParams
  );

  let createdCount = 0;
  let skippedCount = 0;
  const newlyCreatedInvoices: Array<{ invoice: any; student: any; rule: any }> = [];

  for (const rule of rulesRes.rows) {
    const cycle = getHostelBillingPeriod(rule.billing_cycle);
    const dueDate = computeDueDateForCycle(rule.due_day);

    // Strictly target ONLY allocated (admission fee paid) students!
    const allocsRes = await queryDb(
      `SELECT a.id AS allocation_id, a.student_id, a.hostel_id, a.room_id, a.seat_id, a.fee_monthly, a.currency,
              r.room_type, r.room_number, s.seat_number,
              COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
              COALESCE(info.email, info.data->>'email') AS student_email,
              COALESCE(info.number, info.phone, info.data->>'number', info.data->>'phone') AS student_phone
       FROM website_hostel_allocations a
       JOIN website_hostel_rooms r ON r.id = a.room_id
       JOIN website_hostel_seats s ON s.id = a.seat_id
       LEFT JOIN website_student_info info ON info.student_id = a.student_id
       WHERE a.website_id = $1
         AND a.hostel_id = $2
         AND a.status = 'allocated'
         AND a.admission_fee_paid = TRUE
         AND ($3 = 'all' OR r.room_type = $3)`,
      [websiteId, rule.hostel_id, rule.room_type || 'all']
    );

    const datePrefix = new Date().toISOString().slice(2, 7).replace('-', '');
    for (const alloc of allocsRes.rows) {
      const amount = Number(rule.amount || alloc.fee_monthly || 0);
      if (amount <= 0) {
        skippedCount++;
        continue;
      }
      const invoiceNo = `HFEE-${datePrefix}-${alloc.student_id}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const ins = await queryDb(
        `INSERT INTO website_hostel_fee_payments (
           website_id, allocation_id, student_id, hostel_id, room_id, seat_id,
           hostel_fee_id, fee_category, billing_cycle, billing_period,
           invoice_no, title, month_name, amount, fine_amount, paid_amount,
           currency, due_date, apply_from, last_day, payment_status, received_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, 'recurring', $8, $9,
           $10, $11, $12, $13, 0.00, 0.00,
           $14, $15, COALESCE($16::date, CURRENT_DATE), $17::date, 'unpaid', $18
         )
         ON CONFLICT (website_id, student_id, hostel_fee_id, billing_period)
         WHERE hostel_fee_id IS NOT NULL AND billing_period IS NOT NULL
         DO NOTHING
         RETURNING *`,
        [
          websiteId,
          alloc.allocation_id,
          alloc.student_id,
          alloc.hostel_id,
          alloc.room_id,
          alloc.seat_id,
          rule.id,
          rule.billing_cycle,
          cycle.periodKey,
          invoiceNo,
          `${rule.title} (${cycle.label})`,
          cycle.label,
          amount,
          rule.currency || alloc.currency || 'BDT',
          dueDate,
          rule.apply_from || null,
          rule.last_day || null,
          actorName,
        ]
      );

      if (ins.rows.length > 0) {
        createdCount++;
        newlyCreatedInvoices.push({
          invoice: ins.rows[0],
          student: alloc,
          rule,
        });
      } else {
        skippedCount++;
      }
    }

    await queryDb(
      `UPDATE website_hostel_fees
       SET last_applied_at = CURRENT_TIMESTAMP, last_applied_cycle = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND website_id = $3`,
      [cycle.label, rule.id, websiteId]
    );
  }

  if (newlyCreatedInvoices.length > 0) {
    for (const item of newlyCreatedInvoices) {
      await dispatchCommunicationByPurpose({
        websiteId,
        purpose: 'hostel_fee',
        recipientType: 'student',
        recipientId: item.student.student_id,
        recipientName: item.student.student_name,
        email: item.student.student_email,
        phone: item.student.student_phone,
        subject: `${item.invoice.title} — Payment Due`,
        message: `Your hostel fee bill "${item.invoice.title}" of ${item.invoice.currency} ${Number(item.invoice.amount).toFixed(2)} (Invoice: ${item.invoice.invoice_no}) is due on ${item.invoice.due_date || 'the due date'}.`,
        variables: {
          invoice_no: item.invoice.invoice_no,
          amount: `${item.invoice.currency} ${Number(item.invoice.amount).toFixed(2)}`,
          due_date: String(item.invoice.due_date || ''),
          hostel_name: item.rule.hostel_name,
          seat_number: item.student.seat_number,
        },
        manualTrigger: forceManual,
      }).catch(() => {});
    }
  }

  return {
    ran: true,
    rulesProcessed: rulesRes.rows.length,
    createdCount,
    skippedCount,
  };
}
