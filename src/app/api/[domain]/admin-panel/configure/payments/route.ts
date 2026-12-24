import { NextResponse } from "next/server";
import pool from "@/lib/database/db";
import { verifyAdminPaymentAccess, ensureDefaultCashCounterAccount } from "@/lib/database/paymentGateways";
import { listWebsiteFunds } from "@/lib/database/funds";
import { getWebsiteAcademicConfig } from "@/lib/modules/academicConfig";
import { encryptCredentials, decryptCredentials, maskCredentials, mergeCredentials } from "@/lib/tenant-gateways/crypto";
import { testGatewayAccount } from "@/lib/tenant-gateways/dispatcher";
import { invalidateWebsiteCache } from "@/lib/middleware/creator";

export const dynamic = "force-dynamic";

const VALID_GATEWAYS = [
  "cash_counter",
  "paystation",
  "sslcommerz",
  "bkash",
  "nagad",
  "eps",
  "surjopay",
  "sonali_gateway",
  "sonali_payment",
  "pubali_bank",
  "pubali",
  "stripe",
  "stripe_connect",
  "paypal",
  "paddle",
];

const FEE_PURPOSES = [
  { code: "all_fees", label: "All Institutional Fees (Universal Default)", description: "Universal routing for student tuition, exam, admission, course and institutional dues" },
  { code: "education_fees", label: "Education / Tuition Fees", description: "Monthly school and college tuition, session charges, laboratory fees" },
  { code: "exam_fees", label: "Examination & Admit Card Fees", description: "Term exams, semester finals, practical assessments, board registration" },
  { code: "admission_fees", label: "Admission Circular & Application Fees", description: "Online admission form purchase, applicant registration, entrance tests" },
  { code: "hostel_fees", label: "Hostel & Seat Allocation Fees", description: "Hostel seat admission fees, monthly/quarterly/yearly seat rent, and utility fees" },
  { code: "course_fees", label: "Course & LMS Enrollment Fees", description: "Public and student course purchases, discounts and enrollments" },
  { code: "other_fees", label: "Other & Miscellaneous Dues", description: "Library dues, ID card reissuance, certificates, extracurricular activities" },
];

function normalizeGatewayCode(code: any) {
  const c = String(code || "").toLowerCase();
  if (c === "stripe_connect") return "stripe";
  if (c === "sonali_payment") return "sonali_gateway";
  if (c === "pubali") return "pubali_bank";
  return c;
}

