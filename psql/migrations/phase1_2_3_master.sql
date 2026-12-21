-- ============================================================================
-- CRICEN MASTER MIGRATION SQL (PHASE 1 & PHASE 2)
-- Safe, idempotent migration for PostgreSQL databases.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PHASE 1: PACKAGE SNAPSHOTS, MULTI-CURRENCY ADD-ONS & FLEXIBLE PURCHASES
-- ============================================================================

ALTER TABLE IF EXISTS currencies
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS addon_packages (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    addon_type VARCHAR(30) NOT NULL CHECK (addon_type IN ('sms', 'mail', 'storage_mb', 'students')),
    quantity INT NOT NULL CHECK (quantity > 0),
    bdt_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (bdt_price >= 0.00),
    usd_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (usd_price >= 0.00),
    eur_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (eur_price >= 0.00),
    gbp_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (gbp_price >= 0.00),
    aud_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (aud_price >= 0.00),
    cad_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cad_price >= 0.00),
    validity_days INT DEFAULT 30 CHECK (validity_days IS NULL OR validity_days > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE IF EXISTS addon_packages
  ADD COLUMN IF NOT EXISTS eur_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS gbp_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS aud_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS cad_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00;

CREATE INDEX IF NOT EXISTS idx_addon_packages_type_active ON addon_packages(addon_type, is_active);

ALTER TABLE IF EXISTS purchases
  ADD COLUMN IF NOT EXISTS purchase_type VARCHAR(30) NOT NULL DEFAULT 'package';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'purchases' AND column_name = 'package_id' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE purchases ALTER COLUMN package_id DROP NOT NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS purchase_items (
    id BIGSERIAL PRIMARY KEY,
    purchase_id BIGINT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('package', 'addon')),
    package_id BIGINT REFERENCES packages(id) ON DELETE SET NULL,
    addon_package_id BIGINT REFERENCES addon_packages(id) ON DELETE SET NULL,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0.00),
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0.00),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON purchase_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_pkg ON purchase_items(package_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_addon ON purchase_items(addon_package_id);

ALTER TABLE IF EXISTS subscriptions
  ADD COLUMN IF NOT EXISTS package_name_snapshot VARCHAR(100),
  ADD COLUMN IF NOT EXISTS price_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  ADD COLUMN IF NOT EXISTS limits_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS website_credit_ledger (
    id BIGSERIAL PRIMARY KEY,
    website_id BIGINT NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
    metric VARCHAR(20) NOT NULL CHECK (metric IN ('sms', 'mail')),
    delta INT NOT NULL,
    reason VARCHAR(40) NOT NULL CHECK (reason IN ('addon_purchase', 'sms_sent', 'mail_sent', 'refund', 'manual_adjustment', 'expired')),
    purchase_id BIGINT REFERENCES purchases(id) ON DELETE SET NULL,
    payment_id BIGINT REFERENCES payments(id) ON DELETE SET NULL,
    reference_id VARCHAR(150),
    expires_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_website_credit_ledger_lookup ON website_credit_ledger(website_id, metric, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_website_credit_ledger_purchase ON website_credit_ledger(purchase_id);

ALTER TABLE IF EXISTS website_usage_quotas
  ADD COLUMN IF NOT EXISTS addon_sms_balance INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS addon_mail_balance INT NOT NULL DEFAULT 0;

-- ============================================================================
-- PHASE 2: TENANT STAFF -> ADMIN REFACTOR
-- ============================================================================

-- 2.1 Rename tables idempotently
DO $$
DECLARE
  pair TEXT[];
  table_pairs TEXT[][] := ARRAY[
    ARRAY['website_staff_pay_scale', 'website_admin_pay_scale'],
    ARRAY['website_staffs', 'website_admins'],
    ARRAY['website_staff_experiences', 'website_admin_experiences'],
    ARRAY['website_staff_login_activities', 'website_admin_login_activities'],
    ARRAY['website_staff_salaries', 'website_admin_salaries'],
    ARRAY['website_staff_salary_payments', 'website_admin_salary_payments'],
    ARRAY['website_staff_attendance', 'website_admin_attendance'],
    ARRAY['website_staff_leaves', 'website_admin_leaves'],
    ARRAY['staff_sessions', 'admin_sessions'],
    ARRAY['staff_notifications', 'admin_notifications']
  ];
BEGIN
  FOREACH pair SLICE 1 IN ARRAY table_pairs LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = pair[1])
       AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = pair[2])
    THEN
      EXECUTE format('ALTER TABLE %I RENAME TO %I', pair[1], pair[2]);
    END IF;
  END LOOP;
END $$;

-- 2.2 Rename columns across all tables idempotently
DO $$
DECLARE
  col_rec RECORD;
  new_col TEXT;
BEGIN
  FOR col_rec IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name IN (
        'staff_id',
        'created_by_staff_id',
        'issued_by_staff_id',
        'selected_by_staff_id',
        'published_by_staff_id',
        'assigned_by_staff_id',
        'recorded_by_staff_id',
        'allocated_by_staff_id',
        'vacated_by_staff_id',
        'reviewed_by_staff_id',
        'verified_by_staff_id',
        'staff_salary_id',
        'staff_name',
        'max_staff',
        'is_available_staff_panel'
      )
  LOOP
    new_col := CASE col_rec.column_name
      WHEN 'staff_id' THEN 'admin_id'
      WHEN 'created_by_staff_id' THEN 'created_by_admin_id'
      WHEN 'issued_by_staff_id' THEN 'issued_by_admin_id'
      WHEN 'selected_by_staff_id' THEN 'selected_by_admin_id'
      WHEN 'published_by_staff_id' THEN 'published_by_admin_id'
      WHEN 'assigned_by_staff_id' THEN 'assigned_by_admin_id'
      WHEN 'recorded_by_staff_id' THEN 'recorded_by_admin_id'
      WHEN 'allocated_by_staff_id' THEN 'allocated_by_admin_id'
      WHEN 'vacated_by_staff_id' THEN 'vacated_by_admin_id'
      WHEN 'reviewed_by_staff_id' THEN 'reviewed_by_admin_id'
      WHEN 'verified_by_staff_id' THEN 'verified_by_admin_id'
      WHEN 'staff_salary_id' THEN 'admin_salary_id'
      WHEN 'staff_name' THEN 'admin_name'
      WHEN 'max_staff' THEN 'max_admins'
      WHEN 'is_available_staff_panel' THEN 'is_available_admin_panel'
      ELSE NULL
    END;
    IF new_col IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = col_rec.table_name AND column_name = new_col
    ) THEN
      EXECUTE format('ALTER TABLE %I RENAME COLUMN %I TO %I', col_rec.table_name, col_rec.column_name, new_col);
    END IF;
  END LOOP;
