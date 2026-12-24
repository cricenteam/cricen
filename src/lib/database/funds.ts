import { queryDb, TxQueryFn } from './db';

export const VALID_FUND_TYPES = [
  'general',
  'tuition',
  'exam',
  'hostel',
  'admission',
  'course',
  'development',
  'salary',
  'other',
] as const;

export type WebsiteFundType = (typeof VALID_FUND_TYPES)[number];

export const REVENUE_SOURCE_KEYS = [
  'all_fees',
  'admission_fees',
  'education_fees',
  'exam_fees',
  'hostel_fees',
  'course_fees',
  'other_fees',
  'manual_income',
] as const;

export type RevenueSourceKey = (typeof REVENUE_SOURCE_KEYS)[number];

export const REVENUE_SOURCE_LABELS: Record<RevenueSourceKey, string> = {
  all_fees: 'All Revenue Sources (Unified Fund)',
  admission_fees: 'Admission Fees',
  education_fees: 'Academic / Education Fees',
  exam_fees: 'Examination Fees',
  hostel_fees: 'Hostel & Residential Fees',
  course_fees: 'Course Sales & Enrollments',
  other_fees: 'Other Institutional Fees',
  manual_income: 'Manual Income & Donations',
};

export function mapPurposeToFundType(purpose: string | null | undefined): WebsiteFundType {
  const p = String(purpose || '').toLowerCase();
  if (p.includes('education') || p.includes('tuition') || p.includes('academic')) return 'tuition';
  if (p.includes('exam')) return 'exam';
  if (p.includes('hostel') || p.includes('residential')) return 'hostel';
  if (p.includes('admission')) return 'admission';
  if (p.includes('course')) return 'course';
  return 'general';
}

export function normalizeSourceKey(purpose: string | null | undefined): RevenueSourceKey {
  const p = String(purpose || '').toLowerCase().trim();
  if (!p) return 'other_fees';
  if (p === 'all_fees' || p === 'all') return 'all_fees';
  if (p.includes('admission')) return 'admission_fees';
  if (p.includes('education') || p.includes('tuition') || p.includes('academic')) return 'education_fees';
  if (p.includes('exam')) return 'exam_fees';
  if (p.includes('hostel') || p.includes('residential') || p.includes('hall')) return 'hostel_fees';
  if (p.includes('course')) return 'course_fees';
  if (p.includes('manual') || p.includes('donation')) return 'manual_income';
  return 'other_fees';
}

export function mapSourceKeyToLedgerCategory(sourceKey: string | null | undefined): string {
  const k = normalizeSourceKey(sourceKey);
  if (k === 'all_fees') return 'other_fees';
  return k;
}

function getExec(clientOrTx: any) {
  return typeof clientOrTx === 'function'
    ? (sql: string, p?: any[]) => (clientOrTx as TxQueryFn)(sql, p)
    : clientOrTx
    ? (sql: string, p?: any[]) => clientOrTx.query(sql, p)
    : (sql: string, p?: any[]) => queryDb(sql, p);
}

