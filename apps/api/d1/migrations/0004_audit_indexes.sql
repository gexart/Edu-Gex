-- 0004_audit_indexes.sql
-- Missing multi-tenant composite indexes identified during Prompt 0 Audit

-- Admissions Assessments
CREATE INDEX IF NOT EXISTS idx_admissions_assessments_school_app ON admissions_assessments (school_id, application_id);
CREATE INDEX IF NOT EXISTS idx_admissions_assessments_interviewer ON admissions_assessments (school_id, interviewer_id);

-- Sections & Subjects
CREATE INDEX IF NOT EXISTS idx_sections_school_class ON sections (school_id, class_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_school_class ON class_subjects (school_id, class_id, subject_id);

-- Student Relationships & Documents
CREATE INDEX IF NOT EXISTS idx_student_guardians_school_student ON student_guardians (school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_guardians_guardian ON student_guardians (school_id, guardian_id);
CREATE INDEX IF NOT EXISTS idx_student_siblings_school_student ON student_siblings (school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_documents_school_student ON student_documents (school_id, student_id);

-- Exams & Academics
CREATE INDEX IF NOT EXISTS idx_exam_marks_school_schedule_student ON exam_marks (school_id, exam_schedule_id, student_id);
CREATE INDEX IF NOT EXISTS idx_exam_remarks_school_exam_student ON exam_remarks (school_id, exam_id, student_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_school_hw_student ON homework_submissions (school_id, homework_id, student_id);

-- Comms & Notices
CREATE INDEX IF NOT EXISTS idx_notice_reads_school_notice_user ON notice_reads (school_id, notice_id, user_id);
CREATE INDEX IF NOT EXISTS idx_event_rsvps_school_event_user ON event_rsvps (school_id, event_id, user_id);

-- Fee & Finance Items
CREATE INDEX IF NOT EXISTS idx_fee_structure_items_school_struct ON fee_structure_items (school_id, fee_structure_id);
CREATE INDEX IF NOT EXISTS idx_student_fee_demand_items_school_demand ON student_fee_demand_items (school_id, demand_id);
CREATE INDEX IF NOT EXISTS idx_fee_payment_items_school_pmt ON fee_payment_items (school_id, payment_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_school_entry_account ON journal_lines (school_id, journal_entry_id, account_id);

-- Payroll & HR
CREATE INDEX IF NOT EXISTS idx_payroll_line_items_school_run_staff ON payroll_line_items (school_id, payroll_run_id, staff_id);
CREATE INDEX IF NOT EXISTS idx_job_applicants_school_job ON job_applicants (school_id, job_id);

-- Facilities & Logistics
CREATE INDEX IF NOT EXISTS idx_transport_stops_school_route ON transport_stops (school_id, route_id);
CREATE INDEX IF NOT EXISTS idx_hostel_rooms_school_bldg ON hostel_rooms (school_id, building_id);

