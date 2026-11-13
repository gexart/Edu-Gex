import { z } from 'zod';
import { indianPhoneRegex } from './auth.ts';
import { GENDERS, addressSchema } from './people.ts';

export const ENQUIRY_STATUSES = [
  'new',
  'contacted',
  'visit_scheduled',
  'applied',
  'admitted',
  'rejected',
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const enquirySchema = z.object({
  studentName: z.string().min(1, 'Student name is required'),
  parentName: z.string().min(1, 'Parent name is required'),
  phone: z.string().regex(indianPhoneRegex, 'Valid 10-digit Indian phone number required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  seekingClassId: z.string().min(1, 'Class is required'),
  academicYearId: z.string().min(1, 'Academic year is required'),
  source: z.enum(['walk_in', 'website', 'referral', 'advertisement', 'social_media', 'other']).default('walk_in'),
  notes: z.string().optional(),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

export const enquiryStatusUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES),
  notes: z.string().optional(),
  followUpDate: z.string().optional(),
});

export type EnquiryStatusUpdateInput = z.infer<typeof enquiryStatusUpdateSchema>;

export const admissionApplicationSchema = z.object({
  enquiryId: z.string().optional().nullable(),
  academicYearId: z.string().min(1, 'Academic year is required'),
  seekingClassId: z.string().min(1, 'Seeking class is required'),
  applicantFirstName: z.string().min(1, 'First name is required'),
  applicantLastName: z.string().min(1, 'Last name is required'),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'DOB must be YYYY-MM-DD'),
  gender: z.enum(GENDERS),
  fatherName: z.string().min(1, 'Father name is required'),
  fatherPhone: z.string().regex(indianPhoneRegex, 'Valid phone required'),
  fatherEmail: z.string().email().optional().or(z.literal('')),
  motherName: z.string().min(1, 'Mother name is required'),
  motherPhone: z.string().regex(indianPhoneRegex, 'Valid phone required').optional().or(z.literal('')),
  residentialAddress: addressSchema,
  previousSchoolName: z.string().optional(),
  previousClassPassed: z.string().optional(),
  checklistBirthCertificate: z.boolean().default(false),
  checklistPreviousMarksheet: z.boolean().default(false),
  checklistTransferCertificate: z.boolean().default(false),
  checklistAadhaarCard: z.boolean().default(false),
  checklistPhoto: z.boolean().default(false),
  status: z.enum(['submitted', 'under_review', 'test_scheduled', 'approved', 'rejected', 'converted']).default('submitted'),
  notes: z.string().optional(),
});

export type AdmissionApplicationInput = z.infer<typeof admissionApplicationSchema>;

export const assessmentScheduleSchema = z.object({
  applicationId: z.string().min(1, 'Application ID is required'),
  scheduledAt: z.string().min(1, 'Scheduled date and time is required'),
  interviewerId: z.string().optional().nullable(),
  venue: z.string().default('Room 101, Admissions Block'),
  score: z.number().min(0).max(100).optional().nullable(),
  remarks: z.string().optional(),
  recommendation: z.enum(['pending', 'recommended', 'waitlisted', 'not_recommended']).default('pending'),
});

export type AssessmentScheduleInput = z.infer<typeof assessmentScheduleSchema>;

export const convertToStudentSchema = z.object({
  applicationId: z.string().min(1, 'Application is required'),
  classId: z.string().min(1, 'Class is required'),
  sectionId: z.string().min(1, 'Section is required'),
  academicYearId: z.string().min(1, 'Academic year is required'),
  admissionNo: z.string().min(1, 'Admission number is required'),
  rollNo: z.string().optional(),
  houseId: z.string().optional().nullable(),
});

export type ConvertToStudentInput = z.infer<typeof convertToStudentSchema>;

/**
 * Pure generator function for admission numbers
 * Format pattern tokens supported:
 * - {PREFIX} -> Replaced with prefix (e.g. "THA")
 * - {YEAR} -> 4-digit academic year (e.g. "2025")
 * - {YY} -> 2-digit academic year (e.g. "25")
 * - {SEQ:N} -> Zero-padded sequence number with N digits (e.g. {SEQ:4} with seq 1 -> "0001")
 */
export function generateAdmissionNumber(options: {
  pattern: string;
  prefix: string;
  year: number | string;
  sequence: number;
}): string {
  const { pattern, prefix, year, sequence } = options;
  const yearStr = String(year);
  const yyStr = yearStr.slice(-2);

  let result = pattern
    .replace(/\{PREFIX\}/g, prefix)
    .replace(/\{YEAR\}/g, yearStr)
    .replace(/\{YY\}/g, yyStr);

  const seqMatch = result.match(/\{SEQ(?::(\d+))?\}/);
  if (seqMatch) {
    const padLength = seqMatch[1] ? parseInt(seqMatch[1], 10) : 4;
    const paddedSeq = String(sequence).padStart(padLength, '0');
    result = result.replace(seqMatch[0], paddedSeq);
  }

  return result;
}