export async function ensureDefaultWebsiteFund(
  websiteId: number | string,
  clientOrDb: any = null,
  currency = 'BDT',
  defaultGatewayAccountId: number | null = null
) {
  const exec = getExec(clientOrDb);

  const existing = await exec(
    `SELECT * FROM website_funds WHERE website_id = $1 AND is_default = TRUE LIMIT 1`,
    [websiteId]
  );
  if (existing.rows.length > 0) return existing.rows[0];

  const cleanCurr = String(currency || 'BDT').trim().toUpperCase();
  const ins = await exec(
    `INSERT INTO website_funds (
       website_id, name, code, fund_type, balance, currency,
       gateway_account_id, description, is_default, is_active
     ) VALUES ($1, 'General Institutional Fund', 'MAIN', 'general', 0.00, $2, $3, 'Default institutional ledger fund', TRUE, TRUE)
     ON CONFLICT (website_id, code) DO UPDATE
       SET is_default = TRUE, updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [websiteId, cleanCurr, defaultGatewayAccountId]
  );
  return ins.rows[0];
}

export async function listWebsiteFunds(websiteId: number | string, activeOnly = false) {
  await ensureDefaultWebsiteFund(websiteId);
  const whereActive = activeOnly ? 'AND f.is_active = TRUE' : '';
  const res = await queryDb(
    `SELECT f.*,
            ga.account_name AS gateway_account_name,
            ga.gateway_code AS gateway_code,
            ga.currency AS gateway_currency,
            ga.available_balance AS gateway_available_balance,
            COALESCE(ft.total_credits, 0)::numeric(14,2) AS ledger_total_credits,
            COALESCE(ft.total_debits, 0)::numeric(14,2) AS ledger_total_debits,
            COALESCE(exp.total_paid_expenses, ft.expense_debits, 0)::numeric(14,2) AS total_expenses_paid,
            COALESCE(exp.total_billed_expenses, 0)::numeric(14,2) AS total_expenses_billed,
            GREATEST(COALESCE(ft.total_credits, 0), COALESCE(tx.total_collected, 0))::numeric(14,2) AS total_transactions_collected
     FROM website_funds f
     LEFT JOIN website_payment_gateway_accounts ga ON ga.id = f.gateway_account_id AND ga.website_id = f.website_id
     LEFT JOIN (
       SELECT fund_id,
              SUM(CASE WHEN entry_type = 'credit' THEN amount ELSE 0 END)::numeric AS total_credits,
              SUM(CASE WHEN entry_type = 'debit' THEN amount ELSE 0 END)::numeric AS total_debits,
              SUM(CASE WHEN entry_type = 'debit' AND category IN ('purchase_expense', 'institutional_expense', 'salary_disbursement') THEN amount ELSE 0 END)::numeric AS expense_debits
       FROM website_fund_transactions
       WHERE website_id = $1
       GROUP BY fund_id
     ) ft ON ft.fund_id = f.id
     LEFT JOIN (
       SELECT fund_id,
              SUM(paid_amount)::numeric AS total_paid_expenses,
              SUM(total_amount)::numeric AS total_billed_expenses
       FROM website_purchase_expenses
       WHERE website_id = $1 AND fund_id IS NOT NULL
       GROUP BY fund_id
     ) exp ON exp.fund_id = f.id
     LEFT JOIN (
       SELECT fund_id,
              SUM(COALESCE(merchant_net_amount, gross_amount, amount))::numeric AS total_collected
       FROM website_payment_transactions
       WHERE website_id = $1 AND fund_id IS NOT NULL AND status IN ('completed', 'successful')
       GROUP BY fund_id
     ) tx ON tx.fund_id = f.id
     WHERE f.website_id = $1 ${whereActive}
     ORDER BY f.is_default DESC, f.name ASC, f.id ASC`,
    [websiteId]
  );
  return res.rows || [];
}

export async function listFundSourceAssignments(websiteId: number | string) {
  await ensureDefaultWebsiteFund(websiteId);
  const res = await queryDb(
    `SELECT a.*, f.name AS fund_name, f.code AS fund_code, f.fund_type, f.currency AS fund_currency, f.is_active AS fund_is_active
     FROM website_fund_source_assignments a
     JOIN website_funds f ON f.id = a.fund_id AND f.website_id = a.website_id
     WHERE a.website_id = $1 AND a.is_active = TRUE
     ORDER BY CASE WHEN a.source_key = 'all_fees' THEN 0 ELSE 1 END, a.source_key ASC`,
    [websiteId]
  );
  return res.rows || [];
}

export async function saveFundSourceAssignments(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    mode: 'unified' | 'per_source';
    unifiedFundId?: number | null;
    assignments?: Array<{ source_key: string; fund_id: number | null; notes?: string | null }>;
    adminId?: number | null;
  }
) {
  const exec = getExec(clientOrTx);
  const websiteId = params.websiteId;

  if (params.mode === 'unified') {
    const targetId = Number(params.unifiedFundId || 0);
    if (!targetId) {
      throw new Error('Select a target fund for unified revenue routing.');
    }
    const check = await exec(
      `SELECT id, is_active FROM website_funds WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [targetId, websiteId]
    );
    if (check.rows.length === 0 || !check.rows[0].is_active) {
      throw new Error('Selected fund does not exist or is inactive.');
    }

    await exec(`DELETE FROM website_fund_source_assignments WHERE website_id = $1`, [websiteId]);
    await exec(
      `INSERT INTO website_fund_source_assignments (website_id, source_key, fund_id, is_active, notes, assigned_by_admin_id)
       VALUES ($1, 'all_fees', $2, TRUE, 'Unified revenue routing across all income sources', $3)
       ON CONFLICT (website_id, source_key) DO UPDATE SET
         fund_id = EXCLUDED.fund_id,
         is_active = TRUE,
         notes = EXCLUDED.notes,
         assigned_by_admin_id = EXCLUDED.assigned_by_admin_id,
         updated_at = CURRENT_TIMESTAMP`,
      [websiteId, targetId, params.adminId || null]
    );
    return;
  }

  // Per-source assignments: remove 'all_fees' and upsert individual source keys
  await exec(`DELETE FROM website_fund_source_assignments WHERE website_id = $1 AND source_key = 'all_fees'`, [websiteId]);

  const rows = Array.isArray(params.assignments) ? params.assignments : [];
  for (const item of rows) {
    const key = String(item.source_key || '').trim();
    if (!REVENUE_SOURCE_KEYS.includes(key as RevenueSourceKey) || key === 'all_fees') continue;

    if (!item.fund_id) {
      await exec(
        `DELETE FROM website_fund_source_assignments WHERE website_id = $1 AND source_key = $2`,
        [websiteId, key]
      );
      continue;
    }

    const fid = Number(item.fund_id);
    const check = await exec(
      `SELECT id, is_active FROM website_funds WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [fid, websiteId]
    );
    if (check.rows.length === 0 || !check.rows[0].is_active) {
      throw new Error(`Selected fund for ${key} is missing or inactive.`);
    }

    await exec(
      `INSERT INTO website_fund_source_assignments (website_id, source_key, fund_id, is_active, notes, assigned_by_admin_id)
       VALUES ($1, $2, $3, TRUE, $4, $5)
       ON CONFLICT (website_id, source_key) DO UPDATE SET
         fund_id = EXCLUDED.fund_id,
         is_active = TRUE,
         notes = EXCLUDED.notes,
         assigned_by_admin_id = EXCLUDED.assigned_by_admin_id,
         updated_at = CURRENT_TIMESTAMP`,
      [websiteId, key, fid, item.notes || null, params.adminId || null]
    );
  }
}

export async function listWebsiteFundTransactions(
  websiteId: number | string,
  filters: {
    fundId?: number | null;
    entryType?: string | null;
    category?: string | null;
    search?: string | null;
    limit?: number;
    offset?: number;
  } = {}
) {
  const conds: string[] = ['t.website_id = $1'];
  const params: any[] = [websiteId];
  let idx = 2;

  if (filters.fundId) {
    conds.push(`t.fund_id = $${idx++}`);
    params.push(Number(filters.fundId));
  }
  if (filters.entryType === 'credit' || filters.entryType === 'debit') {
    conds.push(`t.entry_type = $${idx++}`);
    params.push(filters.entryType);
  }
  if (filters.category && filters.category !== 'all') {
    conds.push(`t.category = $${idx++}`);
    params.push(filters.category);
  }
  if (filters.search && filters.search.trim()) {
    conds.push(
      `(t.title ILIKE $${idx} OR COALESCE(t.vendor_or_payer, '') ILIKE $${idx} OR COALESCE(t.reference_no, '') ILIKE $${idx} OR COALESCE(f.name, '') ILIKE $${idx})`
    );
    params.push(`%${filters.search.trim()}%`);
    idx++;
  }

  const limit = Math.min(200, Math.max(1, Number(filters.limit || 100)));
  const offset = Math.max(0, Number(filters.offset || 0));
  params.push(limit, offset);

  const res = await queryDb(
    `SELECT t.*,
            f.name AS fund_name,
            f.code AS fund_code,
            ga.account_name AS gateway_account_name,
            ga.gateway_code AS gateway_code
     FROM website_fund_transactions t
     JOIN website_funds f ON f.id = t.fund_id AND f.website_id = t.website_id
     LEFT JOIN website_payment_gateway_accounts ga ON ga.id = t.gateway_account_id AND ga.website_id = t.website_id
     WHERE ${conds.join(' AND ')}
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    params
  );

  return res.rows || [];
}

