import { query } from './db.ts';

export const STARTER_CURRENCIES = [
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', is_default: true },
  { code: 'USD', name: 'United States Dollar', symbol: '$', is_default: false },
  { code: 'EUR', name: 'Euro', symbol: '€', is_default: false },
  { code: 'GBP', name: 'British Pound', symbol: '£', is_default: false },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', is_default: false },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', is_default: false },
];

export const STARTER_ADDON_PACKAGES = [
  {
    name: '1,000 SMS Credit Pack',
    slug: 'sms-1000',
    addon_type: 'sms',
    quantity: 1000,
    bdt_price: 450.0,
    usd_price: 4.5,
    eur_price: 4.15,
    gbp_price: 3.55,
    aud_price: 6.85,
    cad_price: 6.2,
    validity_days: 90,
  },
  {
    name: '5,000 SMS Credit Pack',
    slug: 'sms-5000',
    addon_type: 'sms',
    quantity: 5000,
    bdt_price: 2000.0,
    usd_price: 18.0,
    eur_price: 16.55,
    gbp_price: 14.2,
    aud_price: 27.35,
    cad_price: 24.85,
    validity_days: 180,
  },
  {
    name: '5,000 Email Credit Pack',
    slug: 'mail-5000',
    addon_type: 'mail',
    quantity: 5000,
    bdt_price: 300.0,
    usd_price: 3.0,
    eur_price: 2.75,
    gbp_price: 2.35,
    aud_price: 4.55,
    cad_price: 4.15,
    validity_days: 90,
  },
  {
    name: '20,000 Email Credit Pack',
    slug: 'mail-20000',
    addon_type: 'mail',
    quantity: 20000,
    bdt_price: 1000.0,
    usd_price: 9.5,
    eur_price: 8.75,
    gbp_price: 7.5,
    aud_price: 14.45,
    cad_price: 13.1,
    validity_days: 180,
  },
  {
    name: '+10 GB Storage Add-On',
    slug: 'storage-10gb',
    addon_type: 'storage_mb',
    quantity: 10240,
    bdt_price: 600.0,
    usd_price: 5.5,
    eur_price: 5.05,
    gbp_price: 4.35,
    aud_price: 8.35,
    cad_price: 7.6,
    validity_days: 365,
  },
  {
    name: '+500 Extra Student Seats',
    slug: 'students-500',
    addon_type: 'students',
    quantity: 500,
    bdt_price: 800.0,
    usd_price: 7.5,
    eur_price: 6.9,
    gbp_price: 5.95,
    aud_price: 11.4,
    cad_price: 10.35,
    validity_days: 365,
  },
];

export async function seedCurrencies(): Promise<number> {
  let count = 0;
  for (const c of STARTER_CURRENCIES) {
    await query(
      `INSERT INTO currencies (code, name, symbol, is_default, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name,
         symbol = EXCLUDED.symbol,
         is_default = EXCLUDED.is_default,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [c.code, c.name, c.symbol, c.is_default]
    );
    count++;
  }
  return count;
}

export async function seedAddonPackages(): Promise<number> {
  await seedCurrencies();
  let count = 0;
  for (const item of STARTER_ADDON_PACKAGES) {
    await query(
      `INSERT INTO addon_packages (
         name, slug, addon_type, quantity,
         bdt_price, usd_price, eur_price, gbp_price, aud_price, cad_price,
         validity_days, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         addon_type = EXCLUDED.addon_type,
         quantity = EXCLUDED.quantity,
         bdt_price = EXCLUDED.bdt_price,
         usd_price = EXCLUDED.usd_price,
         eur_price = EXCLUDED.eur_price,
         gbp_price = EXCLUDED.gbp_price,
         aud_price = EXCLUDED.aud_price,
         cad_price = EXCLUDED.cad_price,
         validity_days = EXCLUDED.validity_days,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [
        item.name,
        item.slug,
        item.addon_type,
        item.quantity,
        item.bdt_price,
        item.usd_price,
        item.eur_price,
        item.gbp_price,
        item.aud_price,
        item.cad_price,
        item.validity_days,
      ]
    );
    count++;
  }
  return count;
}
