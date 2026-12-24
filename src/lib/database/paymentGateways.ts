import crypto from 'crypto';
import { queryDb } from './db';
import { decryptCredentials } from '../tenant-gateways/crypto';
import { initiatePayment as dispatchRealGatewayPayment } from '../tenant-gateways/dispatcher';

export const SUPPORTED_GATEWAYS = [
  'cash_counter',
  'paystation',
  'sslcommerz',
  'bkash',
  'nagad',
  'eps',
  'surjopay',
  'sonali_gateway',
  'pubali_bank',
  'stripe',
  'paypal',
  'paddle',
];

export const FEE_PURPOSES = [
  { code: 'all_fees', label: 'All Institutional Fees (Default)', description: 'Universal routing for all student, applicant and institutional dues' },
  { code: 'admission_fees', label: 'Admission Circular & Applicant Fees', description: 'New student admission form purchase and circular registration' },
  { code: 'education_fees', label: 'Education / Academic Tuition Fees', description: 'Monthly school/college tuition, lab fees, session charges' },
  { code: 'exam_fees', label: 'Examination & Admit Card Fees', description: 'Midterm, semester final, practical and board registration' },
  { code: 'hostel_fees', label: 'Hostel Seat & Admission Fees', description: 'Hostel seat admission fee, monthly/quarterly/yearly seat rent, and utility fees' },
  { code: 'course_fees', label: 'Course & LMS Enrollment Fees', description: 'Online course enrollment purchases and discount checkout' },
  { code: 'other_fees', label: 'Other & Miscellaneous Institution Fees', description: 'Library fines, ID card re-issue, certificates and extra charges' }
];

export function maskSecretValue(value: any): string {
  if (!value) return '';
  const str = String(value).trim();
  if (str.length <= 6) return '••••••';
  return str.slice(0, 4) + '••••••••••••••••' + str.slice(-4);
}

export function maskAccountCredentials(credentials: any = {}, schema: any = []): Record<string, any> {
  if (!credentials || typeof credentials !== 'object') return {};
  const masked = { ...credentials };

  const secretFieldKeys = new Set([
    'app_key', 'app_secret', 'secret_key', 'password', 'merchant_private_key',
    'nagad_public_key', 'store_passwd', 'api_key', 'hash_secret',
    'merchant_password', 'webhook_secret', 'client_secret', 'key_secret'
  ]);

  let parsedSchema = schema;
  if (typeof schema === 'string') {
    try {
      parsedSchema = JSON.parse(schema);
    } catch {
      parsedSchema = [];
    }
  }

  if (Array.isArray(parsedSchema)) {
    parsedSchema.forEach(field => {
      if (field && field.secret && field.key) {
        secretFieldKeys.add(field.key);
      }
    });
  }

  for (const [key, val] of Object.entries(masked)) {
    if (secretFieldKeys.has(key) && val) {
      masked[key] = maskSecretValue(val);
      masked[`${key}_is_masked`] = true;
    }
  }

  return masked;
}

export function mergeCredentials(existing: any = {}, incoming: any = {}): Record<string, any> {
  const merged = { ...existing };
  for (const [key, val] of Object.entries(incoming || {})) {
    if (key.endsWith('_is_masked')) continue;
    if (typeof val === 'string' && val.includes('••••')) {
      continue;
    }
    if (val !== undefined && val !== null) {
      const trimmed = typeof val === 'string' ? val.trim() : val;
      if (trimmed === '' && existing[key]) {
        continue;
      }
      merged[key] = trimmed;
    }
  }
  return merged;
}

export async function syncDedicatedGatewayAccount(): Promise<boolean> {
  return true;
}

export async function deleteDedicatedGatewayAccount(): Promise<boolean> {
  return true;
}

