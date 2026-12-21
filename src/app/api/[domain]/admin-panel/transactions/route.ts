import { NextResponse } from "next/server";
import pool from "@/lib/database/db";
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from "@/lib/database/paymentGateways";
import {
  checkGatewayTransactionStatus,
  verifyAndSettleTransaction,
} from "@/lib/tenant-gateways/dispatcher";

export const dynamic = "force-dynamic";

export async function GET(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, "fees", "view");
  if (!auth.allowed) {
    return NextResponse.json(
      { success: false, error: auth.error, code: auth.code },
      { status: auth.status || 401 }
    );
  }

  const website = auth.website;
  const { searchParams } = new URL(request.url);
  const purpose = searchParams.get("purpose") || "all";
  const gateway = searchParams.get("gateway") || "all";
  const status = searchParams.get("status") || "all";
  const search = searchParams.get("search") || "";
  const limit = Math.min(200, Number(searchParams.get("limit") || 50));

  const client = await pool.connect();
  try {
    const summaryRes = await client.query(
      `SELECT
         COALESCE(SUM(gross_amount) FILTER (WHERE status IN ('completed', 'successful')), 0)::numeric(14,2) AS total_gross_collected,
         COALESCE(SUM(gateway_processing_fee) FILTER (WHERE status IN ('completed', 'successful')), 0)::numeric(14,2) AS total_gateway_fees,
         COALESCE(SUM(platform_commission_amount) FILTER (WHERE status IN ('completed', 'successful')), 0)::numeric(14,2) AS total_tx_commissions,
         COALESCE(SUM(merchant_net_amount) FILTER (WHERE status IN ('completed', 'successful')), 0)::numeric(14,2) AS total_merchant_net,
         COUNT(*) FILTER (WHERE status IN ('completed', 'successful'))::int AS successful_tx_count,
         COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_tx_count
       FROM website_payment_transactions
       WHERE website_id = $1`,
      [website.id]
    );

    const studentDedSum = await client.query(
      `SELECT COALESCE(SUM(total_deducted_amount) FILTER (WHERE deduction_type != 'per_transaction_split' AND status = 'completed'), 0)::numeric(14,2) AS total_student_headcount_deductions
       FROM website_platform_fee_deductions
       WHERE website_id = $1`,
      [website.id]
    );

    const accountsBal = await client.query(
      `SELECT id, account_name, gateway_code, account_number, currency, available_balance, total_platform_fees_paid
       FROM website_payment_gateway_accounts
       WHERE website_id = $1 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC`,
      [website.id]
    );

    const conditions = ["t.website_id = $1"];
    const values: any[] = [website.id];
    let idx = 2;

    if (purpose !== "all") {
      conditions.push(`t.purpose = $${idx++}`);
      values.push(purpose);
    }
    if (gateway !== "all") {
      conditions.push(`t.gateway_code = $${idx++}`);
      values.push(gateway);
    }
    if (status !== "all") {
      if (status === "completed" || status === "successful") {
        conditions.push(`t.status IN ('completed', 'successful')`);
      } else if (status === "initiated" || status === "pending") {
        conditions.push(`t.status IN ('initiated', 'pending')`);
      } else {
        conditions.push(`t.status = $${idx++}`);
        values.push(status);
      }
    }
    if (search.trim() !== "") {
      conditions.push(
        `(t.transaction_id ILIKE $${idx} OR t.gateway_reference ILIKE $${idx} OR t.invoice_ref ILIKE $${idx} OR t.payer_name ILIKE $${idx} OR t.payer_phone ILIKE $${idx})`
      );
      values.push(`%${search.trim()}%`);
      idx++;
    }
    values.push(limit);

    const txRes = await client.query(
      `SELECT
         t.id, t.transaction_id, t.gateway_reference, t.gateway_code, t.purpose,
         t.invoice_ref, t.payer_name, t.payer_email, t.payer_phone,
         t.gross_amount, t.gateway_processing_fee, t.platform_commission_amount,
         t.merchant_net_amount, t.currency, t.charge_model_applied,
         t.status, t.validation_status, t.split_status,
         t.collected_by_type, t.collected_by_name, t.collection_channel, t.counter_receipt_no,
         t.paid_at, t.verified_at, t.validated_at, t.created_at, t.receipt_url,
         ga.account_name AS merchant_account_name, ga.account_number AS merchant_account_number
       FROM website_payment_transactions t
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = t.gateway_account_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY t.created_at DESC
       LIMIT $${idx}`,
      values
    );

    const deductionsRes = await client.query(
      `SELECT
         d.id, d.deduction_type, d.active_student_count, d.fee_per_student,
         d.currency, d.total_deducted_amount, d.deduction_method,
         d.reference_tx_id, d.status, d.notes, d.created_at,
         ga.account_name
       FROM website_platform_fee_deductions d
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = d.gateway_account_id
       WHERE d.website_id = $1
       ORDER BY d.created_at DESC
       LIMIT 50`,
      [website.id]
    );

    const balanceOverview = await getWebsiteFinanceBalances(website.id, client, website.currency || "BDT");

    const ledgerRes = await client.query(
      `SELECT
         l.id, l.entry_type, l.category, l.amount, l.balance_after,
         l.currency, l.description, l.created_at,
         ga.account_name
       FROM website_merchant_payout_ledger l
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = l.gateway_account_id
       WHERE l.website_id = $1
       ORDER BY l.created_at DESC
       LIMIT 100`,
      [website.id]
    );

    return NextResponse.json({
      website: {
        id: website.id,
        name: website.name,
        currency: website.currency || "BDT",
      },
      summary: {
        ...summaryRes.rows[0],
        total_student_headcount_deductions: studentDedSum.rows[0].total_student_headcount_deductions,
      },
      merchantAccounts: balanceOverview.accounts,
      balancesByCurrency: balanceOverview.balancesByCurrency,
      transactions: txRes.rows,
      platformFeeDeductions: deductionsRes.rows,
      merchantLedger: ledgerRes.rows,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, "fees", "edit");
  if (!auth.allowed) {
    return NextResponse.json(
      { success: false, error: auth.error, code: auth.code },
      { status: auth.status || 401 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { action = "check", txId = null, invoiceRef = null } = body;

    if (!txId && !invoiceRef) {
      return NextResponse.json({ success: false, error: "txId or invoiceRef is required." }, { status: 400 });
    }

    if (action === "verify" || action === "reconcile") {
      const result = await verifyAndSettleTransaction({
        websiteId: auth.website.id,
        txId: txId ? Number(txId) : null,
        invoiceRef,
        request,
      });
      return NextResponse.json(result, { status: result.success ? 200 : result.found ? 400 : 404 });
    }

    const statusData = await checkGatewayTransactionStatus({
      websiteId: auth.website.id,
      txId: txId ? Number(txId) : null,
      invoiceRef,
      live: true,
    });
    if (!statusData) {
      return NextResponse.json({ success: false, error: "Transaction not found." }, { status: 404 });
    }
    return NextResponse.json({ success: true, ...statusData });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
