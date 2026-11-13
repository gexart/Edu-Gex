import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// ============================================================================
// PHASE 1 TABLES
// ============================================================================

export const schools = sqliteTable('schools', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  affiliationNumber: text('affiliation_number').notNull(),
  board: text('board').notNull().default('CBSE'),
  logoUrl: text('logo_url'),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  website: text('website'),
  addressJson: text('address_json').notNull(),
  letterheadJson: text('letterhead_json').notNull(),
  admissionNoPattern: text('admission_no_pattern').notNull().default('{PREFIX}/{YEAR}/{SEQ:4}'),
  admissionNoPrefix: text('admission_no_prefix').notNull().default('THA'),
  admissionNoSeq: integer('admission_no_seq').notNull().default(1),
  currency: text('currency').notNull().default('INR'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  notificationSettingsJson: text('notification_settings_json'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const academicYears = sqliteTable('academic_years', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isCurrent: integer('is_current', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const terms = sqliteTable('terms', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
});

export const holidays = sqliteTable('holidays', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  type: text('type').notNull().default('gazetted'),
});

export const houses = sqliteTable('houses', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  motto: text('motto'),
});

export const gradingSchemes = sqliteTable('grading_schemes', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  gradesJson: text('grades_json').notNull(),
});

export const roles = sqliteTable('roles', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
  permissionsJson: text('permissions_json').notNull(),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  role: text('role').notNull(),
  avatarUrl: text('avatar_url'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  mustChangePassword: integer('must_change_password', { mode: 'boolean' }).notNull().default(false),
  totpSecret: text('totp_secret'),
  totpEnabled: integer('totp_enabled', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const classes = sqliteTable('classes', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  stage: text('stage').notNull().default('SECONDARY'),
  displayOrder: integer('display_order').notNull(),
});

export const sections = sqliteTable('sections', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  name: text('name').notNull(),
  capacity: integer('capacity').notNull().default(40),
  classTeacherId: text('class_teacher_id'),
  roomNumber: text('room_number'),
});

export const subjects = sqliteTable('subjects', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  type: text('type').notNull().default('scholastic'),
  isElective: integer('is_elective', { mode: 'boolean' }).notNull().default(false),
  description: text('description'),
});

export const classSubjects = sqliteTable('class_subjects', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  teacherId: text('teacher_id'),
  isElective: integer('is_elective', { mode: 'boolean' }).notNull().default(false),
  periodsPerWeek: integer('periods_per_week').notNull().default(5),
});

export const students = sqliteTable('students', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  admissionNo: text('admission_no').notNull(),
  rollNo: text('roll_no'),
  firstName: text('first_name').notNull(),
  middleName: text('middle_name'),
  lastName: text('last_name').notNull(),
  dob: text('dob').notNull(),
  gender: text('gender').notNull(),
  bloodGroup: text('blood_group'),
  category: text('category').notNull().default('GENERAL'),
  aadhaarNumber: text('aadhaar_number'),
  nationality: text('nationality').notNull().default('Indian'),
  religion: text('religion'),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  houseId: text('house_id'),
  photoUrl: text('photo_url'),
  addressJson: text('address_json').notNull(),
  permanentAddressJson: text('permanent_address_json'),
  medicalJson: text('medical_json'),
  previousSchoolJson: text('previous_school_json'),
  status: text('status').notNull().default('active'),
  userId: text('user_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const guardians = sqliteTable('guardians', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  relation: text('relation').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  occupation: text('occupation'),
  employer: text('employer'),
  annualIncome: real('annual_income'),
  aadhaarNumber: text('aadhaar_number'),
  addressJson: text('address_json'),
  userId: text('user_id'),
  createdAt: text('created_at').notNull(),
});

export const studentGuardians = sqliteTable('student_guardians', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  guardianId: text('guardian_id').notNull(),
  isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  isEmergencyContact: integer('is_emergency_contact', { mode: 'boolean' }).notNull().default(false),
});

export const studentSiblings = sqliteTable('student_siblings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  siblingStudentId: text('sibling_student_id').notNull(),
});

export const staff = sqliteTable('staff', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  empCode: text('emp_code').notNull(),
  userId: text('user_id'),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  gender: text('gender').notNull(),
  dob: text('dob').notNull(),
  joiningDate: text('joining_date').notNull(),
  designation: text('designation').notNull(),
  department: text('department').notNull(),
  isTeaching: integer('is_teaching', { mode: 'boolean' }).notNull().default(true),
  qualificationsJson: text('qualifications_json'),
  salaryBand: text('salary_band'),
  photoUrl: text('photo_url'),
  addressJson: text('address_json'),
  status: text('status').notNull().default('active'),
  createdAt: text('created_at').notNull(),
});

export const admissionsEnquiries = sqliteTable('admissions_enquiries', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  seekingClassId: text('seeking_class_id').notNull(),
  studentName: text('student_name').notNull(),
  parentName: text('parent_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  source: text('source').notNull(),
  status: text('status').notNull().default('new'),
  notes: text('notes'),
  followUpDate: text('follow_up_date'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const admissionsApplications = sqliteTable('admissions_applications', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  enquiryId: text('enquiry_id'),
  academicYearId: text('academic_year_id').notNull(),
  seekingClassId: text('seeking_class_id').notNull(),
  applicantFirstName: text('applicant_first_name').notNull(),
  applicantLastName: text('applicant_last_name').notNull(),
  dob: text('dob').notNull(),
  gender: text('gender').notNull(),
  fatherName: text('father_name').notNull(),
  fatherPhone: text('father_phone').notNull(),
  fatherEmail: text('father_email'),
  motherName: text('mother_name').notNull(),
  motherPhone: text('mother_phone'),
  residentialAddressJson: text('residential_address_json').notNull(),
  previousSchoolName: text('previous_school_name'),
  previousClassPassed: text('previous_class_passed'),
  checklistBirthCert: integer('checklist_birth_cert', { mode: 'boolean' }).notNull().default(false),
  checklistMarksheet: integer('checklist_marksheet', { mode: 'boolean' }).notNull().default(false),
  checklistTc: integer('checklist_tc', { mode: 'boolean' }).notNull().default(false),
  checklistAadhaar: integer('checklist_aadhaar', { mode: 'boolean' }).notNull().default(false),
  checklistPhoto: integer('checklist_photo', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('submitted'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const admissionsAssessments = sqliteTable('admissions_assessments', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  applicationId: text('application_id').notNull(),
  scheduledAt: text('scheduled_at').notNull(),
  interviewerId: text('interviewer_id'),
  venue: text('venue'),
  score: real('score'),
  remarks: text('remarks'),
  recommendation: text('recommendation').notNull().default('pending'),
  createdAt: text('created_at').notNull(),
});

export const studentDocuments = sqliteTable('student_documents', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  documentType: text('document_type').notNull(),
  fileKey: text('file_key').notNull(),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: text('mime_type').notNull(),
  uploadedAt: text('uploaded_at').notNull(),
});

export const certificates = sqliteTable('certificates', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  type: text('type').notNull(),
  certificateNo: text('certificate_no').notNull(),
  issueDate: text('issue_date').notNull(),
  dataJson: text('data_json').notNull(),
  issuedBy: text('issued_by').notNull(),
  createdAt: text('created_at').notNull(),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  userId: text('user_id').notNull(),
  userEmail: text('user_email').notNull(),
  userRole: text('user_role').notNull(),
  impersonatedBy: text('impersonated_by'),
  action: text('action').notNull(),
  resource: text('resource').notNull(),
  resourceId: text('resource_id'),
  oldValuesJson: text('old_values_json'),
  newValuesJson: text('new_values_json'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// PHASE 2 SCHEMA EXTENSIONS
// ============================================================================

// 1. Attendance & Leaves
export const studentAttendance = sqliteTable('student_attendance', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  date: text('date').notNull(),
  status: text('status').notNull(), // present, absent, late, half_day, leave
  periodNumber: integer('period_number'),
  remarks: text('remarks'),
  markedByStaffId: text('marked_by_staff_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const staffAttendance = sqliteTable('staff_attendance', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  date: text('date').notNull(),
  status: text('status').notNull(), // present, absent, late, half_day, on_leave
  checkInTime: text('check_in_time'),
  checkOutTime: text('check_out_time'),
  remarks: text('remarks'),
  createdAt: text('created_at').notNull(),
});

export const staffLeaveBalances = sqliteTable('staff_leave_balances', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  leaveType: text('leave_type').notNull(),
  totalDays: real('total_days').notNull().default(12),
  usedDays: real('used_days').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const leaveApplications = sqliteTable('leave_applications', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  applicantType: text('applicant_type').notNull(), // staff, student
  applicantId: text('applicant_id').notNull(),
  studentId: text('student_id'),
  leaveType: text('leave_type').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // pending, approved, rejected
  reviewedByUserId: text('reviewed_by_user_id'),
  reviewRemarks: text('review_remarks'),
  appliedAt: text('applied_at').notNull(),
  reviewedAt: text('reviewed_at'),
});

// 2. Timetable & Substitutions
export const periods = sqliteTable('periods', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  periodNumber: integer('period_number').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  isBreak: integer('is_break', { mode: 'boolean' }).notNull().default(false),
});

export const timetableEntries = sqliteTable('timetable_entries', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  dayOfWeek: text('day_of_week').notNull(), // monday, tuesday, wednesday, thursday, friday, saturday
  periodId: text('period_id').notNull(),
  subjectId: text('subject_id').notNull(),
  teacherId: text('teacher_id').notNull(),
  roomNumber: text('room_number'),
});

export const teacherSubstitutions = sqliteTable('teacher_substitutions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  date: text('date').notNull(),
  timetableEntryId: text('timetable_entry_id').notNull(),
  originalTeacherId: text('original_teacher_id').notNull(),
  substituteTeacherId: text('substitute_teacher_id').notNull(),
  status: text('status').notNull().default('assigned'), // assigned, completed, cancelled
  remarks: text('remarks'),
  createdAt: text('created_at').notNull(),
});

// 3. Exams, Assessments, Grading & Seating
export const exams = sqliteTable('exams', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  termId: text('term_id').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // unit_test, mid_term, final, practical, internal
  weightage: real('weightage').notNull().default(100.0),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull().default('draft'), // draft, scheduled, marks_entry, moderation, published
  publishDate: text('publish_date'),
  createdAt: text('created_at').notNull(),
});

export const examSchedules = sqliteTable('exam_schedules', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  examDate: text('exam_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  maxMarks: real('max_marks').notNull().default(100.0),
  passMarks: real('pass_marks').notNull().default(33.0),
  roomNumber: text('room_number'),
});

export const examSeatingPlans = sqliteTable('exam_seating_plans', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  examScheduleId: text('exam_schedule_id'),
  roomNumber: text('room_number').notNull(),
  deskNumber: text('desk_number').notNull(),
  studentId: text('student_id').notNull(),
  seatLabel: text('seat_label').notNull(),
});

export const examMarks = sqliteTable('exam_marks', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examScheduleId: text('exam_schedule_id').notNull(),
  studentId: text('student_id').notNull(),
  marksObtained: real('marks_obtained'),
  isAbsent: integer('is_absent', { mode: 'boolean' }).notNull().default(false),
  isExempt: integer('is_exempt', { mode: 'boolean' }).notNull().default(false),
  grade: text('grade').notNull().default('F'),
  gradePoint: real('grade_point').notNull().default(0.0),
  remarks: text('remarks'),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  enteredByStaffId: text('entered_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const markUnlockRequests = sqliteTable('mark_unlock_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examScheduleId: text('exam_schedule_id').notNull(),
  requestedByStaffId: text('requested_by_staff_id').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // pending, approved, rejected
  reviewedByUserId: text('reviewed_by_user_id'),
  reviewRemarks: text('review_remarks'),
  requestedAt: text('requested_at').notNull(),
  reviewedAt: text('reviewed_at'),
});

export const coScholasticGrades = sqliteTable('co_scholastic_grades', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  termId: text('term_id').notNull(),
  activityName: text('activity_name').notNull(),
  grade: text('grade').notNull(), // A, B, C, D, E
  remarks: text('remarks'),
  createdAt: text('created_at').notNull(),
});

