-- ============================================================================
-- 0007_phase5_depth.sql
-- Phase 5: Teacher Workspace, HR Lifecycle, Accounts Depth, Compliance, Presets
-- ============================================================================

-- 1. Question Bank & Question Papers
CREATE TABLE IF NOT EXISTS question_bank (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL, -- mcq, short, long, fill_in, true_false, match, case_based
  options_json TEXT, -- array of options for MCQ
  correct_answer TEXT NOT NULL,
  marks REAL NOT NULL DEFAULT 1,
  difficulty TEXT NOT NULL DEFAULT 'medium', -- easy, medium, hard
  bloom_level TEXT NOT NULL DEFAULT 'understand', -- remember, understand, apply, analyze, evaluate, create
  explanation TEXT,
  created_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_question_bank_school_sub_class ON question_bank (school_id, subject_id, class_id);
CREATE INDEX IF NOT EXISTS idx_question_bank_chapter ON question_bank (school_id, chapter);

CREATE TABLE IF NOT EXISTS question_paper_blueprints (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  total_marks REAL NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 180,
  general_instructions TEXT,
  structure_json TEXT NOT NULL, -- sections, chapters, difficulty weightages
  created_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_qp_blueprints_school ON question_paper_blueprints (school_id, class_id, subject_id);

CREATE TABLE IF NOT EXISTS question_papers (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  blueprint_id TEXT NOT NULL,
  exam_schedule_id TEXT,
  paper_title TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  set_code TEXT NOT NULL DEFAULT 'Set A', -- Set A, Set B, Set C
  total_marks REAL NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 180,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, pending_approval, approved, published
  approved_by_staff_id TEXT,
  approved_at TEXT,
  release_time TEXT,
  paper_data_json TEXT NOT NULL, -- sections and selected questions
  created_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_question_papers_school ON question_papers (school_id, class_id, subject_id);

-- 2. CBT Online Tests
CREATE TABLE IF NOT EXISTS cbt_tests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_marks REAL NOT NULL,
  pass_marks REAL NOT NULL,
  start_window TEXT NOT NULL,
  end_window TEXT NOT NULL,
  shuffle_questions INTEGER NOT NULL DEFAULT 1,
  shuffle_options INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, scheduled, live, completed
  created_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cbt_tests_school ON cbt_tests (school_id, class_id, subject_id);

CREATE TABLE IF NOT EXISTS cbt_test_questions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  cbt_test_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  sequence_order INTEGER NOT NULL,
  marks REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cbt_test_q_test ON cbt_test_questions (school_id, cbt_test_id);

CREATE TABLE IF NOT EXISTS cbt_attempts (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  cbt_test_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  started_at TEXT NOT NULL,
  submitted_at TEXT,
  tab_switch_count INTEGER NOT NULL DEFAULT 0,
  score_obtained REAL,
  is_evaluated INTEGER NOT NULL DEFAULT 0,
  answers_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress' -- in_progress, submitted, evaluated
);

CREATE INDEX IF NOT EXISTS idx_cbt_attempts_test_stu ON cbt_attempts (school_id, cbt_test_id, student_id);

-- 3. Lesson Plans & Remedial Cohorts
CREATE TABLE IF NOT EXISTS lesson_plans (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  teacher_staff_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  plan_type TEXT NOT NULL DEFAULT 'daily', -- yearly, unit, daily
  chapter_title TEXT NOT NULL,
  learning_outcomes TEXT NOT NULL,
  pedagogy_methods TEXT,
  resources_needed TEXT,
  assessment_strategy TEXT,
  planned_date TEXT NOT NULL,
  completion_status TEXT NOT NULL DEFAULT 'planned', -- planned, in_progress, completed, delayed
  hod_feedback TEXT,
  reviewed_by_staff_id TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lesson_plans_school_teacher ON lesson_plans (school_id, teacher_staff_id);

CREATE TABLE IF NOT EXISTS remedial_groups (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  teacher_staff_id TEXT NOT NULL,
  score_threshold_percent REAL NOT NULL DEFAULT 40.0,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- active, completed, archived
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_remedial_groups_school ON remedial_groups (school_id, class_id, subject_id);

CREATE TABLE IF NOT EXISTS remedial_students (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  initial_score_percent REAL NOT NULL,
  current_score_percent REAL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'needs_support', -- needs_support, improving, achieved_target
  added_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_remedial_students_grp ON remedial_students (school_id, group_id);

-- 4. Staff HR Lifecycle & Compliance
CREATE TABLE IF NOT EXISTS staff_vacancies (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  job_title TEXT NOT NULL,
  department TEXT NOT NULL,
  openings_count INTEGER NOT NULL DEFAULT 1,
  experience_required_years INTEGER NOT NULL DEFAULT 0,
  qualification_required TEXT NOT NULL,
  job_description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- draft, open, interviewing, filled, closed
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_vacancies_school ON staff_vacancies (school_id, status);

CREATE TABLE IF NOT EXISTS staff_applicants (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  vacancy_id TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  resume_url TEXT,
  years_experience INTEGER NOT NULL DEFAULT 0,
  current_stage TEXT NOT NULL DEFAULT 'applied', -- applied, screening, interview_scheduled, offered, hired, rejected
  interview_date TEXT,
  interview_score REAL,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_applicants_vacancy ON staff_applicants (school_id, vacancy_id);

CREATE TABLE IF NOT EXISTS staff_compliance_checks (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  check_type TEXT NOT NULL, -- police_verification, pocso_background, medical_fitness, degree_verification
  status TEXT NOT NULL DEFAULT 'pending', -- pending, verified, flagged, expired
  verification_date TEXT,
  valid_until TEXT,
  reference_number TEXT,
  certificate_url TEXT,
  verified_by_staff_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_compliance_school_staff ON staff_compliance_checks (school_id, staff_id);

CREATE TABLE IF NOT EXISTS staff_duty_rosters (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  duty_type TEXT NOT NULL, -- morning_gate, recess_corridor, bus_incharge, exam_invigilation, night_warden
  location TEXT NOT NULL,
  duty_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned', -- assigned, completed, swapped, absent
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_duty_roster_date ON staff_duty_rosters (school_id, duty_date);

CREATE TABLE IF NOT EXISTS biometric_attendance_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  punch_type TEXT NOT NULL, -- in, out
  source TEXT NOT NULL DEFAULT 'biometric', -- biometric, rfid, mobile_geofence, manual
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_biometric_logs_staff_time ON biometric_attendance_logs (school_id, staff_id, timestamp);

CREATE TABLE IF NOT EXISTS attendance_regularisations (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  date TEXT NOT NULL,
  reason TEXT NOT NULL,
  requested_in_time TEXT,
  requested_out_time TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  approved_by_staff_id TEXT,
  remarks TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_regularisations_school_staff ON attendance_regularisations (school_id, staff_id);

-- 5. Facilities Maintenance & Room Bookings
CREATE TABLE IF NOT EXISTS facility_maintenance_tickets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  ticket_number TEXT NOT NULL,
  category TEXT NOT NULL, -- electrical, plumbing, it_hardware, civil_infrastructure, carpentry, housekeeping
  priority TEXT NOT NULL DEFAULT 'medium', -- low, medium, high, emergency
  location TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  reported_by_user_id TEXT NOT NULL,
  assigned_staff_id TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open, in_progress, resolved, closed
  photo_url TEXT,
  resolution_notes TEXT,
  sla_due_at TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_maintenance_tickets_school ON facility_maintenance_tickets (school_id, status);

CREATE TABLE IF NOT EXISTS room_lab_bookings (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  facility_name TEXT NOT NULL,
  room_number TEXT NOT NULL,
  booked_by_staff_id TEXT NOT NULL,
  booking_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed', -- confirmed, cancelled, completed
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_room_bookings_date ON room_lab_bookings (school_id, booking_date);

-- 6. Accounts Depth & Bank Reconciliation
CREATE TABLE IF NOT EXISTS bank_accounts (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'savings', -- savings, current
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_school ON bank_accounts (school_id);

CREATE TABLE IF NOT EXISTS bank_statement_transactions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  bank_account_id TEXT NOT NULL,
  transaction_date TEXT NOT NULL,
  value_date TEXT NOT NULL,
  narration TEXT NOT NULL,
  reference_utr TEXT,
  debit_paise INTEGER NOT NULL DEFAULT 0,
  credit_paise INTEGER NOT NULL DEFAULT 0,
  running_balance_paise INTEGER NOT NULL DEFAULT 0,
  reconciliation_status TEXT NOT NULL DEFAULT 'unmatched', -- unmatched, matched_receipt, matched_expense, manual_adjustment
  matched_entity_id TEXT,
  matched_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bank_statement_acc_date ON bank_statement_transactions (school_id, bank_account_id, transaction_date);

CREATE TABLE IF NOT EXISTS cheque_records (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  cheque_number TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  drawer_name TEXT NOT NULL,
  student_id TEXT,
  status TEXT NOT NULL DEFAULT 'received', -- received, deposited, cleared, bounced
  received_date TEXT NOT NULL,
  deposit_date TEXT,
  clearance_date TEXT,
  bounce_reason TEXT,
  bounce_charge_paise INTEGER DEFAULT 50000,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cheque_records_school ON cheque_records (school_id, status);

CREATE TABLE IF NOT EXISTS fee_refunds (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  refund_type TEXT NOT NULL, -- caution_deposit, excess_fee, tc_cancellation
  amount_paise INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested', -- requested, approved, processed, rejected
  requested_by_user_id TEXT NOT NULL,
  approved_by_staff_id TEXT,
  approved_at TEXT,
  payment_mode TEXT,
  payment_reference TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fee_refunds_school ON fee_refunds (school_id, status);

CREATE TABLE IF NOT EXISTS advance_fee_ledger (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  transaction_type TEXT NOT NULL, -- deposit, adjustment, transfer_to_sibling, refund
  amount_paise INTEGER NOT NULL,
  balance_paise INTEGER NOT NULL,
  sibling_student_id TEXT,
  reference_id TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_advance_fee_stu ON advance_fee_ledger (school_id, student_id);

-- 7. Principal Approvals Inbox & School-Type Presets
CREATE TABLE IF NOT EXISTS school_approval_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  request_type TEXT NOT NULL, -- leave, purchase_order, fee_concession, fee_refund, question_paper, regularisation
  reference_id TEXT NOT NULL,
  title TEXT NOT NULL,
  requester_user_id TEXT NOT NULL,
  approver_role TEXT NOT NULL DEFAULT 'principal', -- principal, vice_principal, hod, accounts_officer
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  actioned_by_user_id TEXT,
  action_notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_approvals_school_status ON school_approval_requests (school_id, status);

CREATE TABLE IF NOT EXISTS school_presets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL UNIQUE,
  school_type TEXT NOT NULL DEFAULT 'k12', -- k12, playschool, senior_secondary, residential, coaching, special_needs, vocational, trust_group
  active_modules_json TEXT NOT NULL,
  terminology_json TEXT NOT NULL,
  settings_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_school_presets_school ON school_presets (school_id);

