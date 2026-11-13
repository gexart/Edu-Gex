-- 0005_phase8_results.sql
-- Offline Exam Marks Upload, One-Click Result Generation, Broadsheet & Printing Pipeline

-- 1. Result Configuration
CREATE TABLE IF NOT EXISTS exam_result_configs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  term_weights_json TEXT NOT NULL DEFAULT '{}',
  grace_marks_max INTEGER NOT NULL DEFAULT 5,
  grace_subjects_max INTEGER NOT NULL DEFAULT 2,
  compartment_subjects_max INTEGER NOT NULL DEFAULT 2,
  best_of_n_subjects INTEGER,
  min_attendance_pct REAL NOT NULL DEFAULT 75.0,
  fee_hold_enabled INTEGER NOT NULL DEFAULT 1,
  fee_hold_threshold_paise INTEGER NOT NULL DEFAULT 0,
  rank_policy TEXT NOT NULL DEFAULT 'standard',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_result_configs_school ON exam_result_configs (school_id, academic_year_id);

-- 2. Result Generation Runs
CREATE TABLE IF NOT EXISTS exam_result_runs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  exam_id TEXT,
  name TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'school',
  target_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  total_students INTEGER NOT NULL DEFAULT 0,
  passed_students INTEGER NOT NULL DEFAULT 0,
  failed_students INTEGER NOT NULL DEFAULT 0,
  compartment_students INTEGER NOT NULL DEFAULT 0,
  withheld_students INTEGER NOT NULL DEFAULT 0,
  initiated_by_user_id TEXT NOT NULL,
  approved_by_user_id TEXT,
  approved_at TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_result_runs_school ON exam_result_runs (school_id, academic_year_id, status);

-- 3. Student Calculated Results
CREATE TABLE IF NOT EXISTS student_exam_results (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  total_max_marks REAL NOT NULL,
  total_obtained_marks REAL NOT NULL,
  percentage REAL NOT NULL,
  cgpa REAL NOT NULL,
  grade TEXT NOT NULL,
  division TEXT NOT NULL,
  rank_in_class INTEGER,
  rank_in_section INTEGER,
  result_status TEXT NOT NULL DEFAULT 'pass',
  compartment_subjects_json TEXT,
  grace_marks_awarded REAL NOT NULL DEFAULT 0,
  attendance_percentage REAL NOT NULL DEFAULT 100.0,
  fee_hold INTEGER NOT NULL DEFAULT 0,
  fee_due_amount_paise INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 1,
  calculated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_student_results_school_run ON student_exam_results (school_id, run_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_results_school_class ON student_exam_results (school_id, class_id, section_id);
CREATE INDEX IF NOT EXISTS idx_student_results_student ON student_exam_results (school_id, student_id);

-- 4. Student Subject Breakdown Results
CREATE TABLE IF NOT EXISTS student_subject_results (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_result_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  theory_marks REAL,
  practical_marks REAL,
  internal_marks REAL,
  total_obtained REAL NOT NULL,
  max_marks REAL NOT NULL,
  percentage REAL NOT NULL,
  grade TEXT NOT NULL,
  grade_point REAL NOT NULL,
  is_passed INTEGER NOT NULL DEFAULT 1,
  grace_marks REAL NOT NULL DEFAULT 0,
  special_code TEXT,
  remarks TEXT
);
CREATE INDEX IF NOT EXISTS idx_subject_results_result ON student_subject_results (school_id, student_result_id);
CREATE INDEX IF NOT EXISTS idx_subject_results_student_sub ON student_subject_results (school_id, student_id, subject_id);

-- 5. Exam Marks Upload History & Paper Marksheet Proof
CREATE TABLE IF NOT EXISTS exam_marks_uploads (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_schedule_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  total_rows INTEGER NOT NULL,
  valid_rows INTEGER NOT NULL,
  error_rows INTEGER NOT NULL,
  committed_by_user_id TEXT NOT NULL,
  rollback_data_json TEXT,
  proof_attachment_url TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marks_uploads_school_sched ON exam_marks_uploads (school_id, exam_schedule_id);

-- 6. Exam Recheck / Re-evaluation Requests
CREATE TABLE IF NOT EXISTS exam_recheck_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_result_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  fee_paid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewer_staff_id TEXT,
  old_marks REAL NOT NULL,
  new_marks REAL,
  reviewer_remarks TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recheck_school_status ON exam_recheck_requests (school_id, status);

-- 7. Exam Print & Download Audit Log
CREATE TABLE IF NOT EXISTS exam_print_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  document_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  student_count INTEGER NOT NULL DEFAULT 1,
  copy_number INTEGER NOT NULL DEFAULT 1,
  is_duplicate INTEGER NOT NULL DEFAULT 0,
  printed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_print_logs_school_target ON exam_print_logs (school_id, target_id, printed_at);