export const examRemarks = sqliteTable('exam_remarks', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  studentId: text('student_id').notNull(),
  classTeacherRemarks: text('class_teacher_remarks'),
  principalRemarks: text('principal_remarks'),
  promotedToClassId: text('promoted_to_class_id'),
  resultStatus: text('result_status').notNull().default('passed'), // passed, compartment, essential_repeat, withheld
});

// 4. Teaching Tools
export const syllabusTopics = sqliteTable('syllabus_topics', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  chapterNumber: integer('chapter_number').notNull(),
  chapterTitle: text('chapter_title').notNull(),
  topicTitle: text('topic_title').notNull(),
  plannedClasses: integer('planned_classes').notNull().default(4),
  isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(false),
  completedAt: text('completed_at'),
  remarks: text('remarks'),
});

export const homework = sqliteTable('homework', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  subjectId: text('subject_id').notNull(),
  teacherId: text('teacher_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  attachmentUrl: text('attachment_url'),
  assignedDate: text('assigned_date').notNull(),
  dueDate: text('due_date').notNull(),
  maxScore: real('max_score').default(10.0),
  createdAt: text('created_at').notNull(),
});

export const homeworkSubmissions = sqliteTable('homework_submissions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  homeworkId: text('homework_id').notNull(),
  studentId: text('student_id').notNull(),
  submissionText: text('submission_text'),
  attachmentUrl: text('attachment_url'),
  submittedAt: text('submitted_at').notNull(),
  status: text('status').notNull().default('submitted'), // submitted, late, evaluated
  score: real('score'),
  feedback: text('feedback'),
  evaluatedByStaffId: text('evaluated_by_staff_id'),
  evaluatedAt: text('evaluated_at'),
});

export const studyMaterials = sqliteTable('study_materials', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  fileUrl: text('file_url').notNull(),
  fileType: text('file_type').notNull().default('pdf'),
  uploadedByStaffId: text('uploaded_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

// 5. Communication, Notices, Messaging, PTM & Events
export const notices = sqliteTable('notices', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  audienceType: text('audience_type').notNull().default('all'), // all, class, section, role, individual
  targetId: text('target_id'),
  priority: text('priority').notNull().default('normal'), // normal, important, urgent
  attachmentUrl: text('attachment_url'),
  publishedAt: text('published_at').notNull(),
  publishedByUserId: text('published_by_user_id').notNull(),
});

export const noticeReads = sqliteTable('notice_reads', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  noticeId: text('notice_id').notNull(),
  userId: text('user_id').notNull(),
  readAt: text('read_at').notNull(),
});

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  threadId: text('thread_id').notNull(),
  senderUserId: text('sender_user_id').notNull(),
  recipientUserId: text('recipient_user_id').notNull(),
  studentId: text('student_id'),
  body: text('body').notNull(),
  sentAt: text('sent_at').notNull(),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
});

export const ptmSlots = sqliteTable('ptm_slots', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  teacherId: text('teacher_id').notNull(),
  date: text('date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  studentId: text('student_id'),
  parentUserId: text('parent_user_id'),
  status: text('status').notNull().default('open'), // open, booked, completed, cancelled
  meetingMode: text('meeting_mode').notNull().default('in_person'),
  notes: text('notes'),
});

export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  location: text('location'),
  targetAudience: text('target_audience').notNull().default('all'),
  rsvpEnabled: integer('rsvp_enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const eventRsvps = sqliteTable('event_rsvps', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  eventId: text('event_id').notNull(),
  userId: text('user_id').notNull(),
  status: text('status').notNull().default('attending'), // attending, declined, tentative
  notes: text('notes'),
  updatedAt: text('updated_at').notNull(),
});

export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('system'), // attendance, exam, homework, notice, system
  linkUrl: text('link_url'),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

// 6. Library & Wellbeing
export const libraryBooks = sqliteTable('library_books', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  isbn: text('isbn'),
  title: text('title').notNull(),
  author: text('author').notNull(),
  publisher: text('publisher'),
  category: text('category').notNull().default('General'),
  totalCopies: integer('total_copies').notNull().default(1),
  availableCopies: integer('available_copies').notNull().default(1),
  shelfLocation: text('shelf_location'),
  callNumber: text('call_number'),
});

export const bookIssues = sqliteTable('book_issues', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  bookId: text('book_id').notNull(),
  borrowerType: text('borrower_type').notNull(), // student, staff
  borrowerId: text('borrower_id').notNull(),
  issuedAt: text('issued_at').notNull(),
  dueDate: text('due_date').notNull(),
  returnedAt: text('returned_at'),
  fineAmount: real('fine_amount').notNull().default(0.0),
  fineStatus: text('fine_status').notNull().default('none'), // none, pending, paid, waived
  issuedByStaffId: text('issued_by_staff_id').notNull(),
});

export const studentConductLogs = sqliteTable('student_conduct_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  type: text('type').notNull(), // achievement, disciplinary
  title: text('title').notNull(),
  description: text('description').notNull(),
  severityOrLevel: text('severity_or_level').notNull(), // minor, major, critical / school, zonal, national, international
  actionTaken: text('action_taken'),
  date: text('date').notNull(),
  recordedByStaffId: text('recorded_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

// ==========================================
// PHASE 3: FEES, ACCOUNTS, PAYROLL, TRANSPORT,
// HOSTEL, INVENTORY, HR & HARDENING
// (All money values stored as integer paise)
// ==========================================

// 1. Fee Management Tables
export const feeHeads = sqliteTable('fee_heads', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  description: text('description'),
  isRecurring: integer('is_recurring', { mode: 'boolean' }).notNull().default(true),
  accountId: text('account_id'),
  status: text('status').notNull().default('active'),
});

export const feeStructures = sqliteTable('fee_structures', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  classId: text('class_id').notNull(),
  category: text('category').notNull().default('general'),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull(),
});

export const feeStructureItems = sqliteTable('fee_structure_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  feeStructureId: text('fee_structure_id').notNull(),
  feeHeadId: text('fee_head_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  periodicity: text('periodicity').notNull().default('quarterly'), // one_time, monthly, quarterly, half_yearly, annual
});

export const feeInstallments = sqliteTable('fee_installments', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  name: text('name').notNull(),
  dueDate: text('due_date').notNull(),
  lateFeeGraceDays: integer('late_fee_grace_days').notNull().default(10),
  lateFeePerDayPaise: integer('late_fee_per_day_paise').notNull().default(5000), // ₹50/day
  maxLateFeePaise: integer('max_late_fee_paise').notNull().default(100000), // ₹1,000 max
});

export const feeConcessions = sqliteTable('fee_concessions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // percentage, fixed_amount
  value: real('value').notNull(),
  feeHeadId: text('fee_head_id'),
  description: text('description'),
});

export const studentConcessions = sqliteTable('student_concessions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  feeConcessionId: text('fee_concession_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  status: text('status').notNull().default('approved'), // pending, approved, rejected
  approvedByStaffId: text('approved_by_staff_id'),
  reason: text('reason'),
});

export const studentFeeDemands = sqliteTable('student_fee_demands', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  installmentId: text('installment_id').notNull(),
  grossAmountPaise: integer('gross_amount_paise').notNull(),
  concessionAmountPaise: integer('concession_amount_paise').notNull().default(0),
  fineAmountPaise: integer('fine_amount_paise').notNull().default(0),
  netAmountPaise: integer('net_amount_paise').notNull(),
  paidAmountPaise: integer('paid_amount_paise').notNull().default(0),
  status: text('status').notNull().default('pending'), // pending, partially_paid, paid, overdue, cancelled
  dueDate: text('due_date').notNull(),
  createdAt: text('created_at').notNull(),
});

export const studentFeeDemandItems = sqliteTable('student_fee_demand_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  demandId: text('demand_id').notNull(),
  feeHeadId: text('fee_head_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  concessionAmountPaise: integer('concession_amount_paise').notNull().default(0),
  netAmountPaise: integer('net_amount_paise').notNull(),
});

export const feeReceiptSequences = sqliteTable('fee_receipt_sequences', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  lastNumber: integer('last_number').notNull().default(0),
  prefix: text('prefix').notNull().default('REC'),
});

export const feePayments = sqliteTable('fee_payments', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  receiptNo: text('receipt_no').notNull(),
  studentId: text('student_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  demandId: text('demand_id'),
  amountPaise: integer('amount_paise').notNull(),
  paymentMode: text('payment_mode').notNull(), // cash, cheque, upi, card, net_banking, demand_draft
  referenceNo: text('reference_no'),
  bankName: text('bank_name'),
  paymentDate: text('payment_date').notNull(),
  collectedByUserId: text('collected_by_user_id').notNull(),
  status: text('status').notNull().default('success'), // success, reversed, refunded
  reversalReason: text('reversal_reason'),
  reversedAt: text('reversed_at'),
  journalEntryId: text('journal_entry_id'),
  remarks: text('remarks'),
  createdAt: text('created_at').notNull(),
});

export const feePaymentItems = sqliteTable('fee_payment_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  paymentId: text('payment_id').notNull(),
  feeHeadId: text('fee_head_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
});

export const paymentGatewayOrders = sqliteTable('payment_gateway_orders', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  demandId: text('demand_id').notNull(),
  orderId: text('order_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('created'), // created, paid, failed
  paymentId: text('payment_id'),
  signature: text('signature'),
  createdAt: text('created_at').notNull(),
});

// 2. Double-Entry Bookkeeping Tables
export const accountsChart = sqliteTable('accounts_chart', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // asset, liability, equity, income, expense
  parentId: text('parent_id'),
  balancePaise: integer('balance_paise').notNull().default(0),
  isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('active'),
});

export const journalEntries = sqliteTable('journal_entries', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  entryNumber: text('entry_number').notNull(),
  entryDate: text('entry_date').notNull(),
  narration: text('narration').notNull(),
  source: text('source').notNull(), // fee_receipt, expense, payroll, manual_adjustment, reversal
  sourceId: text('source_id'),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  createdByUserId: text('created_by_user_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const journalLines = sqliteTable('journal_lines', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  journalEntryId: text('journal_entry_id').notNull(),
  accountId: text('account_id').notNull(),
  entryType: text('entry_type').notNull(), // debit, credit
  amountPaise: integer('amount_paise').notNull(),
});

