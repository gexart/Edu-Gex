-- Migration 0011: Phase 6 Integrations, Workflow Automation, DPDP Act 2023 & Launch Readiness

-- 1. SSO Configurations (Google Workspace, Microsoft Entra OIDC)
CREATE TABLE IF NOT EXISTS sso_configurations (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  provider TEXT NOT NULL, -- google_workspace, microsoft_entra
  client_id TEXT NOT NULL,
  client_secret TEXT,
  discovery_url TEXT,
  role_mapping_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sso_school ON sso_configurations(school_id, provider);

-- 2. Notification Preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channels_json TEXT NOT NULL DEFAULT '{"in_app":true,"push":true,"email":true,"sms":false,"whatsapp":true}',
  quiet_hours_start TEXT,
  quiet_hours_end TEXT,
  categories_json TEXT NOT NULL DEFAULT '{"attendance":true,"fees":true,"bus":true,"academics":true,"emergency":true}',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_pref_user ON notification_preferences(school_id, user_id);

-- 3. Indian DLT Registered Templates
CREATE TABLE IF NOT EXISTS dlt_templates (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  template_id TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL, -- transactional, service_implicit, service_explicit, promotional
  template_text TEXT NOT NULL,
  variables_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dlt_school ON dlt_templates(school_id);

-- 4. Outbound Notification Dispatch Logs
CREATE TABLE IF NOT EXISTS outbound_notification_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  channel TEXT NOT NULL, -- whatsapp, sms_dlt, email_smtp
  recipient TEXT NOT NULL,
  template_code TEXT NOT NULL,
  content_preview TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued', -- queued, delivered, read, failed
  retry_count INTEGER NOT NULL DEFAULT 0,
  cost_paise INTEGER NOT NULL DEFAULT 0,
  provider_reference TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notif_logs_school ON outbound_notification_logs(school_id, status);

-- 5. Approval Workflow Definitions
CREATE TABLE IF NOT EXISTS approval_workflows (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  workflow_type TEXT NOT NULL, -- leave, purchase, fee_concession, certificate_request, student_outing
  name TEXT NOT NULL,
  description TEXT,
  steps_json TEXT NOT NULL DEFAULT '[]',
  threshold_rules_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workflows_school ON approval_workflows(school_id, workflow_type);

-- 6. Approval Workflow Requests
CREATE TABLE IF NOT EXISTS approval_workflow_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  workflow_id TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  requester_role TEXT NOT NULL,
  title TEXT NOT NULL,
  amount_paise INTEGER,
  current_step INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected, escalated
  history_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workflow_requests_school ON approval_workflow_requests(school_id, status);

-- 7. Custom Dynamic Forms
CREATE TABLE IF NOT EXISTS custom_form_schemas (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  form_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  target_audience TEXT NOT NULL, -- parent, student, staff, public
  fields_json TEXT NOT NULL DEFAULT '[]',
  is_published INTEGER NOT NULL DEFAULT 1,
  requires_signature INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_forms_school ON custom_form_schemas(school_id);

-- 8. Custom Form Submissions
CREATE TABLE IF NOT EXISTS custom_form_submissions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  form_id TEXT NOT NULL,
  respondent_id TEXT NOT NULL,
  respondent_type TEXT NOT NULL,
  submission_json TEXT NOT NULL,
  signature_name TEXT,
  signed_at TEXT,
  ip_address TEXT,
  pdf_r2_key TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_form_subs_school ON custom_form_submissions(school_id, form_id);

-- 9. Automation Rules ("When this happens, do that")
CREATE TABLE IF NOT EXISTS automation_rules (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  rule_name TEXT NOT NULL,
  trigger_event TEXT NOT NULL, -- student_absent_3_days, fee_overdue_15_days, low_inventory
  conditions_json TEXT NOT NULL DEFAULT '{}',
  actions_json TEXT NOT NULL DEFAULT '[]',
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auto_rules_school ON automation_rules(school_id, is_active);

-- 10. Automation Rule Execution Logs
CREATE TABLE IF NOT EXISTS automation_rule_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  triggered_by_entity_id TEXT,
  status TEXT NOT NULL DEFAULT 'success', -- success, failed
  details TEXT NOT NULL,
  executed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auto_logs_school ON automation_rule_logs(school_id, rule_id);

-- 11. India DPDP Act 2023 Verifiable Consent Register
CREATE TABLE IF NOT EXISTS dpdp_consent_register (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  policy_version TEXT NOT NULL DEFAULT 'v1.0-2026',
  purposes_json TEXT NOT NULL, -- ["academic_records", "health_infirmary", "live_gps_tracking", "photo_public_display"]
  consent_status TEXT NOT NULL DEFAULT 'granted', -- granted, withdrawn
  audit_fingerprint TEXT NOT NULL,
  ip_address TEXT,
  signed_at TEXT NOT NULL,
  withdrawn_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_dpdp_consent_school ON dpdp_consent_register(school_id, student_id);

-- 12. DPDP Data Principal Rights Requests (DSAR: Access, Correction, Erasure)
CREATE TABLE IF NOT EXISTS dpdp_principal_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  request_type TEXT NOT NULL, -- access_export, correction, erasure
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received', -- received, under_review, completed, rejected
  sla_deadline TEXT NOT NULL, -- 30-day statutory timeline
  resolution_notes TEXT,
  resolved_by_staff_id TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dpdp_requests_school ON dpdp_principal_requests(school_id, status);

-- 13. DPDP Breach Register & CERT-In Compliance
CREATE TABLE IF NOT EXISTS dpdp_breach_register (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  incident_title TEXT NOT NULL,
  severity TEXT NOT NULL, -- low, medium, high, critical
  affected_records_count INTEGER NOT NULL DEFAULT 0,
  containment_action TEXT NOT NULL,
  reported_to_dpb INTEGER NOT NULL DEFAULT 0,
  reported_at TEXT,
  grievance_officer_signoff TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_school ON dpdp_breach_register(school_id);

-- 14. Hardware Device Integration (Biometric, RFID Turnstiles, Bus GPS)
CREATE TABLE IF NOT EXISTS hardware_devices (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  device_type TEXT NOT NULL, -- biometric_scanner, rfid_turnstile, bus_gps_unit
  device_name TEXT NOT NULL,
  serial_number TEXT NOT NULL UNIQUE,
  api_key_hash TEXT NOT NULL,
  location_name TEXT NOT NULL,
  last_heartbeat_at TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- active, offline, maintenance
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hardware_school ON hardware_devices(school_id);

-- 15. Scoped Public API Keys
CREATE TABLE IF NOT EXISTS public_api_keys (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  key_name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  scopes_json TEXT NOT NULL DEFAULT '["read:students"]',
  rate_limit_per_minute INTEGER NOT NULL DEFAULT 60,
  total_requests INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_keys_school ON public_api_keys(school_id, is_active);

