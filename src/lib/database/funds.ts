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

export function mapPurposeToFundType(purpose: string | null | undefined): WebsiteFundType {
  const p = String(purpose || '').toLowerCase();
  if (p.includes('education') || p.includes('tuition')) return 'tuition';
  if (p.includes('exam')) return 'exam';
  if (p.includes('hostel') || p.includes('residential')) return 'hostel';
  if (p.includes('admission')) return 'admission';
  if (p.includes('course')) return 'course';
  return 'general';
}

export async function ensureDefaultWebsiteFund(
  websiteId: number | string,
  clientOrDb: any = null,
  currency = 'BDT',
  defaultGatewayAccountId: number | null = null
) {
  const exec = (sql: string, params?: any[]) =>
    clientOrDb ? clientOrDb.query(sql, params) : queryDb(sql, params);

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
            COALESCE(exp.total_paid_expenses, 0)::numeric(14,2) AS total_expenses_paid,
            COALESCE(exp.total_billed_expenses, 0)::numeric(14,2) AS total_expenses_billed,
            COALESCE(tx.total_collected, 0)::numeric(14,2) AS total_transactions_collected
     FROM website_funds f
     LEFT JOIN website_payment_gateway_accounts ga ON ga.id = f.gateway_account_id AND ga.website_id = f.website_id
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

/**
 * Resolves the target `website_funds` row inside a transaction (`FOR UPDATE`) and credits `amount`.
 */
export async function creditWebsiteFundTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fundId?: number | null;
    gatewayAccountId?: number | null;
    purpose?: string | null;
    amount: number;
    currency?: string;
  }
) {
  const exec =
    typeof clientOrTx === 'function'
      ? (sql: string, p?: any[]) => (clientOrTx as TxQueryFn)(sql, p)
      : (sql: string, p?: any[]) => clientOrTx.query(sql, p);

  const amt = Number(Number(params.amount || 0).toFixed(2));
  if (!Number.isFinite(amt) || amt <= 0) return null;

  await ensureDefaultWebsiteFund(params.websiteId, clientOrTx, params.currency || 'BDT', params.gatewayAccountId || null);

  let fundRow: any = null;
  if (params.fundId) {
    const fRes = await exec(
      `SELECT * FROM website_funds WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1 FOR UPDATE`,
      [Number(params.fundId), params.websiteId]
    );
    fundRow = fRes.rows[0] || null;
  }

  if (!fundRow && params.gatewayAccountId) {
    const fRes = await exec(
      `SELECT * FROM website_funds
       WHERE website_id = $1 AND gateway_account_id = $2 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC
       LIMIT 1 FOR UPDATE`,
      [params.websiteId, Number(params.gatewayAccountId)]
    );
    fundRow = fRes.rows[0] || null;
  }

  if (!fundRow && params.purpose) {
    const mappedType = mapPurposeToFundType(params.purpose);
    const fRes = await exec(
      `SELECT * FROM website_funds
       WHERE website_id = $1 AND fund_type = $2 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC
       LIMIT 1 FOR UPDATE`,
      [params.websiteId, mappedType]
    );
    fundRow = fRes.rows[0] || null;
  }

  if (!fundRow) {
    const fRes = await exec(
      `SELECT * FROM website_funds
       WHERE website_id = $1 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC
       LIMIT 1 FOR UPDATE`,
      [params.websiteId]
    );
    fundRow = fRes.rows[0] || null;
  }

  if (!fundRow) return null;

  const upd = await exec(
    `UPDATE website_funds
     SET balance = COALESCE(balance, 0) + $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND website_id = $3
     RETURNING *`,
    [amt, fundRow.id, params.websiteId]
  );
  return upd.rows[0] || null;
}

/**
 * Resolves a fund inside a transaction (`FOR UPDATE`), verifies sufficient balance, and debits `amount`.
 */
export async function debitWebsiteFundTx(
  clientOrTx: any,
  params: {
    websiteId: number | string;
    fundId: number;
    amount: number;
  }
) {
  const exec =
    typeof clientOrTx === 'function'
      ? (sql: string, p?: any[]) => (clientOrTx as TxQueryFn)(sql, p)
      : (sql: string, p?: any[]) => clientOrTx.query(sql, p);

  const amt = Number(Number(params.amount || 0).toFixed(2));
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
    const bal = Number(fund.balance || 0);
    if (amt > bal) {
      throw new Error(
        `Insufficient balance in fund "${fund.name}": available ${fund.currency} ${bal.toFixed(2)}, required ${fund.currency} ${amt.toFixed(2)}.`
      );
    }
    const upd = await exec(
      `UPDATE website_funds
       SET balance = GREATEST(0, COALESCE(balance, 0) - $1),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND website_id = $3
       RETURNING *`,
      [amt, fund.id, params.websiteId]
    );
    return upd.rows[0];
  }
  return fund;
}
