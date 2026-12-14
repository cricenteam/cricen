-- ============================================================================
-- Migration: 2026-12-14 Comprehensive Overhaul
-- Covers: Platform PayStation Gateway, Multi-Language Default, Package Panel Flags,
--         Institutional PayStation Seed
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Platform Payment Gateway Defaults (PayStation replacing SSLCommerz)
ALTER TABLE IF EXISTS payments
  ALTER COLUMN payment_method SET DEFAULT 'paystation';

ALTER TABLE IF EXISTS payment_transactions
  ALTER COLUMN payment_gateway SET DEFAULT 'paystation';

ALTER TABLE IF EXISTS cashflows
  ALTER COLUMN payment_method SET DEFAULT 'paystation';

-- 2. Institutional Website Default Language
ALTER TABLE IF EXISTS websites
  ADD COLUMN IF NOT EXISTS default_language VARCHAR(16) NOT NULL DEFAULT 'en';

-- 3. Package Portal Availability Flags
ALTER TABLE IF EXISTS packages
  ADD COLUMN IF NOT EXISTS is_available_staff_panel BOOLEAN DEFAULT TRUE;

ALTER TABLE IF EXISTS packages
  ADD COLUMN IF NOT EXISTS is_available_officer_panel BOOLEAN DEFAULT TRUE;

ALTER TABLE IF EXISTS packages
  ADD COLUMN IF NOT EXISTS is_available_applicant_panel BOOLEAN DEFAULT TRUE;

ALTER TABLE IF EXISTS packages
  ADD COLUMN IF NOT EXISTS is_available_learner_panel BOOLEAN DEFAULT TRUE;

-- 4. Institutional Payment Gateway Catalog: PayStation Seed
INSERT INTO website_payment_gateways (
  code, name, category, description, logo_icon, website_url,
  supported_currencies, credential_schema, is_active
) VALUES (
  'paystation',
  'PayStation Merchant Gateway',
  'aggregator',
  'Bangladeshi payment gateway supporting bKash, Nagad, Rocket, Upay, cards, and internet banking in BDT.',
  '/icons/gateways/paystation.svg',
  'https://paystation.com.bd',
  ARRAY['BDT']::varchar[],
  '[{"key": "merchant_id", "type": "text", "label": "Merchant ID", "secret": false, "required": true}, {"key": "password", "type": "password", "label": "Merchant Password", "secret": true, "required": true}, {"key": "charge_for_customer", "type": "text", "label": "Charge Bearer (0=Merchant, 1=Customer)", "secret": false, "required": false}]'::jsonb,
  TRUE
)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  logo_icon = EXCLUDED.logo_icon,
  website_url = EXCLUDED.website_url,
  supported_currencies = EXCLUDED.supported_currencies,
  credential_schema = EXCLUDED.credential_schema,
  is_active = EXCLUDED.is_active;