/**
 * Resolves the target `website_funds` row in priority order:
 * 1) Explicit `fundId`
 * 2) Revenue source assignment for normalized `sourceKey`/`purpose`
 * 3) Unified `'all_fees'` revenue source assignment
 * 4) Linked fund on `gatewayAccountId`
 * 5) Fund matching `mapPurposeToFundType(purpose)`
 * 6) Default institutional fund
 */
export async function resolveFundForSourceTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fundId?: number | null;
    gatewayAccountId?: number | null;
    purpose?: string | null;
    sourceKey?: string | null;
    currency?: string;
  }
) {
  const exec = getExec(clientOrTx);
  await ensureDefaultWebsiteFund(
    params.websiteId,
    clientOrTx,
    params.currency || 'BDT',
    params.gatewayAccountId || null
  );

  if (params.fundId) {
    const fRes = await exec(
      `SELECT * FROM website_funds WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1 FOR UPDATE`,
      [Number(params.fundId), params.websiteId]
    );
    if (fRes.rows[0]) return fRes.rows[0];
  }

  const effectiveSource = params.sourceKey
    ? normalizeSourceKey(params.sourceKey)
    : params.purpose
    ? normalizeSourceKey(params.purpose)
    : null;

  if (effectiveSource && effectiveSource !== 'all_fees') {
    const exactAssign = await exec(
      `SELECT f.*
       FROM website_fund_source_assignments a
       JOIN website_funds f ON f.id = a.fund_id AND f.website_id = a.website_id
       WHERE a.website_id = $1 AND a.source_key = $2 AND a.is_active = TRUE AND f.is_active = TRUE
       LIMIT 1 FOR UPDATE OF f`,
      [params.websiteId, effectiveSource]
    );
    if (exactAssign.rows[0]) return exactAssign.rows[0];
  }

  const unifiedAssign = await exec(
    `SELECT f.*
     FROM website_fund_source_assignments a
     JOIN website_funds f ON f.id = a.fund_id AND f.website_id = a.website_id
     WHERE a.website_id = $1 AND a.source_key = 'all_fees' AND a.is_active = TRUE AND f.is_active = TRUE
     LIMIT 1 FOR UPDATE OF f`,
    [params.websiteId]
  );
  if (unifiedAssign.rows[0]) return unifiedAssign.rows[0];

  if (params.gatewayAccountId) {
    const gaRes = await exec(
      `SELECT * FROM website_funds
       WHERE website_id = $1 AND gateway_account_id = $2 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC
       LIMIT 1 FOR UPDATE`,
      [params.websiteId, Number(params.gatewayAccountId)]
    );
    if (gaRes.rows[0]) return gaRes.rows[0];
  }

  if (params.purpose) {
    const mappedType = mapPurposeToFundType(params.purpose);
    const typeRes = await exec(
      `SELECT * FROM website_funds
       WHERE website_id = $1 AND fund_type = $2 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC
       LIMIT 1 FOR UPDATE`,
      [params.websiteId, mappedType]
    );
    if (typeRes.rows[0]) return typeRes.rows[0];
  }

  const fallbackRes = await exec(
    `SELECT * FROM website_funds
     WHERE website_id = $1 AND is_active = TRUE
     ORDER BY is_default DESC, id ASC
     LIMIT 1 FOR UPDATE`,
    [params.websiteId]
  );
  return fallbackRes.rows[0] || null;
}