export const vendors = sqliteTable('vendors', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(), // stationery, lab_supplies, uniform, maintenance, it_services, bus_fuel
  contactPerson: text('contact_person'),
  phone: text('phone'),
  email: text('email'),
  gstin: text('gstin'),
  pan: text('pan'),
  bankDetailsJson: text('bank_details_json'),
  status: text('status').notNull().default('active'),
});

export const purchaseBills = sqliteTable('purchase_bills', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  vendorId: text('vendor_id').notNull(),
  billNumber: text('bill_number').notNull(),
  billDate: text('bill_date').notNull(),
  dueDate: text('due_date').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  attachmentUrl: text('attachment_url'),
  status: text('status').notNull().default('submitted'), // submitted, approved, rejected, paid
  approvedByUserId: text('approved_by_user_id'),
  paymentMode: text('payment_mode'),
  paymentDate: text('payment_date'),
  journalEntryId: text('journal_entry_id'),
  createdAt: text('created_at').notNull(),
});

export const budgets = sqliteTable('budgets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  accountId: text('account_id').notNull(),
  allocatedPaise: integer('allocated_paise').notNull(),
  spentPaise: integer('spent_paise').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const financialYearLocks = sqliteTable('financial_year_locks', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  financialYear: text('financial_year').notNull(),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  lockedAt: text('locked_at'),
  lockedByUserId: text('locked_by_user_id'),
});

// 3. Payroll Tables
export const salaryComponents = sqliteTable('salary_components', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // earning, deduction
  calculationType: text('calculation_type').notNull(), // flat, percentage_of_basic
  defaultValue: real('default_value').notNull(),
  isStatutory: integer('is_statutory', { mode: 'boolean' }).notNull().default(false),
});

export const staffSalaryStructures = sqliteTable('staff_salary_structures', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  basicPaise: integer('basic_paise').notNull(),
  daPaise: integer('da_paise').notNull().default(0),
  hraPaise: integer('hra_paise').notNull().default(0),
  allowancesPaise: integer('allowances_paise').notNull().default(0),
  pfApplicable: integer('pf_applicable', { mode: 'boolean' }).notNull().default(true),
  esiApplicable: integer('esi_applicable', { mode: 'boolean' }).notNull().default(false),
  ptApplicable: integer('pt_applicable', { mode: 'boolean' }).notNull().default(true),
  tdsMonthlyPaise: integer('tds_monthly_paise').notNull().default(0),
  effectiveDate: text('effective_date').notNull(),
});

export const payrollRuns = sqliteTable('payroll_runs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  month: integer('month').notNull(),
  year: integer('year').notNull(),
  workingDays: integer('working_days').notNull().default(26),
  totalGrossPaise: integer('total_gross_paise').notNull(),
  totalDeductionsPaise: integer('total_deductions_paise').notNull(),
  totalNetPaise: integer('total_net_paise').notNull(),
  status: text('status').notNull().default('draft'), // draft, approved, disbursed
  processedByUserId: text('processed_by_user_id').notNull(),
  disbursedAt: text('disbursed_at'),
  journalEntryId: text('journal_entry_id'),
  createdAt: text('created_at').notNull(),
});

export const payrollLineItems = sqliteTable('payroll_line_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  payrollRunId: text('payroll_run_id').notNull(),
  staffId: text('staff_id').notNull(),
  daysWorked: real('days_worked').notNull(),
  daysAbsentUnpaid: real('days_absent_unpaid').notNull().default(0),
  grossPayPaise: integer('gross_pay_paise').notNull(),
  pfDeductionPaise: integer('pf_deduction_paise').notNull().default(0),
  esiDeductionPaise: integer('esi_deduction_paise').notNull().default(0),
  ptDeductionPaise: integer('pt_deduction_paise').notNull().default(0),
  tdsDeductionPaise: integer('tds_deduction_paise').notNull().default(0),
  loanDeductionPaise: integer('loan_deduction_paise').notNull().default(0),
  netPayPaise: integer('net_pay_paise').notNull(),
  payslipNumber: text('payslip_number').notNull(),
  status: text('status').notNull().default('calculated'),
});

export const staffSalaryAdvances = sqliteTable('staff_salary_advances', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  monthlyDeductionPaise: integer('monthly_deduction_paise').notNull(),
  balancePaise: integer('balance_paise').notNull(),
  reason: text('reason'),
  status: text('status').notNull().default('active'), // active, repaid
  disbursedAt: text('disbursed_at').notNull(),
});

// 4. Transport & Hostel Tables
export const transportRoutes = sqliteTable('transport_routes', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  routeName: text('route_name').notNull(),
  routeCode: text('route_code').notNull(),
  startLocation: text('start_location').notNull(),
  endLocation: text('end_location').notNull(),
  monthlyFarePaise: integer('monthly_fare_paise').notNull(),
});

export const transportStops = sqliteTable('transport_stops', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  routeId: text('route_id').notNull(),
  stopName: text('stop_name').notNull(),
  stopOrder: integer('stop_order').notNull(),
  pickupTime: text('pickup_time').notNull(),
  dropTime: text('drop_time').notNull(),
  farePaise: integer('fare_paise').notNull(),
});

export const transportVehicles = sqliteTable('transport_vehicles', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  vehicleNumber: text('vehicle_number').notNull(),
  routeId: text('route_id'),
  capacity: integer('capacity').notNull(),
  driverName: text('driver_name').notNull(),
  driverPhone: text('driver_phone').notNull(),
  driverLicense: text('driver_license').notNull(),
  insuranceExpiry: text('insurance_expiry').notNull(),
  fitnessExpiry: text('fitness_expiry').notNull(),
  pollutionExpiry: text('pollution_expiry').notNull(),
  gpsDeviceId: text('gps_device_id'),
});

export const studentTransportAllocations = sqliteTable('student_transport_allocations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  routeId: text('route_id').notNull(),
  stopId: text('stop_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  status: text('status').notNull().default('active'),
});

export const hostelBuildings = sqliteTable('hostel_buildings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  gender: text('gender').notNull(), // boys, girls
  wardenName: text('warden_name').notNull(),
  wardenPhone: text('warden_phone').notNull(),
  totalCapacity: integer('total_capacity').notNull(),
});

export const hostelRooms = sqliteTable('hostel_rooms', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  buildingId: text('building_id').notNull(),
  roomNumber: text('room_number').notNull(),
  capacity: integer('capacity').notNull().default(4),
  annualFeePaise: integer('annual_fee_paise').notNull(),
});

export const hostelAllocations = sqliteTable('hostel_allocations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  roomId: text('room_id').notNull(),
  bedNumber: text('bed_number').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  status: text('status').notNull().default('active'),
});

export const hostelVisitors = sqliteTable('hostel_visitors', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  visitorName: text('visitor_name').notNull(),
  relation: text('relation').notNull(),
  phone: text('phone').notNull(),
  visitDate: text('visit_date').notNull(),
  checkInTime: text('check_in_time').notNull(),
  checkOutTime: text('check_out_time'),
  purpose: text('purpose'),
});

// 5. Inventory & Fixed Assets
export const inventoryItems = sqliteTable('inventory_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(), // uniform, books, stationery, lab_consumable
  sku: text('sku').notNull(),
  quantityOnHand: integer('quantity_on_hand').notNull().default(0),
  unitPricePaise: integer('unit_price_paise').notNull(),
  salePricePaise: integer('sale_price_paise').notNull(),
  reorderLevel: integer('reorder_level').notNull().default(10),
});

export const inventoryTransactions = sqliteTable('inventory_transactions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  itemId: text('item_id').notNull(),
  type: text('type').notNull(), // purchase, issue_to_staff, sale_to_student, adjustment
  quantity: integer('quantity').notNull(),
  recipientStudentId: text('recipient_student_id'),
  recipientStaffId: text('recipient_staff_id'),
  unitPricePaise: integer('unit_price_paise').notNull(),
  totalAmountPaise: integer('total_amount_paise').notNull(),
  createdAt: text('created_at').notNull(),
});

export const fixedAssets = sqliteTable('fixed_assets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  assetName: text('asset_name').notNull(),
  assetCode: text('asset_code').notNull(),
  location: text('location').notNull(),
  purchaseDate: text('purchase_date').notNull(),
  purchaseCostPaise: integer('purchase_cost_paise').notNull(),
  depreciationRatePercent: real('depreciation_rate_percent').notNull().default(10.0),
  currentValuePaise: integer('current_value_paise').notNull(),
  status: text('status').notNull().default('active'),
});

// 6. HR & Platform Hardening
export const jobPostings = sqliteTable('job_postings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  department: text('department').notNull(),
  experienceRequired: text('experience_required').notNull(),
  status: text('status').notNull().default('active'),
  createdAt: text('created_at').notNull(),
});

