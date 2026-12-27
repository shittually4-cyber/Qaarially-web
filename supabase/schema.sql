-- ============================================================================
-- QAARI Ally Institute for Qur'an Memorization and Islamic Studies
-- Supabase / PostgreSQL Schema (Idempotent) with Row Level Security (RLS)
--
-- HOW TO RUN:
--   1. Open your Supabase Dashboard -> SQL Editor -> New Query
--   2. Paste this entire file and click Run
--   3. Configure SUPABASE_URL, SUPABASE_ANON_KEY, and (recommended for
--      protected server-side admin writes) SUPABASE_SERVICE_ROLE_KEY in
--      AI Studio Settings -> Secrets.
--
-- SECURITY MODEL:
--   - RLS is enabled on EVERY table.
--   - Anonymous (anon) access is denied by default on all private institutional
--     records (students, parents, tutors, admissions, finance, audit logs).
--   - Public anon read is granted ONLY on published CMS content and active
--     public courses.
--   - The Express backend uses the server-only SUPABASE_SERVICE_ROLE_KEY for
--     authenticated administrative and portal operations.
--   - audit_logs is strictly immutable via a PostgreSQL trigger blocking
--     UPDATE and DELETE.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Institute Settings (non-secret institutional configuration)
CREATE TABLE IF NOT EXISTS public.institute_settings (
  id text PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL DEFAULT 'System'
);

