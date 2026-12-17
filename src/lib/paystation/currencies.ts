export interface CurrencyCatalogMeta {
  code: string;
  name: string;
  symbol: string;
  packageColumn: 'bdt_per_month' | 'usd_per_month' | 'eur_per_month' | 'gbp_per_month' | 'aud_per_month' | 'cad_per_month';
  minAmount: number;
}

export const PAYSTATION_CATALOG_CURRENCIES: CurrencyCatalogMeta[] = [
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', packageColumn: 'bdt_per_month', minAmount: 1 },
  { code: 'USD', name: 'United States Dollar', symbol: '$', packageColumn: 'usd_per_month', minAmount: 0.5 },
  { code: 'EUR', name: 'Euro', symbol: '€', packageColumn: 'eur_per_month', minAmount: 0.5 },
  { code: 'GBP', name: 'British Pound', symbol: '£', packageColumn: 'gbp_per_month', minAmount: 0.5 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', packageColumn: 'aud_per_month', minAmount: 0.5 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', packageColumn: 'cad_per_month', minAmount: 0.5 },
];

export const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  BDT: '৳',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  INR: '₹',
  AED: 'د.إ',
  SAR: '﷼',
  MYR: 'RM',
  SGD: 'S$',
};

const CATALOG_MAP = new Map(PAYSTATION_CATALOG_CURRENCIES.map((c) => [c.code, c]));

export function normalizePaystationCurrency(input?: string | null, fallback = 'BDT'): string {
  const code = String(input || '').trim().toUpperCase();
  if (code && /^[A-Z]{3}$/.test(code)) {
    return code;
  }
  return fallback;
}

export function getCurrencyMeta(code?: string | null): CurrencyCatalogMeta {
  const clean = normalizePaystationCurrency(code, 'BDT');
  return (
    CATALOG_MAP.get(clean) || {
      code: clean,
      name: clean,
      symbol: CURRENCY_SYMBOL_MAP[clean] || `${clean} `,
      packageColumn: 'bdt_per_month',
      minAmount: clean === 'BDT' ? 1 : 0.5,
    }
  );
}

export function getCurrencySymbol(code?: string | null): string {
  const clean = normalizePaystationCurrency(code, 'BDT');
  return CURRENCY_SYMBOL_MAP[clean] || `${clean} `;
}

export function getPackageMonthlyRate(pkg: any, currency?: string | null): number {
  if (!pkg) return 0;
  if (Boolean(pkg.is_trial)) return 0;
  const clean = normalizePaystationCurrency(currency, 'BDT');
  const col = `${clean.toLowerCase()}_per_month`;
  if (pkg[col] !== undefined && pkg[col] !== null) {
    return Number(pkg[col] || 0);
  }
  if (clean === 'BDT') return Number(pkg.bdt_per_month ?? 0);
  return 0;
}

export function formatCurrencyAmount(amount: number | string, currency?: string | null): string {
  const clean = normalizePaystationCurrency(currency, 'BDT');
  const symbol = getCurrencySymbol(clean);
  const num = Number(amount || 0);
  return `${symbol}${num.toLocaleString(undefined, { minimumFractionDigits: clean === 'BDT' ? 0 : 2, maximumFractionDigits: 2 })} ${clean}`;
}