/**
 * Atomically and idempotently credits an institutional fund inside the caller's DB transaction
 * and writes an immutable entry to `website_fund_transactions`.
 */
export async function creditWebsiteFundTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fundId?: number | null;
    gatewayAccountId?: number | null;
    purpose?: string | null;
    sourceKey?: string | null;
    category?: string | null;
    amount: number;
    currency?: string;
    idempotencyKey?: string | null;
    paymentTransactionId?: number | null;
    title?: string | null;
    vendorOrPayer?: string | null;
    referenceNo?: string | null;
    notes?: string | null;
    transactionDate?: string | null;
    createdByAdminId?: number | null;
    createdByName?: string | null;
    metadata?: Record<string, any>;
  }
) {
  const exec = getExec(clientOrTx);
  const amt = Number(Number(params.amount || 0).toFixed(2));
  if (!Number.isFinite(amt) || amt <= 0) return null;

  const cleanIdempotency = params.idempotencyKey ? String(params.idempotencyKey).trim().slice(0, 200) : null;
  if (cleanIdempotency) {
    const existingLedger = await exec(
      `SELECT t.*, f.balance AS current_fund_balance
       FROM website_fund_transactions t
       JOIN website_funds f ON f.id = t.fund_id
       WHERE t.website_id = $1 AND t.idempotency_key = $2
       LIMIT 1`,
      [params.websiteId, cleanIdempotency]
    );
    if (existingLedger.rows.length > 0) {
      return existingLedger.rows[0];
    }
  }

  const fundRow = await resolveFundForSourceTx(clientOrTx, {
    websiteId: params.websiteId,
    fundId: params.fundId,
    gatewayAccountId: params.gatewayAccountId,
    purpose: params.purpose,
    sourceKey: params.sourceKey,
    currency: params.currency,
  });

  if (!fundRow) return null;

  const balBefore = Number(fundRow.balance || 0);
  const balAfter = Number((balBefore + amt).toFixed(2));

  const upd = await exec(
    `UPDATE website_funds
     SET balance = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND website_id = $3
     RETURNING *`,
    [balAfter, fundRow.id, params.websiteId]
  );

  const resolvedSource = normalizeSourceKey(params.sourceKey || params.purpose);
  const category = params.category || mapSourceKeyToLedgerCategory(resolvedSource);
  const title =
    String(params.title || '').trim() ||
    `${REVENUE_SOURCE_LABELS[resolvedSource] || 'Revenue Collection'} Credit`;

  await exec(
    `INSERT INTO website_fund_transactions (
       website_id, fund_id, entry_type, category, source_key, idempotency_key,
       payment_transaction_id, gateway_account_id, amount, currency,
       balance_before, balance_after, title, vendor_or_payer, reference_no,
       notes, transaction_date, created_by_admin_id, created_by_name, metadata
     ) VALUES (
       $1, $2, 'credit', $3, $4, $5,
       $6, $7, $8, $9,
       $10, $11, $12, $13, $14,
       $15, COALESCE($16::date, CURRENT_DATE), $17, $18, $19::jsonb
     )
     ON CONFLICT (website_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`,
    [
      params.websiteId,
      fundRow.id,
      category,
      resolvedSource,
      cleanIdempotency,
      params.paymentTransactionId || null,
      params.gatewayAccountId || fundRow.gateway_account_id || null,
      amt,
      String(params.currency || fundRow.currency || 'BDT').toUpperCase(),
      balBefore,
      balAfter,
      title.slice(0, 200),
      params.vendorOrPayer ? String(params.vendorOrPayer).slice(0, 180) : null,
      params.referenceNo ? String(params.referenceNo).slice(0, 150) : null,
      params.notes || null,
      params.transactionDate || null,
      params.createdByAdminId || null,
      params.createdByName ? String(params.createdByName).slice(0, 150) : null,
      JSON.stringify(params.metadata || {}),
    ]
  );

  return upd.rows[0] || null;
}