async function upsertAccountPurposeRoute(
  client: any,
  {
    websiteId,
    purpose,
    gatewayAccountId,
    fallbackGatewayAccountId = null,
    hostelId = null,
    departmentId = null,
    classId = null,
    sessionId = null,
    semesterId = null,
    sectionId = null,
    fundId = null,
    title = null,
    description = null,
    isActive = true,
    isPrimary = false,
    priority = 0,
    allowStudentPortal = true,
    allowPublicCheckout = true,
  }: {
    websiteId: any;
    purpose: string;
    gatewayAccountId: number;
    fallbackGatewayAccountId?: number | null;
    hostelId?: number | null;
    departmentId?: number | null;
    classId?: number | null;
    sessionId?: number | null;
    semesterId?: number | null;
    sectionId?: number | null;
    fundId?: number | null;
    title?: string | null;
    description?: string | null;
    isActive?: boolean;
    isPrimary?: boolean;
    priority?: number;
    allowStudentPortal?: boolean;
    allowPublicCheckout?: boolean;
  }
) {
  const cleanPurpose = purpose === "residential_fees" ? "hostel_fees" : purpose;
  if (isPrimary) {
    await client.query(
      `UPDATE website_payment_purpose_assignments
       SET is_primary = FALSE, updated_at = NOW()
       WHERE website_id = $1 AND purpose = $2
         AND COALESCE(hostel_id, 0) = COALESCE($3::bigint, 0)
         AND COALESCE(department_id, 0) = COALESCE($4::bigint, 0)
         AND COALESCE(class_id, 0) = COALESCE($5::bigint, 0)
         AND COALESCE(session_id, 0) = COALESCE($6::bigint, 0)
         AND COALESCE(semester_id, 0) = COALESCE($7::bigint, 0)
         AND COALESCE(section_id, 0) = COALESCE($8::bigint, 0)`,
      [websiteId, cleanPurpose, hostelId, departmentId, classId, sessionId, semesterId, sectionId]
    );
  }

  return await client.query(
    `INSERT INTO website_payment_purpose_assignments (
       website_id, purpose, hostel_id,
       department_id, class_id, session_id, semester_id, section_id, fund_id,
       title, description,
       gateway_account_id, fallback_gateway_account_id,
       is_active, is_primary, priority, allow_student_portal, allow_public_checkout
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
     ON CONFLICT (
       website_id, purpose,
       COALESCE(hostel_id, 0),
       COALESCE(department_id, 0),
       COALESCE(class_id, 0),
       COALESCE(session_id, 0),
       COALESCE(semester_id, 0),
       COALESCE(section_id, 0),
       gateway_account_id
     )
     DO UPDATE SET
       title = EXCLUDED.title,
       description = COALESCE(EXCLUDED.description, website_payment_purpose_assignments.description),
       fund_id = COALESCE(EXCLUDED.fund_id, website_payment_purpose_assignments.fund_id),
       fallback_gateway_account_id = EXCLUDED.fallback_gateway_account_id,
       is_active = EXCLUDED.is_active,
       is_primary = EXCLUDED.is_primary,
       priority = EXCLUDED.priority,
       allow_student_portal = EXCLUDED.allow_student_portal,
       allow_public_checkout = EXCLUDED.allow_public_checkout,
       updated_at = NOW()
     RETURNING *`,
    [
      websiteId,
      cleanPurpose,
      hostelId,
      departmentId,
      classId,
      sessionId,
      semesterId,
      sectionId,
      fundId,
      title || `${String(purpose).replace(/_/g, " ").toUpperCase()} Route`,
      description,
      gatewayAccountId,
      fallbackGatewayAccountId,
      Boolean(isActive),
      Boolean(isPrimary),
      Number(priority) || 0,
      Boolean(allowStudentPortal),
      Boolean(allowPublicCheckout),
    ]
  );
}

