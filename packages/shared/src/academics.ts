import { z } from 'zod';

export const STAGES = ['FOUNDATIONAL', 'PRIMARY', 'MIDDLE', 'SECONDARY', 'SENIOR_SECONDARY'] as const;
export type Stage = (typeof STAGES)[number];

export const classSchema = z.object({
  name: z.string().min(1, 'Class name is required (e.g. Class 10)'),
  displayOrder: z.number().int().min(1),
  stage: z.enum(STAGES).default('SECONDARY'),
});

export type ClassInput = z.infer<typeof classSchema>;

export const sectionSchema = z.object({
  classId: z.string().min(1, 'Class is required'),
  name: z.string().min(1, 'Section name is required (e.g. A)'),
  capacity: z.number().int().min(1).default(40),
  classTeacherId: z.string().optional().nullable(),
  roomNumber: z.string().optional().nullable(),
});

export type SectionInput = z.infer<typeof sectionSchema>;

export const subjectSchema = z.object({
  name: z.string().min(1, 'Subject name is required'),
  code: z.string().min(1, 'Subject code is required (e.g. 041)'),
  type: z.enum(['scholastic', 'co_scholastic']).default('scholastic'),
  isElective: z.boolean().default(false),
  description: z.string().optional(),
});

export type SubjectInput = z.infer<typeof subjectSchema>;

export const classSubjectMappingSchema = z.object({
  classId: z.string().min(1, 'Class is required'),
  subjectId: z.string().min(1, 'Subject is required'),
  teacherId: z.string().optional().nullable(),
  isElective: z.boolean().default(false),
  periodsPerWeek: z.number().int().min(1).default(5),
});

export type ClassSubjectMappingInput = z.infer<typeof classSubjectMappingSchema>;

export const classTeacherAssignmentSchema = z.object({
  sectionId: z.string().min(1, 'Section is required'),
  teacherId: z.string().min(1, 'Teacher is required'),
});

export type ClassTeacherAssignmentInput = z.infer<typeof classTeacherAssignmentSchema>;