END $$;

-- 2.3 Safely drop old 'staff' CHECK constraints, migrate existing row values -> 'admin', and re-add CHECK constraints
DO $$
DECLARE
  con_rec RECORD;
BEGIN
  FOR con_rec IN
    SELECT conrelid::regclass::text AS tbl, conname
    FROM pg_constraint
    WHERE contype = 'c'
      AND conrelid::regclass::text IN (
        'website_book_teacher_issues',
        'website_book_teacher_returns',
        'website_book_student_issues',
        'website_book_student_returns',
        'website_activity_logs',
        'website_withdraw_requests',
        'website_club_chat_messages',
        'website_course_chat_messages',
        'website_meta_messages'
      )
      AND pg_get_constraintdef(oid) ILIKE '%staff%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', con_rec.tbl, con_rec.conname);
  END LOOP;
END $$;

UPDATE website_book_teacher_issues SET issued_by_type = 'admin' WHERE issued_by_type = 'staff';
UPDATE website_book_teacher_returns SET received_by_type = 'admin' WHERE received_by_type = 'staff';
UPDATE website_book_student_issues SET issued_by_type = 'admin' WHERE issued_by_type = 'staff';
UPDATE website_book_student_returns SET received_by_type = 'admin' WHERE received_by_type = 'staff';
UPDATE website_activity_logs SET actor_type = 'admin' WHERE actor_type = 'staff';
UPDATE website_withdraw_requests SET requested_by_type = 'admin' WHERE requested_by_type = 'staff';
UPDATE website_club_chat_messages SET sender_type = 'admin' WHERE sender_type = 'staff';
UPDATE website_course_chat_messages SET sender_type = 'admin' WHERE sender_type = 'staff';
UPDATE website_meta_messages SET sender_type = CASE WHEN sender_type = 'STAFF' THEN 'ADMIN' ELSE 'admin' END WHERE sender_type IN ('STAFF', 'staff');
UPDATE website_events SET created_by_type = 'admin' WHERE created_by_type = 'staff';