export const jobApplicants = sqliteTable('job_applicants', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  jobId: text('job_id').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  resumeUrl: text('resume_url'),
  status: text('status').notNull().default('applied'), // applied, shortlisted, interviewed, offered, rejected
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const schoolBackups = sqliteTable('school_backups', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  fileUrl: text('file_url').notNull(),
  backupSizeBytes: integer('backup_size_bytes').notNull(),
  status: text('status').notNull().default('completed'),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// PHASE 8 TABLES: RESULTS ENGINE, MARKS UPLOAD & PRINTING PIPELINE
// ============================================================================

export const examResultConfigs = sqliteTable('exam_result_configs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  termWeightsJson: text('term_weights_json').notNull().default('{}'),
  graceMarksMax: integer('grace_marks_max').notNull().default(5),
  graceSubjectsMax: integer('grace_subjects_max').notNull().default(2),
  compartmentSubjectsMax: integer('compartment_subjects_max').notNull().default(2),
  bestOfNSubjects: integer('best_of_n_subjects'),
  minAttendancePct: real('min_attendance_pct').notNull().default(75.0),
  feeHoldEnabled: integer('fee_hold_enabled', { mode: 'boolean' }).notNull().default(true),
  feeHoldThresholdPaise: integer('fee_hold_threshold_paise').notNull().default(0),
  rankPolicy: text('rank_policy').notNull().default('standard'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const examResultRuns = sqliteTable('exam_result_runs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  examId: text('exam_id'),
  name: text('name').notNull(),
  scope: text('scope').notNull().default('school'), // school, class, section, student
  targetId: text('target_id'),
  status: text('status').notNull().default('draft'), // queued, calculating, draft, approved, published
  totalStudents: integer('total_students').notNull().default(0),
  passedStudents: integer('passed_students').notNull().default(0),
  failedStudents: integer('failed_students').notNull().default(0),
  compartmentStudents: integer('compartment_students').notNull().default(0),
  withheldStudents: integer('withheld_students').notNull().default(0),
  initiatedByUserId: text('initiated_by_user_id').notNull(),
  approvedByUserId: text('approved_by_user_id'),
  approvedAt: text('approved_at'),
  publishedAt: text('published_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const studentExamResults = sqliteTable('student_exam_results', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  runId: text('run_id').notNull(),
  studentId: text('student_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  totalMaxMarks: real('total_max_marks').notNull(),
  totalObtainedMarks: real('total_obtained_marks').notNull(),
  percentage: real('percentage').notNull(),
  cgpa: real('cgpa').notNull(),
  grade: text('grade').notNull(),
  division: text('division').notNull(),
  rankInClass: integer('rank_in_class'),
  rankInSection: integer('rank_in_section'),
  resultStatus: text('result_status').notNull().default('pass'), // pass, fail, compartment, promoted_grace, withheld, absent
  compartmentSubjectsJson: text('compartment_subjects_json'),
  graceMarksAwarded: real('grace_marks_awarded').notNull().default(0),
  attendancePercentage: real('attendance_percentage').notNull().default(100.0),
  feeHold: integer('fee_hold', { mode: 'boolean' }).notNull().default(false),
  feeDueAmountPaise: integer('fee_due_amount_paise').notNull().default(0),
  revision: integer('revision').notNull().default(1),
  calculatedAt: text('calculated_at').notNull(),
});

export const studentSubjectResults = sqliteTable('student_subject_results', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentResultId: text('student_result_id').notNull(),
  studentId: text('student_id').notNull(),
  subjectId: text('subject_id').notNull(),
  theoryMarks: real('theory_marks'),
  practicalMarks: real('practical_marks'),
  internalMarks: real('internal_marks'),
  totalObtained: real('total_obtained').notNull(),
  maxMarks: real('max_marks').notNull(),
  percentage: real('percentage').notNull(),
  grade: text('grade').notNull(),
  gradePoint: real('grade_point').notNull(),
  isPassed: integer('is_passed', { mode: 'boolean' }).notNull().default(true),
  graceMarks: real('grace_marks').notNull().default(0),
  specialCode: text('special_code'), // AB, ML, EX, NA, WH
  remarks: text('remarks'),
});

export const examMarksUploads = sqliteTable('exam_marks_uploads', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examScheduleId: text('exam_schedule_id').notNull(),
  fileName: text('file_name').notNull(),
  totalRows: integer('total_rows').notNull(),
  validRows: integer('valid_rows').notNull(),
  errorRows: integer('error_rows').notNull(),
  committedByUserId: text('committed_by_user_id').notNull(),
  rollbackDataJson: text('rollback_data_json'),
  proofAttachmentUrl: text('proof_attachment_url'),
  createdAt: text('created_at').notNull(),
});

export const examRecheckRequests = sqliteTable('exam_recheck_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentResultId: text('student_result_id').notNull(),
  studentId: text('student_id').notNull(),
  subjectId: text('subject_id').notNull(),
  reason: text('reason').notNull(),
  feePaid: integer('fee_paid', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('pending'), // pending, reviewing, revised, rejected
  reviewerStaffId: text('reviewer_staff_id'),
  oldMarks: real('old_marks').notNull(),
  newMarks: real('new_marks'),
  reviewerRemarks: text('reviewer_remarks'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const examPrintLogs = sqliteTable('exam_print_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  userId: text('user_id').notNull(),
  documentType: text('document_type').notNull(), // report_card, broadsheet, marksheet, topper_certificate
  targetId: text('target_id').notNull(),
  studentCount: integer('student_count').notNull().default(1),
  copyNumber: integer('copy_number').notNull().default(1),
  isDuplicate: integer('is_duplicate', { mode: 'boolean' }).notNull().default(false),
  printedAt: text('printed_at').notNull(),
});

// ============================================================================
// PHASE 4: STUDENT 360, BUS TRACKING, GATE SAFETY, HEALTH, PARENT ENGAGEMENT
// ============================================================================

export const studentEarlyWarningRules = sqliteTable('student_early_warning_rules', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  ruleName: text('rule_name').notNull(),
  ruleType: text('rule_type').notNull(), // attendance_below, marks_drop, repeated_late, unpaid_dues, homework_streak
  threshold: real('threshold').notNull(),
  severity: text('severity').notNull().default('medium'), // low, medium, high, critical
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const studentEarlyWarningFlags = sqliteTable('student_early_warning_flags', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  ruleId: text('rule_id').notNull(),
  triggerReason: text('trigger_reason').notNull(),
  currentValue: real('current_value').notNull(),
  thresholdValue: real('threshold_value').notNull(),
  severity: text('severity').notNull().default('medium'),
  status: text('status').notNull().default('active'), // active, acknowledged, resolved
  resolvedByStaffId: text('resolved_by_staff_id'),
  resolvedAt: text('resolved_at'),
  resolutionNotes: text('resolution_notes'),
  createdAt: text('created_at').notNull(),
});

export const studentPortfolios = sqliteTable('student_portfolios', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(), // project, artwork, science_model, writing, certificate, sports
  description: text('description'),
  fileUrl: text('file_url').notNull(),
  teacherEndorsement: text('teacher_endorsement'),
  endorsedByStaffId: text('endorsed_by_staff_id'),
  endorsedAt: text('endorsed_at'),
  createdAt: text('created_at').notNull(),
});

export const studentCounsellingRecords = sqliteTable('student_counselling_records', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  counsellorStaffId: text('counsellor_staff_id').notNull(),
  sessionDate: text('session_date').notNull(),
  referralReason: text('referral_reason').notNull(),
  notesEncrypted: text('notes_encrypted').notNull(),
  actionPlan: text('action_plan'),
  followUpDate: text('follow_up_date'),
  status: text('status').notNull().default('open'), // open, ongoing, resolved, closed
  createdAt: text('created_at').notNull(),
});

export const transportTrips = sqliteTable('transport_trips', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  vehicleId: text('vehicle_id').notNull(),
  routeId: text('route_id').notNull(),
  driverStaffId: text('driver_staff_id').notNull(),
  attendantStaffId: text('attendant_staff_id'),
  tripType: text('trip_type').notNull(), // morning_pickup, afternoon_drop
  tripDate: text('trip_date').notNull(),
  status: text('status').notNull().default('scheduled'), // scheduled, in_progress, completed, cancelled
  startTime: text('start_time'),
  endTime: text('end_time'),
  currentLat: real('current_lat'),
  currentLng: real('current_lng'),
  currentSpeedKmh: real('current_speed_kmh').default(0),
  batteryLevel: real('battery_level').default(100),
  lastPingAt: text('last_ping_at'),
  createdAt: text('created_at').notNull(),
});

export const transportTelemetry = sqliteTable('transport_telemetry', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  tripId: text('trip_id').notNull(),
  vehicleId: text('vehicle_id').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  speedKmh: real('speed_kmh').notNull().default(0),
  heading: real('heading').default(0),
  batteryLevel: real('battery_level').default(100),
  isOfflineBuffer: integer('is_offline_buffer', { mode: 'boolean' }).notNull().default(false),
  recordedAt: text('recorded_at').notNull(),
});

export const transportTripEvents = sqliteTable('transport_trip_events', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  tripId: text('trip_id').notNull(),
  stopId: text('stop_id'),
  studentId: text('student_id'),
  eventType: text('event_type').notNull(), // boarded, dropped, absent, geofence_exit, overspeed, delay, sos_triggered
  latitude: real('latitude'),
  longitude: real('longitude'),
  speedKmh: real('speed_kmh'),
  details: text('details'),
  timestamp: text('timestamp').notNull(),
});

export const transportDeviceKeys = sqliteTable('transport_device_keys', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  vehicleId: text('vehicle_id').notNull(),
  deviceSerial: text('device_serial').notNull(),
  apiKeyHash: text('api_key_hash').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  lastSeenAt: text('last_seen_at'),
  createdAt: text('created_at').notNull(),
});

export const gateLogs = sqliteTable('gate_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  personType: text('person_type').notNull(), // student, staff, visitor
  personId: text('person_id').notNull(),
  scanType: text('scan_type').notNull(), // entry, exit
  timestamp: text('timestamp').notNull(),
  gateNumber: text('gate_number').notNull().default('Main Gate'),
  isLate: integer('is_late', { mode: 'boolean' }).notNull().default(false),
  isEarlyExit: integer('is_early_exit', { mode: 'boolean' }).notNull().default(false),
  reason: text('reason'),
  authorizedByStaffId: text('authorized_by_staff_id'),
  scanMethod: text('scan_method').notNull().default('qr_card'), // qr_card, rfid, manual, facial
});

export const studentAuthorizedPickups = sqliteTable('student_authorized_pickups', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  personName: text('person_name').notNull(),
  relation: text('relation').notNull(),
  phone: text('phone').notNull(),
  photoUrl: text('photo_url'),
  idProofUrl: text('id_proof_url'),
  isBlocked: integer('is_blocked', { mode: 'boolean' }).notNull().default(false),
  blockReason: text('block_reason'),
  oneTimeQrCode: text('one_time_qr_code'),
  createdAt: text('created_at').notNull(),
});

