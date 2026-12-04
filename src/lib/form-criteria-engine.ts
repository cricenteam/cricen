import { query } from './db';

const COMPARATORS: Record<string, (a: any, b: any) => boolean> = {
  eq: (a: any, b: any) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase(),
  neq: (a: any, b: any) => String(a ?? '').trim().toLowerCase() !== String(b ?? '').trim().toLowerCase(),
  gte: (a: any, b: any) => Number(a) >= Number(b),
  lte: (a: any, b: any) => Number(a) <= Number(b),
  gt: (a: any, b: any) => Number(a) > Number(b),
  lt: (a: any, b: any) => Number(a) < Number(b),
  between: (a: any, b: any) => Array.isArray(b) && Number(a) >= Number(b[0]) && Number(a) <= Number(b[1]),
  in: (a: any, b: any) =>
    Array.isArray(b) &&
    b.map((x) => String(x).trim().toLowerCase()).includes(String(a ?? '').trim().toLowerCase()),
  not_in: (a: any, b: any) =>
    Array.isArray(b) &&
    !b.map((x) => String(x).trim().toLowerCase()).includes(String(a ?? '').trim().toLowerCase()),
};

export function evaluateCriteriaAST(node: any, contextData: any): { passed: boolean; errors: string[] } {
  if (!node || typeof node !== 'object') return { passed: true, errors: [] };

  if (Array.isArray(node.all)) {
    const errors: string[] = [];
    for (const child of node.all) {
      const res = evaluateCriteriaAST(child, contextData);
      if (!res.passed) {
        errors.push(...(res.errors.length ? res.errors : [node.msg || 'Eligibility criteria not met.']));
      }
    }
    return { passed: errors.length === 0, errors };
  }

  if (Array.isArray(node.any)) {
    if (node.any.length === 0) return { passed: true, errors: [] };
    const anyPassed = node.any.some((child: any) => evaluateCriteriaAST(child, contextData).passed);
    return {
      passed: anyPassed,
      errors: anyPassed ? [] : [node.msg || 'You do not meet any of the qualifying eligibility conditions.'],
    };
  }

  if (node.field && node.op) {
    const [scope, key] = node.field.includes('.') ? node.field.split('.') : ['info', node.field];
    const actualValue =
      contextData[scope]?.[key] !== undefined
        ? contextData[scope]?.[key]
        : (contextData.core?.[key] !== undefined ? contextData.core[key] : contextData.info?.[key]);
    const comparator = COMPARATORS[node.op];

    if (!comparator) return { passed: false, errors: [`Invalid operator: ${node.op}`] };
    if (actualValue === undefined || actualValue === null || actualValue === '') {
      return { passed: false, errors: [node.msg || `Missing required eligibility field: ${key}`] };
    }

    const passed = comparator(actualValue, node.value);
    return { passed, errors: passed ? [] : [node.msg || `Requirement failed for ${key}`] };
  }

  return { passed: true, errors: [] };
}

