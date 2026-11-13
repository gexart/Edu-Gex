import { z } from 'zod';

export const classTransferSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  targetClassId: z.string().min(1, 'Target Class is required'),
  targetSectionId: z.string().min(1, 'Target Section is required'),
  reason: z.string().min(1, 'Reason for transfer is required'),
});

export type ClassTransferInput = z.infer<typeof classTransferSchema>;

export const studentPromotionItemSchema = z.object({
  studentId: z.string().min(1),
  action: z.enum(['promote', 'detain', 'left_school']),
  targetSectionId: z.string().optional(),
});

export const bulkPromotionSchema = z.object({
  sourceAcademicYearId: z.string().min(1, 'Source Academic Year is required'),
  sourceClassId: z.string().min(1, 'Source Class is required'),
  targetAcademicYearId: z.string().min(1, 'Target Academic Year is required'),
  targetClassId: z.string().min(1, 'Target Class is required'),
  defaultTargetSectionId: z.string().optional(),
  promotions: z.array(studentPromotionItemSchema).min(1, 'At least one student must be selected'),
});

export type BulkPromotionInput = z.infer<typeof bulkPromotionSchema>;

export const tcCertificateSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  tcNumber: z.string().min(1, 'TC Number is required'),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  leavingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  reasonForLeaving: z.string().default('Parent Request / Transfer'),
  conduct: z.string().default('Good'),
  academicProgress: z.string().default('Satisfactory'),
  duesCleared: z.boolean().default(true),
  remarks: z.string().optional(),
});

export type TcCertificateInput = z.infer<typeof tcCertificateSchema>;

export const bonafideCertificateSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  certificateNumber: z.string().min(1, 'Certificate Number is required'),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  purpose: z.string().min(1, 'Purpose is required (e.g., Passport Application / Bank Account)'),
  remarks: z.string().optional(),
});

export type BonafideCertificateInput = z.infer<typeof bonafideCertificateSchema>;

