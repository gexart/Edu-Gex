-- Migration 0009: Phase 9 CMS, Online Admission Portal, and Enquiry CRM

CREATE TABLE IF NOT EXISTS cms_sites (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL UNIQUE,
  subdomain TEXT NOT NULL UNIQUE,
  custom_domain TEXT,
  site_title TEXT NOT NULL,
  tagline TEXT,
  accent_color TEXT NOT NULL DEFAULT '#A8771E',
  logo_url TEXT,
  favicon_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  address TEXT,
  social_links_json TEXT,
  enabled_blocks_json TEXT,
  seo_title TEXT,
  seo_description TEXT,
  analytics_code TEXT,
  turnstile_site_key TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_pages (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  blocks_json TEXT NOT NULL,
  seo_meta_json TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  publish_at TEXT,
  current_version INTEGER NOT NULL DEFAULT 1,
  created_by_staff_id TEXT,
  approved_by_staff_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(school_id, slug)
);

CREATE TABLE IF NOT EXISTS cms_page_versions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  blocks_json TEXT NOT NULL,
  seo_meta_json TEXT,
  saved_by_staff_id TEXT,
  change_summary TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_news_events (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  excerpt TEXT,
  content_markdown TEXT NOT NULL,
  cover_image_url TEXT,
  event_date TEXT,
  is_public INTEGER NOT NULL DEFAULT 1,
  parent_consent_verified INTEGER NOT NULL DEFAULT 1,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_media (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  album_name TEXT,
  file_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  caption TEXT,
  width INTEGER,
  height INTEGER,
  tags_json TEXT,
  has_child_photo_consent INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS online_admission_applications (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  application_number TEXT NOT NULL UNIQUE,
  academic_year_id TEXT NOT NULL,
  seeking_class_id TEXT NOT NULL,
  applicant_first_name TEXT NOT NULL,
  applicant_last_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  gender TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  father_name TEXT NOT NULL,
  father_phone TEXT NOT NULL,
  father_email TEXT,
  father_occupation TEXT,
  mother_name TEXT NOT NULL,
  mother_phone TEXT,
  guardian_relationship TEXT,
  residential_address_json TEXT NOT NULL,
  distance_km REAL NOT NULL DEFAULT 0,
  sibling_student_id TEXT,
  is_staff_ward INTEGER NOT NULL DEFAULT 0,
  previous_school_name TEXT,
  previous_class_passed TEXT,
  previous_marks_percentage REAL,
  uploaded_documents_json TEXT NOT NULL DEFAULT '[]',
  e_signature_name TEXT NOT NULL,
  dpdp_consent_version TEXT NOT NULL DEFAULT 'v1.0',
  dpdp_consent_agreed_at TEXT NOT NULL,
  application_fee_paise INTEGER NOT NULL DEFAULT 50000,
  application_fee_status TEXT NOT NULL DEFAULT 'unpaid',
  payment_reference TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  verification_notes TEXT,
  verified_by_staff_id TEXT,
  composite_score REAL,
  merit_rank INTEGER,
  seat_lock_expires_at TEXT,
  admission_fee_paise INTEGER NOT NULL DEFAULT 0,
  admission_fee_status TEXT NOT NULL DEFAULT 'unpaid',
  converted_student_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admission_test_slots (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  slot_name TEXT NOT NULL,
  test_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  venue TEXT NOT NULL,
  max_capacity INTEGER NOT NULL,
  booked_count INTEGER NOT NULL DEFAULT 0,
  instructions TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admission_slot_bookings (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  application_id TEXT NOT NULL UNIQUE,
  slot_id TEXT NOT NULL,
  admit_card_number TEXT NOT NULL UNIQUE,
  written_score REAL,
  interview_score REAL,
  interviewer_remarks TEXT,
  attendance_status TEXT NOT NULL DEFAULT 'scheduled',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admission_merit_criteria (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  test_score_weight REAL NOT NULL DEFAULT 0.50,
  interview_score_weight REAL NOT NULL DEFAULT 0.30,
  sibling_points REAL NOT NULL DEFAULT 10,
  staff_ward_points REAL NOT NULL DEFAULT 10,
  distance_max_points REAL NOT NULL DEFAULT 10,
  rte_quota_percent REAL NOT NULL DEFAULT 25.0,
  available_seats INTEGER NOT NULL DEFAULT 40,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(school_id, academic_year_id, class_id)
);

CREATE TABLE IF NOT EXISTS admission_crm_leads (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  lead_number TEXT NOT NULL UNIQUE,
  student_name TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  seeking_class_id TEXT NOT NULL,
  source TEXT NOT NULL,
  campaign_tag TEXT,
  utm_source TEXT,
  referral_type TEXT,
  referrer_name TEXT,
  stage TEXT NOT NULL DEFAULT 'new',
  assigned_staff_id TEXT,
  conversion_probability REAL NOT NULL DEFAULT 0.20,
  campus_tour_date TEXT,
  notes TEXT,
  last_contacted_at TEXT,
  next_follow_up_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admission_lead_activities (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  details TEXT NOT NULL,
  outcome TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_public_enquiries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  ip_hash TEXT,
  is_spam_filtered INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'unread',
  created_at TEXT NOT NULL
);

-- Performance and tenant indexes
CREATE INDEX IF NOT EXISTS idx_cms_pages_school_slug ON cms_pages(school_id, slug);
CREATE INDEX IF NOT EXISTS idx_cms_news_events_school_cat ON cms_news_events(school_id, category);
CREATE INDEX IF NOT EXISTS idx_cms_media_school ON cms_media(school_id);
CREATE INDEX IF NOT EXISTS idx_online_admissions_school_app_no ON online_admission_applications(school_id, application_number);
CREATE INDEX IF NOT EXISTS idx_online_admissions_school_status ON online_admission_applications(school_id, status);
CREATE INDEX IF NOT EXISTS idx_admission_slots_school_date ON admission_test_slots(school_id, test_date);
CREATE INDEX IF NOT EXISTS idx_admission_crm_leads_school_stage ON admission_crm_leads(school_id, stage);
CREATE INDEX IF NOT EXISTS idx_admission_lead_activities_lead ON admission_lead_activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_cms_enquiries_school_status ON cms_public_enquiries(school_id, status);

