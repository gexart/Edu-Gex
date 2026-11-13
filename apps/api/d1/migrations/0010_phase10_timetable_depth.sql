-- Migration 0010: Phase 10 Timetable Generator, Exam Logistics, Library & Canteen Depth

CREATE TABLE IF NOT EXISTS timetable_generation_runs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  run_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  solver_stats_json TEXT,
  unsatisfied_constraints_json TEXT,
  effective_from_date TEXT,
  published_at TEXT,
  created_by_staff_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS timetable_constraints (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  constraint_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  day_of_week TEXT,
  period_number INTEGER,
  parameters_json TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teacher_substitution_records (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  date TEXT NOT NULL,
  absent_teacher_id TEXT NOT NULL,
  substitute_teacher_id TEXT NOT NULL,
  timetable_entry_id TEXT NOT NULL,
  period_number INTEGER NOT NULL,
  subject_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned',
  compensation_type TEXT NOT NULL DEFAULT 'honorarium',
  honorarium_paise INTEGER NOT NULL DEFAULT 35000,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_date_sheets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  max_marks REAL NOT NULL,
  is_gap_day_before INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_seating_plans (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  room_number TEXT NOT NULL,
  bench_number TEXT NOT NULL,
  student_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  roll_no TEXT NOT NULL,
  adjacent_class_id TEXT,
  seat_code TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_invigilation_rosters (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  session TEXT NOT NULL DEFAULT 'morning',
  room_number TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'chief_invigilator',
  honorarium_paise INTEGER NOT NULL DEFAULT 50000,
  attendance_status TEXT NOT NULL DEFAULT 'scheduled',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_bundle_logistics (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  date_sheet_id TEXT NOT NULL,
  room_number TEXT NOT NULL,
  bundle_code TEXT NOT NULL,
  question_papers_count INTEGER NOT NULL,
  answer_sheets_received INTEGER,
  absent_students_count INTEGER NOT NULL DEFAULT 0,
  invigilator_handover_staff_id TEXT,
  evaluator_assigned_staff_id TEXT,
  evaluation_deadline TEXT,
  status TEXT NOT NULL DEFAULT 'dispatched_to_room',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_book_copies (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  accession_number TEXT NOT NULL UNIQUE,
  barcode TEXT NOT NULL UNIQUE,
  condition TEXT NOT NULL DEFAULT 'good',
  status TEXT NOT NULL DEFAULT 'available',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_reservations (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  member_type TEXT NOT NULL,
  member_id TEXT NOT NULL,
  reserved_at TEXT NOT NULL,
  queue_position INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  notified_at TEXT
);

CREATE TABLE IF NOT EXISTS library_digital_assets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  category TEXT NOT NULL,
  allowed_classes_json TEXT NOT NULL,
  file_key TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  reading_challenge_tag TEXT,
  read_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_book_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  requested_by_type TEXT NOT NULL,
  requested_by_id TEXT NOT NULL,
  book_title TEXT NOT NULL,
  author TEXT,
  isbn TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS canteen_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  allergens_json TEXT NOT NULL DEFAULT '[]',
  nutritional_calories INTEGER,
  daily_stock INTEGER NOT NULL DEFAULT 100,
  available_stock INTEGER NOT NULL DEFAULT 100,
  is_available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS canteen_wallets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL UNIQUE,
  balance_paise INTEGER NOT NULL DEFAULT 0,
  daily_spend_limit_paise INTEGER NOT NULL DEFAULT 20000,
  blocked_item_categories_json TEXT NOT NULL DEFAULT '[]',
  is_locked INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS canteen_wallet_transactions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  wallet_id TEXT NOT NULL,
  transaction_type TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  balance_after_paise INTEGER NOT NULL,
  reference_id TEXT,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS canteen_orders (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  items_json TEXT NOT NULL,
  total_paise INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'wallet',
  order_status TEXT NOT NULL DEFAULT 'completed',
  served_by_staff_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS school_store_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  item_type TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  size_or_variant TEXT,
  price_paise INTEGER NOT NULL,
  stock_quantity INTEGER NOT NULL,
  reorder_level INTEGER NOT NULL DEFAULT 10,
  supplier_name TEXT,
  created_at TEXT NOT NULL
);

-- Performance and tenant indexes
CREATE INDEX IF NOT EXISTS idx_timetable_runs_school ON timetable_generation_runs(school_id);
CREATE INDEX IF NOT EXISTS idx_substitutions_school_date ON teacher_substitution_records(school_id, date);
CREATE INDEX IF NOT EXISTS idx_date_sheets_school_exam ON exam_date_sheets(school_id, exam_id);
CREATE INDEX IF NOT EXISTS idx_seating_plans_exam_room ON exam_seating_plans(school_id, exam_id, room_number);
CREATE INDEX IF NOT EXISTS idx_invigilation_exam_date ON exam_invigilation_rosters(school_id, exam_id, exam_date);
CREATE INDEX IF NOT EXISTS idx_library_copies_accession ON library_book_copies(school_id, accession_number);
CREATE INDEX IF NOT EXISTS idx_canteen_wallets_student ON canteen_wallets(school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_canteen_orders_school ON canteen_orders(school_id, created_at);

