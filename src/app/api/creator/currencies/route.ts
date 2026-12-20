import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { PAYSTATION_CATALOG_CURRENCIES } from 'src/lib/paystation/currencies';
import { getAllowedPaystationCurrencies } from 'src/lib/paystation/gateway';

export async function GET() {
  try {
    const [res, allowedCodes] = await Promise.all([
      queryDb(
        `SELECT id, code, name, symbol, is_default, is_active, created_at, updated_at
         FROM currencies
         WHERE COALESCE(is_active, TRUE) = TRUE
         ORDER BY is_default DESC, id ASC`
      ),
      getAllowedPaystationCurrencies(),
    ]);

    const allowedSet = new Set(allowedCodes.map((c) => c.toUpperCase()));
    const dbRows = res.rows.filter((r: any) => allowedSet.has(String(r.code || '').toUpperCase().trim()));

    const rows =
      dbRows.length > 0
        ? dbRows
        : PAYSTATION_CATALOG_CURRENCIES.filter((c) => allowedSet.has(c.code)).map((c, idx) => ({
            id: idx + 1,
            code: c.code,
            name: c.name,
            symbol: c.symbol,
            is_default: c.code === 'BDT',
            is_active: true,
          }));

    return NextResponse.json({
      success: true,
      currencies: rows,
      allowedCurrencies: rows.map((r: any) => String(r.code).toUpperCase()),
      count: rows.length,
    });
  } catch {
    const fallback = PAYSTATION_CATALOG_CURRENCIES.map((c, idx) => ({
      id: idx + 1,
      code: c.code,
      name: c.name,
      symbol: c.symbol,
      is_default: c.code === 'BDT',
      is_active: true,
    }));
    return NextResponse.json({
      success: true,
      currencies: fallback,
      allowedCurrencies: fallback.map((c) => c.code),
      count: fallback.length,
    });
  }
}
