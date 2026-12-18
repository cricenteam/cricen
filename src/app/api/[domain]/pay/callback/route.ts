import { NextResponse } from 'next/server';
import pool from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { verifyAndSettleTransaction, verifyCancelToken } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

async function parseRequestBody(request: any): Promise<Record<string, any>> {
  const contentType = request.headers?.get?.('content-type') || '';
  if (contentType.includes('application/json')) {
    return await request.json().catch(() => ({}));
  }
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    try {
      const formData = await request.formData();
      const obj: Record<string, any> = {};
      formData.forEach((value: any, key: string) => {
        obj[key] = typeof value === 'string' ? value : String(value);
      });
      return obj;
    } catch {
      const raw = await request.text().catch(() => '');
      return Object.fromEntries(new URLSearchParams(raw).entries());
    }
  }
  const raw = await request.text().catch(() => '');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }
}

async function handleCallback(request: any, context: any, isPost = false) {
  const { domain } = await context.params;
  const website = await resolveWebsiteFromRequest(request, context);
  const { searchParams } = new URL(request.url);
  const queryObj = Object.fromEntries(searchParams.entries());
  const bodyObj = isPost ? await parseRequestBody(request) : {};
  const merged = { ...queryObj, ...bodyObj };

  const txId = merged.tx ? Number(merged.tx) : null;
  const statusParam = String(merged.status || '').toLowerCase();

  if (!website) {
    return NextResponse.redirect(new URL(`/${domain}/pay?status=error&message=Institution+not+found`, request.url));
  }

  // Handle explicit gateway cancel / user abort only when signed with our cancel HMAC or accompanied by gateway failure params
  if (statusParam === 'cancel' || statusParam === 'cancelled' || statusParam === 'failure' || statusParam === 'failed') {
    const targetStatus = statusParam === 'cancel' || statusParam === 'cancelled' ? 'cancelled' : 'failed';
    const hasValidCancelSig = txId ? verifyCancelToken(txId, merged.csig) : false;
    if (txId && hasValidCancelSig) {
      await pool.query(
        `UPDATE website_payment_transactions
         SET status = CASE WHEN status IN ('initiated', 'pending') THEN $1 ELSE status END,
             raw_response = $2::jsonb,
             updated_at = NOW()
         WHERE id = $3 AND website_id = $4`,
        [targetStatus, JSON.stringify(merged), txId, website.id]
      );
    }
    const redirectUrl = `/${domain}/pay?${txId ? `tx=${txId}&` : ''}status=${targetStatus}`;
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }

  try {
    const result = await verifyAndSettleTransaction({
      websiteId: website.id,
      txId,
      invoiceRef: merged.invoice_ref || merged.tran_id || null,
      gatewayQuery: merged,
      bodyParams: bodyObj,
      headers: request.headers,
      request,
    });

    if (!result.found) {
      return NextResponse.redirect(new URL(`/${domain}/pay?status=error&message=Transaction+not+found`, request.url));
    }

    if (result.success) {
      const tx = result.transaction;
      if (result.courseSettlement?.course?.slug) {
        const redirectUrl = `/${domain}/courses/${result.courseSettlement.course.slug}?payment=success&enrollment=${encodeURIComponent(result.courseSettlement.enrollment?.enrollment_code || '')}`;
        return NextResponse.redirect(new URL(redirectUrl, request.url));
      }
      const redirectUrl = `/${domain}/pay?tx=${tx.id}&status=success&amount=${encodeURIComponent(String(tx.gross_amount || tx.amount || 0))}&purpose=${encodeURIComponent(String(tx.purpose || ''))}`;
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }

    const failedTxId = result.transaction?.id || txId || '';
    const redirectUrl = `/${domain}/pay?${failedTxId ? `tx=${failedTxId}&` : ''}status=failed&message=${encodeURIComponent(result.error || 'Verification failed')}`;
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  } catch (error: any) {
    console.error('Payment callback error:', error);
    const redirectUrl = `/${domain}/pay?${txId ? `tx=${txId}&` : ''}status=error&message=${encodeURIComponent(error.message || 'Callback processing error')}`;
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }
}

export async function GET(request: any, context: any) {
  return handleCallback(request, context, false);
}

export async function POST(request: any, context: any) {
  return handleCallback(request, context, true);
}
