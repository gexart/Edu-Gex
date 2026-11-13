-- Phase 3 Migration: Fees, Accounts, Payroll, Transport, Hostel, Inventory, HR, Hardening
-- All money stored as integer paise (1 INR = 100 paise)

-- 1. Fee Management Tables
CREATE TABLE IF NOT EXISTS fee_heads (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  is_recurring INTEGER NOT NULL DEFAULT 1,
  account_id TEXT,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS idx_fee_heads_school ON fee_heads(school_id);

CREATE TABLE IF NOT EXISTS fee_structures (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_structures_school ON fee_structures(school_id, class_id);

CREATE TABLE IF NOT EXISTS fee_structure_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  fee_structure_id TEXT NOT NULL,
  fee_head_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  periodicity TEXT NOT NULL DEFAULT 'quarterly'
);
CREATE INDEX IF NOT EXISTS idx_fee_structure_items_struct ON fee_structure_items(fee_structure_id);

CREATE TABLE IF NOT EXISTS fee_installments (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  name TEXT NOT NULL,
  due_date TEXT NOT NULL,
  late_fee_grace_days INTEGER NOT NULL DEFAULT 10,
  late_fee_per_day_paise INTEGER NOT NULL DEFAULT 5000,
  max_late_fee_paise INTEGER NOT NULL DEFAULT 100000
);
CREATE INDEX IF NOT EXISTS idx_fee_installments_year ON fee_installments(school_id, academic_year_id);

CREATE TABLE IF NOT EXISTS fee_concessions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- percentage, fixed_amount
  value REAL NOT NULL,
  fee_head_id TEXT,
  description TEXT
);
CREATE INDEX IF NOT EXISTS idx_fee_concessions_school ON fee_concessions(school_id);

CREATE TABLE IF NOT EXISTS student_concessions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  fee_concession_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  approved_by_staff_id TEXT,
  reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_student_concessions_student ON student_concessions(school_id, student_id);

