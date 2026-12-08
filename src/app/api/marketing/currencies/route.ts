import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';

const SSLCOMMERZ_SUPPORTED_CURRENCIES = [
  { id: 1, code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', is_default: true },
];

export async function GET() {
  try {
    const res = await queryDb(
      `SELECT id, code, name, symbol, is_default, created_at, updated_at
       FROM currencies
       WHERE UPPER(code) = 'BDT'
       ORDER BY is_default DESC, id ASC`
    );

    const rows = res.rows.length > 0 ? res.rows : SSLCOMMERZ_SUPPORTED_CURRENCIES;

    return NextResponse.json({
      success: true,
      currencies: rows,
      count: rows.length,
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message,
      currencies: SSLCOMMERZ_SUPPORTED_CURRENCIES,
    }, { status: 200 });
  }
}
