-- 0002_phase2.sql: EduGex ERP Phase 2 Schema Extensions for Cloudflare D1
-- Attendance, Timetable, Exams & Grading, Teaching Tools, Communication, Library & Conduct

-- ============================================================================
-- 1. ATTENDANCE & LEAVES
-- ============================================================================

CREATE TABLE IF NOT EXISTS student_attendance (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  status TEXT NOT NULL, -- present, absent, late, half_day, leave
  period_number INTEGER, -- NULL for full day, 1..8 for period-wise
  remarks TEXT,
  marked_by_staff_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_student_attendance_school_date ON student_attendance(school_id, date);
CREATE INDEX IF NOT EXISTS idx_student_attendance_class_date ON student_attendance(class_id, section_id, date);
CREATE INDEX IF NOT EXISTS idx_student_attendance_student ON student_attendance(student_id);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  status TEXT NOT NULL, -- present, absent, late, half_day, on_leave
  check_in_time TEXT, -- HH:mm
  check_out_time TEXT, -- HH:mm
  remarks TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_staff_attendance_school_date ON staff_attendance(school_id, date);
CREATE INDEX IF NOT EXISTS idx_staff_attendance_staff ON staff_attendance(staff_id);

CREATE TABLE IF NOT EXISTS staff_leave_balances (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  leave_type TEXT NOT NULL, -- casual, medical, earned, duty, maternity
  total_days REAL NOT NULL DEFAULT 12,
  used_days REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_staff_leave_bal ON staff_leave_balances(school_id, staff_id);

CREATE TABLE IF NOT EXISTS leave_applications (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  applicant_type TEXT NOT NULL, -- staff, student
  applicant_id TEXT NOT NULL, -- staff_id or guardian/student user_id
  student_id TEXT, -- populated when applicant_type = 'student'
  leave_type TEXT NOT NULL, -- sick, casual, medical, family, other
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  reviewed_by_user_id TEXT,
  review_remarks TEXT,
  applied_at TEXT NOT NULL,
  reviewed_at TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_leave_applications_school ON leave_applications(school_id, status);
CREATE INDEX IF NOT EXISTS idx_leave_applications_student ON leave_applications(student_id);

-- ============================================================================
-- 2. TIMETABLE & SUBSTITUTIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS periods (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  period_number INTEGER NOT NULL, -- 0 for assembly/break, 1..8 for teaching
  start_time TEXT NOT NULL, -- HH:mm (24h)
  end_time TEXT NOT NULL,
  is_break INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_periods_school ON periods(school_id, period_number);

CREATE TABLE IF NOT EXISTS timetable_entries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  day_of_week TEXT NOT NULL, -- monday, tuesday, wednesday, thursday, friday, saturday
  period_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  room_number TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES periods(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_timetable_section ON timetable_entries(school_id, class_id, section_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_timetable_teacher ON timetable_entries(school_id, teacher_id, day_of_week);

CREATE TABLE IF NOT EXISTS teacher_substitutions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  timetable_entry_id TEXT NOT NULL,
  original_teacher_id TEXT NOT NULL,
  substitute_teacher_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned', -- assigned, completed, cancelled
  remarks TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (timetable_entry_id) REFERENCES timetable_entries(id) ON DELETE CASCADE,
  FOREIGN KEY (original_teacher_id) REFERENCES staff(id) ON DELETE CASCADE,
  FOREIGN KEY (substitute_teacher_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_teacher_substitutions ON teacher_substitutions(school_id, date);

-- ============================================================================
-- 3. EXAMS, ASSESSMENTS, GRADING & SEATING
-- ============================================================================

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  term_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- unit_test, mid_term, final, practical, internal
  weightage REAL NOT NULL DEFAULT 100.0,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, scheduled, marks_entry, moderation, published
  publish_date TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (term_id) REFERENCES terms(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exams_school ON exams(school_id, academic_year_id);

CREATE TABLE IF NOT EXISTS exam_schedules (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  max_marks REAL NOT NULL DEFAULT 100.0,
  pass_marks REAL NOT NULL DEFAULT 33.0,
  room_number TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exam_schedules ON exam_schedules(school_id, exam_id, class_id);

CREATE TABLE IF NOT EXISTS exam_seating_plans (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  exam_schedule_id TEXT,
  room_number TEXT NOT NULL,
  desk_number TEXT NOT NULL,
  student_id TEXT NOT NULL,
  seat_label TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exam_seating ON exam_seating_plans(school_id, exam_id, room_number);

CREATE TABLE IF NOT EXISTS exam_marks (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_schedule_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  marks_obtained REAL, -- NULL if absent or exempt
  is_absent INTEGER NOT NULL DEFAULT 0,
  is_exempt INTEGER NOT NULL DEFAULT 0,
  grade TEXT NOT NULL DEFAULT 'F',
  grade_point REAL NOT NULL DEFAULT 0.0,
  remarks TEXT,
  is_locked INTEGER NOT NULL DEFAULT 0,
  entered_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_schedule_id) REFERENCES exam_schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (entered_by_staff_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exam_marks_schedule ON exam_marks(exam_schedule_id);
CREATE INDEX IF NOT EXISTS idx_exam_marks_student ON exam_marks(student_id);

CREATE TABLE IF NOT EXISTS mark_unlock_requests (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_schedule_id TEXT NOT NULL,
  requested_by_staff_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  reviewed_by_user_id TEXT,
  review_remarks TEXT,
  requested_at TEXT NOT NULL,
  reviewed_at TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_schedule_id) REFERENCES exam_schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (requested_by_staff_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_mark_unlock_req ON mark_unlock_requests(school_id, status);

CREATE TABLE IF NOT EXISTS co_scholastic_grades (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  term_id TEXT NOT NULL,
  activity_name TEXT NOT NULL, -- Work Education, Art Education, Health & Physical, Discipline
  grade TEXT NOT NULL, -- A, B, C, D, E
  remarks TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (term_id) REFERENCES terms(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_co_scholastic ON co_scholastic_grades(school_id, student_id, term_id);

CREATE TABLE IF NOT EXISTS exam_remarks (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  class_teacher_remarks TEXT,
  principal_remarks TEXT,
  promoted_to_class_id TEXT,
  result_status TEXT NOT NULL DEFAULT 'passed', -- passed, compartment, essential_repeat, withheld
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_exam_remarks ON exam_remarks(exam_id, student_id);

-- ============================================================================
-- 4. TEACHING TOOLS (SYLLABUS, HOMEWORK, STUDY MATERIAL)
-- ============================================================================

CREATE TABLE IF NOT EXISTS syllabus_topics (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  chapter_number INTEGER NOT NULL,
  chapter_title TEXT NOT NULL,
  topic_title TEXT NOT NULL,
  planned_classes INTEGER NOT NULL DEFAULT 4,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  remarks TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_syllabus ON syllabus_topics(school_id, class_id, subject_id);

CREATE TABLE IF NOT EXISTS homework (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  attachment_url TEXT,
  assigned_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  max_score REAL DEFAULT 10.0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_homework ON homework(school_id, class_id, section_id, due_date);

CREATE TABLE IF NOT EXISTS homework_submissions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  homework_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  submission_text TEXT,
  attachment_url TEXT,
  submitted_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted', -- submitted, late, evaluated
  score REAL,
  feedback TEXT,
  evaluated_by_staff_id TEXT,
  evaluated_at TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (homework_id) REFERENCES homework(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_homework_submissions ON homework_submissions(homework_id, student_id);

CREATE TABLE IF NOT EXISTS study_materials (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'pdf', -- pdf, notes, docx, slide
  uploaded_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_study_materials ON study_materials(school_id, class_id, subject_id);

-- ============================================================================
-- 5. COMMUNICATION, NOTICES, MESSAGING, PTM & EVENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS notices (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  audience_type TEXT NOT NULL DEFAULT 'all', -- all, class, section, role, individual
  target_id TEXT, -- class_id or role name
  priority TEXT NOT NULL DEFAULT 'normal', -- normal, important, urgent
  attachment_url TEXT,
  published_at TEXT NOT NULL,
  published_by_user_id TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notices_school ON notices(school_id, published_at);

CREATE TABLE IF NOT EXISTS notice_reads (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  notice_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (notice_id) REFERENCES notices(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notice_reads ON notice_reads(notice_id, user_id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  sender_user_id TEXT NOT NULL,
  recipient_user_id TEXT NOT NULL,
  student_id TEXT,
  body TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(school_id, thread_id, sent_at);

CREATE TABLE IF NOT EXISTS ptm_slots (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  start_time TEXT NOT NULL, -- HH:mm
  end_time TEXT NOT NULL, -- HH:mm
  student_id TEXT,
  parent_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open, booked, completed, cancelled
  meeting_mode TEXT NOT NULL DEFAULT 'in_person', -- in_person, video_link
  notes TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_ptm_slots ON ptm_slots(school_id, teacher_id, date);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  location TEXT,
  target_audience TEXT NOT NULL DEFAULT 'all', -- all, students, parents, staff
  rsvp_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_events_school ON events(school_id, start_date);

CREATE TABLE IF NOT EXISTS event_rsvps (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'attending', -- attending, declined, tentative
  notes TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_event_rsvps ON event_rsvps(event_id, user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system', -- attendance, exam, homework, notice, system
  link_url TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notifications ON notifications(school_id, user_id, is_read);

-- ============================================================================
-- 6. LIBRARY & WELLBEING (CONDUCT / ACHIEVEMENTS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS library_books (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  isbn TEXT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT,
  category TEXT NOT NULL DEFAULT 'General',
  total_copies INTEGER NOT NULL DEFAULT 1,
  available_copies INTEGER NOT NULL DEFAULT 1,
  shelf_location TEXT,
  call_number TEXT,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_library_books ON library_books(school_id, title);

CREATE TABLE IF NOT EXISTS book_issues (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  borrower_type TEXT NOT NULL, -- student, staff
  borrower_id TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  due_date TEXT NOT NULL,
  returned_at TEXT,
  fine_amount REAL NOT NULL DEFAULT 0.0,
  fine_status TEXT NOT NULL DEFAULT 'none', -- none, pending, paid, waived
  issued_by_staff_id TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES library_books(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_book_issues ON book_issues(school_id, borrower_id, returned_at);

CREATE TABLE IF NOT EXISTS student_conduct_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  type TEXT NOT NULL, -- achievement, disciplinary
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity_or_level TEXT NOT NULL, -- minor, major, critical / school, zonal, national, international
  action_taken TEXT,
  date TEXT NOT NULL,
  recorded_by_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (recorded_by_staff_id) REFERENCES staff(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_student_conduct ON student_conduct_logs(school_id, student_id, type);