CREATE TABLE IF NOT EXISTS student_fee_demands (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  installment_id TEXT NOT NULL,
  gross_amount_paise INTEGER NOT NULL,
  concession_amount_paise INTEGER NOT NULL DEFAULT 0,
  fine_amount_paise INTEGER NOT NULL DEFAULT 0,
  net_amount_paise INTEGER NOT NULL,
  paid_amount_paise INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, partially_paid, paid, overdue, cancelled
  due_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_demands_student ON student_fee_demands(school_id, student_id, status);

CREATE TABLE IF NOT EXISTS student_fee_demand_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  fee_head_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  concession_amount_paise INTEGER NOT NULL DEFAULT 0,
  net_amount_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_demand_items_demand ON student_fee_demand_items(demand_id);

CREATE TABLE IF NOT EXISTS fee_receipt_sequences (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  prefix TEXT NOT NULL DEFAULT 'REC'
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_receipt_seq ON fee_receipt_sequences(school_id, academic_year_id);

CREATE TABLE IF NOT EXISTS fee_payments (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  receipt_no TEXT NOT NULL,
  student_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  demand_id TEXT,
  amount_paise INTEGER NOT NULL,
  payment_mode TEXT NOT NULL, -- cash, cheque, upi, card, net_banking, demand_draft
  reference_no TEXT,
  bank_name TEXT,
  payment_date TEXT NOT NULL,
  collected_by_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success', -- success, reversed, refunded
  reversal_reason TEXT,
  reversed_at TEXT,
  journal_entry_id TEXT,
  remarks TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_payments_student ON fee_payments(school_id, student_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_payments_receipt ON fee_payments(school_id, receipt_no);

CREATE TABLE IF NOT EXISTS fee_payment_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  payment_id TEXT NOT NULL,
  fee_head_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_payment_items_pmt ON fee_payment_items(payment_id);

CREATE TABLE IF NOT EXISTS payment_gateway_orders (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created', -- created, paid, failed
  payment_id TEXT,
  signature TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gateway_orders_order ON payment_gateway_orders(school_id, order_id);

-- 2. Double-Entry Bookkeeping Tables
CREATE TABLE IF NOT EXISTS accounts_chart (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- asset, liability, equity, income, expense
  parent_id TEXT,
  balance_paise INTEGER NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_chart_code ON accounts_chart(school_id, code);

CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  entry_number TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  narration TEXT NOT NULL,
  source TEXT NOT NULL, -- fee_receipt, expense, payroll, manual_adjustment, reversal
  source_id TEXT,
  is_locked INTEGER NOT NULL DEFAULT 0,
  created_by_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_journal_entries_num ON journal_entries(school_id, entry_number);

CREATE TABLE IF NOT EXISTS journal_lines (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  journal_entry_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  entry_type TEXT NOT NULL, -- debit, credit
  amount_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON journal_lines(journal_entry_id);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- stationery, lab_supplies, uniform, maintenance, it_services, bus_fuel
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  gstin TEXT,
  pan TEXT,
  bank_details_json TEXT,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS idx_vendors_school ON vendors(school_id);

CREATE TABLE IF NOT EXISTS purchase_bills (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  vendor_id TEXT NOT NULL,
  bill_number TEXT NOT NULL,
  bill_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  attachment_url TEXT,
  status TEXT NOT NULL DEFAULT 'submitted', -- submitted, approved, rejected, paid
  approved_by_user_id TEXT,
  payment_mode TEXT,
  payment_date TEXT,
  journal_entry_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_purchase_bills_school ON purchase_bills(school_id, status);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  allocated_paise INTEGER NOT NULL,
  spent_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_budgets_school ON budgets(school_id, academic_year_id);

CREATE TABLE IF NOT EXISTS financial_year_locks (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  financial_year TEXT NOT NULL, -- e.g. 2024-2025
  is_locked INTEGER NOT NULL DEFAULT 0,
  locked_at TEXT,
  locked_by_user_id TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fy_locks ON financial_year_locks(school_id, financial_year);

-- 3. Payroll Tables
CREATE TABLE IF NOT EXISTS salary_components (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- earning, deduction
  calculation_type TEXT NOT NULL, -- flat, percentage_of_basic
  default_value REAL NOT NULL,
  is_statutory INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_salary_components ON salary_components(school_id);

CREATE TABLE IF NOT EXISTS staff_salary_structures (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  basic_paise INTEGER NOT NULL,
  da_paise INTEGER NOT NULL DEFAULT 0,
  hra_paise INTEGER NOT NULL DEFAULT 0,
  allowances_paise INTEGER NOT NULL DEFAULT 0,
  pf_applicable INTEGER NOT NULL DEFAULT 1,
  esi_applicable INTEGER NOT NULL DEFAULT 0,
  pt_applicable INTEGER NOT NULL DEFAULT 1,
  tds_monthly_paise INTEGER NOT NULL DEFAULT 0,
  effective_date TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_salary_struct ON staff_salary_structures(school_id, staff_id);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  working_days INTEGER NOT NULL DEFAULT 26,
  total_gross_paise INTEGER NOT NULL,
  total_deductions_paise INTEGER NOT NULL,
  total_net_paise INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, approved, disbursed
  processed_by_user_id TEXT NOT NULL,
  disbursed_at TEXT,
  journal_entry_id TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payroll_runs_month ON payroll_runs(school_id, month, year);

CREATE TABLE IF NOT EXISTS payroll_line_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  payroll_run_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  days_worked REAL NOT NULL,
  days_absent_unpaid REAL NOT NULL DEFAULT 0,
  gross_pay_paise INTEGER NOT NULL,
  pf_deduction_paise INTEGER NOT NULL DEFAULT 0,
  esi_deduction_paise INTEGER NOT NULL DEFAULT 0,
  pt_deduction_paise INTEGER NOT NULL DEFAULT 0,
  tds_deduction_paise INTEGER NOT NULL DEFAULT 0,
  loan_deduction_paise INTEGER NOT NULL DEFAULT 0,
  net_pay_paise INTEGER NOT NULL,
  payslip_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'calculated'
);
CREATE INDEX IF NOT EXISTS idx_payroll_line_items ON payroll_line_items(payroll_run_id);

CREATE TABLE IF NOT EXISTS staff_salary_advances (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  monthly_deduction_paise INTEGER NOT NULL,
  balance_paise INTEGER NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  disbursed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_salary_advances ON staff_salary_advances(school_id, staff_id);

-- 4. Transport & Hostel Tables
CREATE TABLE IF NOT EXISTS transport_routes (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  route_name TEXT NOT NULL,
  route_code TEXT NOT NULL,
  start_location TEXT NOT NULL,
  end_location TEXT NOT NULL,
  monthly_fare_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transport_routes ON transport_routes(school_id);

CREATE TABLE IF NOT EXISTS transport_stops (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  route_id TEXT NOT NULL,
  stop_name TEXT NOT NULL,
  stop_order INTEGER NOT NULL,
  pickup_time TEXT NOT NULL,
  drop_time TEXT NOT NULL,
  fare_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transport_stops ON transport_stops(route_id);

CREATE TABLE IF NOT EXISTS transport_vehicles (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  vehicle_number TEXT NOT NULL,
  route_id TEXT,
  capacity INTEGER NOT NULL,
  driver_name TEXT NOT NULL,
  driver_phone TEXT NOT NULL,
  driver_license TEXT NOT NULL,
  insurance_expiry TEXT NOT NULL,
  fitness_expiry TEXT NOT NULL,
  pollution_expiry TEXT NOT NULL,
  gps_device_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_transport_vehicles ON transport_vehicles(school_id);

CREATE TABLE IF NOT EXISTS student_transport_allocations (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  route_id TEXT NOT NULL,
  stop_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS idx_transport_alloc ON student_transport_allocations(school_id, student_id);

CREATE TABLE IF NOT EXISTS hostel_buildings (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  gender TEXT NOT NULL,
  warden_name TEXT NOT NULL,
  warden_phone TEXT NOT NULL,
  total_capacity INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hostel_buildings ON hostel_buildings(school_id);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  building_id TEXT NOT NULL,
  room_number TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 4,
  annual_fee_paise INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hostel_rooms ON hostel_rooms(building_id);

CREATE TABLE IF NOT EXISTS hostel_allocations (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  bed_number TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS idx_hostel_alloc ON hostel_allocations(school_id, student_id);

CREATE TABLE IF NOT EXISTS hostel_visitors (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  check_in_time TEXT NOT NULL,
  check_out_time TEXT,
  purpose TEXT
);
CREATE INDEX IF NOT EXISTS idx_hostel_visitors ON hostel_visitors(school_id, student_id);

-- 5. Inventory & Fixed Assets
CREATE TABLE IF NOT EXISTS inventory_items (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- uniform, books, stationery, lab_consumable
  sku TEXT NOT NULL,
  quantity_on_hand INTEGER NOT NULL DEFAULT 0,
  unit_price_paise INTEGER NOT NULL,
  sale_price_paise INTEGER NOT NULL,
  reorder_level INTEGER NOT NULL DEFAULT 10
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_sku ON inventory_items(school_id, sku);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  type TEXT NOT NULL, -- purchase, issue_to_staff, sale_to_student, adjustment
  quantity INTEGER NOT NULL,
  recipient_student_id TEXT,
  recipient_staff_id TEXT,
  unit_price_paise INTEGER NOT NULL,
  total_amount_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inv_tx ON inventory_transactions(school_id, item_id);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  asset_code TEXT NOT NULL,
  location TEXT NOT NULL,
  purchase_date TEXT NOT NULL,
  purchase_cost_paise INTEGER NOT NULL,
  depreciation_rate_percent REAL NOT NULL DEFAULT 10.0,
  current_value_paise INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fixed_assets_code ON fixed_assets(school_id, asset_code);

-- 6. HR & Platform Hardening
CREATE TABLE IF NOT EXISTS job_postings (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  experience_required TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_postings ON job_postings(school_id);

CREATE TABLE IF NOT EXISTS job_applicants (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  resume_url TEXT,
  status TEXT NOT NULL DEFAULT 'applied', -- applied, shortlisted, interviewed, offered, rejected
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_applicants ON job_applicants(job_id);

CREATE TABLE IF NOT EXISTS school_backups (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  file_url TEXT NOT NULL,
  backup_size_bytes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_school_backups ON school_backups(school_id);