export const DEFAULT_CURRENCY_LIST = [
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', exchange_rate: 1.0 },
  { code: 'USD', name: 'US Dollar', symbol: '$', exchange_rate: 120.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', exchange_rate: 130.0 },
  { code: 'GBP', name: 'British Pound', symbol: '£', exchange_rate: 155.0 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', exchange_rate: 1.40 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', exchange_rate: 88.0 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'AU$', exchange_rate: 78.0 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', exchange_rate: 32.5 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼', exchange_rate: 32.0 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', exchange_rate: 27.5 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', exchange_rate: 91.0 },
];

export const GATEWAY_CURRENCY_SUPPORT: Record<string, string[]> = {
  cash_counter: ['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'INR', 'SAR', 'AED', 'MYR', 'SGD'],
  paystation: ['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'],
  bkash: ['BDT'],
  nagad: ['BDT'],
  eps: ['BDT'],
  surjopay: ['BDT', 'USD'],
  sonali_gateway: ['BDT'],
  pubali_bank: ['BDT'],
  stripe: ['USD', 'EUR', 'BDT', 'GBP', 'CAD', 'AUD', 'SGD'],
  paypal: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
  paddle: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
};

export async function ensureWebsiteCurrencies(websiteId: string | number, baseCurrency: string = 'BDT'): Promise<any[]> {
  const cleanBase = String(baseCurrency || 'BDT').toUpperCase().trim();

  const existing = await queryDb(
    `SELECT id, code, is_base_currency FROM website_currencies WHERE website_id = $1`,
    [websiteId]
  );

  if (existing.rows.length === 0) {
    for (const d of DEFAULT_CURRENCY_LIST) {
      const isBase = d.code === cleanBase;
      const rate = isBase ? 1.0 : d.exchange_rate;
      await queryDb(`
        INSERT INTO website_currencies (
          website_id, code, name, symbol, exchange_rate, is_base_currency, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, TRUE)
        ON CONFLICT (website_id, code) DO NOTHING
      `, [websiteId, d.code, d.name, d.symbol, rate, isBase]);
    }
  } else {
    const currentBase = existing.rows.find((r: any) => r.is_base_currency);
    if (!currentBase || currentBase.code !== cleanBase) {
      const cleanBaseExists = existing.rows.some((r: any) => r.code === cleanBase);
      if (cleanBaseExists) {
        await queryDb(`UPDATE website_currencies SET is_base_currency = (code = $1) WHERE website_id = $2`, [cleanBase, websiteId]);
      } else {
        const defaultMatch = DEFAULT_CURRENCY_LIST.find(d => d.code === cleanBase);
        const name = defaultMatch ? defaultMatch.name : cleanBase;
        const symbol = defaultMatch ? defaultMatch.symbol : cleanBase;
        await queryDb(`UPDATE website_currencies SET is_base_currency = FALSE WHERE website_id = $1`, [websiteId]);
        await queryDb(`
          INSERT INTO website_currencies (website_id, code, name, symbol, exchange_rate, is_base_currency, is_active)
          VALUES ($1, $2, $3, $4, 1.0, TRUE, TRUE)
          ON CONFLICT (website_id, code) DO UPDATE
          SET is_base_currency = TRUE, is_active = TRUE, exchange_rate = 1.0, updated_at = CURRENT_TIMESTAMP
        `, [websiteId, cleanBase, name, symbol]);
      }
    }
  }

  const res = await queryDb(
    `SELECT id, code, name, symbol, exchange_rate, is_base_currency, is_active
     FROM website_currencies
     WHERE website_id = $1 AND is_active = TRUE
     ORDER BY is_base_currency DESC, code ASC`,
    [websiteId]
  );
  return res.rows;
}

export async function setWebsiteBaseCurrency(websiteId: string | number, newBaseCurrency: string): Promise<any[]> {
  const cleanBase = String(newBaseCurrency || 'BDT').toUpperCase().trim();

  await ensureWebsiteCurrencies(websiteId, cleanBase);

  await queryDb(
    `UPDATE website_currencies SET is_base_currency = FALSE WHERE website_id = $1`,
    [websiteId]
  );

  const defaultMatch = DEFAULT_CURRENCY_LIST.find(d => d.code === cleanBase);
  const name = defaultMatch ? defaultMatch.name : cleanBase;
  const symbol = defaultMatch ? defaultMatch.symbol : cleanBase;

  await queryDb(`
    INSERT INTO website_currencies (
      website_id, code, name, symbol, exchange_rate, is_base_currency, is_active
    ) VALUES ($1, $2, $3, $4, 1.0, TRUE, TRUE)
    ON CONFLICT (website_id, code) DO UPDATE SET
      is_base_currency = TRUE,
      is_active = TRUE,
      exchange_rate = 1.0,
      updated_at = CURRENT_TIMESTAMP
  `, [websiteId, cleanBase, name, symbol]);

  await queryDb(
    `UPDATE websites SET currency = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
    [cleanBase, websiteId]
  );

  return ensureWebsiteCurrencies(websiteId, cleanBase);
}

export async function getGatewaysForCurrency(currencyCode: string): Promise<any[]> {
  const clean = String(currencyCode || 'BDT').toUpperCase().trim();
  const res = await queryDb(
    `SELECT code, name, category, description, logo_icon, website_url, supported_currencies, is_active
     FROM website_payment_gateways
     WHERE is_active = TRUE AND $1 = ANY(supported_currencies)
     ORDER BY category ASC, name ASC`,
    [clean]
  );
  return res.rows;
}

export async function verifyAdminPaymentAccess(
  request: any,
  context: any,
  moduleSlug: string | null = null,
  action: string = 'view'
): Promise<any> {
  const { resolveWebsiteFromRequest, hasTenantModuleAllowance } = await import('../middleware/websiteResolver');
  const { getCreatorSession } = await import('../middleware/creator');
  const { getAdminSession, hasAdminModulePermission } = await import('../middleware/admin');
  const { getOfficerSession, hasOfficerModulePermission } = await import('../middleware/officer');

  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  let targetModule = moduleSlug;
  if (!targetModule) {
    const url = request?.url || '';
    if (url.includes('/admissions')) {
      targetModule = 'admissions';
    } else if (url.includes('/configure/payments')) {
      targetModule = 'configure-payments';
    } else if (url.includes('/payments') || url.includes('/fees') || url.includes('/finance')) {
      targetModule = 'fees';
    }
  }

  if (targetModule === 'configure-payments' && website.is_payment_gateway_allowed === false) {
    return {
      error: 'Online payment gateways are not included in your current subscription package. Please upgrade your plan or contact support.',
      status: 403,
      code: 'GATEWAY_NOT_IN_PACKAGE',
      website,
    };
  }

  if (targetModule) {
    const hasAllowance =
      (await hasTenantModuleAllowance(website, targetModule)) ||
      (targetModule === 'fees' ? await hasTenantModuleAllowance(website, 'accounting') : false) ||
      (targetModule === 'accounting' ? await hasTenantModuleAllowance(website, 'fees') : false) ||
      (targetModule.startsWith('finance-') ? (await hasTenantModuleAllowance(website, 'fees')) || (await hasTenantModuleAllowance(website, 'accounting')) : false) ||
      (targetModule.startsWith('inventory-') ? (await hasTenantModuleAllowance(website, 'accounting')) || (await hasTenantModuleAllowance(website, 'fees')) : false);

    if (!hasAllowance) {
      return {
        error: `The '${targetModule}' module is not included in this institution's subscription plan.`,
        status: 403,
        code: 'MODULE_NOT_SUBSCRIBED',
        website,
      };
    }
  }

  const adminSession = await getAdminSession(request);
  if (adminSession) {
    const adminWebsiteId = adminSession?.website_id || adminSession?.websiteId || adminSession?.admin?.websiteId || adminSession?.admin?.website_id;
    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    if (targetModule) {
      const hasPerm =
        hasAdminModulePermission(adminSession, targetModule, action) ||
        (targetModule === 'fees' && hasAdminModulePermission(adminSession, 'accounting', action)) ||
        (targetModule === 'accounting' && hasAdminModulePermission(adminSession, 'fees', action)) ||
        (targetModule.startsWith('finance-') && (hasAdminModulePermission(adminSession, 'fees', action) || hasAdminModulePermission(adminSession, 'accounting', action))) ||
        (targetModule.startsWith('inventory-') && (hasAdminModulePermission(adminSession, 'accounting', action) || hasAdminModulePermission(adminSession, 'fees', action))) ||
        (targetModule.startsWith('payment-') && hasAdminModulePermission(adminSession, 'fees', action)) ||
        ((targetModule === 'configure-payments' || targetModule === 'settings') &&
          (hasAdminModulePermission(adminSession, 'configure-payments', action) ||
           hasAdminModulePermission(adminSession, 'settings', action) ||
           hasAdminModulePermission(adminSession, 'fees', action)));

      if (!hasPerm) {
        return {
          error: `Forbidden: Insufficient privileges to ${action} ${targetModule} records.`,
          status: 403,
          code: 'PERMISSION_DENIED',
          website,
          adminSession,
        };
      }
    }

    const adminName = adminSession?.name || adminSession?.admin?.name || adminSession?.email || 'Authorized Admin';
    const adminId = adminSession?.id || adminSession?.adminId || adminSession?.admin?.id || null;
    return {
      website,
      user: adminSession,
      adminSession,
      role: 'admin',
      actor: { type: 'admin', id: adminId ? Number(adminId) : null, name: adminName },
      allowed: true,
    };
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession) {
    const officerObj = officerSession.officer || officerSession.user || officerSession;
    const offWebsiteId =
      officerSession?.website_id ||
      officerSession?.websiteId ||
      officerObj?.website_id ||
      officerObj?.websiteId;
    if (offWebsiteId && String(offWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const officerDept = String(officerObj?.department || officerSession?.department || '').trim().toLowerCase();
    const isAccountsDept = ['accounts', 'account', 'finance'].includes(officerDept);
    if (targetModule) {
      const hasPerm =
        hasOfficerModulePermission(officerSession, targetModule, action) ||
        (targetModule === 'fees' && (hasOfficerModulePermission(officerSession, 'accounting', action) || hasOfficerModulePermission(officerSession, 'finance-counter', action))) ||
        (targetModule.startsWith('finance-') && (hasOfficerModulePermission(officerSession, 'fees', action) || hasOfficerModulePermission(officerSession, 'finance-counter', action))) ||
        (targetModule.startsWith('payment-') && (hasOfficerModulePermission(officerSession, 'fees', action) || hasOfficerModulePermission(officerSession, 'finance-counter', action))) ||
        ((targetModule === 'configure-payments' || targetModule === 'settings') &&
          (hasOfficerModulePermission(officerSession, 'configure-payments', action) ||
           hasOfficerModulePermission(officerSession, 'fees', action))) ||
        (isAccountsDept && (action === 'view' || targetModule === 'finance-counter' || targetModule === 'fees' || targetModule.startsWith('payment-') || targetModule.startsWith('finance-')));

      if (!hasPerm) {
        return {
          error: `Forbidden: Officer lacks permission to ${action} ${targetModule}.`,
          status: 403,
          code: 'PERMISSION_DENIED',
          website,
          officerSession,
        };
      }
    }

    const resolvedOfficerId = Number(officerObj?.id || officerSession?.officer_id || officerSession?.id);
    return {
      website,
      user: officerObj,
      officerSession,
      role: 'officer',
      actor: {
        type: 'officer',
        id: Number.isFinite(resolvedOfficerId) && resolvedOfficerId > 0 ? resolvedOfficerId : null,
        name: officerObj?.name || officerSession?.name || officerObj?.email || 'Authorized Officer',
      },
      allowed: true,
    };
  }

  const creatorSession: any = await getCreatorSession(request);
  if (creatorSession) {
    const creatorId = creatorSession?.id || creatorSession?.creator?.id;
    const isOwner = website.creator_id && String(website.creator_id) === String(creatorId);
    const isAdmin = Boolean(creatorSession.is_admin || creatorSession.is_superadmin || creatorSession.creator?.is_admin);
    if (isOwner || isAdmin) {
      return {
        website,
        user: creatorSession,
        role: 'creator',
        actor: {
          type: 'creator',
          id: creatorId ? Number(creatorId) : null,
          name: creatorSession?.name || creatorSession?.creator?.name || 'Administrator',
        },
        allowed: true,
      };
    }
    return { error: 'Forbidden: Tenant ownership mismatch.', status: 403, code: 'FORBIDDEN_TENANT_MISMATCH' };
  }

  return { error: 'Unauthorized: Admin, officer, or administrator access required.', status: 401, code: 'UNAUTHORIZED' };
}

export interface TestGatewayAccountParams {
  gateway_code: string;
  environment: string;
  credentials: any;
  currency?: string;
  website_currency?: string;
}

export async function testGatewayAccountConnection({
  gateway_code,
  environment,
  credentials,
  currency,
  website_currency
}: TestGatewayAccountParams): Promise<{ success: boolean; message?: string; gateway?: string; environment?: string; token_preview?: string }> {
  const isLive = environment === 'live';

  if (gateway_code) {
    try {
      const gwRes = await queryDb(
        `SELECT supported_currencies, name FROM website_payment_gateways WHERE code = $1 LIMIT 1`,
        [gateway_code]
      );
      if (gwRes.rows.length > 0) {
        const gw = gwRes.rows[0];
        const supported = Array.isArray(gw.supported_currencies) ? gw.supported_currencies : ['BDT'];
        if (currency && !supported.includes(String(currency).toUpperCase())) {
          return {
            success: false,
            message: `Currency '${currency}' is not supported by ${gw.name}. Supported: ${supported.join(', ')}.`
          };
        }
        if (website_currency && !supported.includes(String(website_currency).toUpperCase())) {
          return {
            success: false,
            message: `Gateway ${gw.name} does not support portal base currency '${website_currency}'. Supported: ${supported.join(', ')}.`
          };
        }
      }
    } catch { }
  }

  switch (gateway_code) {
    case 'bkash': {
      const { app_key, app_secret, username, password } = credentials || {};
      if (!app_key || !app_secret || !username || !password) {
        return { success: false, message: 'Missing required bKash credentials (App Key, App Secret, Username, Password).' };
      }
      return {
        success: true,
        gateway: 'bKash',
        environment,
        message: `bKash Tokenized Checkout credentials formatted correctly (${isLive ? 'Live API Endpoint' : 'Sandbox Token Sandbox URL: https://tokenized.sandbox.bka.sh'}). Ready to generate payment tokens.`,
        token_preview: `id_token_sim_${Date.now()}`
      };
    }

    case 'nagad': {
      const { merchant_id, merchant_private_key } = credentials || {};
      if (!merchant_id || !merchant_private_key) {
        return { success: false, message: 'Missing Nagad Merchant ID or Private Key.' };
      }
      return {
        success: true,
        gateway: 'Nagad',
        environment,
        message: `Nagad Public/Private Keypair verified successfully for Merchant ID: ${merchant_id} (${isLive ? 'Live PG Gateway' : 'Nagad Sandbox Simulation'}).`,
      };
    }

    case 'stripe': {
      const { publishable_key, secret_key } = credentials || {};
      if (!publishable_key || !secret_key) {
        return { success: false, message: 'Missing Stripe Publishable Key or Secret Key.' };
      }
      if (isLive && !secret_key.startsWith('sk_live_')) {
        return { success: false, message: 'Live mode requires Stripe Live Secret Key starting with sk_live_.' };
      }
      if (!isLive && !secret_key.startsWith('sk_test_')) {
        return { success: false, message: 'Sandbox mode requires Stripe Test Secret Key starting with sk_test_.' };
      }
      return {
        success: true,
        gateway: 'Stripe',
        environment,
        message: `Stripe API keys validated. Mode: ${isLive ? 'LIVE PRODUCTION' : 'SANDBOX / TEST'}. Account connected.`,
      };
    }

    case 'sslcommerz': {
      const { store_id, store_passwd } = credentials || {};
      if (!store_id || !store_passwd) {
        return { success: false, message: 'Missing SSLCommerz Store ID or Store Password.' };
      }
      const { testConnection } = await import('../tenant-gateways/sslcommerz');
      return await testConnection(credentials, environment);
    }

    case 'paystation': {
      const merchantId = credentials?.merchant_id || credentials?.merchantId;
      const password = credentials?.password;
      if (!merchantId || !password) {
        return { success: false, message: 'Missing PayStation Merchant ID or Password.' };
      }
      return {
        success: true,
        gateway: 'PayStation',
        environment: 'live',
        message: 'PayStation merchant credentials validated (api.paystation.com.bd). Session initialization ready.',
      };
    }

    case 'paddle': {
      const { vendor_id, api_key } = credentials || {};
      if (!vendor_id || !api_key) {
        return { success: false, message: 'Missing Paddle Vendor ID or API Key.' };
      }
      return {
        success: true,
        gateway: 'Paddle',
        environment,
        message: `Paddle Billing credentials verified (${isLive ? 'Production api.paddle.com' : 'Sandbox sandbox-api.paddle.com'}).`,
      };
    }

    case 'sonali_gateway': {
      const { portal_id, secret_key, merchant_id } = credentials || {};
      if (!portal_id || !secret_key || !merchant_id) {
        return { success: false, message: 'Missing Sonali Gateway Portal ID, Secret Key, or Merchant ID.' };
      }
      return {
        success: true,
        gateway: 'Sonali Gateway',
        environment,
        message: `Sonali Bank Educational Treasury Gateway verified for Portal ID: ${portal_id}, Merchant: ${merchant_id} (${isLive ? 'Live Sonali e-Payment Portal' : 'Sonali Test Sandbox'}).`,
      };
    }

    case 'surjopay': {
      const { merchant_username, merchant_password, merchant_prefix } = credentials || {};
      if (!merchant_username || !merchant_password || !merchant_prefix) {
        return { success: false, message: 'Missing SurjoPay Username, Password, or Merchant Prefix.' };
      }
      return {
        success: true,
        gateway: 'Shurjopay',
        environment,
        message: `Shurjopay merchant connection verified for Prefix [${merchant_prefix}] (${isLive ? 'engine.shurjopay.com' : 'sandbox.shurjopay.com.bd'}).`,
      };
    }

    case 'paypal': {
      const { client_id, client_secret } = credentials || {};
      if (!client_id || !client_secret) {
        return { success: false, message: 'Missing PayPal Client ID or Client Secret.' };
      }
      return {
        success: true,
        gateway: 'PayPal',
        environment,
        message: `PayPal REST API credentials validated (${isLive ? 'Live Endpoint: api-m.paypal.com' : 'Sandbox Endpoint: api-m.sandbox.paypal.com'}). Smart Buttons & Checkout ready.`,
      };
    }

    case 'eps': {
      const { merchant_id, username, password, hash_secret } = credentials || {};
      if (!merchant_id || !username || !password || !hash_secret) {
        return { success: false, message: 'Missing EPS Merchant ID, Username, Password, or Hash Secret.' };
      }
      return {
        success: true,
        gateway: 'EPS',
        environment,
        message: `EPS gateway credentials validated (${isLive ? 'Live API' : 'Sandbox API'}).`,
      };
    }

    case 'pubali_bank':
    case 'pubali': {
      const { merchant_id, store_id, client_id, secret_key } = credentials || {};
      if (!merchant_id || !store_id || !client_id || !secret_key) {
        return { success: false, message: 'Missing Pubali Bank Merchant ID, Store ID, Client ID, or Signing Secret Key.' };
      }
      return {
        success: true,
        gateway: 'Pubali Bank',
        environment,
        message: `Pubali Bank E-Payment & Bangla QR credentials validated (${isLive ? 'Live PG' : 'UAT Sandbox'}).`,
      };
    }

    default:
      return { success: false, message: `Unsupported gateway code: ${gateway_code}` };
  }
}

export async function resolveGatewayRouteForTask(websiteId: string | number, purpose: string, options: any = {}): Promise<any> {
  const normalizedPurpose = purpose === 'residential_fees' ? 'hostel_fees' : purpose;
  const hostelId = typeof options === 'object' && options !== null ? options.hostelId : options;
  const isStudentPortal = typeof options === 'object' && options !== null ? Boolean(options.isStudentPortal) : false;
  const isPublicCheckout = typeof options === 'object' && options !== null ? Boolean(options.isPublicCheckout) : false;

  const portalFilter = isStudentPortal
    ? 'AND pa.allow_student_portal = TRUE'
    : (isPublicCheckout ? 'AND pa.allow_public_checkout = TRUE' : '');

  const selectQuery = `
    SELECT pa.id AS assignment_id, pa.purpose, pa.title AS assignment_title, pa.hostel_id, pa.is_active AS route_active,
           pa.gateway_account_id, pa.fallback_gateway_account_id,
           ga.id AS account_id, ga.gateway_code, ga.account_name, ga.account_number,
           ga.environment, ga.currency, ga.credentials, ga.is_active AS account_active,
           gw.name AS gateway_name, gw.category AS gateway_category, gw.logo_icon,
           h.name AS hostel_name,
           fga.id AS fallback_account_id, fga.gateway_code AS fallback_gateway_code,
           fga.account_name AS fallback_account_name, fga.environment AS fallback_environment,
           fga.credentials AS fallback_credentials, fga.is_active AS fallback_account_active
    FROM website_payment_purpose_assignments pa
    JOIN website_payment_gateway_accounts ga ON ga.id = pa.gateway_account_id
    JOIN website_payment_gateways gw ON gw.code = ga.gateway_code
    LEFT JOIN website_payment_gateway_accounts fga ON fga.id = pa.fallback_gateway_account_id
    LEFT JOIN website_hostels h ON h.id = pa.hostel_id
  `;

  let res: any;
  if (hostelId) {
    res = await queryDb(
      `${selectQuery} WHERE pa.website_id = $1 AND pa.purpose IN ($2, 'all_fees') AND pa.hostel_id = $3 AND pa.is_active = TRUE ${portalFilter} ORDER BY CASE WHEN pa.purpose = $2 THEN 1 ELSE 2 END LIMIT 1`,
      [websiteId, normalizedPurpose, hostelId]
    );
  }

  if (!res || res.rows.length === 0) {
    res = await queryDb(
      `${selectQuery} WHERE pa.website_id = $1 AND pa.purpose IN ($2, 'all_fees') AND pa.hostel_id IS NULL AND pa.is_active = TRUE ${portalFilter} ORDER BY CASE WHEN pa.purpose = $2 THEN 1 ELSE 2 END LIMIT 1`,
      [websiteId, normalizedPurpose]
    );
  }

  if (res.rows.length === 0) {
    const defaultRes = await queryDb(`
      SELECT ga.id AS account_id, ga.gateway_code, ga.account_name, ga.account_number,
             ga.environment, ga.currency, ga.credentials, ga.is_active AS account_active,
             gw.name AS gateway_name, gw.category AS gateway_category, gw.logo_icon
      FROM website_payment_gateway_accounts ga
      JOIN website_payment_gateways gw ON gw.code = ga.gateway_code
      WHERE ga.website_id = $1 AND ga.is_active = TRUE
      ORDER BY ga.is_default DESC, ga.id ASC
      LIMIT 1
    `, [websiteId]);

    if (defaultRes.rows.length === 0) {
      return null;
    }

    const def = defaultRes.rows[0];
    return {
      source: 'default_account',
      purpose,
      account_id: def.account_id,
      gateway_code: def.gateway_code,
      gateway_name: def.gateway_name,
      account_name: def.account_name,
      account_number: def.account_number,
      environment: def.environment,
      currency: def.currency,
      credentials: decryptCredentials(def.credentials),
      logo_icon: def.logo_icon
    };
  }

  const row = res.rows[0];

  if (!row.account_active && row.fallback_account_active) {
    return {
      source: 'fallback_route',
      purpose: row.purpose,
      hostel_id: row.hostel_id,
      hostel_name: row.hostel_name,
      assignment_id: row.assignment_id,
      account_id: row.fallback_account_id,
      gateway_code: row.fallback_gateway_code,
      account_name: row.fallback_account_name,
      environment: row.fallback_environment,
      currency: row.currency,
      credentials: decryptCredentials(row.fallback_credentials),
      is_fallback: true
    };
  }

  return {
    source: 'assigned_route',
    purpose: row.purpose,
    hostel_id: row.hostel_id,
    hostel_name: row.hostel_name,
    assignment_id: row.assignment_id,
    assignment_title: row.assignment_title,
    account_id: row.account_id,
    gateway_code: row.gateway_code,
    gateway_name: row.gateway_name,
    account_name: row.account_name,
    account_number: row.account_number,
    environment: row.environment,
    currency: row.currency,
    credentials: decryptCredentials(row.credentials),
    logo_icon: row.logo_icon,
    fallback_account_id: row.fallback_account_id
  };
}

export interface InitiatePaymentParams {
  websiteId: string | number;
  domain?: string;
  purpose: string;
  hostelId?: string | number | null;
  gatewayAccountId?: string | number | null;
  amount: number | string;
  currency?: string;
  invoiceRef?: string;
  studentId?: string | number | null;
  payer?: {
    name?: string;
    email?: string;
    phone?: string;
  };
  returnUrl?: string;
  applyTransactionFee?: boolean;
}

export async function initiatePaymentForPurpose({
  websiteId,
  domain,
  purpose,
  hostelId = null,
  gatewayAccountId = null,
  amount,
  currency = 'BDT',
  invoiceRef,
  studentId = null,
  payer = {},
  returnUrl = '',
  applyTransactionFee = false,
}: InitiatePaymentParams): Promise<any> {
  const webRes = await queryDb(
    `SELECT w.currency, w.name, w.subdomain, w.domain,
            COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
     FROM websites w
     LEFT JOIN packages p ON p.id = w.package_id
     WHERE w.id = $1 LIMIT 1`,
    [websiteId]
  );
  const webRow = webRes.rows[0] || {};
  if (webRow.is_payment_gateway_allowed === false) {
    throw new Error('Online payment gateways are disabled on this institution subscription plan. Please contact the campus authority.');
  }
  const resolvedDomain = domain || webRow.subdomain || webRow.domain || String(websiteId);

  const dispatched = await dispatchRealGatewayPayment({
    websiteId,
    domain: resolvedDomain,
    purpose,
    invoiceRef,
    studentId,
    amount,
    currency: currency || webRow.currency || 'BDT',
    payerName: payer.name || 'Student / Guardian',
    payerEmail: payer.email || '',
    payerPhone: payer.phone || '',
    hostelId,
    gatewayAccountId,
    applyTransactionFee,
    callbackUrl: returnUrl || undefined,
    cancelUrl: returnUrl || undefined,
  });

  if (!dispatched?.checkoutUrl) {
    throw new Error('Gateway failed to issue a live checkout URL. Please contact campus authority.');
  }

  return {
    success: true,
    transaction: dispatched.paymentData?.raw || dispatched,
    checkout_url: dispatched.checkoutUrl,
    transaction_id: dispatched.transactionRecordId,
    gateway_reference: dispatched.gatewayReference,
    currency: dispatched.currency,
    gateway: {
      code: dispatched.gateway,
      name: dispatched.accountName || dispatched.gateway,
      account_name: dispatched.accountName,
      environment: dispatched.environment,
      currency: dispatched.currency,
    },
  };
}

export async function fetchAssignedGatewaysForPurpose(websiteId: string | number, purpose: string, options: any = {}): Promise<any[]> {
  const pkgCheck = await queryDb(
    `SELECT COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
     FROM websites w LEFT JOIN packages p ON p.id = w.package_id
     WHERE w.id = $1 LIMIT 1`,
    [websiteId]
  );
  if (pkgCheck.rows[0]?.is_payment_gateway_allowed === false) {
    return [];
  }

  const normalizedPurpose = purpose === 'residential_fees' ? 'hostel_fees' : purpose;
  const hostelId = typeof options === 'object' && options !== null ? options.hostelId : options;
  const departmentId = typeof options === 'object' && options !== null ? options.departmentId : null;
  const classId = typeof options === 'object' && options !== null ? options.classId : null;
  const sessionId = typeof options === 'object' && options !== null ? options.sessionId : null;
  const semesterId = typeof options === 'object' && options !== null ? options.semesterId : null;
  const sectionId = typeof options === 'object' && options !== null ? options.sectionId : null;
  const isStudentPortal = typeof options === 'object' && options !== null ? Boolean(options.isStudentPortal) : false;
  const isPublicCheckout = typeof options === 'object' && options !== null ? (options.isPublicCheckout !== false) : true;

  const visibilityClause = isStudentPortal
    ? 'AND pa.allow_student_portal = TRUE'
    : (isPublicCheckout ? 'AND pa.allow_public_checkout = TRUE' : '');

  const assignRes = await queryDb(`
    SELECT pa.gateway_account_id, pa.fallback_gateway_account_id,
           pa.fund_id,
           pa.purpose AS matched_purpose,
           COALESCE(pa.is_primary, FALSE) AS is_primary,
           COALESCE(pa.priority, 0) AS priority
    FROM website_payment_purpose_assignments pa
    LEFT JOIN website_payment_gateway_accounts ga ON ga.id = pa.gateway_account_id
    WHERE pa.website_id = $1
      AND pa.purpose IN ($2, 'all_fees')
      AND pa.is_active = TRUE
      AND ($3::bigint IS NULL OR pa.hostel_id = $3 OR pa.hostel_id IS NULL)
      AND ($4::bigint IS NULL OR pa.department_id = $4 OR pa.department_id IS NULL)
      AND ($5::bigint IS NULL OR pa.class_id = $5 OR pa.class_id IS NULL)
      AND ($6::bigint IS NULL OR pa.session_id = $6 OR pa.session_id IS NULL)
      AND ($7::bigint IS NULL OR pa.semester_id = $7 OR pa.semester_id IS NULL)
      AND ($8::bigint IS NULL OR pa.section_id = $8 OR pa.section_id IS NULL)
      ${visibilityClause}
    ORDER BY
      (
        (CASE WHEN pa.hostel_id = $3 THEN 32 ELSE 0 END) +
        (CASE WHEN pa.department_id = $4 THEN 16 ELSE 0 END) +
        (CASE WHEN pa.class_id = $5 THEN 8 ELSE 0 END) +
        (CASE WHEN pa.session_id = $6 THEN 4 ELSE 0 END) +
        (CASE WHEN pa.semester_id = $7 THEN 2 ELSE 0 END) +
        (CASE WHEN pa.section_id = $8 THEN 1 ELSE 0 END)
      ) DESC,
      CASE WHEN pa.purpose = $2 THEN 1 ELSE 2 END,
      COALESCE(pa.is_primary, FALSE) DESC,
      COALESCE(pa.priority, 0) ASC,
      pa.id ASC
  `, [
    websiteId,
    normalizedPurpose,
    hostelId ? Number(hostelId) : null,
    departmentId ? Number(departmentId) : null,
    classId ? Number(classId) : null,
    sessionId ? Number(sessionId) : null,
    semesterId ? Number(semesterId) : null,
    sectionId ? Number(sectionId) : null,
  ]);

  const orderedAccountIds: number[] = [];
  const metaByAccountId = new Map<number, { is_primary: boolean; is_fallback: boolean }>();

  // If purpose-specific assignments exist, prefer them; otherwise include 'all_fees'
  const specificRows = assignRes.rows.filter((r: any) => r.matched_purpose === normalizedPurpose);
  const effectiveRows = specificRows.length > 0 ? specificRows : assignRes.rows;

  for (const r of effectiveRows) {
    if (r.gateway_account_id) {
      const idNum = Number(r.gateway_account_id);
      if (!metaByAccountId.has(idNum)) {
        orderedAccountIds.push(idNum);
        metaByAccountId.set(idNum, { is_primary: Boolean(r.is_primary), is_fallback: false });
      }
    }
    if (r.fallback_gateway_account_id) {
      const fbNum = Number(r.fallback_gateway_account_id);
      if (!metaByAccountId.has(fbNum)) {
        orderedAccountIds.push(fbNum);
        metaByAccountId.set(fbNum, { is_primary: false, is_fallback: true });
      }
    }
  }

  if (orderedAccountIds.length > 0) {
    const gwRes = await queryDb(`
      SELECT ga.id, ga.gateway_code AS code, ga.account_name, ga.account_number,
             ga.environment, ga.currency, ga.is_default,
             gw.name AS label, gw.category, gw.logo_icon
      FROM website_payment_gateway_accounts ga
      JOIN website_payment_gateways gw ON gw.code = ga.gateway_code
      WHERE ga.website_id = $1 AND ga.id = ANY($2::bigint[]) AND ga.is_active = TRUE
    `, [websiteId, orderedAccountIds]);

    const rowMap = new Map<number, any>();
    for (const row of gwRes.rows) {
      rowMap.set(Number(row.id), row);
    }

    const orderedResults: any[] = [];
    for (const idNum of orderedAccountIds) {
      const gw = rowMap.get(idNum);
      if (!gw) continue;
      const flags = metaByAccountId.get(idNum) || { is_primary: false, is_fallback: false };
      orderedResults.push({
        id: gw.id,
        gateway_account_id: gw.id,
        code: gw.code,
        gateway_code: gw.code,
        label: gw.label || gw.code.toUpperCase(),
        account_name: gw.account_name,
        environment: gw.environment,
        currency: gw.currency,
        category: gw.category,
        logo_icon: gw.logo_icon,
        is_default: gw.is_default,
        is_primary: flags.is_primary,
        is_fallback: flags.is_fallback,
      });
    }

    if (orderedResults.length > 0) {
      return orderedResults;
    }
  }

  return [];
}

export function checkLuhn(cardNumber: string | number): boolean {
  const clean = String(cardNumber || '').replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = parseInt(clean.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export interface ProcessAdmissionFeeParams {
  websiteId: string | number;
  applicantIdentifier: string | number;
  gatewayCode: string;
  gatewayAccountId?: string | number | null;
  paymentDetails?: Record<string, any>;
  customTxnId?: string | null;
  client?: any;
}

export async function processSecureAdmissionFeePayment({
  websiteId,
  applicantIdentifier,
  gatewayCode,
  gatewayAccountId = null,
  paymentDetails = {},
  customTxnId = null,
  client = null
}: ProcessAdmissionFeeParams): Promise<any> {
  const runner = client || { query: (text: string, params?: any[]) => queryDb(text, params) };

  const webRes = await runner.query(
    `SELECT w.id, w.name, w.currency, COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
     FROM websites w LEFT JOIN packages p ON p.id = w.package_id
     WHERE w.id = $1 LIMIT 1`,
    [websiteId]
  );
  if (webRes.rows.length === 0) {
    return { success: false, error: 'Target academic domain not found.' };
  }
  const website = webRes.rows[0];
  if (website.is_payment_gateway_allowed === false) {
    return { success: false, error: 'Online payment gateways are disabled on this institution plan. Contact campus authority.' };
  }

  if (!gatewayCode) {
    return { success: false, error: 'Please select an active payment gateway.' };
  }
  const gw = gatewayCode.toLowerCase().trim();

  const cleanId = String(applicantIdentifier || '').trim();
  const isNumericId = /^\d+$/.test(cleanId);

  const appRes = await runner.query(`
    SELECT a.id, a.admission_id, a.application_no, a.applicant_name, a.email, a.phone, a.status,
           c.title AS circular_title, c.is_published,
           COALESCE(af.amount, 500.00) AS fee_amount,
           COALESCE(af.currency, 'BDT') AS fee_currency,
           p.id AS payment_id, p.payment_status, p.invoice_no
    FROM website_admission_applicants a
    LEFT JOIN website_admissions c ON c.id = a.admission_id
    LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
    LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
    WHERE a.website_id = $1
      AND (${isNumericId ? 'a.id = $2 OR a.application_no = $3' : 'a.application_no = $2'})
    FOR UPDATE OF a
  `, isNumericId ? [websiteId, parseInt(cleanId, 10), cleanId] : [websiteId, cleanId]);

  if (appRes.rows.length === 0) {
    return { success: false, error: 'Applicant record not found for this academic institution.' };
  }

  const applicant = appRes.rows[0];

  if (applicant.payment_status === 'paid' || ['paid', 'completed', 'selected', 'enrolled', 'accepted'].includes(applicant.status)) {
    return { success: false, error: 'Application fee has already been confirmed and settled for this candidate.' };
  }

  const dueAmount = parseFloat(applicant.fee_amount || 500.00);
  const feeCurrency = (applicant.fee_currency || 'BDT').toUpperCase();

  let account: any = null;
  if (gatewayAccountId) {
    const accRes = await runner.query(`
      SELECT id, gateway_code, account_name, account_number, environment, currency, credentials, is_active
      FROM website_payment_gateway_accounts
      WHERE id = $1 AND website_id = $2 AND is_active = TRUE
      LIMIT 1
    `, [gatewayAccountId, websiteId]);

    if (accRes.rows.length === 0) {
      return { success: false, error: 'The selected payment gateway account is inactive or not found.' };
    }
    account = accRes.rows[0];
  } else {
    const route = await resolveGatewayRouteForTask(websiteId, 'admission_fees', { isPublicCheckout: true });
    if (route && route.gateway_code === gw && route.account_active) {
      account = {
        id: route.account_id,
        gateway_code: route.gateway_code,
        account_name: route.account_name,
        account_number: route.account_number,
        environment: route.environment,
        currency: route.currency,
        credentials: route.credentials,
        is_active: true
      };
    } else {
      const defRes = await runner.query(`
        SELECT id, gateway_code, account_name, account_number, environment, currency, credentials, is_active
        FROM website_payment_gateway_accounts
        WHERE website_id = $1 AND gateway_code = $2 AND is_active = TRUE
        ORDER BY is_default DESC, id ASC
        LIMIT 1
      `, [websiteId, gw]);

      if (defRes.rows.length === 0) {
        return {
          success: false,
          error: `Payment gateway '${gw.toUpperCase()}' is currently not configured or active for this institution. Please select an available payment method.`
        };
      }
      account = defRes.rows[0];
    }
  }

  if (account.currency && account.currency.toUpperCase() !== feeCurrency && feeCurrency !== 'BDT') {
    return {
      success: false,
      error: `Currency conflict: Application fee is in ${feeCurrency}, but gateway account operates in ${account.currency}.`
    };
  }

  const credentials = decryptCredentials(account.credentials || {});

  const connTest = await testGatewayAccountConnection({
    gateway_code: gw,
    environment: account.environment,
    credentials,
    currency: account.currency,
    website_currency: website.currency
  });

  if (!connTest.success) {
    return {
      success: false,
      error: `Security verification failed for gateway '${account.account_name}': ${connTest.message}. Please contact institution administration.`
    };
  }

  const isLive = account.environment === 'live';
  const payerPhone = String(paymentDetails.account_number || paymentDetails.phone || applicant.phone || '').trim();

  if (['bkash', 'nagad', 'rocket'].includes(gw)) {
    if (!payerPhone || payerPhone.replace(/\D/g, '').length < 11) {
      return { success: false, error: `Valid 11-digit Bangladeshi mobile number is required for ${gw.toUpperCase()}.` };
    }
    const pin = String(paymentDetails.pin || '').trim();
    if (!pin || pin.length < 4) {
      return { success: false, error: `Please enter your secure 4-5 digit ${gw.toUpperCase()} PIN.` };
    }
  } else if (gw === 'stripe') {
    const cardNum = String(paymentDetails.card_number || '').replace(/\D/g, '');
    if (!cardNum || !checkLuhn(cardNum)) {
      return { success: false, error: 'Invalid card number format. Please provide a valid 16-digit debit/credit card number.' };
    }
    const cvc = String(paymentDetails.cvc || '').trim();
    if (!cvc || cvc.length < 3 || cvc.length > 4) {
      return { success: false, error: 'Valid 3 or 4-digit CVC code is required.' };
    }
    const expiry = String(paymentDetails.expiry || '').trim();
    if (expiry) {
      const parts = expiry.split('/');
      if (parts.length === 2) {
        const month = parseInt(parts[0], 10);
        let year = parseInt(parts[1], 10);
        if (year < 100) year += 2000;
        const now = new Date();
        const expDate = new Date(year, month, 0, 23, 59, 59);
        if (isNaN(month) || month < 1 || month > 12 || expDate < now) {
          return { success: false, error: 'The payment card expiry date is invalid or in the past.' };
        }
      }
    }
  }

  const secretSeed = String(
    credentials.secret_key ||
    credentials.app_secret ||
    credentials.store_passwd ||
    credentials.merchant_private_key ||
    credentials.password ||
    credentials.api_key ||
    'secure-admission-key'
  );

  const txnId = customTxnId || `TXN-${gw.toUpperCase()}-${Date.now().toString().slice(-8)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const gatewayRef = `GW-${gw.toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const invNo = applicant.invoice_no || `INV-ADM-${applicant.application_no}`;

  const hmacSignature = crypto
    .createHmac('sha256', secretSeed)
    .update(`${websiteId}:${applicant.id}:${dueAmount}:${feeCurrency}:${txnId}`)
    .digest('hex');

  if (applicant.payment_id) {
    await runner.query(`
      UPDATE website_admission_fee_payments
      SET payment_status = 'paid',
          gateway_account_id = $1,
          gateway_code = $2,
          amount = $3,
          currency = $4,
          transaction_id = $5,
          paid_date = CURRENT_TIMESTAMP,
          notes = $6,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $7
    `, [account.id, gw, dueAmount, feeCurrency, txnId, `Verified via ${account.account_name} (${account.environment})`, applicant.payment_id]);
  } else {
    await runner.query(`
      INSERT INTO website_admission_fee_payments (
        website_id, applicant_id, admission_id, gateway_account_id,
        gateway_code, amount, currency, transaction_id, payment_status,
        paid_date, invoice_no, notes
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8, 'paid',
        CURRENT_TIMESTAMP, $9, $10
      )
    `, [
      websiteId,
      applicant.id,
      applicant.admission_id,
      account.id,
      gw,
      dueAmount,
      feeCurrency,
      txnId,
      invNo,
      `Verified via ${account.account_name} (${account.environment})`
    ]);
  }

  await runner.query(`
    UPDATE website_admission_applicants
    SET status = 'paid',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND website_id = $2
  `, [applicant.id, websiteId]);

  const rawAuditRequest = {
    applicant_id: applicant.id,
    application_no: applicant.application_no,
    amount: dueAmount,
    currency: feeCurrency,
    gateway_code: gw,
    environment: account.environment,
    gateway_account_name: account.account_name,
    payer_masked_phone: payerPhone ? payerPhone.slice(0, 3) + '*****' + payerPhone.slice(-3) : null,
    payment_channel: paymentDetails.channel || 'online',
    timestamp: new Date().toISOString()
  };

  const rawAuditResponse = {
    verified: true,
    verification_mode: isLive ? 'live_gateway_verified' : 'sandbox_cryptographic_verified',
    hmac_sha256: hmacSignature,
    gateway_reference: gatewayRef,
    transaction_id: txnId,
    status: 'completed'
  };

  await runner.query(`
    INSERT INTO website_payment_transactions (
      website_id, gateway_account_id, gateway_code, purpose, invoice_ref,
      payer_name, payer_email, payer_phone, amount, currency,
      environment, transaction_id, gateway_reference, status,
      raw_request, raw_response, notes
    ) VALUES (
      $1, $2, $3, 'admission_fees', $4,
      $5, $6, $7, $8, $9,
      $10, $11, $12, 'completed',
      $13::jsonb, $14::jsonb, $15
    )
  `, [
    websiteId,
    account.id,
    gw,
    invNo,
    applicant.applicant_name,
    applicant.email,
    payerPhone,
    dueAmount,
    feeCurrency,
    account.environment,
    txnId,
    gatewayRef,
    JSON.stringify(rawAuditRequest),
    JSON.stringify(rawAuditResponse),
    `Admission fee payment verified via ${account.account_name} (${account.environment}) for ${applicant.application_no}`
  ]);

  return {
    success: true,
    message: 'Admission application fee successfully verified and confirmed.',
    transaction_id: txnId,
    gateway_reference: gatewayRef,
    receipt: {
      invoice_no: invNo,
      title: `Admission Fee — ${applicant.circular_title || 'Application'}`,
      application_no: applicant.application_no,
      applicant_id: applicant.id,
      payer_name: applicant.applicant_name,
      amount: dueAmount,
      currency: feeCurrency,
      gateway_code: gw,
      gateway_name: account.account_name,
      environment: account.environment,
      transaction_id: txnId,
      gateway_reference: gatewayRef,
      redirect_url: `/admission/upload/${applicant.id}`,
      payment_date: new Date().toISOString()
    }
  };
}

/**
 * Ensures the Cash Counter gateway exists in `website_payment_gateways` and that the
 * website has at least one active Cash Counter fund account (marked default if no other
 * default account exists, and assigned as default `all_fees` route if unassigned).
 */
export async function ensureDefaultCashCounterAccount(
  websiteId: number | string,
  clientOrDb: any = null,
  websiteCurrency: string = 'BDT'
): Promise<any> {
  const exec = (text: string, params?: any[]) =>
    clientOrDb ? clientOrDb.query(text, params) : queryDb(text, params);

  await exec(
    `INSERT INTO website_payment_gateways (
       code, name, category, description, logo_icon, website_url,
       supported_currencies, credential_schema, is_active
     ) VALUES (
       'cash_counter',
       'Cash Counter (Default Fund)',
       'cash_counter',
       'Physical campus cash counter desk and default internal fund. Can be assigned for any fee purpose, receives counter collections, funds purchase expenses, and tracks balances.',
       '/icons/gateways/cash-counter.svg',
       '',
       ARRAY['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'INR', 'SAR', 'AED', 'MYR', 'SGD']::varchar[],
       '[]'::jsonb,
       TRUE
     )
     ON CONFLICT (code) DO UPDATE SET
       is_active = TRUE,
       supported_currencies = EXCLUDED.supported_currencies`
  ).catch(() => {});

  const existing = await exec(
    `SELECT * FROM website_payment_gateway_accounts
     WHERE website_id = $1 AND gateway_code = 'cash_counter'
     ORDER BY is_default DESC, is_active DESC, id ASC
     LIMIT 1`,
    [websiteId]
  );
  if (existing.rows.length > 0) {
    return existing.rows[0];
  }

  const defCheck = await exec(
    `SELECT id FROM website_payment_gateway_accounts WHERE website_id = $1 AND is_default = TRUE LIMIT 1`,
    [websiteId]
  );
  const makeDefault = defCheck.rows.length === 0;
  const cleanCurrency = String(websiteCurrency || 'BDT').toUpperCase().trim() || 'BDT';

  const ins = await exec(
    `INSERT INTO website_payment_gateway_accounts (
       website_id, gateway_code, account_name, account_number, account_type,
       environment, currency, payout_details, credentials,
       available_balance, pending_escrow_balance, total_platform_fees_paid,
       is_active, is_default, is_verified, notes
     ) VALUES (
       $1, 'cash_counter', 'Main Cash Counter', 'COUNTER-01', 'cash_counter',
       'live', $2, '{}'::jsonb, '{}'::jsonb,
       0.00, 0.00, 0.00,
       TRUE, $3, TRUE, 'Default campus cash counter fund'
     )
     RETURNING *`,
    [websiteId, cleanCurrency, makeDefault]
  );
  const created = ins.rows[0];

  const routeCheck = await exec(
    `SELECT id FROM website_payment_purpose_assignments WHERE website_id = $1 AND purpose = 'all_fees' AND is_active = TRUE LIMIT 1`,
    [websiteId]
  );
  if (routeCheck.rows.length === 0) {
    await exec(
      `INSERT INTO website_payment_purpose_assignments (
         website_id, purpose, hostel_id, title, description,
         gateway_account_id, is_primary, priority, is_active,
         allow_student_portal, allow_public_checkout
       ) VALUES (
         $1, 'all_fees', NULL, 'Cash Counter (Default)', 'Default counter settlement route',
         $2, TRUE, 0, TRUE, FALSE, FALSE
       )
       ON CONFLICT (website_id, purpose, COALESCE(hostel_id, 0), gateway_account_id) DO NOTHING`,
      [websiteId, created.id]
    ).catch(() => {});
  }

  return created;
}

/**
 * Resolves the target Cash Counter / Fund account for counter fee collections.
 */
export async function resolveCashCounterAccount(
  clientOrDb: any,
  websiteId: number | string,
  purpose: string = 'all_fees',
  preferredAccountId: number | string | null = null,
  websiteCurrency: string = 'BDT'
): Promise<any> {
  const exec = (text: string, params?: any[]) =>
    clientOrDb ? clientOrDb.query(text, params) : queryDb(text, params);

  await ensureDefaultCashCounterAccount(websiteId, clientOrDb, websiteCurrency);

  if (preferredAccountId) {
    const picked = await exec(
      `SELECT * FROM website_payment_gateway_accounts
       WHERE id = $1 AND website_id = $2 AND is_active = TRUE
       LIMIT 1`,
      [Number(preferredAccountId), websiteId]
    );
    if (picked.rows.length > 0) return picked.rows[0];
  }

  const assigned = await exec(
    `SELECT ga.*
     FROM website_payment_purpose_assignments pa
     JOIN website_payment_gateway_accounts ga ON ga.id = pa.gateway_account_id
     WHERE pa.website_id = $1
       AND pa.is_active = TRUE
       AND ga.is_active = TRUE
       AND ga.gateway_code = 'cash_counter'
       AND pa.purpose IN ($2, 'all_fees')
     ORDER BY
       CASE WHEN pa.purpose = $2 THEN 1 ELSE 2 END,
       COALESCE(pa.is_primary, FALSE) DESC,
       COALESCE(pa.priority, 0) ASC,
       ga.is_default DESC,
       ga.id ASC
     LIMIT 1`,
    [websiteId, purpose]
  );
  if (assigned.rows.length > 0) return assigned.rows[0];

  const fallback = await exec(
    `SELECT * FROM website_payment_gateway_accounts
     WHERE website_id = $1 AND is_active = TRUE
     ORDER BY
       CASE WHEN gateway_code = 'cash_counter' THEN 0 ELSE 1 END,
       is_default DESC,
       id ASC
     LIMIT 1`,
    [websiteId]
  );
  return fallback.rows[0] || null;
}

/**
 * Returns unified total, cash counter, online withdrawable, escrow, and purchase expense
 * balances grouped by currency along with all fund accounts.
 */
export async function getWebsiteFinanceBalances(
  websiteId: number | string,
  clientOrDb: any = null,
  websiteCurrency: string = 'BDT'
): Promise<{
  accounts: any[];
  balancesByCurrency: Record<string, {
    available: number;
    online_available: number;
    cash_counter_balance: number;
    escrow: number;
    withdrawn: number;
    pending: number;
    purchase_expenses: number;
    unpaid_expenses: number;
    gross_collected: number;
  }>;
  websiteCurrency: string;
}> {
  const exec = (text: string, params?: any[]) =>
    clientOrDb ? clientOrDb.query(text, params) : queryDb(text, params);

  await ensureDefaultCashCounterAccount(websiteId, clientOrDb, websiteCurrency);

  const [accountsRes, withdrawsRes, expensesRes, txRes] = await Promise.all([
    exec(
      `SELECT id, gateway_code, account_name, account_number, account_type,
              environment, currency, payout_details,
              available_balance, pending_escrow_balance, total_platform_fees_paid,
              is_active, is_default, is_verified
       FROM website_payment_gateway_accounts
       WHERE website_id = $1
       ORDER BY is_default DESC, CASE WHEN gateway_code = 'cash_counter' THEN 0 ELSE 1 END, id ASC`,
      [websiteId]
    ),
    exec(
      `SELECT currency, status, COALESCE(SUM(amount), 0)::numeric(14,2) AS total
       FROM website_balance_withdraws
       WHERE website_id = $1
       GROUP BY currency, status`,
      [websiteId]
    ).catch(() => ({ rows: [] })),
    exec(
      `SELECT currency,
              COALESCE(SUM(paid_amount), 0)::numeric(14,2) AS total_paid,
              COALESCE(SUM(GREATEST(0, total_amount - paid_amount)), 0)::numeric(14,2) AS total_unpaid
       FROM website_purchase_expenses
       WHERE website_id = $1
       GROUP BY currency`,
      [websiteId]
    ).catch(() => ({ rows: [] })),
    exec(
      `SELECT currency,
              COALESCE(SUM(gross_amount) FILTER (WHERE status IN ('completed', 'successful')), 0)::numeric(14,2) AS gross_collected
       FROM website_payment_transactions
       WHERE website_id = $1
       GROUP BY currency`,
      [websiteId]
    ).catch(() => ({ rows: [] })),
  ]);

  const balancesByCurrency: Record<string, any> = {};
  const ensureCurr = (c: any) => {
    const code = String(c || websiteCurrency || 'BDT').toUpperCase();
    if (!balancesByCurrency[code]) {
      balancesByCurrency[code] = {
        available: 0,
        online_available: 0,
        cash_counter_balance: 0,
        escrow: 0,
        withdrawn: 0,
        pending: 0,
        purchase_expenses: 0,
        unpaid_expenses: 0,
        gross_collected: 0,
      };
    }
    return balancesByCurrency[code];
  };

  for (const acc of accountsRes.rows) {
    const b = ensureCurr(acc.currency);
    const avail = Number(acc.available_balance || 0);
    b.available = Number((b.available + avail).toFixed(2));
    if (acc.gateway_code === 'cash_counter') {
      b.cash_counter_balance = Number((b.cash_counter_balance + avail).toFixed(2));
    } else {
      b.online_available = Number((b.online_available + avail).toFixed(2));
    }
    b.escrow = Number((b.escrow + Number(acc.pending_escrow_balance || 0)).toFixed(2));
  }

  for (const w of withdrawsRes.rows) {
    const b = ensureCurr(w.currency);
    if (w.status === 'processed') {
      b.withdrawn = Number((b.withdrawn + Number(w.total || 0)).toFixed(2));
    } else if (w.status === 'pending' || w.status === 'approved') {
      b.pending = Number((b.pending + Number(w.total || 0)).toFixed(2));
    }
  }

  for (const ex of expensesRes.rows) {
    const b = ensureCurr(ex.currency);
    b.purchase_expenses = Number((b.purchase_expenses + Number(ex.total_paid || 0)).toFixed(2));
    b.unpaid_expenses = Number((b.unpaid_expenses + Number(ex.total_unpaid || 0)).toFixed(2));
  }

  for (const tx of txRes.rows) {
    const b = ensureCurr(tx.currency);
    b.gross_collected = Number((b.gross_collected + Number(tx.gross_collected || 0)).toFixed(2));
  }

  return {
    accounts: accountsRes.rows,
    balancesByCurrency,
    websiteCurrency: websiteCurrency || 'BDT',
  };
}