DO $$
BEGIN
  ALTER TABLE IF EXISTS website_book_teacher_issues ADD CONSTRAINT website_book_teacher_issues_issued_by_type_check CHECK (issued_by_type IN ('admin', 'officer', 'developer'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_book_teacher_returns ADD CONSTRAINT website_book_teacher_returns_received_by_type_check CHECK (received_by_type IN ('admin', 'officer', 'developer'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_book_student_issues ADD CONSTRAINT website_book_student_issues_issued_by_type_check CHECK (issued_by_type IN ('admin', 'officer', 'developer'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_book_student_returns ADD CONSTRAINT website_book_student_returns_received_by_type_check CHECK (received_by_type IN ('admin', 'officer', 'developer'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_activity_logs ADD CONSTRAINT website_activity_logs_actor_type_check CHECK (actor_type IN ('admin', 'teacher', 'officer', 'student', 'developer', 'creator', 'system'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_withdraw_requests ADD CONSTRAINT website_withdraw_requests_requested_by_type_check CHECK (requested_by_type IN ('creator', 'admin', 'officer'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_club_chat_messages ADD CONSTRAINT website_club_chat_messages_sender_type_check CHECK (sender_type IN ('teacher', 'student', 'admin'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_course_chat_messages ADD CONSTRAINT website_course_chat_messages_sender_type_check CHECK (sender_type IN ('teacher', 'student', 'learner', 'admin'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE IF EXISTS website_meta_messages ADD CONSTRAINT website_meta_messages_sender_type_check CHECK (sender_type IN ('CUSTOMER', 'ADMIN', 'SYSTEM', 'customer', 'admin', 'system'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Update control module paths & categories
UPDATE website_control_modules
SET path = REPLACE(path, '/staff-panel', '/admin-panel'),
    category = REPLACE(category, 'Staff', 'Admin'),
    updated_at = CURRENT_TIMESTAMP
WHERE path LIKE '/staff-panel%' OR category LIKE '%Staff%';

-- Backfill subscriptions snapshot fields for existing rows
UPDATE subscriptions s
SET package_name_snapshot = COALESCE(NULLIF(s.package_name_snapshot, ''), p.name),
    limits_snapshot = CASE
      WHEN s.limits_snapshot IS NULL OR s.limits_snapshot = '{}'::jsonb THEN jsonb_build_object(
        'max_students', COALESCE(p.max_students, 500),
        'max_teachers', COALESCE(p.max_teachers, 30),
        'max_admins', COALESCE(p.max_admins, 20),
        'max_officers', COALESCE(p.max_officers, 10),
        'max_storage_mb', COALESCE(p.max_storage_mb, 5120),
        'monthly_sms_limit', COALESCE(p.monthly_sms_limit, 200),
        'monthly_mail_limit', COALESCE(p.monthly_mail_limit, 1000),
        'max_courses', COALESCE(p.max_courses, 0),
        'is_sms_allowed', COALESCE(p.is_sms_allowed, TRUE),
        'is_course_allowed', COALESCE(p.is_course_allowed, FALSE),
        'is_available_custom_domain', COALESCE(p.is_available_custom_domain, FALSE)
      )
      ELSE s.limits_snapshot
    END
FROM packages p
WHERE s.package_id = p.id;

-- ============================================================================
-- PHASE 3: STRICT PRIMARY-DIMENSION ACADEMIC HEAD SCOPING
-- ============================================================================

DO $$
DECLARE
  rec RECORD;
  pcol TEXT;
BEGIN
  FOR rec IN
    SELECT ah.id, ah.website_id, COALESCE(ac.primary_col, 'class') AS primary_col
    FROM website_academic_head ah
    LEFT JOIN website_academic_configs ac ON ac.website_id = ah.website_id
  LOOP
    pcol := rec.primary_col;
    UPDATE website_academic_head
    SET department_id = CASE WHEN pcol = 'department' THEN department_id ELSE NULL END,
        session_id = CASE WHEN pcol = 'session' THEN session_id ELSE NULL END,
        class_id = CASE WHEN pcol = 'class' THEN class_id ELSE NULL END,
        section_id = CASE WHEN pcol = 'section' THEN section_id ELSE NULL END,
        semester_id = CASE WHEN pcol = 'semester' THEN semester_id ELSE NULL END
    WHERE id = rec.id;
  END LOOP;

  DELETE FROM website_academic_head
  WHERE department_id IS NULL
    AND session_id IS NULL
    AND class_id IS NULL
    AND section_id IS NULL
    AND semester_id IS NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_website_academic_head_single_scope'
  ) THEN
    ALTER TABLE website_academic_head
      ADD CONSTRAINT chk_website_academic_head_single_scope CHECK (
        (CASE WHEN department_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN session_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN class_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN section_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN semester_id IS NOT NULL THEN 1 ELSE 0 END) = 1
      );
  END IF;
END $$;

COMMIT;
