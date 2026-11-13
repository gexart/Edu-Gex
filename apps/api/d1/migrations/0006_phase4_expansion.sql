-- Migration: 0006_phase4_expansion.sql
-- Phase 4: Student 360, Live Bus Tracking, Campus Safety & Gate, Health & Wellbeing, Parent Engagement

-- 1. Student 360 Early Warning Rules & Flags
CREATE TABLE IF NOT EXISTS student_early_warning_rules (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('attendance_below', 'marks_drop', 'repeated_late', 'unpaid_dues', 'homework_streak')),
  threshold REAL NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_ew_rules_school ON student_early_warning_rules(school_id, is_active);

CREATE TABLE IF NOT EXISTS student_early_warning_flags (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES student_early_warning_rules(id) ON DELETE CASCADE,
  trigger_reason TEXT NOT NULL,
  current_value REAL NOT NULL,
  threshold_value REAL NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved')),
  resolved_by_staff_id TEXT REFERENCES staff(id),
  resolved_at TEXT,
  resolution_notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_ew_flags_student ON student_early_warning_flags(school_id, student_id, status);

CREATE TABLE IF NOT EXISTS student_portfolios (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('project', 'artwork', 'science_model', 'writing', 'certificate', 'sports')),
  description TEXT,
  file_url TEXT NOT NULL,
  teacher_endorsement TEXT,
  endorsed_by_staff_id TEXT REFERENCES staff(id),
  endorsed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_portfolios_student ON student_portfolios(school_id, student_id);

CREATE TABLE IF NOT EXISTS student_counselling_records (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  counsellor_staff_id TEXT NOT NULL REFERENCES staff(id),
  session_date TEXT NOT NULL,
  referral_reason TEXT NOT NULL,
  notes_encrypted TEXT NOT NULL,
  action_plan TEXT,
  follow_up_date TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'ongoing', 'resolved', 'closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_counselling_student ON student_counselling_records(school_id, student_id, session_date);

-- 2. Transport Trips & Live Telemetry
CREATE TABLE IF NOT EXISTS transport_trips (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  route_id TEXT NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  driver_staff_id TEXT NOT NULL REFERENCES staff(id),
  attendant_staff_id TEXT REFERENCES staff(id),
  trip_type TEXT NOT NULL CHECK (trip_type IN ('morning_pickup', 'afternoon_drop')),
  trip_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
  start_time TEXT,
  end_time TEXT,
  current_lat REAL,
  current_lng REAL,
  current_speed_kmh REAL DEFAULT 0,
  battery_level REAL DEFAULT 100,
  last_ping_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tr_trips_school_status ON transport_trips(school_id, status, trip_date);
CREATE INDEX IF NOT EXISTS idx_tr_trips_vehicle ON transport_trips(school_id, vehicle_id);

CREATE TABLE IF NOT EXISTS transport_telemetry (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES transport_trips(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  speed_kmh REAL NOT NULL DEFAULT 0,
  heading REAL DEFAULT 0,
  battery_level REAL DEFAULT 100,
  is_offline_buffer INTEGER NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tr_telemetry_trip ON transport_telemetry(school_id, trip_id, recorded_at);

CREATE TABLE IF NOT EXISTS transport_trip_events (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES transport_trips(id) ON DELETE CASCADE,
  stop_id TEXT REFERENCES transport_stops(id),
  student_id TEXT REFERENCES students(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('boarded', 'dropped', 'absent', 'geofence_exit', 'overspeed', 'delay', 'sos_triggered')),
  latitude REAL,
  longitude REAL,
  speed_kmh REAL,
  details TEXT,
  timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tr_events_trip ON transport_trip_events(school_id, trip_id, event_type);
CREATE INDEX IF NOT EXISTS idx_tr_events_student ON transport_trip_events(school_id, student_id);

CREATE TABLE IF NOT EXISTS transport_device_keys (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  device_serial TEXT NOT NULL,
  api_key_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tr_device_serial ON transport_device_keys(school_id, device_serial);

-- 3. Campus Safety, Gate & Visitor Management
CREATE TABLE IF NOT EXISTS gate_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  person_type TEXT NOT NULL CHECK (person_type IN ('student', 'staff', 'visitor')),
  person_id TEXT NOT NULL,
  scan_type TEXT NOT NULL CHECK (scan_type IN ('entry', 'exit')),
  timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  gate_number TEXT NOT NULL DEFAULT 'Main Gate',
  is_late INTEGER NOT NULL DEFAULT 0,
  is_early_exit INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  authorized_by_staff_id TEXT REFERENCES staff(id),
  scan_method TEXT NOT NULL DEFAULT 'qr_card' CHECK (scan_method IN ('qr_card', 'rfid', 'manual', 'facial'))
);

CREATE INDEX IF NOT EXISTS idx_gate_logs_person ON gate_logs(school_id, person_type, person_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_gate_logs_timestamp ON gate_logs(school_id, timestamp);

CREATE TABLE IF NOT EXISTS student_authorized_pickups (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  person_name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL,
  photo_url TEXT,
  id_proof_url TEXT,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  block_reason TEXT,
  one_time_qr_code TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_pickups_student ON student_authorized_pickups(school_id, student_id);

CREATE TABLE IF NOT EXISTS visitor_passes (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pass_number TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  host_staff_id TEXT REFERENCES staff(id),
  student_id TEXT REFERENCES students(id),
  photo_url TEXT,
  check_in_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  check_out_time TEXT,
  badge_printed INTEGER NOT NULL DEFAULT 1,
  is_overstay INTEGER NOT NULL DEFAULT 0,
  is_blacklisted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_visitor_passes_active ON visitor_passes(school_id, check_in_time, check_out_time);

CREATE TABLE IF NOT EXISTS safety_incidents (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  incident_number TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('injury', 'bullying', 'safety_complaint', 'posh_complaint', 'infrastructure')),
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  student_id TEXT REFERENCES students(id),
  reported_by_user_id TEXT NOT NULL REFERENCES users(id),
  assigned_staff_id TEXT REFERENCES staff(id),
  status TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('reported', 'investigating', 'resolved', 'closed')),
  resolution_notes TEXT,
  is_restricted INTEGER NOT NULL DEFAULT 0,
  parent_notified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_safety_incidents_school ON safety_incidents(school_id, status, severity);

CREATE TABLE IF NOT EXISTS emergency_broadcasts (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  broadcast_type TEXT NOT NULL CHECK (broadcast_type IN ('evacuation', 'lockdown', 'weather', 'general_alert')),
  message TEXT NOT NULL,
  initiated_by_user_id TEXT NOT NULL REFERENCES users(id),
  target_audience TEXT NOT NULL CHECK (target_audience IN ('all_parents', 'all_staff', 'entire_school')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('queued', 'broadcasting', 'completed')),
  sent_count INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS emergency_drills (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  drill_type TEXT NOT NULL CHECK (drill_type IN ('fire', 'earthquake', 'lockdown', 'medical')),
  scheduled_date TEXT NOT NULL,
  conducted_date TEXT,
  evacuation_duration_seconds INTEGER,
  total_students INTEGER NOT NULL DEFAULT 0,
  accounted_count INTEGER NOT NULL DEFAULT 0,
  missing_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  conducted_by_staff_id TEXT REFERENCES staff(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Health, Wellbeing & Special Needs
CREATE TABLE IF NOT EXISTS student_health_profiles (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
  blood_group TEXT,
  allergies TEXT,
  known_conditions TEXT,
  current_medications TEXT,
  emergency_contact_name TEXT NOT NULL,
  emergency_contact_phone TEXT NOT NULL,
  family_doctor_name TEXT,
  family_doctor_phone TEXT,
  dietary_preferences TEXT,
  parental_consent_date TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_health_student ON student_health_profiles(school_id, student_id);

CREATE TABLE IF NOT EXISTS infirmary_visits (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  visit_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  symptoms TEXT NOT NULL,
  temperature REAL,
  blood_pressure TEXT,
  treatment_given TEXT NOT NULL,
  medicine_dispensed TEXT,
  rest_duration_minutes INTEGER DEFAULT 0,
  parent_notified INTEGER NOT NULL DEFAULT 0,
  sent_home INTEGER NOT NULL DEFAULT 0,
  attended_by_staff_id TEXT NOT NULL REFERENCES staff(id),
  remarks TEXT
);

CREATE INDEX IF NOT EXISTS idx_infirmary_visits_student ON infirmary_visits(school_id, student_id, visit_date);

CREATE TABLE IF NOT EXISTS student_health_screenings (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  screening_type TEXT NOT NULL CHECK (screening_type IN ('annual_checkup', 'vision', 'dental', 'hearing', 'bmi')),
  screening_date TEXT NOT NULL,
  height_cm REAL,
  weight_kg REAL,
  bmi REAL,
  vision_left TEXT,
  vision_right TEXT,
  findings TEXT,
  follow_up_required INTEGER NOT NULL DEFAULT 0,
  conducted_by_staff_id TEXT REFERENCES staff(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_health_screenings ON student_health_screenings(school_id, student_id, screening_date);

CREATE TABLE IF NOT EXISTS student_iep (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  diagnosis TEXT NOT NULL,
  goals TEXT NOT NULL,
  accommodations TEXT NOT NULL,
  shadow_teacher_staff_id TEXT REFERENCES staff(id),
  start_date TEXT NOT NULL,
  review_date TEXT,
  progress_notes TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'review_due', 'completed', 'discontinued')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_st_iep_student ON student_iep(school_id, student_id);

-- 5. Parent Engagement, Daily Diary, Consent & Helpdesk
CREATE TABLE IF NOT EXISTS daily_diaries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id TEXT REFERENCES subjects(id),
  teacher_staff_id TEXT NOT NULL REFERENCES staff(id),
  entry_date TEXT NOT NULL,
  note TEXT NOT NULL,
  attachments_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_diaries_section ON daily_diaries(school_id, section_id, entry_date);

CREATE TABLE IF NOT EXISTS daily_diary_acknowledgements (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  diary_id TEXT NOT NULL REFERENCES daily_diaries(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id TEXT NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  acknowledged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_diary_ack_unique ON daily_diary_acknowledgements(school_id, diary_id, student_id);

CREATE TABLE IF NOT EXISTS parent_consent_forms (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  form_type TEXT NOT NULL CHECK (form_type IN ('trip', 'photo_media', 'medical', 'undertaking')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  content_html TEXT NOT NULL,
  due_date TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_consent_responses (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  form_id TEXT NOT NULL REFERENCES parent_consent_forms(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id TEXT NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  is_agreed INTEGER NOT NULL,
  signer_name TEXT NOT NULL,
  signer_ip TEXT NOT NULL,
  signed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_consent_resp_unique ON student_consent_responses(school_id, form_id, student_id);

CREATE TABLE IF NOT EXISTS school_surveys (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  target_audience TEXT NOT NULL CHECK (target_audience IN ('parents', 'students', 'staff')),
  questions_json TEXT NOT NULL,
  is_anonymous INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'closed')),
  ends_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS school_survey_responses (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  survey_id TEXT NOT NULL REFERENCES school_surveys(id) ON DELETE CASCADE,
  respondent_user_id TEXT REFERENCES users(id),
  answers_json TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS helpdesk_tickets (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  ticket_number TEXT NOT NULL,
  requester_user_id TEXT NOT NULL REFERENCES users(id),
  student_id TEXT REFERENCES students(id),
  category TEXT NOT NULL CHECK (category IN ('fees', 'transport', 'academics', 'conduct', 'general')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'escalated_principal', 'resolved', 'closed')),
  assigned_staff_id TEXT REFERENCES staff(id),
  resolution_summary TEXT,
  sla_due_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_helpdesk_status ON helpdesk_tickets(school_id, status, priority);

-- 6. Student Life & Co-Curricular
CREATE TABLE IF NOT EXISTS co_curricular_achievements (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('club', 'sports', 'competition', 'house')),
  title TEXT NOT NULL,
  achievement TEXT NOT NULL CHECK (achievement IN ('first_place', 'second_place', 'third_place', 'participated', 'special_mention')),
  event_date TEXT NOT NULL,
  certificate_no TEXT,
  verification_code TEXT,
  awarded_by_staff_id TEXT REFERENCES staff(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_co_curr_student ON co_curricular_achievements(school_id, student_id, activity_type);

