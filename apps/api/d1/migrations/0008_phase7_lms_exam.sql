-- Phase 7 Migration: LMS Courses, Content Studio, Proctoring Logs, Subjective Grading, Gradebook Sync
-- Applied: 2026-11-14

CREATE TABLE IF NOT EXISTS `courses` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `title` TEXT NOT NULL,
  `code` TEXT NOT NULL,
  `class_id` TEXT,
  `subject_id` TEXT,
  `teacher_staff_id` TEXT NOT NULL,
  `description` TEXT,
  `cover_image_url` TEXT,
  `is_published` INTEGER NOT NULL DEFAULT 1,
  `settings_json` TEXT,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_courses_school_class` ON `courses` (`school_id`, `class_id`);
CREATE INDEX IF NOT EXISTS `idx_courses_school_teacher` ON `courses` (`school_id`, `teacher_staff_id`);

CREATE TABLE IF NOT EXISTS `course_sections` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `title` TEXT NOT NULL,
  `order_index` INTEGER NOT NULL DEFAULT 0,
  `release_date` TEXT,
  `is_hidden` INTEGER NOT NULL DEFAULT 0,
  `prerequisites_json` TEXT,
  `created_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_course_sections_course` ON `course_sections` (`course_id`, `order_index`);

CREATE TABLE IF NOT EXISTS `course_items` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `section_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `title` TEXT NOT NULL,
  `item_type` TEXT NOT NULL,
  `content_json` TEXT,
  `file_url` TEXT,
  `video_url` TEXT,
  `duration_minutes` INTEGER DEFAULT 15,
  `is_downloadable` INTEGER NOT NULL DEFAULT 1,
  `order_index` INTEGER NOT NULL DEFAULT 0,
  `created_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_course_items_section` ON `course_items` (`section_id`, `order_index`);
CREATE INDEX IF NOT EXISTS `idx_course_items_course` ON `course_items` (`course_id`);

CREATE TABLE IF NOT EXISTS `student_course_progress` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `student_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `item_id` TEXT NOT NULL,
  `status` TEXT NOT NULL DEFAULT 'viewed',
  `progress_percent` REAL NOT NULL DEFAULT 100.0,
  `time_spent_seconds` INTEGER NOT NULL DEFAULT 0,
  `completed_at` TEXT,
  `last_accessed_at` TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `idx_student_progress_unique` ON `student_course_progress` (`student_id`, `item_id`);
CREATE INDEX IF NOT EXISTS `idx_student_progress_course` ON `student_course_progress` (`student_id`, `course_id`);

CREATE TABLE IF NOT EXISTS `course_discussions` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `item_id` TEXT,
  `author_user_id` TEXT NOT NULL,
  `author_role` TEXT NOT NULL,
  `title` TEXT NOT NULL,
  `content` TEXT NOT NULL,
  `is_pinned` INTEGER NOT NULL DEFAULT 0,
  `is_resolved` INTEGER NOT NULL DEFAULT 0,
  `resolved_by_user_id` TEXT,
  `parent_thread_id` TEXT,
  `created_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_course_discussions_course` ON `course_discussions` (`course_id`, `created_at`);

CREATE TABLE IF NOT EXISTS `course_doubts` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `item_id` TEXT,
  `student_id` TEXT NOT NULL,
  `teacher_staff_id` TEXT NOT NULL,
  `doubt_text` TEXT NOT NULL,
  `photo_url` TEXT,
  `status` TEXT NOT NULL DEFAULT 'open',
  `answer_text` TEXT,
  `answered_at` TEXT,
  `is_faq` INTEGER NOT NULL DEFAULT 0,
  `created_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_course_doubts_course` ON `course_doubts` (`course_id`, `status`);
CREATE INDEX IF NOT EXISTS `idx_course_doubts_student` ON `course_doubts` (`student_id`);

CREATE TABLE IF NOT EXISTS `course_badges` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `name` TEXT NOT NULL,
  `description` TEXT NOT NULL,
  `icon_url` TEXT,
  `criteria_json` TEXT NOT NULL,
  `created_at` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS `student_course_badges` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `student_id` TEXT NOT NULL,
  `badge_id` TEXT NOT NULL,
  `course_id` TEXT NOT NULL,
  `awarded_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_student_badges` ON `student_course_badges` (`student_id`, `course_id`);

CREATE TABLE IF NOT EXISTS `exam_proctoring_logs` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `cbt_test_id` TEXT NOT NULL,
  `attempt_id` TEXT NOT NULL,
  `student_id` TEXT NOT NULL,
  `event_type` TEXT NOT NULL,
  `event_data_json` TEXT,
  `timestamp` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_proctoring_attempt` ON `exam_proctoring_logs` (`attempt_id`, `timestamp`);

CREATE TABLE IF NOT EXISTS `exam_subjective_evaluations` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `attempt_id` TEXT NOT NULL,
  `question_id` TEXT NOT NULL,
  `student_id` TEXT NOT NULL,
  `marks_awarded` REAL NOT NULL,
  `max_marks` REAL NOT NULL,
  `evaluator_staff_id` TEXT NOT NULL,
  `feedback_text` TEXT,
  `rubric_scores_json` TEXT,
  `evaluated_at` TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `idx_subjective_eval_unique` ON `exam_subjective_evaluations` (`attempt_id`, `question_id`);

CREATE TABLE IF NOT EXISTS `exam_gradebook_mappings` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `school_id` TEXT NOT NULL,
  `cbt_test_id` TEXT NOT NULL,
  `exam_schedule_id` TEXT NOT NULL,
  `assessment_component` TEXT NOT NULL DEFAULT 'theory',
  `weightage_percent` REAL NOT NULL DEFAULT 100.0,
  `created_at` TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_gradebook_mappings_test` ON `exam_gradebook_mappings` (`cbt_test_id`);