export async function GET(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, "configure-payments", "view");
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
  }

  const website = auth.website;
  const client = await pool.connect();
  try {
    await client.query(
      `INSERT INTO website_payment_gateways (
         code, name, category, description, logo_icon, website_url, supported_currencies, credential_schema, is_active
       ) VALUES (
         'paystation',
         'PayStation Merchant Gateway',
         'aggregator',
         'Bangladeshi payment gateway supporting bKash, Nagad, Rocket, Upay, cards, and internet banking across BDT, USD, EUR, GBP, AUD, and CAD.',
         '/icons/gateways/paystation.svg',
         'https://paystation.com.bd',
         ARRAY['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD']::varchar[],
         '[{"key":"merchant_id","type":"text","label":"Merchant ID","secret":false,"required":true},{"key":"password","type":"password","label":"Merchant Password","secret":true,"required":true},{"key":"charge_for_customer","type":"text","label":"Charge Bearer (0=Merchant, 1=Customer)","secret":false,"required":false}]'::jsonb,
         TRUE
       ), (
         'sslcommerz',
         'SSLCommerz Payment Gateway',
         'aggregator',
         'Leading Bangladeshi payment aggregator supporting Visa, Mastercard, Amex, bKash, Nagad, Rocket & internet banking.',
         '/icons/gateways/sslcommerz.svg',
         'https://sslcommerz.com',
         ARRAY['BDT', 'USD', 'EUR', 'GBP']::varchar[],
         '[{"key":"store_id","type":"text","label":"Store ID","secret":false,"required":true},{"key":"store_passwd","type":"password","label":"Store Password","secret":true,"required":true}]'::jsonb,
         TRUE
       )
       ON CONFLICT (code) DO NOTHING`
    ).catch(() => {});

    await ensureDefaultCashCounterAccount(website.id, client, website.currency || "BDT");

    const [gatewaysRes, accountsRes, purposesRes, currenciesRes, hostelsRes, deptsRes, classesRes, sessionsRes, semestersRes, sectionsRes, fundsList, academicConfig] = await Promise.all([
      client.query(
        `SELECT code, name, category, description, supported_currencies, credential_schema, logo_icon, website_url
         FROM website_payment_gateways
         WHERE is_active = TRUE
         ORDER BY id ASC`
      ),
      client.query(
        `SELECT id, gateway_code, account_name, account_number, account_type, environment, currency,
                credentials, payout_details, available_balance, pending_escrow_balance, total_platform_fees_paid,
                is_active, is_default, is_verified, notes, created_at, updated_at
         FROM website_payment_gateway_accounts
         WHERE website_id = $1
         ORDER BY is_default DESC, id ASC`,
        [website.id]
      ),
      client.query(
        `SELECT pa.id, pa.purpose, pa.hostel_id,
                pa.department_id, pa.class_id, pa.session_id, pa.semester_id, pa.section_id, pa.fund_id,
                pa.title, pa.description, pa.gateway_account_id,
                pa.fallback_gateway_account_id, pa.is_active, pa.is_primary, pa.priority,
                pa.allow_student_portal, pa.allow_public_checkout,
                h.name AS hostel_name,
                d.name AS department_name,
                c.name AS class_name,
                ses.name AS session_name,
                sem.name AS semester_name,
                sec.name AS section_name,
                wf.name AS fund_name,
                ga.account_name AS primary_account_name, ga.gateway_code AS primary_gateway_code,
                ga.environment AS primary_environment, ga.currency AS primary_currency,
                fga.account_name AS fallback_account_name, fga.gateway_code AS fallback_gateway_code
         FROM website_payment_purpose_assignments pa
         LEFT JOIN website_hostels h ON h.id = pa.hostel_id
         LEFT JOIN website_departments d ON d.id = pa.department_id
         LEFT JOIN website_classes c ON c.id = pa.class_id
         LEFT JOIN website_sessions ses ON ses.id = pa.session_id
         LEFT JOIN website_semesters sem ON sem.id = pa.semester_id
         LEFT JOIN website_sections sec ON sec.id = pa.section_id
         LEFT JOIN website_funds wf ON wf.id = pa.fund_id
         LEFT JOIN website_payment_gateway_accounts ga ON ga.id = pa.gateway_account_id
         LEFT JOIN website_payment_gateway_accounts fga ON fga.id = pa.fallback_gateway_account_id
         WHERE pa.website_id = $1
         ORDER BY pa.purpose ASC, pa.is_primary DESC, pa.priority ASC, pa.id ASC`,
        [website.id]
      ),
      client.query(
        `SELECT code, name, symbol, exchange_rate, is_base_currency, is_active
         FROM website_currencies
         WHERE website_id = $1
         ORDER BY is_base_currency DESC, code ASC`,
        [website.id]
      ),
      client
        .query(`SELECT id, name, code, gender AS type, capacity, monthly_fee FROM website_hostels WHERE website_id = $1 ORDER BY name ASC`, [website.id])
        .catch(() => ({ rows: [] })),
      client.query(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [website.id]).catch(() => ({ rows: [] })),
      client.query(`SELECT id, name FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id]).catch(() => ({ rows: [] })),
      client.query(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [website.id]).catch(() => ({ rows: [] })),
      client.query(`SELECT id, name FROM website_semesters WHERE website_id = $1 ORDER BY id DESC`, [website.id]).catch(() => ({ rows: [] })),
      client.query(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id]).catch(() => ({ rows: [] })),
      listWebsiteFunds(website.id, true).catch(() => []),
      getWebsiteAcademicConfig(website),
    ]);

    const gatewayMap = new Map();
    gatewaysRes.rows.forEach((gw: any) => gatewayMap.set(gw.code, gw));

    const purposesByAccount = new Map<number, string[]>();
    purposesRes.rows.forEach((pa: any) => {
      if (pa.gateway_account_id && pa.is_active) {
        const list = purposesByAccount.get(Number(pa.gateway_account_id)) || [];
        if (!list.includes(pa.purpose)) list.push(pa.purpose);
        purposesByAccount.set(Number(pa.gateway_account_id), list);
      }
    });

    const maskedAccounts = accountsRes.rows.map((acc: any) => {
      const gw = gatewayMap.get(acc.gateway_code);
      const schema = gw?.credential_schema || [];
      return {
        ...acc,
        credentials: maskCredentials(acc.credentials, schema),
        purposes: purposesByAccount.get(Number(acc.id)) || [],
      };
    });

    const totalAccounts = maskedAccounts.length;
    const activeAccounts = maskedAccounts.filter((a: any) => a.is_active).length;
    const sandboxAccounts = maskedAccounts.filter((a: any) => a.environment === "sandbox").length;
    const liveAccounts = maskedAccounts.filter((a: any) => a.environment === "live").length;
    const assignedPurposesSet = new Set(
      purposesRes.rows.filter((p: any) => p.gateway_account_id && p.is_active).map((p: any) => p.purpose)
    );

    return NextResponse.json({
      success: true,
      websiteCurrency: website.currency || "BDT",
      gateways: gatewaysRes.rows,
      accounts: maskedAccounts,
      purposeAssignments: purposesRes.rows,
      assignments: purposesRes.rows,
      currencies: currenciesRes.rows,
      feePurposes: FEE_PURPOSES,
      fee_purposes: FEE_PURPOSES,
      hostels: hostelsRes.rows,
      departments: deptsRes.rows,
      classes: classesRes.rows,
      sessions: sessionsRes.rows,
      semesters: semestersRes.rows,
      sections: sectionsRes.rows,
      funds: fundsList,
      academic_config: academicConfig,
      metrics: {
        totalAccounts,
        activeAccounts,
        sandboxAccounts,
        liveAccounts,
        assignedRoutes: assignedPurposesSet.size,
        totalAssignments: purposesRes.rows.filter((p: any) => p.gateway_account_id && p.is_active).length,
        totalRoutes: FEE_PURPOSES.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, "configure-payments", "edit");
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
  }

  const website = auth.website;
  const client = await pool.connect();
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "TEST_CONNECTION") {
      const { gatewayCode, credentials = {}, environment = "sandbox", accountId = null } = body;
      const normalizedCode = normalizeGatewayCode(gatewayCode);
      if (!VALID_GATEWAYS.includes(normalizedCode)) {
        return NextResponse.json({ success: false, error: `Unsupported gateway: ${gatewayCode}` }, { status: 400 });
      }
      let testCreds = credentials;
      if (accountId) {
        const accRes = await client.query(
          `SELECT credentials FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2`,
          [accountId, website.id]
        );
        if (accRes.rows.length > 0) {
          const existing = decryptCredentials(accRes.rows[0].credentials);
          testCreds = mergeCredentials(existing, credentials);
        }
      }
      const result = await testGatewayAccount(normalizedCode, testCreds, environment);
      return NextResponse.json(result);
    }

    await client.query("BEGIN");

    if (action === "SET_WEBSITE_CURRENCY") {
      const { currencyCode, symbol = "৳", exchangeRate = 1.0 } = body;
      const cleanCode = String(currencyCode || "BDT").toUpperCase();
      await client.query(`UPDATE websites SET currency = $1 WHERE id = $2`, [cleanCode, website.id]);
      await client.query(`UPDATE website_currencies SET is_base_currency = FALSE WHERE website_id = $1`, [website.id]);
      await client.query(
        `INSERT INTO website_currencies (website_id, code, name, symbol, exchange_rate, is_base_currency, is_active)
         VALUES ($1, $2, $2, $3, $4, TRUE, TRUE)
         ON CONFLICT (website_id, code)
         DO UPDATE SET is_base_currency = TRUE, is_active = TRUE, exchange_rate = EXCLUDED.exchange_rate`,
        [website.id, cleanCode, symbol, exchangeRate]
      );
      await client.query("COMMIT");
      await invalidateWebsiteCache(website.id).catch(() => {});
      return NextResponse.json({ success: true, baseCurrency: cleanCode });
    }

    if (action === "ADD_MERCHANT_ACCOUNT" || action === "SAVE_MERCHANT_ACCOUNT") {
      const {
        gatewayCode,
        accountName,
        accountNumber = "",
        accountType = "merchant_payout",
        environment = "sandbox",
        currency = website.currency || "BDT",
        credentials = {},
        payoutDetails = {},
        purposes = [],
        isDefault = false,
        notes = "",
      } = body;

      const normalizedCode = normalizeGatewayCode(gatewayCode);
      if (!VALID_GATEWAYS.includes(normalizedCode)) {
        throw new Error(`Unsupported gateway code: ${gatewayCode}`);
      }
      if (!accountName || !accountName.trim()) {
        throw new Error("Account name is required.");
      }

      const cleanAccountCurrency = String(currency || website.currency || "BDT").toUpperCase().trim();
      const gwMetaRes = await client.query(
        `SELECT name, supported_currencies, credential_schema FROM website_payment_gateways WHERE code = $1 LIMIT 1`,
        [normalizedCode]
      );
      if (gwMetaRes.rows.length > 0) {
        const gwMeta = gwMetaRes.rows[0];
        const supported = Array.isArray(gwMeta.supported_currencies) ? gwMeta.supported_currencies : ["BDT"];
        if (!supported.includes(cleanAccountCurrency)) {
          throw new Error(
            `${gwMeta.name} does not support ${cleanAccountCurrency}. Supported currencies: ${supported.join(", ")}.`
          );
        }
      }

      if (isDefault) {
        await client.query(`UPDATE website_payment_gateway_accounts SET is_default = FALSE WHERE website_id = $1`, [website.id]);
      }

      const adminId = auth.role === "admin"
        ? (auth.adminSession?.admin_id || auth.adminSession?.id || auth.user?.id || null)
        : null;
      const encryptedCreds = encryptCredentials(credentials);
      const accInsert = await client.query(
        `INSERT INTO website_payment_gateway_accounts (
           website_id, gateway_code, account_name, account_number, account_type,
           environment, currency, payout_details, credentials, is_active, is_default, is_verified, notes, created_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10, TRUE, $11, $12)
         RETURNING *`,
        [
          website.id,
          normalizedCode,
          accountName.trim(),
          accountNumber ? accountNumber.trim() : null,
          normalizedCode === "cash_counter" ? "cash_counter" : accountType,
          normalizedCode === "cash_counter" ? "live" : (environment === "live" ? "live" : "sandbox"),
          cleanAccountCurrency,
          JSON.stringify(payoutDetails),
          JSON.stringify(encryptedCreds),
          Boolean(isDefault),
          notes || null,
          adminId,
        ]
      );

      const newAccount = accInsert.rows[0];
      if (Array.isArray(purposes) && purposes.length > 0) {
        for (const purpose of purposes) {
          if (!purpose) continue;
          await upsertAccountPurposeRoute(client, {
            websiteId: website.id,
            purpose: String(purpose),
            gatewayAccountId: Number(newAccount.id),
            isPrimary: Boolean(isDefault),
          });
        }
      }

      await client.query("COMMIT");
      return NextResponse.json({
        success: true,
        account: {
          ...newAccount,
          credentials: maskCredentials(credentials, gwMetaRes.rows[0]?.credential_schema || []),
          purposes: Array.isArray(purposes) ? purposes : [],
        },
      });
    }

    if (action === "UPDATE_MERCHANT_ACCOUNT") {
      const {
        accountId,
        gatewayCode,
        accountName,
        accountNumber,
        accountType,
        environment,
        currency,
        credentials = {},
        payoutDetails,
        purposes,
        isActive,
        isDefault,
        notes,
      } = body;

      if (!accountId) throw new Error("Account ID is required for update.");

      const existingRes = await client.query(
        `SELECT * FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2`,
        [accountId, website.id]
      );
      if (existingRes.rows.length === 0) throw new Error("Gateway account not found.");

      const existing = existingRes.rows[0];
      const mergedPlainCreds = mergeCredentials(decryptCredentials(existing.credentials), credentials);
      const encryptedCreds = encryptCredentials(mergedPlainCreds);

      if (isDefault) {
        await client.query(`UPDATE website_payment_gateway_accounts SET is_default = FALSE WHERE website_id = $1`, [website.id]);
      }

      const normalizedCode = gatewayCode ? normalizeGatewayCode(gatewayCode) : existing.gateway_code;
      if (!VALID_GATEWAYS.includes(normalizedCode)) {
        throw new Error(`Unsupported gateway code: ${gatewayCode}`);
      }
      const nextCurrency = currency ? String(currency).toUpperCase().trim() : existing.currency;
      const gwMetaRes = await client.query(
        `SELECT name, supported_currencies, credential_schema FROM website_payment_gateways WHERE code = $1 LIMIT 1`,
        [normalizedCode]
      );
      if (gwMetaRes.rows.length > 0 && currency) {
        const gwMeta = gwMetaRes.rows[0];
        const supported = Array.isArray(gwMeta.supported_currencies) ? gwMeta.supported_currencies : ["BDT"];
        if (!supported.includes(nextCurrency)) {
          throw new Error(
            `${gwMeta.name} does not support ${nextCurrency}. Supported currencies: ${supported.join(", ")}.`
          );
        }
      }

      const nextIsDefault = isDefault !== undefined ? Boolean(isDefault) : Boolean(existing.is_default);
      const updateRes = await client.query(
        `UPDATE website_payment_gateway_accounts
         SET gateway_code = $1,
             account_name = $2,
             account_number = $3,
             account_type = $4,
             environment = $5,
             currency = $6,
             credentials = $7,
             payout_details = $8,
             is_active = $9,
             is_default = $10,
             notes = $11,
             updated_at = NOW()
         WHERE id = $12 AND website_id = $13
         RETURNING *`,
        [
          normalizedCode,
          accountName ? accountName.trim() : existing.account_name,
          accountNumber !== undefined ? (accountNumber ? accountNumber.trim() : null) : existing.account_number,
          accountType !== undefined ? accountType : existing.account_type,
          environment ? (environment === "live" ? "live" : "sandbox") : existing.environment,
          nextCurrency,
          JSON.stringify(encryptedCreds),
          payoutDetails !== undefined ? JSON.stringify(payoutDetails) : JSON.stringify(existing.payout_details || {}),
          isActive !== undefined ? Boolean(isActive) : existing.is_active,
          nextIsDefault,
          notes !== undefined ? notes : existing.notes,
          accountId,
          website.id,
        ]
      );

      if (Array.isArray(purposes)) {
        const cleanPurposes = purposes.map((p: any) => String(p).trim()).filter(Boolean);
        await client.query(
          `DELETE FROM website_payment_purpose_assignments
           WHERE website_id = $1 AND gateway_account_id = $2 AND hostel_id IS NULL`,
          [website.id, Number(accountId)]
        );
        for (const p of cleanPurposes) {
          await upsertAccountPurposeRoute(client, {
            websiteId: website.id,
            purpose: p,
            gatewayAccountId: Number(accountId),
            isPrimary: nextIsDefault,
          });
        }
      }

      await client.query("COMMIT");
      return NextResponse.json({
        success: true,
        account: {
          ...updateRes.rows[0],
          credentials: maskCredentials(mergedPlainCreds, gwMetaRes.rows[0]?.credential_schema || []),
          purposes: Array.isArray(purposes) ? purposes : undefined,
        },
      });
    }

    if (action === "DELETE_MERCHANT_ACCOUNT") {
      const { accountId } = body;
      if (!accountId) throw new Error("Account ID is required.");

      const txCheck = await client.query(
        `SELECT id FROM website_payment_transactions WHERE gateway_account_id = $1 AND website_id = $2 AND status IN ('initiated', 'pending') LIMIT 1`,
        [accountId, website.id]
      );
      if (txCheck.rows.length > 0) {
        throw new Error("Cannot delete account with pending transactions. Deactivate it instead.");
      }

      await client.query(
        `DELETE FROM website_payment_purpose_assignments WHERE gateway_account_id = $1 AND website_id = $2`,
        [accountId, website.id]
      );
      await client.query(
        `UPDATE website_payment_purpose_assignments SET fallback_gateway_account_id = NULL WHERE fallback_gateway_account_id = $1 AND website_id = $2`,
        [accountId, website.id]
      );
      await client.query(`DELETE FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2`, [accountId, website.id]);
      await client.query("COMMIT");
      return NextResponse.json({ success: true, deletedAccountId: accountId });
    }

    if (action === "ADD_PURPOSE_ASSIGNMENT") {
      const {
        purpose,
        gatewayAccountId,
        fallbackGatewayAccountId = null,
        hostelId = null,
        departmentId = null,
        classId = null,
        sessionId = null,
        semesterId = null,
        sectionId = null,
        fundId = null,
        title = null,
        description = null,
        isPrimary = false,
        priority = 0,
        allowStudentPortal = true,
        allowPublicCheckout = true,
      } = body;

      if (!purpose || !gatewayAccountId) {
        throw new Error("Both purpose and gatewayAccountId are required.");
      }

      const accCheck = await client.query(
        `SELECT id FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [Number(gatewayAccountId), website.id]
      );
      if (accCheck.rows.length === 0) {
        throw new Error("Selected payment gateway account does not belong to this institution.");
      }
      if (fallbackGatewayAccountId) {
        const fbCheck = await client.query(
          `SELECT id FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [Number(fallbackGatewayAccountId), website.id]
        );
        if (fbCheck.rows.length === 0) {
          throw new Error("Fallback payment gateway account does not belong to this institution.");
        }
      }
      if (hostelId) {
        const hostelCheck = await client.query(
          `SELECT id FROM website_hostels WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [Number(hostelId), website.id]
        );
        if (hostelCheck.rows.length === 0) {
          throw new Error("Selected hostel does not belong to this institution.");
        }
      }

      const row = await upsertAccountPurposeRoute(client, {
        websiteId: website.id,
        purpose: String(purpose),
        gatewayAccountId: Number(gatewayAccountId),
        fallbackGatewayAccountId: fallbackGatewayAccountId ? Number(fallbackGatewayAccountId) : null,
        hostelId: hostelId ? Number(hostelId) : null,
        departmentId: departmentId ? Number(departmentId) : null,
        classId: classId ? Number(classId) : null,
        sessionId: sessionId ? Number(sessionId) : null,
        semesterId: semesterId ? Number(semesterId) : null,
        sectionId: sectionId ? Number(sectionId) : null,
        fundId: fundId ? Number(fundId) : null,
        title,
        description,
        isActive: true,
        isPrimary: Boolean(isPrimary),
        priority: Number(priority) || 0,
        allowStudentPortal,
        allowPublicCheckout,
      });

      await client.query("COMMIT");
      return NextResponse.json({ success: true, assignment: row.rows[0] });
    }

    if (action === "REMOVE_PURPOSE_ASSIGNMENT") {
      const { assignmentId = null, purpose = null, gatewayAccountId = null, hostelId = null } = body;
      if (assignmentId) {
        await client.query(
          `DELETE FROM website_payment_purpose_assignments WHERE id = $1 AND website_id = $2`,
          [Number(assignmentId), website.id]
        );
      } else if (purpose && gatewayAccountId) {
        await client.query(
          `DELETE FROM website_payment_purpose_assignments
           WHERE website_id = $1 AND purpose = $2 AND gateway_account_id = $3 AND COALESCE(hostel_id, 0) = COALESCE($4::bigint, 0)`,
          [website.id, String(purpose), Number(gatewayAccountId), hostelId ? Number(hostelId) : null]
        );
      } else {
        throw new Error("assignmentId or (purpose + gatewayAccountId) is required.");
      }

      await client.query("COMMIT");
      return NextResponse.json({ success: true });
    }

    if (action === "SET_PRIMARY_ROUTE") {
      const { assignmentId } = body;
      if (!assignmentId) throw new Error("assignmentId is required.");

      const targetRes = await client.query(
        `SELECT id, purpose, hostel_id, department_id, class_id, session_id, semester_id, section_id
         FROM website_payment_purpose_assignments WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [Number(assignmentId), website.id]
      );
      if (targetRes.rows.length === 0) throw new Error("Assignment not found.");

      const target = targetRes.rows[0];
      await client.query(
        `UPDATE website_payment_purpose_assignments
         SET is_primary = FALSE, updated_at = NOW()
         WHERE website_id = $1 AND purpose = $2
           AND COALESCE(hostel_id, 0) = COALESCE($3::bigint, 0)
           AND COALESCE(department_id, 0) = COALESCE($4::bigint, 0)
           AND COALESCE(class_id, 0) = COALESCE($5::bigint, 0)
           AND COALESCE(session_id, 0) = COALESCE($6::bigint, 0)
           AND COALESCE(semester_id, 0) = COALESCE($7::bigint, 0)
           AND COALESCE(section_id, 0) = COALESCE($8::bigint, 0)`,
        [
          website.id,
          target.purpose,
          target.hostel_id,
          target.department_id,
          target.class_id,
          target.session_id,
          target.semester_id,
          target.section_id,
        ]
      );
      await client.query(
        `UPDATE website_payment_purpose_assignments
         SET is_primary = TRUE, is_active = TRUE, updated_at = NOW()
         WHERE id = $1 AND website_id = $2`,
        [Number(assignmentId), website.id]
      );

      await client.query("COMMIT");
      return NextResponse.json({ success: true });
    }

    if (action === "ASSIGN_PURPOSES") {
      const { assignments = [] } = body;
      for (const item of assignments) {
        const hostelId = item.hostelId || item.hostel_id ? Number(item.hostelId || item.hostel_id) : null;
        const departmentId = item.departmentId || item.department_id ? Number(item.departmentId || item.department_id) : null;
        const classId = item.classId || item.class_id ? Number(item.classId || item.class_id) : null;
        const sessionId = item.sessionId || item.session_id ? Number(item.sessionId || item.session_id) : null;
        const semesterId = item.semesterId || item.semester_id ? Number(item.semesterId || item.semester_id) : null;
        const sectionId = item.sectionId || item.section_id ? Number(item.sectionId || item.section_id) : null;
        const fundId = item.fundId || item.fund_id ? Number(item.fundId || item.fund_id) : null;
        const accountIds: number[] = Array.isArray(item.gatewayAccountIds)
          ? item.gatewayAccountIds.map(Number).filter(Boolean)
          : item.gatewayAccountId || item.gateway_account_id
            ? [Number(item.gatewayAccountId || item.gateway_account_id)]
            : [];

        const fallbackAccId =
          item.fallbackGatewayAccountId || item.fallback_gateway_account_id
            ? Number(item.fallbackGatewayAccountId || item.fallback_gateway_account_id)
            : null;

        if (accountIds.length === 0) {
          await client.query(
            `DELETE FROM website_payment_purpose_assignments
             WHERE website_id = $1 AND purpose = $2
               AND COALESCE(hostel_id, 0) = COALESCE($3::bigint, 0)
               AND COALESCE(department_id, 0) = COALESCE($4::bigint, 0)
               AND COALESCE(class_id, 0) = COALESCE($5::bigint, 0)
               AND COALESCE(session_id, 0) = COALESCE($6::bigint, 0)
               AND COALESCE(semester_id, 0) = COALESCE($7::bigint, 0)
               AND COALESCE(section_id, 0) = COALESCE($8::bigint, 0)`,
            [website.id, item.purpose, hostelId, departmentId, classId, sessionId, semesterId, sectionId]
          );
          continue;
        }

        if (Array.isArray(item.gatewayAccountIds)) {
          await client.query(
            `DELETE FROM website_payment_purpose_assignments
             WHERE website_id = $1 AND purpose = $2
               AND COALESCE(hostel_id, 0) = COALESCE($3::bigint, 0)
               AND COALESCE(department_id, 0) = COALESCE($4::bigint, 0)
               AND COALESCE(class_id, 0) = COALESCE($5::bigint, 0)
               AND COALESCE(session_id, 0) = COALESCE($6::bigint, 0)
               AND COALESCE(semester_id, 0) = COALESCE($7::bigint, 0)
               AND COALESCE(section_id, 0) = COALESCE($8::bigint, 0)`,
            [website.id, item.purpose, hostelId, departmentId, classId, sessionId, semesterId, sectionId]
          );
        }

        for (let idx = 0; idx < accountIds.length; idx++) {
          await upsertAccountPurposeRoute(client, {
            websiteId: website.id,
            purpose: String(item.purpose),
            hostelId,
            departmentId,
            classId,
            sessionId,
            semesterId,
            sectionId,
            fundId,
            title: item.title || `${item.purpose} Route`,
            description: item.description || null,
            gatewayAccountId: accountIds[idx],
            fallbackGatewayAccountId: fallbackAccId,
            isActive: item.is_active !== undefined ? Boolean(item.is_active) : true,
            isPrimary: item.is_primary !== undefined ? Boolean(item.is_primary) : idx === 0,
            priority: idx,
            allowStudentPortal: item.allow_student_portal !== undefined ? Boolean(item.allow_student_portal) : true,
            allowPublicCheckout: item.allow_public_checkout !== undefined ? Boolean(item.allow_public_checkout) : true,
          });
        }
      }
      await client.query("COMMIT");
      return NextResponse.json({ success: true });
    }

    throw new Error("Unsupported action.");
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}