export const visitorPasses = sqliteTable('visitor_passes', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  passNumber: text('pass_number').notNull(),
  visitorName: text('visitor_name').notNull(),
  phone: text('phone').notNull(),
  purpose: text('purpose').notNull(),
  hostStaffId: text('host_staff_id'),
  studentId: text('student_id'),
  photoUrl: text('photo_url'),
  checkInTime: text('check_in_time').notNull(),
  checkOutTime: text('check_out_time'),
  badgePrinted: integer('badge_printed', { mode: 'boolean' }).notNull().default(true),
  isOverstay: integer('is_overstay', { mode: 'boolean' }).notNull().default(false),
  isBlacklisted: integer('is_blacklisted', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const safetyIncidents = sqliteTable('safety_incidents', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  incidentNumber: text('incident_number').notNull(),
  category: text('category').notNull(), // injury, bullying, safety_complaint, posh_complaint, infrastructure
  severity: text('severity').notNull(), // low, medium, high, critical
  title: text('title').notNull(),
  description: text('description').notNull(),
  location: text('location').notNull(),
  studentId: text('student_id'),
  reportedByUserId: text('reported_by_user_id').notNull(),
  assignedStaffId: text('assigned_staff_id'),
  status: text('status').notNull().default('reported'), // reported, investigating, resolved, closed
  resolutionNotes: text('resolution_notes'),
  isRestricted: integer('is_restricted', { mode: 'boolean' }).notNull().default(false),
  parentNotified: integer('parent_notified', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const emergencyBroadcasts = sqliteTable('emergency_broadcasts', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  broadcastType: text('broadcast_type').notNull(), // evacuation, lockdown, weather, general_alert
  message: text('message').notNull(),
  initiatedByUserId: text('initiated_by_user_id').notNull(),
  targetAudience: text('target_audience').notNull(), // all_parents, all_staff, entire_school
  status: text('status').notNull().default('completed'), // queued, broadcasting, completed
  sentCount: integer('sent_count').notNull().default(0),
  deliveredCount: integer('delivered_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const emergencyDrills = sqliteTable('emergency_drills', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  drillType: text('drill_type').notNull(), // fire, earthquake, lockdown, medical
  scheduledDate: text('scheduled_date').notNull(),
  conductedDate: text('conducted_date'),
  evacuationDurationSeconds: integer('evacuation_duration_seconds'),
  totalStudents: integer('total_students').notNull().default(0),
  accountedCount: integer('accounted_count').notNull().default(0),
  missingCount: integer('missing_count').notNull().default(0),
  notes: text('notes'),
  conductedByStaffId: text('conducted_by_staff_id'),
  createdAt: text('created_at').notNull(),
});

export const studentHealthProfiles = sqliteTable('student_health_profiles', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull().unique(),
  bloodGroup: text('blood_group'),
  allergies: text('allergies'),
  knownConditions: text('known_conditions'),
  currentMedications: text('current_medications'),
  emergencyContactName: text('emergency_contact_name').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').notNull(),
  familyDoctorName: text('family_doctor_name'),
  familyDoctorPhone: text('family_doctor_phone'),
  dietaryPreferences: text('dietary_preferences'),
  parentalConsentDate: text('parental_consent_date'),
  updatedAt: text('updated_at').notNull(),
});

export const infirmaryVisits = sqliteTable('infirmary_visits', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  visitDate: text('visit_date').notNull(),
  symptoms: text('symptoms').notNull(),
  temperature: real('temperature'),
  bloodPressure: text('blood_pressure'),
  treatmentGiven: text('treatment_given').notNull(),
  medicineDispensed: text('medicine_dispensed'),
  restDurationMinutes: integer('rest_duration_minutes').default(0),
  parentNotified: integer('parent_notified', { mode: 'boolean' }).notNull().default(false),
  sentHome: integer('sent_home', { mode: 'boolean' }).notNull().default(false),
  attendedByStaffId: text('attended_by_staff_id').notNull(),
  remarks: text('remarks'),
});

export const studentHealthScreenings = sqliteTable('student_health_screenings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  screeningType: text('screening_type').notNull(), // annual_checkup, vision, dental, hearing, bmi
  screeningDate: text('screening_date').notNull(),
  heightCm: real('height_cm'),
  weightKg: real('weight_kg'),
  bmi: real('bmi'),
  visionLeft: text('vision_left'),
  visionRight: text('vision_right'),
  findings: text('findings'),
  followUpRequired: integer('follow_up_required', { mode: 'boolean' }).notNull().default(false),
  conductedByStaffId: text('conducted_by_staff_id'),
  createdAt: text('created_at').notNull(),
});

export const studentIep = sqliteTable('student_iep', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  diagnosis: text('diagnosis').notNull(),
  goals: text('goals').notNull(),
  accommodations: text('accommodations').notNull(),
  shadowTeacherStaffId: text('shadow_teacher_staff_id'),
  startDate: text('start_date').notNull(),
  reviewDate: text('review_date'),
  progressNotes: text('progress_notes'),
  status: text('status').notNull().default('active'), // active, review_due, completed, discontinued
  createdAt: text('created_at').notNull(),
});

export const dailyDiaries = sqliteTable('daily_diaries', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  subjectId: text('subject_id'),
  teacherStaffId: text('teacher_staff_id').notNull(),
  entryDate: text('entry_date').notNull(),
  note: text('note').notNull(),
  attachmentsJson: text('attachments_json'),
  createdAt: text('created_at').notNull(),
});

export const dailyDiaryAcknowledgements = sqliteTable('daily_diary_acknowledgements', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  diaryId: text('diary_id').notNull(),
  studentId: text('student_id').notNull(),
  guardianId: text('guardian_id').notNull(),
  acknowledgedAt: text('acknowledged_at').notNull(),
});

export const parentConsentForms = sqliteTable('parent_consent_forms', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  formType: text('form_type').notNull(), // trip, photo_media, medical, undertaking
  title: text('title').notNull(),
  description: text('description').notNull(),
  contentHtml: text('content_html').notNull(),
  dueDate: text('due_date').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const studentConsentResponses = sqliteTable('student_consent_responses', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  formId: text('form_id').notNull(),
  studentId: text('student_id').notNull(),
  guardianId: text('guardian_id').notNull(),
  isAgreed: integer('is_agreed', { mode: 'boolean' }).notNull(),
  signerName: text('signer_name').notNull(),
  signerIp: text('signer_ip').notNull(),
  signedAt: text('signed_at').notNull(),
});

export const schoolSurveys = sqliteTable('school_surveys', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  targetAudience: text('target_audience').notNull(), // parents, students, staff
  questionsJson: text('questions_json').notNull(),
  isAnonymous: integer('is_anonymous', { mode: 'boolean' }).notNull().default(true),
  status: text('status').notNull().default('active'), // draft, active, closed
  endsAt: text('ends_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const schoolSurveyResponses = sqliteTable('school_survey_responses', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  surveyId: text('survey_id').notNull(),
  respondentUserId: text('respondent_user_id'),
  answersJson: text('answers_json').notNull(),
  submittedAt: text('submitted_at').notNull(),
});

export const helpdeskTickets = sqliteTable('helpdesk_tickets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  ticketNumber: text('ticket_number').notNull(),
  requesterUserId: text('requester_user_id').notNull(),
  studentId: text('student_id'),
  category: text('category').notNull(), // fees, transport, academics, conduct, general
  priority: text('priority').notNull().default('medium'), // low, medium, high, urgent
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('open'), // open, in_progress, escalated_principal, resolved, closed
  assignedStaffId: text('assigned_staff_id'),
  resolutionSummary: text('resolution_summary'),
  slaDueAt: text('sla_due_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const coCurricularAchievements = sqliteTable('co_curricular_achievements', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  activityType: text('activity_type').notNull(), // club, sports, competition, house
  title: text('title').notNull(),
  achievement: text('achievement').notNull(), // first_place, second_place, third_place, participated, special_mention
  eventDate: text('event_date').notNull(),
  certificateNo: text('certificate_no'),
  verificationCode: text('verification_code'),
  awardedByStaffId: text('awarded_by_staff_id'),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// PHASE 5: TEACHER WORKSPACE, HR LIFECYCLE, ACCOUNTS DEPTH, COMPLIANCE & PRESETS
// ============================================================================

export const questionBank = sqliteTable('question_bank', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  chapter: text('chapter').notNull(),
  topic: text('topic'),
  questionText: text('question_text').notNull(),
  questionType: text('question_type').notNull(), // mcq, short, long, fill_in, true_false, match, case_based
  optionsJson: text('options_json'),
  correctAnswer: text('correct_answer').notNull(),
  marks: real('marks').notNull().default(1),
  difficulty: text('difficulty').notNull().default('medium'),
  bloomLevel: text('bloom_level').notNull().default('understand'),
  explanation: text('explanation'),
  createdByStaffId: text('created_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const questionPaperBlueprints = sqliteTable('question_paper_blueprints', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  totalMarks: real('total_marks').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(180),
  generalInstructions: text('general_instructions'),
  structureJson: text('structure_json').notNull(),
  createdByStaffId: text('created_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const questionPapers = sqliteTable('question_papers', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  blueprintId: text('blueprint_id').notNull(),
  examScheduleId: text('exam_schedule_id'),
  paperTitle: text('paper_title').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  setCode: text('set_code').notNull().default('Set A'),
  totalMarks: real('total_marks').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(180),
  status: text('status').notNull().default('draft'),
  approvedByStaffId: text('approved_by_staff_id'),
  approvedAt: text('approved_at'),
  releaseTime: text('release_time'),
  paperDataJson: text('paper_data_json').notNull(),
  createdByStaffId: text('created_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const cbtTests = sqliteTable('cbt_tests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(60),
  totalMarks: real('total_marks').notNull(),
  passMarks: real('pass_marks').notNull(),
  startWindow: text('start_window').notNull(),
  endWindow: text('end_window').notNull(),
  shuffleQuestions: integer('shuffle_questions', { mode: 'boolean' }).notNull().default(true),
  shuffleOptions: integer('shuffle_options', { mode: 'boolean' }).notNull().default(true),
  status: text('status').notNull().default('draft'),
  createdByStaffId: text('created_by_staff_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const cbtTestQuestions = sqliteTable('cbt_test_questions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  cbtTestId: text('cbt_test_id').notNull(),
  questionId: text('question_id').notNull(),
  sequenceOrder: integer('sequence_order').notNull(),
  marks: real('marks').notNull(),
});

export const cbtAttempts = sqliteTable('cbt_attempts', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  cbtTestId: text('cbt_test_id').notNull(),
  studentId: text('student_id').notNull(),
  startedAt: text('started_at').notNull(),
  submittedAt: text('submitted_at'),
  tabSwitchCount: integer('tab_switch_count').notNull().default(0),
  scoreObtained: real('score_obtained'),
  isEvaluated: integer('is_evaluated', { mode: 'boolean' }).notNull().default(false),
  answersJson: text('answers_json').notNull(),
  status: text('status').notNull().default('in_progress'),
});

export const lessonPlans = sqliteTable('lesson_plans', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  teacherStaffId: text('teacher_staff_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  planType: text('plan_type').notNull().default('daily'),
  chapterTitle: text('chapter_title').notNull(),
  learningOutcomes: text('learning_outcomes').notNull(),
  pedagogyMethods: text('pedagogy_methods'),
  resourcesNeeded: text('resources_needed'),
  assessmentStrategy: text('assessment_strategy'),
  plannedDate: text('planned_date').notNull(),
  completionStatus: text('completion_status').notNull().default('planned'),
  hodFeedback: text('hod_feedback'),
  reviewedByStaffId: text('reviewed_by_staff_id'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
});

export const remedialGroups = sqliteTable('remedial_groups', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  subjectId: text('subject_id').notNull(),
  classId: text('class_id').notNull(),
  teacherStaffId: text('teacher_staff_id').notNull(),
  scoreThresholdPercent: real('score_threshold_percent').notNull().default(40.0),
  description: text('description'),
  status: text('status').notNull().default('active'),
  createdAt: text('created_at').notNull(),
});

export const remedialStudents = sqliteTable('remedial_students', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  groupId: text('group_id').notNull(),
  studentId: text('student_id').notNull(),
  initialScorePercent: real('initial_score_percent').notNull(),
  currentScorePercent: real('current_score_percent'),
  notes: text('notes'),
  status: text('status').notNull().default('needs_support'),
  addedAt: text('added_at').notNull(),
});

export const staffVacancies = sqliteTable('staff_vacancies', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  jobTitle: text('job_title').notNull(),
  department: text('department').notNull(),
  openingsCount: integer('openings_count').notNull().default(1),
  experienceRequiredYears: integer('experience_required_years').notNull().default(0),
  qualificationRequired: text('qualification_required').notNull(),
  jobDescription: text('job_description').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: text('created_at').notNull(),
});

export const staffApplicants = sqliteTable('staff_applicants', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  vacancyId: text('vacancy_id').notNull(),
  applicantName: text('applicant_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  resumeUrl: text('resume_url'),
  yearsExperience: integer('years_experience').notNull().default(0),
  currentStage: text('current_stage').notNull().default('applied'),
  interviewDate: text('interview_date'),
  interviewScore: real('interview_score'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const staffComplianceChecks = sqliteTable('staff_compliance_checks', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  checkType: text('check_type').notNull(),
  status: text('status').notNull().default('pending'),
  verificationDate: text('verification_date'),
  validUntil: text('valid_until'),
  referenceNumber: text('reference_number'),
  certificateUrl: text('certificate_url'),
  verifiedByStaffId: text('verified_by_staff_id'),
  createdAt: text('created_at').notNull(),
});

export const staffDutyRosters = sqliteTable('staff_duty_rosters', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  dutyType: text('duty_type').notNull(),
  location: text('location').notNull(),
  dutyDate: text('duty_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  status: text('status').notNull().default('assigned'),
  createdAt: text('created_at').notNull(),
});

export const biometricAttendanceLogs = sqliteTable('biometric_attendance_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  deviceId: text('device_id').notNull(),
  timestamp: text('timestamp').notNull(),
  punchType: text('punch_type').notNull(),
  source: text('source').notNull().default('biometric'),
  createdAt: text('created_at').notNull(),
});

export const attendanceRegularisations = sqliteTable('attendance_regularisations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  staffId: text('staff_id').notNull(),
  date: text('date').notNull(),
  reason: text('reason').notNull(),
  requestedInTime: text('requested_in_time'),
  requestedOutTime: text('requested_out_time'),
  status: text('status').notNull().default('pending'),
  approvedByStaffId: text('approved_by_staff_id'),
  remarks: text('remarks'),
  createdAt: text('created_at').notNull(),
});

export const facilityMaintenanceTickets = sqliteTable('facility_maintenance_tickets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  ticketNumber: text('ticket_number').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull().default('medium'),
  location: text('location').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  reportedByUserId: text('reported_by_user_id').notNull(),
  assignedStaffId: text('assigned_staff_id'),
  status: text('status').notNull().default('open'),
  photoUrl: text('photo_url'),
  resolutionNotes: text('resolution_notes'),
  slaDueAt: text('sla_due_at'),
  resolvedAt: text('resolved_at'),
  createdAt: text('created_at').notNull(),
});

export const roomLabBookings = sqliteTable('room_lab_bookings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  facilityName: text('facility_name').notNull(),
  roomNumber: text('room_number').notNull(),
  bookedByStaffId: text('booked_by_staff_id').notNull(),
  bookingDate: text('booking_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  purpose: text('purpose').notNull(),
  status: text('status').notNull().default('confirmed'),
  createdAt: text('created_at').notNull(),
});

export const bankAccounts = sqliteTable('bank_accounts', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  bankName: text('bank_name').notNull(),
  accountNumber: text('account_number').notNull(),
  ifscCode: text('ifsc_code').notNull(),
  branchName: text('branch_name').notNull(),
  accountType: text('account_type').notNull().default('savings'),
  openingBalancePaise: integer('opening_balance_paise').notNull().default(0),
  currentBalancePaise: integer('current_balance_paise').notNull().default(0),
  isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const bankStatementTransactions = sqliteTable('bank_statement_transactions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  bankAccountId: text('bank_account_id').notNull(),
  transactionDate: text('transaction_date').notNull(),
  valueDate: text('value_date').notNull(),
  narration: text('narration').notNull(),
  referenceUtr: text('reference_utr'),
  debitPaise: integer('debit_paise').notNull().default(0),
  creditPaise: integer('credit_paise').notNull().default(0),
  runningBalancePaise: integer('running_balance_paise').notNull().default(0),
  reconciliationStatus: text('reconciliation_status').notNull().default('unmatched'),
  matchedEntityId: text('matched_entity_id'),
  matchedAt: text('matched_at'),
  createdAt: text('created_at').notNull(),
});

export const chequeRecords = sqliteTable('cheque_records', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  chequeNumber: text('cheque_number').notNull(),
  bankName: text('bank_name').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  drawerName: text('drawer_name').notNull(),
  studentId: text('student_id'),
  status: text('status').notNull().default('received'),
  receivedDate: text('received_date').notNull(),
  depositDate: text('deposit_date'),
  clearanceDate: text('clearance_date'),
  bounceReason: text('bounce_reason'),
  bounceChargePaise: integer('bounce_charge_paise').default(50000),
  createdAt: text('created_at').notNull(),
});