/**
 * Resolves a fund inside a transaction (`FOR UPDATE`), verifies sufficient balance,
 * atomically debits `amount`, and writes an immutable entry to `website_fund_transactions`.
 */
export async function debitWebsiteFundTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fundId: number;
    amount: number;
    idempotencyKey?: string | null;
    purchaseExpenseId?: number | null;
    gatewayAccountId?: number | null;
    category?:
      | 'purchase_expense'
      | 'institutional_expense'
      | 'salary_disbursement'
      | 'fund_transfer_out'
      | 'manual_adjustment'
      | 'refund_reversal';
    title?: string | null;
    vendorOrPayer?: string | null;
    referenceNo?: string | null;
    receiptUrl?: string | null;
    notes?: string | null;
    transactionDate?: string | null;
    createdByAdminId?: number | null;
    createdByName?: string | null;
    metadata?: Record<string, any>;
  }
) {
  const exec = getExec(clientOrTx);
  const amt = Number(Number(params.amount || 0).toFixed(2));
  const cleanIdempotency = params.idempotencyKey ? String(params.idempotencyKey).trim().slice(0, 200) : null;

  if (cleanIdempotency) {
    const existingLedger = await exec(
      `SELECT t.* FROM website_fund_transactions t WHERE t.website_id = $1 AND t.idempotency_key = $2 LIMIT 1`,
      [params.websiteId, cleanIdempotency]
    );
    if (existingLedger.rows.length > 0) {
      const fRes = await exec(`SELECT * FROM website_funds WHERE id = $1 AND website_id = $2`, [
        existingLedger.rows[0].fund_id,
        params.websiteId,
      ]);
      return fRes.rows[0] || existingLedger.rows[0];
    }
  }

  const fRes = await exec(
    `SELECT * FROM website_funds WHERE id = $1 AND website_id = $2 LIMIT 1 FOR UPDATE`,
    [Number(params.fundId), params.websiteId]
  );
  if (fRes.rows.length === 0) {
    throw new Error('Selected institutional fund was not found.');
  }
  const fund = fRes.rows[0];
  if (!fund.is_active) {
    throw new Error(`Selected fund "${fund.name}" is inactive.`);
  }
  if (amt > 0) {
    const balBefore = Number(fund.balance || 0);
    if (amt > balBefore) {
      throw new Error(
        `Insufficient balance in fund "${fund.name}": available ${fund.currency} ${balBefore.toFixed(2)}, required ${fund.currency} ${amt.toFixed(2)}.`
      );
    }
    const balAfter = Number((balBefore - amt).toFixed(2));
    const upd = await exec(
      `UPDATE website_funds
       SET balance = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND website_id = $3
       RETURNING *`,
      [balAfter, fund.id, params.websiteId]
    );

    await exec(
      `INSERT INTO website_fund_transactions (
         website_id, fund_id, entry_type, category, idempotency_key,
         purchase_expense_id, gateway_account_id, amount, currency,
         balance_before, balance_after, title, vendor_or_payer, reference_no,
         receipt_url, notes, transaction_date, created_by_admin_id, created_by_name, metadata
       ) VALUES (
         $1, $2, 'debit', $3, $4,
         $5, $6, $7, $8,
         $9, $10, $11, $12, $13,
         $14, $15, COALESCE($16::date, CURRENT_DATE), $17, $18, $19::jsonb
       )
       ON CONFLICT (website_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`,
      [
        params.websiteId,
        fund.id,
        params.category || 'purchase_expense',
        cleanIdempotency,
        params.purchaseExpenseId || null,
        params.gatewayAccountId || fund.gateway_account_id || null,
        amt,
        String(fund.currency || 'BDT').toUpperCase(),
        balBefore,
        balAfter,
        String(params.title || 'Fund Expense Debit').slice(0, 200),
        params.vendorOrPayer ? String(params.vendorOrPayer).slice(0, 180) : null,
        params.referenceNo ? String(params.referenceNo).slice(0, 150) : null,
        params.receiptUrl || null,
        params.notes || null,
        params.transactionDate || null,
        params.createdByAdminId || null,
        params.createdByName ? String(params.createdByName).slice(0, 150) : null,
        JSON.stringify(params.metadata || {}),
      ]
    );

    return upd.rows[0];
  }
  return fund;
}

