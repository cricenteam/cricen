import { queryDb } from './db';

export interface EmailAvailabilityOptions {
  excludeRole?: 'student' | 'staff' | 'teacher' | 'officer' | 'applicant' | null;
  excludeId?: string | number | null;
}

export interface AvailabilityCheckResult {
  available: boolean;
  role?: string;
  conflictRole?: string;
  message?: string;
}

export async function checkInstitutionEmailAvailability(
  websiteId: string | number,
  email: string,
  options: EmailAvailabilityOptions = {}
): Promise<AvailabilityCheckResult> {
  if (!email || typeof email !== 'string') {
    return { available: false, message: 'Valid email address is required.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { available: false, message: 'Valid email address format is required.' };
  }

  const wId = parseInt(String(websiteId), 10);
  const { excludeRole = null, excludeId = null } = options;
  const exId = excludeId ? parseInt(String(excludeId), 10) : null;

  if (excludeRole !== 'student') {
    const res = await queryDb(
      `SELECT s.id, s.registration_no, i.is_active
       FROM website_student_info i
       JOIN website_students s ON s.id = i.student_id
       WHERE i.website_id = $1 AND LOWER(TRIM(i.email)) = $2 LIMIT 1`,
      [wId, cleanEmail]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'student',
        message: 'This email is already registered to an enrolled student in this institution. Existing students cannot apply for admission.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT student_id AS id FROM website_student_info
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 AND student_id != $3 LIMIT 1`,
      [wId, cleanEmail, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'student',
        message: 'This email is already registered to another student in this institution.'
      };
    }
  }

  if (excludeRole !== 'staff') {
    const res = await queryDb(
      `SELECT id, name FROM website_staffs
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
      [wId, cleanEmail]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'staff',
        message: 'This email is already registered to a staff member in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_staffs
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 AND id != $3 LIMIT 1`,
      [wId, cleanEmail, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'staff',
        message: 'This email is already registered to another staff member in this institution.'
      };
    }
  }

  if (excludeRole !== 'teacher') {
    const res = await queryDb(
      `SELECT id, name FROM website_teachers
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
      [wId, cleanEmail]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'teacher',
        message: 'This email is already registered to a faculty / teacher in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_teachers
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 AND id != $3 LIMIT 1`,
      [wId, cleanEmail, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'teacher',
        message: 'This email is already registered to another teacher in this institution.'
      };
    }
  }

  if (excludeRole !== 'officer') {
    const res = await queryDb(
      `SELECT id, name FROM website_officers
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
      [wId, cleanEmail]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'officer',
        message: 'This email is already registered to an administrative officer in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_officers
       WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 AND id != $3 LIMIT 1`,
      [wId, cleanEmail, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'officer',
        message: 'This email is already registered to another officer in this institution.'
      };
    }
  }

  if (excludeRole !== 'applicant') {
    let sql = `SELECT id, application_no, status, enrolled_student_id
               FROM website_admission_applicants
               WHERE website_id = $1 AND LOWER(TRIM(email)) = $2`;
    const params: any[] = [wId, cleanEmail];
    if (excludeRole === 'student' && exId) {
      sql += ` AND (enrolled_student_id IS NULL OR enrolled_student_id != $3)`;
      params.push(exId);
    }
    sql += ` LIMIT 1`;

    const res = await queryDb(sql, params);
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'applicant',
        message: 'This email is already registered to an admission applicant in this institution.'
      };
    }
    if (excludeRole !== 'student') {
      const accRes = await queryDb(
        `SELECT id FROM website_applicant_accounts
         WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [wId, cleanEmail]
      );
      if (accRes.rows.length > 0) {
        return {
          available: false,
          role: 'applicant',
          message: 'This email is already registered to an applicant account in this institution.'
        };
      }
    }
  }

  return { available: true };
}

export interface PhoneAvailabilityOptions {
  excludeRole?: 'student' | 'staff' | 'teacher' | 'officer' | null;
  excludeId?: string | number | null;
}

export async function checkInstitutionPhoneAvailability(
  websiteId: string | number,
  phone: string,
  options: PhoneAvailabilityOptions = {}
): Promise<AvailabilityCheckResult> {
  if (!phone || typeof phone !== 'string') {
    return { available: false, message: 'Valid phone number is required.' };
  }

  const cleanPhone = phone.trim();
  if (!cleanPhone) {
    return { available: false, message: 'Valid phone number is required.' };
  }

  const wId = parseInt(String(websiteId), 10);
  const { excludeRole = null, excludeId = null } = options;
  const exId = excludeId ? parseInt(String(excludeId), 10) : null;

  if (excludeRole !== 'staff') {
    const res = await queryDb(
      `SELECT id, name FROM website_staffs
       WHERE website_id = $1 AND (TRIM(number) = $2 OR TRIM(COALESCE(phone, '')) = $2) LIMIT 1`,
      [wId, cleanPhone]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'staff',
        message: 'This phone number is already registered to a staff member in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_staffs
       WHERE website_id = $1 AND (TRIM(number) = $2 OR TRIM(COALESCE(phone, '')) = $2) AND id != $3 LIMIT 1`,
      [wId, cleanPhone, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'staff',
        message: 'This phone number is already registered to another staff member in this institution.'
      };
    }
  }

  if (excludeRole !== 'teacher') {
    const res = await queryDb(
      `SELECT id, name FROM website_teachers
       WHERE website_id = $1 AND (TRIM(number) = $2 OR TRIM(COALESCE(phone, '')) = $2) LIMIT 1`,
      [wId, cleanPhone]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'teacher',
        message: 'This phone number is already registered to a faculty / teacher in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_teachers
       WHERE website_id = $1 AND (TRIM(number) = $2 OR TRIM(COALESCE(phone, '')) = $2) AND id != $3 LIMIT 1`,
      [wId, cleanPhone, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'teacher',
        message: 'This phone number is already registered to another teacher in this institution.'
      };
    }
  }

  if (excludeRole !== 'student') {
    const res = await queryDb(
      `SELECT s.id, s.registration_no
       FROM website_student_info i
       JOIN website_students s ON s.id = i.student_id
       WHERE i.website_id = $1 AND (TRIM(COALESCE(i.phone, '')) = $2 OR TRIM(COALESCE(i.number, '')) = $2) LIMIT 1`,
      [wId, cleanPhone]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'student',
        message: 'This phone number is already registered to a student in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT student_id AS id FROM website_student_info
       WHERE website_id = $1 AND (TRIM(COALESCE(phone, '')) = $2 OR TRIM(COALESCE(number, '')) = $2) AND student_id != $3 LIMIT 1`,
      [wId, cleanPhone, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'student',
        message: 'This phone number is already registered to another student in this institution.'
      };
    }
  }

  if (excludeRole !== 'officer') {
    const res = await queryDb(
      `SELECT id, name FROM website_officers
       WHERE website_id = $1 AND TRIM(phone) = $2 LIMIT 1`,
      [wId, cleanPhone]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'officer',
        message: 'This phone number is already registered to an administrative officer in this institution.'
      };
    }
  } else if (exId) {
    const res = await queryDb(
      `SELECT id FROM website_officers
       WHERE website_id = $1 AND TRIM(phone) = $2 AND id != $3 LIMIT 1`,
      [wId, cleanPhone, exId]
    );
    if (res.rows.length > 0) {
      return {
        available: false,
        role: 'officer',
        message: 'This phone number is already registered to another officer in this institution.'
      };
    }
  }

  return { available: true };
}