export async function validateSubmissionPayload({
  clientOrPool = { query },
  websiteId,
  admissionId = null,
  applicantId = null,
  studentId = null,
  mode = 'admission',
  payload,
}: {
  clientOrPool?: any;
  websiteId: any;
  admissionId?: any;
  applicantId?: any;
  studentId?: any;
  mode?: string;
  payload: any;
}): Promise<{ valid: boolean; errors: string[]; activeFields?: any[] }> {
  const runner = typeof clientOrPool?.query === 'function'
    ? clientOrPool
    : (typeof clientOrPool === 'function' ? { query: clientOrPool } : { query });
  const errors: string[] = [];

  let circular: any = null;
  if (admissionId) {
    const metaRes = await runner.query(
      `SELECT id, status, start_date, end_date, capacity, criteria_rules, form_schema_snapshot
       FROM website_admissions
       WHERE id = $1 AND website_id = $2`,
      [admissionId, websiteId]
    );
    circular = metaRes.rows[0] || null;
  }

  if (mode === 'admission') {
    if (!circular) return { valid: false, errors: ['Admission circular not found.'] };
    if (circular.status !== 'open') return { valid: false, errors: ['This admission circular is not currently open.'] };
  }

  const activeFields =
    mode === 'admission' && Array.isArray(circular?.form_schema_snapshot) && circular.form_schema_snapshot.length > 0
      ? circular.form_schema_snapshot
      : [];

  const uniqueChecks: Array<{ key: string; value: string; label: string }> = [];

  for (const field of activeFields) {
    const bucket = payload[field.target_scope] || {};
    const rawVal = bucket[field.field_key];
    const isEmpty = rawVal === undefined || rawVal === null || String(rawVal).trim() === '';

    if (field.is_required && isEmpty) {
      errors.push(`${field.label} is required.`);
      continue;
    }
    if (isEmpty) continue;

    if (field.field_type === 'number' && Number.isNaN(Number(rawVal))) {
      errors.push(`${field.label} must be a valid number.`);
    }

    if (field.field_type === 'select' && Array.isArray(field.options) && field.options.length > 0) {
      const allowed = field.options.map((o: any) => (typeof o === 'object' && o !== null ? String(o.value ?? o.label) : String(o)));
      if (!allowed.includes(String(rawVal))) {
        errors.push(`${field.label} has an invalid option selected.`);
      }
    }

    if (field.validation_regex) {
      try {
        const re = new RegExp(field.validation_regex);
        if (!re.test(String(rawVal))) {
          errors.push(`${field.label} format is invalid.`);
        }
      } catch (_) {}
    }

    if (field.is_unique && field.target_scope === 'info') {
      uniqueChecks.push({ key: field.field_key, value: String(rawVal).trim(), label: field.label });
    }
  }

  if (mode === 'admission' && circular?.criteria_rules) {
    const { age, rules } = circular.criteria_rules;
    const contextData: any = {
      core: { ...(payload.core || {}) },
      info: { ...(payload.info || {}) },
      guardians: { ...(payload.guardians || {}) },
      addresses: { ...(payload.addresses || {}) },
    };

    if (payload.core?.date_of_birth) {
      const dob = new Date(payload.core.date_of_birth);
      const refDate = age?.as_of_date ? new Date(age.as_of_date) : new Date();
      const ageYears = (refDate.getTime() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      contextData.core.age_years = Number(ageYears.toFixed(2));

      if (age?.enabled) {
        if (age.min_years !== null && age.min_years !== undefined && ageYears < Number(age.min_years)) {
          errors.push(`Minimum age required is ${age.min_years} years.`);
        }
        if (age.max_years !== null && age.max_years !== undefined && ageYears > Number(age.max_years)) {
          errors.push(`Maximum age allowed is ${age.max_years} years.`);
        }
      }
    } else if (age?.enabled) {
      errors.push('Date of birth is required to verify age eligibility.');
    }

    if (rules) {
      const astResult = evaluateCriteriaAST(rules, contextData);
      if (!astResult.passed) {
        errors.push(...astResult.errors);
      }
    }
  }

  if (uniqueChecks.length > 0 && errors.length === 0) {
    for (const check of uniqueChecks) {
      await runner.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text || ':' || $2::text || ':' || $3::text))`,
        [websiteId, check.key, check.value]
      );

      const dupSql =
        mode === 'admission'
          ? `SELECT 1 FROM website_admission_applicant_info
             WHERE website_id = $1 AND data ->> $2 = $3 AND ($4::bigint IS NULL OR applicant_id != $4)
             LIMIT 1`
          : `SELECT 1 FROM website_student_info
             WHERE website_id = $1 AND data ->> $2 = $3 AND ($4::bigint IS NULL OR student_id != $4)
             LIMIT 1`;

      const dupParams =
        mode === 'admission'
          ? [websiteId, check.key, check.value, applicantId]
          : [websiteId, check.key, check.value, studentId];

      const dupRes = await runner.query(dupSql, dupParams);
      if (dupRes.rowCount && dupRes.rowCount > 0) {
        errors.push(`${check.label} "${check.value}" is already registered.`);
      }
    }
  }

  return { valid: errors.length === 0, errors, activeFields };
}