export async function transferWebsiteFundsTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fromFundId: number;
    toFundId: number;
    amount: number;
    title?: string | null;
    referenceNo?: string | null;
    notes?: string | null;
    createdByAdminId?: number | null;
    createdByName?: string | null;
  }
) {
  if (Number(params.fromFundId) === Number(params.toFundId)) {
    throw new Error('Source and destination funds must be different.');
  }
  const amt = Number(Number(params.amount || 0).toFixed(2));
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new Error('Transfer amount must be greater than 0.');
  }

  const ref = params.referenceNo || `TRF-${Date.now()}`;
  const debited = await debitWebsiteFundTx(clientOrTx, {
    websiteId: params.websiteId,
    fundId: Number(params.fromFundId),
    amount: amt,
    category: 'fund_transfer_out',
    title: params.title || `Fund Transfer Out (${ref})`,
    referenceNo: ref,
    notes: params.notes || null,
    createdByAdminId: params.createdByAdminId,
    createdByName: params.createdByName,
  });

  const credited = await creditWebsiteFundTx(clientOrTx, {
    websiteId: params.websiteId,
    fundId: Number(params.toFundId),
    amount: amt,
    currency: debited?.currency || 'BDT',
    category: 'fund_transfer_in',
    title: params.title || `Fund Transfer In (${ref})`,
    referenceNo: ref,
    notes: params.notes || null,
    createdByAdminId: params.createdByAdminId,
    createdByName: params.createdByName,
  });

  return { fromFund: debited, toFund: credited, referenceNo: ref };
}