export const feeRefunds = sqliteTable('fee_refunds', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  refundType: text('refund_type').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('requested'),
  requestedByUserId: text('requested_by_user_id').notNull(),
  approvedByStaffId: text('approved_by_staff_id'),
  approvedAt: text('approved_at'),
  paymentMode: text('payment_mode'),
  paymentReference: text('payment_reference'),
  createdAt: text('created_at').notNull(),
});

export const advanceFeeLedger = sqliteTable('advance_fee_ledger', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  transactionType: text('transaction_type').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  balancePaise: integer('balance_paise').notNull(),
  siblingStudentId: text('sibling_student_id'),
  referenceId: text('reference_id'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const schoolApprovalRequests = sqliteTable('school_approval_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  requestType: text('request_type').notNull(),
  referenceId: text('reference_id').notNull(),
  title: text('title').notNull(),
  requesterUserId: text('requester_user_id').notNull(),
  approverRole: text('approver_role').notNull().default('principal'),
  status: text('status').notNull().default('pending'),
  actionedByUserId: text('actioned_by_user_id'),
  actionNotes: text('action_notes'),
  createdAt: text('created_at').notNull(),
});

export const schoolPresets = sqliteTable('school_presets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull().unique(),
  schoolType: text('school_type').notNull().default('k12'),
  activeModulesJson: text('active_modules_json').notNull(),
  terminologyJson: text('terminology_json').notNull(),
  settingsJson: text('settings_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// ============================================================================
// PHASE 7: BUILT-IN LMS AND ONLINE EXAM ENGINE (MOODLE-STYLE CBT)
// ============================================================================

export const courses = sqliteTable('courses', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  code: text('code').notNull(),
  classId: text('class_id'),
  subjectId: text('subject_id'),
  teacherStaffId: text('teacher_staff_id').notNull(),
  description: text('description'),
  coverImageUrl: text('cover_image_url'),
  isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(true),
  settingsJson: text('settings_json'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const courseSections = sqliteTable('course_sections', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  courseId: text('course_id').notNull(),
  title: text('title').notNull(),
  orderIndex: integer('order_index').notNull().default(0),
  releaseDate: text('release_date'),
  isHidden: integer('is_hidden', { mode: 'boolean' }).notNull().default(false),
  prerequisitesJson: text('prerequisites_json'),
  createdAt: text('created_at').notNull(),
});

export const courseItems = sqliteTable('course_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  sectionId: text('section_id').notNull(),
  courseId: text('course_id').notNull(),
  title: text('title').notNull(),
  itemType: text('item_type').notNull(), // rich_note, video, document, link, quiz, assignment
  contentJson: text('content_json'),
  fileUrl: text('file_url'),
  videoUrl: text('video_url'),
  durationMinutes: integer('duration_minutes').default(15),
  isDownloadable: integer('is_downloadable', { mode: 'boolean' }).notNull().default(true),
  orderIndex: integer('order_index').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const studentCourseProgress = sqliteTable('student_course_progress', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  courseId: text('course_id').notNull(),
  itemId: text('item_id').notNull(),
  status: text('status').notNull().default('viewed'), // viewed, in_progress, completed, passed
  progressPercent: real('progress_percent').notNull().default(100.0),
  timeSpentSeconds: integer('time_spent_seconds').notNull().default(0),
  completedAt: text('completed_at'),
  lastAccessedAt: text('last_accessed_at').notNull(),
});

export const courseDiscussions = sqliteTable('course_discussions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  courseId: text('course_id').notNull(),
  itemId: text('item_id'),
  authorUserId: text('author_user_id').notNull(),
  authorRole: text('author_role').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
  isResolved: integer('is_resolved', { mode: 'boolean' }).notNull().default(false),
  resolvedByUserId: text('resolved_by_user_id'),
  parentThreadId: text('parent_thread_id'),
  createdAt: text('created_at').notNull(),
});

export const courseDoubts = sqliteTable('course_doubts', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  courseId: text('course_id').notNull(),
  itemId: text('item_id'),
  studentId: text('student_id').notNull(),
  teacherStaffId: text('teacher_staff_id').notNull(),
  doubtText: text('doubt_text').notNull(),
  photoUrl: text('photo_url'),
  status: text('status').notNull().default('open'), // open, answered, resolved
  answerText: text('answer_text'),
  answeredAt: text('answered_at'),
  isFaq: integer('is_faq', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const courseBadges = sqliteTable('course_badges', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  iconUrl: text('icon_url'),
  criteriaJson: text('criteria_json').notNull(),
  createdAt: text('created_at').notNull(),
});

export const studentCourseBadges = sqliteTable('student_course_badges', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  badgeId: text('badge_id').notNull(),
  courseId: text('course_id').notNull(),
  awardedAt: text('awarded_at').notNull(),
});

export const examProctoringLogs = sqliteTable('exam_proctoring_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  cbtTestId: text('cbt_test_id').notNull(),
  attemptId: text('attempt_id').notNull(),
  studentId: text('student_id').notNull(),
  eventType: text('event_type').notNull(), // tab_switch, window_blur, fullscreen_exit, copy_paste_attempt, reconnect, speed_anomaly
  eventDataJson: text('event_data_json'),
  timestamp: text('timestamp').notNull(),
});

export const examSubjectiveEvaluations = sqliteTable('exam_subjective_evaluations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  attemptId: text('attempt_id').notNull(),
  questionId: text('question_id').notNull(),
  studentId: text('student_id').notNull(),
  marksAwarded: real('marks_awarded').notNull(),
  maxMarks: real('max_marks').notNull(),
  evaluatorStaffId: text('evaluator_staff_id').notNull(),
  feedbackText: text('feedback_text'),
  rubricScoresJson: text('rubric_scores_json'),
  evaluatedAt: text('evaluated_at').notNull(),
});

export const examGradebookMappings = sqliteTable('exam_gradebook_mappings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  cbtTestId: text('cbt_test_id').notNull(),
  examScheduleId: text('exam_schedule_id').notNull(),
  assessmentComponent: text('assessment_component').notNull().default('theory'),
  weightagePercent: real('weightage_percent').notNull().default(100.0),
  createdAt: text('created_at').notNull(),
});

// ==========================================
// PHASE 9: CMS, ONLINE ADMISSIONS & ENQUIRY CRM
// ==========================================