-- 2. Website CMS Content
CREATE TABLE IF NOT EXISTS public.cms_content (
  id text PRIMARY KEY,
  seeded boolean NOT NULL DEFAULT false,
  published jsonb,
  draft jsonb,
  page_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Immutable Audit Logs (append-only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  reference_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  module text NOT NULL,
  action text NOT NULL,
  affected_record text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT 'Recorded',
  details text NOT NULL DEFAULT '',
  previous_value text,
  new_value text
);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 4. Official Courses Catalogue
CREATE TABLE IF NOT EXISTS public.courses (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  requirements text NOT NULL DEFAULT '',
  availability text NOT NULL DEFAULT 'Open',
  active boolean NOT NULL DEFAULT true,
  assigned_tutor_ids text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Managed Accounts: Students, Parents/Guardians, Tutors
CREATE TABLE IF NOT EXISTS public.students (
  id text PRIMARY KEY,
  account_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  account_status text NOT NULL DEFAULT 'Invited',
  academic_status text NOT NULL DEFAULT 'Pending Placement',
  assigned_tutor_id text,
  selected_course_ids text[] NOT NULL DEFAULT '{}'::text[],
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.parents (
  id text PRIMARY KEY,
  account_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  account_status text NOT NULL DEFAULT 'Invited',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tutors (
  id text PRIMARY KEY,
  account_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  account_status text NOT NULL DEFAULT 'Invited',
  specializations text[] NOT NULL DEFAULT '{}'::text[],
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_parent_links (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_id text NOT NULL REFERENCES public.parents(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'Guardian',
  status text NOT NULL DEFAULT 'Pending',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, parent_id)
);

-- 6. Admissions Applications
CREATE TABLE IF NOT EXISTS public.admission_applications (
  id text PRIMARY KEY,
  reference_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  class_format text NOT NULL DEFAULT '',
  class_mode text NOT NULL DEFAULT '',
  selected_course_titles text[] NOT NULL DEFAULT '{}'::text[],
  linked_student_account_id text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Academic Management
CREATE TABLE IF NOT EXISTS public.academic_sessions (
  id text PRIMARY KEY,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'Planned',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.semesters (
  id text PRIMARY KEY,
  session_id text NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  enrolment_start_date date,
  enrolment_end_date date,
  course_ids text[] NOT NULL DEFAULT '{}'::text[],
  status text NOT NULL DEFAULT 'Planned',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id text PRIMARY KEY,
  reference_code text NOT NULL UNIQUE,
  name text NOT NULL,
  course_id text NOT NULL REFERENCES public.courses(id),
  tutor_id text REFERENCES public.tutors(id) ON DELETE SET NULL,
  student_ids text[] NOT NULL DEFAULT '{}'::text[],
  format text NOT NULL DEFAULT 'Online',
  type text NOT NULL DEFAULT 'Individual',
  meeting_link text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  session_id text REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  semester_id text REFERENCES public.semesters(id) ON DELETE SET NULL,
  start_date date,
  end_date date,
  status text NOT NULL DEFAULT 'Scheduled',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enrolments (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id),
  tutor_id text REFERENCES public.tutors(id) ON DELETE SET NULL,
  session_id text REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  semester_id text REFERENCES public.semesters(id) ON DELETE SET NULL,
  enrolment_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'Active',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.timetable_entries (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id),
  tutor_id text REFERENCES public.tutors(id) ON DELETE SET NULL,
  student_ids text[] NOT NULL DEFAULT '{}'::text[],
  day_of_week text NOT NULL,
  specific_date date,
  start_time text NOT NULL,
  end_time text NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 60,
  format text NOT NULL DEFAULT 'Online',
  status text NOT NULL DEFAULT 'Scheduled',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id),
  student_id text NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  timetable_entry_id text REFERENCES public.timetable_entries(id) ON DELETE SET NULL,
  attendance_date date NOT NULL,
  status text NOT NULL,
  absence_reason text NOT NULL DEFAULT '',
  tutor_remarks text NOT NULL DEFAULT '',
  recorded_by text NOT NULL,
  recorded_by_role text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Financial Management (no card numbers, CVVs, or passwords stored)
CREATE TABLE IF NOT EXISTS public.finance_settings (
  id text PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fee_records (
  id text PRIMARY KEY,
  reference_code text NOT NULL UNIQUE,
  student_id text NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  currency text NOT NULL DEFAULT 'NGN',
  amount_due_minor bigint NOT NULL DEFAULT 0,
  amount_paid_minor bigint NOT NULL DEFAULT 0,
  balance_minor bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Pending',
  due_date date,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id text PRIMARY KEY,
  receipt_reference text UNIQUE,
  fee_id text REFERENCES public.fee_records(id) ON DELETE SET NULL,
  student_id text NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  currency text NOT NULL DEFAULT 'NGN',
  amount_minor bigint NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  payment_method text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Institutional Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'Announcement',
  audience_roles text[] NOT NULL DEFAULT '{}'::text[],
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- ============================================================================
ALTER TABLE public.institute_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_parent_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrolments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Public read-only policies ONLY for non-sensitive public website data
DROP POLICY IF EXISTS "Public read published CMS" ON public.cms_content;
CREATE POLICY "Public read published CMS"
  ON public.cms_content
  FOR SELECT
  TO anon, authenticated
  USING (published IS NOT NULL);

DROP POLICY IF EXISTS "Public read active courses" ON public.courses;
CREATE POLICY "Public read active courses"
  ON public.courses
  FOR SELECT
  TO anon, authenticated
  USING (active = true);

-- Seed initial official institute_settings row (idempotent)
INSERT INTO public.institute_settings (id, data, updated_by)
VALUES (
  'default',
  jsonb_build_object(
    'englishName', 'QAARI Ally Institute for Qur''an Memorization and Islamic Studies',
    'arabicName', 'معهد قاري علي لتحفيظ القرآن الكريم والدراسات الإسلامية',
    'motto', 'Unlock the Treasure of the Qur''an.',
    'email', 'qaariallyqurancenter@gmail.com',
    'phones', jsonb_build_array('+2347042721835', '+2348053220997')
  ),
  'Schema Bootstrap'
)
ON CONFLICT (id) DO NOTHING;

-- Seed 9 official institute programmes (idempotent)
INSERT INTO public.courses (id, code, title, category, active)
VALUES
  ('qiraah', 'QUR-101', 'Qira''ah (Recitation & Tajweed)', 'Qur''anic Studies', true),
  ('hifz', 'QUR-201', 'Hifz (Qur''an Memorization)', 'Qur''anic Studies', true),
  ('murajaah', 'QUR-301', 'Muraja''ah (Structured Revision)', 'Qur''anic Studies', true),
  ('tawheed', 'ISL-101', 'Tawheed (Islamic Creed)', 'Islamic Studies', true),
  ('fiqh', 'ISL-102', 'Fiqh (Islamic Jurisprudence)', 'Islamic Studies', true),
  ('tafseer', 'ISL-201', 'Tafseer (Qur''anic Exegesis)', 'Islamic Studies', true),
  ('seerah', 'ISL-103', 'Seerah (Prophetic Biography)', 'Islamic Studies', true),
  ('general-islamic', 'ISL-100', 'General Islamic Knowledge', 'Islamic Studies', true),
  ('arabic', 'LNG-101', 'Arabic Studies', 'Language Studies', true)
ON CONFLICT (id) DO NOTHING;
