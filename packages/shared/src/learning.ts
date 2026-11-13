import { z } from 'zod';

export const SyllabusTopicCreateSchema = z.object({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  chapterNumber: z.number().int().min(1),
  chapterTitle: z.string().min(2),
  topicTitle: z.string().min(2),
  plannedClasses: z.number().int().min(1).default(4),
  remarks: z.string().optional(),
});
export type SyllabusTopicCreate = z.infer<typeof SyllabusTopicCreateSchema>;

export const HomeworkCreateSchema = z.object({
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(5),
  attachmentUrl: z.string().optional(),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxScore: z.number().min(1).default(10),
});
export type HomeworkCreate = z.infer<typeof HomeworkCreateSchema>;

export const HomeworkSubmissionSchema = z.object({
  submissionText: z.string().optional(),
  attachmentUrl: z.string().optional(),
});
export type HomeworkSubmission = z.infer<typeof HomeworkSubmissionSchema>;

export const HomeworkEvaluationSchema = z.object({
  score: z.number().min(0),
  feedback: z.string().optional(),
});
export type HomeworkEvaluation = z.infer<typeof HomeworkEvaluationSchema>;

export const StudyMaterialCreateSchema = z.object({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(2),
  description: z.string().optional(),
  fileUrl: z.string().min(1),
  fileType: z.enum(['pdf', 'notes', 'docx', 'slide']).default('pdf'),
});
export type StudyMaterialCreate = z.infer<typeof StudyMaterialCreateSchema>;

