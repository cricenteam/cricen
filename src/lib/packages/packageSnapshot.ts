import {
  PAYSTATION_CATALOG_CURRENCIES,
  getPackageMonthlyRate,
  normalizePaystationCurrency,
} from '../paystation/currencies';

export interface PackageLimitsSnapshot {
  max_students: number;
  max_teachers: number;
  max_admins: number;
  max_officers: number;
  max_storage_mb: number;
  monthly_sms_limit: number;
  monthly_mail_limit: number;
  max_courses: number;
  is_sms_allowed: boolean;
  is_course_allowed: boolean;
  is_payment_gateway_allowed: boolean;
  is_available_student_panel: boolean;
  is_available_teacher_panel: boolean;
  is_available_admin_panel: boolean;
  is_available_officer_panel: boolean;
  is_available_applicant_panel: boolean;
  is_available_learner_panel: boolean;
  is_available_custom_domain: boolean;
  is_popular: boolean;
  is_public: boolean;
  is_active: boolean;
  is_trial: boolean;
  trial_days: number;
  grace_period: number;
  features: any[];
}

export function buildPackageLimitsSnapshot(pkg: any): PackageLimitsSnapshot {
  const features = Array.isArray(pkg?.features)
    ? pkg.features
    : typeof pkg?.features === 'string'
      ? (() => {
          try {
            const parsed = JSON.parse(pkg.features);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })()
      : [];

  return {
    max_students: Math.max(0, Number(pkg?.max_students ?? 500) || 0),
    max_teachers: Math.max(0, Number(pkg?.max_teachers ?? 30) || 0),
    max_admins: Math.max(0, Number(pkg?.max_admins ?? 20) || 0),
    max_officers: Math.max(0, Number(pkg?.max_officers ?? 10) || 0),
    max_storage_mb: Math.max(0, Number(pkg?.max_storage_mb ?? 5120) || 0),
    monthly_sms_limit: Math.max(0, Number(pkg?.monthly_sms_limit ?? 200) || 0),
    monthly_mail_limit: Math.max(0, Number(pkg?.monthly_mail_limit ?? 1000) || 0),
    max_courses: Math.max(0, Number(pkg?.max_courses ?? 0) || 0),
    is_sms_allowed: pkg?.is_sms_allowed !== false,
    is_course_allowed: Boolean(pkg?.is_course_allowed),
    is_payment_gateway_allowed: pkg?.is_payment_gateway_allowed !== false,
    is_available_student_panel: pkg?.is_available_student_panel !== false,
    is_available_teacher_panel: pkg?.is_available_teacher_panel !== false,
    is_available_admin_panel: pkg?.is_available_admin_panel !== false,
    is_available_officer_panel: pkg?.is_available_officer_panel !== false,
    is_available_applicant_panel: pkg?.is_available_applicant_panel !== false,
    is_available_learner_panel: pkg?.is_available_learner_panel !== false,
    is_available_custom_domain: Boolean(pkg?.is_available_custom_domain),
    is_popular: Boolean(pkg?.is_popular),
    is_public: pkg?.is_public !== false,
    is_active: pkg?.is_active !== false,
    is_trial: Boolean(pkg?.is_trial),
    trial_days: Math.max(0, Number(pkg?.trial_days ?? 0) || 0),
    grace_period: Math.max(0, Number(pkg?.grace_period ?? 3) || 0),
    features,
  };
}

export function extractSubscriptionColumnsFromPackage(pkg: any): PackageLimitsSnapshot {
  return buildPackageLimitsSnapshot(pkg);
}

/**
 * Read package currency rates directly from the `packages` table columns
 * (`bdt_per_month`, `usd_per_month`, `eur_per_month`, `gbp_per_month`, `aud_per_month`, `cad_per_month`).
 */
export function getPackageCurrenciesFromRecord(pkg: any): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const meta of PAYSTATION_CATALOG_CURRENCIES) {
    rates[meta.code] = getPackageMonthlyRate(pkg, meta.code);
  }
  return rates;
}

/**
 * Resolve add-on pack price for a given currency from its explicit currency columns
 * (`bdt_price`, `usd_price`, `eur_price`, `gbp_price`, `aud_price`, `cad_price`),
 * matching the 6 currencies stored in the `packages` table.
 */
export function getAddonPackageRate(addon: any, currency: string): number {
  if (!addon) return 0;
  const code = normalizePaystationCurrency(currency, 'BDT');
  const col = `${code.toLowerCase()}_price`;
  if (addon[col] !== undefined && addon[col] !== null) {
    const val = Number(addon[col]);
    if (Number.isFinite(val) && val > 0) {
      return val;
    }
  }
  if (code === 'BDT') {
    return Number(addon.bdt_price ?? 0) || 0;
  }
  return 0;
}