export const cmsSites = sqliteTable('cms_sites', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull().unique(),
  subdomain: text('subdomain').notNull().unique(),
  customDomain: text('custom_domain'),
  siteTitle: text('site_title').notNull(),
  tagline: text('tagline'),
  accentColor: text('accent_color').notNull().default('#A8771E'),
  logoUrl: text('logo_url'),
  faviconUrl: text('favicon_url'),
  contactEmail: text('contact_email'),
  contactPhone: text('contact_phone'),
  address: text('address'),
  socialLinksJson: text('social_links_json'),
  enabledBlocksJson: text('enabled_blocks_json'),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
  analyticsCode: text('analytics_code'),
  turnstileSiteKey: text('turnstile_site_key'),
  isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const cmsPages = sqliteTable('cms_pages', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  blocksJson: text('blocks_json').notNull(),
  seoMetaJson: text('seo_meta_json'),
  status: text('status').notNull().default('published'),
  publishAt: text('publish_at'),
  currentVersion: integer('current_version').notNull().default(1),
  createdByStaffId: text('created_by_staff_id'),
  approvedByStaffId: text('approved_by_staff_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const cmsPageVersions = sqliteTable('cms_page_versions', {
  id: text('id').primaryKey(),
  pageId: text('page_id').notNull(),
  versionNumber: integer('version_number').notNull(),
  blocksJson: text('blocks_json').notNull(),
  seoMetaJson: text('seo_meta_json'),
  savedByStaffId: text('saved_by_staff_id'),
  changeSummary: text('change_summary'),
  createdAt: text('created_at').notNull(),
});

export const cmsNewsEvents = sqliteTable('cms_news_events', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  category: text('category').notNull(), // 'news', 'event', 'circular', 'achievement', 'alumni'
  title: text('title').notNull(),
  slug: text('slug').notNull(),
  excerpt: text('excerpt'),
  contentMarkdown: text('content_markdown').notNull(),
  coverImageUrl: text('cover_image_url'),
  eventDate: text('event_date'),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
  parentConsentVerified: integer('parent_consent_verified', { mode: 'boolean' }).notNull().default(true),
  viewCount: integer('view_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const cmsMedia = sqliteTable('cms_media', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  albumName: text('album_name'),
  fileKey: text('file_key').notNull(),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: text('mime_type').notNull(),
  altText: text('alt_text').notNull(),
  caption: text('caption'),
  width: integer('width'),
  height: integer('height'),
  tagsJson: text('tags_json'),
  hasChildPhotoConsent: integer('has_child_photo_consent', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const onlineAdmissionApplications = sqliteTable('online_admission_applications', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  applicationNumber: text('application_number').notNull().unique(),
  academicYearId: text('academic_year_id').notNull(),
  seekingClassId: text('seeking_class_id').notNull(),
  applicantFirstName: text('applicant_first_name').notNull(),
  applicantLastName: text('applicant_last_name').notNull(),
  dob: text('dob').notNull(),
  gender: text('gender').notNull(),
  category: text('category').notNull().default('general'), // general, obc, sc, st, rte_ews
  fatherName: text('father_name').notNull(),
  fatherPhone: text('father_phone').notNull(),
  fatherEmail: text('father_email'),
  fatherOccupation: text('father_occupation'),
  motherName: text('mother_name').notNull(),
  motherPhone: text('mother_phone'),
  guardianRelationship: text('guardian_relationship'),
  residentialAddressJson: text('residential_address_json').notNull(),
  distanceKm: real('distance_km').notNull().default(0),
  siblingStudentId: text('sibling_student_id'),
  isStaffWard: integer('is_staff_ward', { mode: 'boolean' }).notNull().default(false),
  previousSchoolName: text('previous_school_name'),
  previousClassPassed: text('previous_class_passed'),
  previousMarksPercentage: real('previous_marks_percentage'),
  uploadedDocumentsJson: text('uploaded_documents_json').notNull().default('[]'),
  eSignatureName: text('e_signature_name').notNull(),
  dpdpConsentVersion: text('dpdp_consent_version').notNull().default('v1.0'),
  dpdpConsentAgreedAt: text('dpdp_consent_agreed_at').notNull(),
  applicationFeePaise: integer('application_fee_paise').notNull().default(50000),
  applicationFeeStatus: text('application_fee_status').notNull().default('unpaid'), // unpaid, paid, exempted
  paymentReference: text('payment_reference'),
  status: text('status').notNull().default('submitted'), // submitted, under_review, slot_booked, assessment_completed, offered, waitlisted, admitted, rejected, withdrawn
  verificationStatus: text('verification_status').notNull().default('pending'), // pending, verified, rejected
  verificationNotes: text('verification_notes'),
  verifiedByStaffId: text('verified_by_staff_id'),
  compositeScore: real('composite_score'),
  meritRank: integer('merit_rank'),
  seatLockExpiresAt: text('seat_lock_expires_at'),
  admissionFeePaise: integer('admission_fee_paise').notNull().default(0),
  admissionFeeStatus: text('admission_fee_status').notNull().default('unpaid'),
  convertedStudentId: text('converted_student_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const admissionTestSlots = sqliteTable('admission_test_slots', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  slotName: text('slot_name').notNull(),
  testDate: text('test_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  venue: text('venue').notNull(),
  maxCapacity: integer('max_capacity').notNull(),
  bookedCount: integer('booked_count').notNull().default(0),
  instructions: text('instructions'),
  createdAt: text('created_at').notNull(),
});

export const admissionSlotBookings = sqliteTable('admission_slot_bookings', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  applicationId: text('application_id').notNull().unique(),
  slotId: text('slot_id').notNull(),
  admitCardNumber: text('admit_card_number').notNull().unique(),
  writtenScore: real('written_score'),
  interviewScore: real('interview_score'),
  interviewerRemarks: text('interviewer_remarks'),
  attendanceStatus: text('attendance_status').notNull().default('scheduled'), // scheduled, present, absent
  createdAt: text('created_at').notNull(),
});

export const admissionMeritCriteria = sqliteTable('admission_merit_criteria', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  classId: text('class_id').notNull(),
  testScoreWeight: real('test_score_weight').notNull().default(0.50),
  interviewScoreWeight: real('interview_score_weight').notNull().default(0.30),
  siblingPoints: real('sibling_points').notNull().default(10),
  staffWardPoints: real('staff_ward_points').notNull().default(10),
  distanceMaxPoints: real('distance_max_points').notNull().default(10),
  rteQuotaPercent: real('rte_quota_percent').notNull().default(25.0),
  availableSeats: integer('available_seats').notNull().default(40),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const admissionCrmLeads = sqliteTable('admission_crm_leads', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  leadNumber: text('lead_number').notNull().unique(),
  studentName: text('student_name').notNull(),
  parentName: text('parent_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  seekingClassId: text('seeking_class_id').notNull(),
  source: text('source').notNull(), // website, qr_poster, walk_in, whatsapp, referral, campaign
  campaignTag: text('campaign_tag'),
  utmSource: text('utm_source'),
  referralType: text('referral_type'), // parent, staff, none
  referrerName: text('referrer_name'),
  stage: text('stage').notNull().default('new'), // new, contacted, campus_tour_booked, application_started, enrolled, lost
  assignedStaffId: text('assigned_staff_id'),
  conversionProbability: real('conversion_probability').notNull().default(0.20),
  campusTourDate: text('campus_tour_date'),
  notes: text('notes'),
  lastContactedAt: text('last_contacted_at'),
  nextFollowUpDate: text('next_follow_up_date'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const admissionLeadActivities = sqliteTable('admission_lead_activities', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  leadId: text('lead_id').notNull(),
  staffId: text('staff_id').notNull(),
  activityType: text('activity_type').notNull(), // call, note, campus_tour, email, stage_change
  details: text('details').notNull(),
  outcome: text('outcome'),
  createdAt: text('created_at').notNull(),
});

export const cmsPublicEnquiries = sqliteTable('cms_public_enquiries', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  ipHash: text('ip_hash'),
  isSpamFiltered: integer('is_spam_filtered', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('unread'), // unread, read, replied
  createdAt: text('created_at').notNull(),
});

// ==========================================
// PHASE 10: AUTO TIMETABLE GENERATOR, EXAM LOGISTICS, LIBRARY & CANTEEN DEPTH
// ==========================================

export const timetableGenerationRuns = sqliteTable('timetable_generation_runs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  academicYearId: text('academic_year_id').notNull(),
  runName: text('run_name').notNull(),
  status: text('status').notNull().default('draft'), // draft, generating, completed, published, failed
  solverStatsJson: text('solver_stats_json'),
  unsatisfiedConstraintsJson: text('unsatisfied_constraints_json'),
  effectiveFromDate: text('effective_from_date'),
  publishedAt: text('published_at'),
  createdByStaffId: text('created_by_staff_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const timetableConstraints = sqliteTable('timetable_constraints', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  constraintType: text('constraint_type').notNull(), // teacher_unavailability, fixed_slot, consecutive_limit, lab_double_period, class_teacher_first_period
  entityId: text('entity_id').notNull(), // teacherId, subjectId, classId
  dayOfWeek: text('day_of_week'),
  periodNumber: integer('period_number'),
  parametersJson: text('parameters_json'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const teacherSubstitutionRecords = sqliteTable('teacher_substitution_records', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  date: text('date').notNull(),
  absentTeacherId: text('absent_teacher_id').notNull(),
  substituteTeacherId: text('substitute_teacher_id').notNull(),
  timetableEntryId: text('timetable_entry_id').notNull(),
  periodNumber: integer('period_number').notNull(),
  subjectId: text('subject_id').notNull(),
  classId: text('class_id').notNull(),
  sectionId: text('section_id').notNull(),
  status: text('status').notNull().default('assigned'), // assigned, conducted, cancelled
  compensationType: text('compensation_type').notNull().default('honorarium'), // honorarium, comp_off, none
  honorariumPaise: integer('honorarium_paise').notNull().default(35000),
  createdAt: text('created_at').notNull(),
});

export const examDateSheets = sqliteTable('exam_date_sheets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  examDate: text('exam_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  maxMarks: real('max_marks').notNull(),
  isGapDayBefore: integer('is_gap_day_before', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const examInvigilationRosters = sqliteTable('exam_invigilation_rosters', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  examDate: text('exam_date').notNull(),
  session: text('session').notNull().default('morning'), // morning, afternoon
  roomNumber: text('room_number').notNull(),
  teacherId: text('teacher_id').notNull(),
  role: text('role').notNull().default('chief_invigilator'), // chief_invigilator, assistant_invigilator, relief_reserve
  honorariumPaise: integer('honorarium_paise').notNull().default(50000),
  attendanceStatus: text('attendance_status').notNull().default('scheduled'),
  createdAt: text('created_at').notNull(),
});

export const examBundleLogistics = sqliteTable('exam_bundle_logistics', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  examId: text('exam_id').notNull(),
  dateSheetId: text('date_sheet_id').notNull(),
  roomNumber: text('room_number').notNull(),
  bundleCode: text('bundle_code').notNull(),
  questionPapersCount: integer('question_papers_count').notNull(),
  answerSheetsReceived: integer('answer_sheets_received'),
  absentStudentsCount: integer('absent_students_count').notNull().default(0),
  invigilatorHandoverStaffId: text('invigilator_handover_staff_id'),
  evaluatorAssignedStaffId: text('evaluator_assigned_staff_id'),
  evaluationDeadline: text('evaluation_deadline'),
  status: text('status').notNull().default('dispatched_to_room'), // dispatched_to_room, collected_at_control_room, assigned_to_evaluator, evaluation_completed
  createdAt: text('created_at').notNull(),
});

export const libraryBookCopies = sqliteTable('library_book_copies', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  bookId: text('book_id').notNull(),
  accessionNumber: text('accession_number').notNull().unique(),
  barcode: text('barcode').notNull().unique(),
  condition: text('condition').notNull().default('good'), // new, good, damaged, lost, weeded
  status: text('status').notNull().default('available'), // available, issued, reserved, maintenance
  createdAt: text('created_at').notNull(),
});

export const libraryReservations = sqliteTable('library_reservations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  bookId: text('book_id').notNull(),
  memberType: text('member_type').notNull(), // student, staff
  memberId: text('member_id').notNull(),
  reservedAt: text('reserved_at').notNull(),
  queuePosition: integer('queue_position').notNull(),
  status: text('status').notNull().default('waiting'), // waiting, ready_for_pickup, fulfilled, cancelled
  notifiedAt: text('notified_at'),
});

export const libraryDigitalAssets = sqliteTable('library_digital_assets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  category: text('category').notNull(),
  allowedClassesJson: text('allowed_classes_json').notNull(),
  fileKey: text('file_key').notNull(),
  fileSize: integer('file_size').notNull(),
  readingChallengeTag: text('reading_challenge_tag'),
  readCount: integer('read_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const libraryBookRequests = sqliteTable('library_book_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  requestedByType: text('requested_by_type').notNull(), // student, staff
  requestedById: text('requested_by_id').notNull(),
  bookTitle: text('book_title').notNull(),
  author: text('author'),
  isbn: text('isbn'),
  reason: text('reason'),
  status: text('status').notNull().default('pending'), // pending, approved, procuring, available, rejected
  createdAt: text('created_at').notNull(),
});

export const canteenItems = sqliteTable('canteen_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(), // breakfast, lunch, snacks, beverages
  pricePaise: integer('price_paise').notNull(),
  allergensJson: text('allergens_json').notNull().default('[]'),
  nutritionalCalories: integer('nutritional_calories'),
  dailyStock: integer('daily_stock').notNull().default(100),
  availableStock: integer('available_stock').notNull().default(100),
  isAvailable: integer('is_available', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const canteenWallets = sqliteTable('canteen_wallets', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull().unique(),
  balancePaise: integer('balance_paise').notNull().default(0),
  dailySpendLimitPaise: integer('daily_spend_limit_paise').notNull().default(20000),
  blockedItemCategoriesJson: text('blocked_item_categories_json').notNull().default('[]'),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  updatedAt: text('updated_at').notNull(),
});

export const canteenWalletTransactions = sqliteTable('canteen_wallet_transactions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  walletId: text('wallet_id').notNull(),
  transactionType: text('transaction_type').notNull(), // top_up, debit_order, refund
  amountPaise: integer('amount_paise').notNull(),
  balanceAfterPaise: integer('balance_after_paise').notNull(),
  referenceId: text('reference_id'),
  description: text('description').notNull(),
  createdAt: text('created_at').notNull(),
});

export const canteenOrders = sqliteTable('canteen_orders', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  itemsJson: text('items_json').notNull(),
  totalPaise: integer('total_paise').notNull(),
  paymentMethod: text('payment_method').notNull().default('wallet'), // wallet, cash, card
  orderStatus: text('order_status').notNull().default('completed'),
  servedByStaffId: text('served_by_staff_id'),
  createdAt: text('created_at').notNull(),
});

export const schoolStoreItems = sqliteTable('school_store_items', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  name: text('name').notNull(),
  itemType: text('item_type').notNull(), // uniform, textbook, stationery
  sku: text('sku').notNull().unique(),
  sizeOrVariant: text('size_or_variant'),
  pricePaise: integer('price_paise').notNull(),
  stockQuantity: integer('stock_quantity').notNull(),
  reorderLevel: integer('reorder_level').notNull().default(10),
  supplierName: text('supplier_name'),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// PHASE 6: INTEGRATIONS, SSO, WORKFLOWS, AUTOMATION & DPDP ACT 2023
// ============================================================================

export const ssoConfigurations = sqliteTable('sso_configurations', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  provider: text('provider').notNull(), // google_workspace, microsoft_entra
  clientId: text('client_id').notNull(),
  clientSecret: text('client_secret'),
  discoveryUrl: text('discovery_url'),
  roleMappingJson: text('role_mapping_json').notNull().default('{}'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const notificationPreferences = sqliteTable('notification_preferences', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  userId: text('user_id').notNull(),
  channelsJson: text('channels_json').notNull().default('{"in_app":true,"push":true,"email":true,"sms":false,"whatsapp":true}'),
  quietHoursStart: text('quiet_hours_start'),
  quietHoursEnd: text('quiet_hours_end'),
  categoriesJson: text('categories_json').notNull().default('{"attendance":true,"fees":true,"bus":true,"academics":true,"emergency":true}'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  updatedAt: text('updated_at').notNull(),
});

export const dltTemplates = sqliteTable('dlt_templates', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  entityId: text('entity_id').notNull(),
  senderId: text('sender_id').notNull(),
  templateId: text('template_id').notNull().unique(),
  category: text('category').notNull(), // transactional, service_implicit, service_explicit, promotional
  templateText: text('template_text').notNull(),
  variablesJson: text('variables_json').notNull().default('[]'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const outboundNotificationLogs = sqliteTable('outbound_notification_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  channel: text('channel').notNull(), // whatsapp, sms_dlt, email_smtp
  recipient: text('recipient').notNull(),
  templateCode: text('template_code').notNull(),
  contentPreview: text('content_preview').notNull(),
  status: text('status').notNull().default('queued'), // queued, delivered, read, failed
  retryCount: integer('retry_count').notNull().default(0),
  costPaise: integer('cost_paise').notNull().default(0),
  providerReference: text('provider_reference'),
  errorMessage: text('error_message'),
  createdAt: text('created_at').notNull(),
});

export const approvalWorkflows = sqliteTable('approval_workflows', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  workflowType: text('workflow_type').notNull(), // leave, purchase, fee_concession, certificate_request, student_outing
  name: text('name').notNull(),
  description: text('description'),
  stepsJson: text('steps_json').notNull().default('[]'),
  thresholdRulesJson: text('threshold_rules_json').notNull().default('{}'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const approvalWorkflowRequests = sqliteTable('approval_workflow_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  workflowId: text('workflow_id').notNull(),
  requesterId: text('requester_id').notNull(),
  requesterRole: text('requester_role').notNull(),
  title: text('title').notNull(),
  amountPaise: integer('amount_paise'),
  currentStep: integer('current_step').notNull().default(1),
  status: text('status').notNull().default('pending'), // pending, approved, rejected, escalated
  historyJson: text('history_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const customFormSchemas = sqliteTable('custom_form_schemas', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  formCode: text('form_code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description'),
  targetAudience: text('target_audience').notNull(), // parent, student, staff, public
  fieldsJson: text('fields_json').notNull().default('[]'),
  isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(true),
  requiresSignature: integer('requires_signature', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const customFormSubmissions = sqliteTable('custom_form_submissions', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  formId: text('form_id').notNull(),
  respondentId: text('respondent_id').notNull(),
  respondentType: text('respondent_type').notNull(),
  submissionJson: text('submission_json').notNull(),
  signatureName: text('signature_name'),
  signedAt: text('signed_at'),
  ipAddress: text('ip_address'),
  pdfR2Key: text('pdf_r2_key'),
  createdAt: text('created_at').notNull(),
});

export const automationRules = sqliteTable('automation_rules', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  ruleName: text('rule_name').notNull(),
  triggerEvent: text('trigger_event').notNull(), // student_absent_3_days, fee_overdue_15_days, low_inventory
  conditionsJson: text('conditions_json').notNull().default('{}'),
  actionsJson: text('actions_json').notNull().default('[]'),
  runCount: integer('run_count').notNull().default(0),
  lastRunAt: text('last_run_at'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const automationRuleLogs = sqliteTable('automation_rule_logs', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  ruleId: text('rule_id').notNull(),
  triggeredByEntityId: text('triggered_by_entity_id'),
  status: text('status').notNull().default('success'), // success, failed
  details: text('details').notNull(),
  executedAt: text('executed_at').notNull(),
});

export const dpdpConsentRegister = sqliteTable('dpdp_consent_register', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  parentId: text('parent_id').notNull(),
  policyVersion: text('policy_version').notNull().default('v1.0-2026'),
  purposesJson: text('purposes_json').notNull(), // ["academic_records", "health_infirmary", "live_gps_tracking", "photo_public_display"]
  consentStatus: text('consent_status').notNull().default('granted'), // granted, withdrawn
  auditFingerprint: text('audit_fingerprint').notNull(),
  ipAddress: text('ip_address'),
  signedAt: text('signed_at').notNull(),
  withdrawnAt: text('withdrawn_at'),
});

export const dpdpPrincipalRequests = sqliteTable('dpdp_principal_requests', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  studentId: text('student_id').notNull(),
  parentId: text('parent_id').notNull(),
  requestType: text('request_type').notNull(), // access_export, correction, erasure
  details: text('details').notNull(),
  status: text('status').notNull().default('received'), // received, under_review, completed, rejected
  slaDeadline: text('sla_deadline').notNull(), // 30-day statutory timeline
  resolutionNotes: text('resolution_notes'),
  resolvedByStaffId: text('resolved_by_staff_id'),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
});

export const dpdpBreachRegister = sqliteTable('dpdp_breach_register', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  incidentTitle: text('incident_title').notNull(),
  severity: text('severity').notNull(), // low, medium, high, critical
  affectedRecordsCount: integer('affected_records_count').notNull().default(0),
  containmentAction: text('containment_action').notNull(),
  reportedToDpb: integer('reported_to_dpb', { mode: 'boolean' }).notNull().default(false),
  reportedAt: text('reported_at'),
  grievanceOfficerSignoff: text('grievance_officer_signoff').notNull(),
  createdAt: text('created_at').notNull(),
});

export const hardwareDevices = sqliteTable('hardware_devices', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  deviceType: text('device_type').notNull(), // biometric_scanner, rfid_turnstile, bus_gps_unit
  deviceName: text('device_name').notNull(),
  serialNumber: text('serial_number').notNull().unique(),
  apiKeyHash: text('api_key_hash').notNull(),
  locationName: text('location_name').notNull(),
  lastHeartbeatAt: text('last_heartbeat_at'),
  status: text('status').notNull().default('active'), // active, offline, maintenance
  createdAt: text('created_at').notNull(),
});

export const publicApiKeys = sqliteTable('public_api_keys', {
  id: text('id').primaryKey(),
  schoolId: text('school_id').notNull(),
  keyName: text('key_name').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  keyHash: text('key_hash').notNull(),
  scopesJson: text('scopes_json').notNull().default('["read:students"]'),
  rateLimitPerMinute: integer('rate_limit_per_minute').notNull().default(60),
  totalRequests: integer('total_requests').notNull().default(0),
  expiresAt: text('expires_at'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});


