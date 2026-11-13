import { z } from 'zod';

export const BOARD_TYPES = ['CBSE', 'ICSE', 'STATE_BOARD', 'IB', 'CAMBRIDGE'] as const;
export type BoardType = (typeof BOARD_TYPES)[number];

export const letterheadConfigSchema = z.object({
  headerTitle: z.string().default('THE HERITAGE ACADEMY'),
  headerSubtitle: z.string().default('Affiliated to CBSE, New Delhi | Affiliation No: 2130042'),
  addressLine1: z.string().default('Plot 4, Institutional Area, Sector 12, RK Puram'),
  addressLine2: z.string().default('New Delhi - 110022, India'),
  contactInfo: z.string().default('Phone: +91 11 2618 4500 | Email: contact@heritageacademy.edu.in'),
  signatoryTitle: z.string().default('Principal / Authorized Signatory'),
  sealUrl: z.string().optional(),
  signatureUrl: z.string().optional(),
});

export type LetterheadConfig = z.infer<typeof letterheadConfigSchema>;

export const schoolProfileSchema = z.object({
  name: z.string().min(2, 'School name is required'),
  code: z.string().min(2, 'School code is required'),
  affiliationNumber: z.string().min(2, 'Affiliation number is required'),
  board: z.enum(BOARD_TYPES).default('CBSE'),
  logoUrl: z.string().optional().nullable(),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Valid phone number is required'),
  website: z.string().url().optional().or(z.literal('')),
  address: z.object({
    line1: z.string().min(1, 'Address line 1 is required'),
    line2: z.string().optional(),
    city: z.string().min(1, 'City is required'),
    state: z.string().min(1, 'State is required'),
    pincode: z.string().regex(/^\d{6}$/, 'Must be a 6-digit Indian PIN code'),
    country: z.string().default('India'),
  }),
  admissionNoPattern: z.string().default('{PREFIX}/{YEAR}/{SEQ:4}'),
  admissionNoPrefix: z.string().default('THA'),
  currency: z.string().default('INR'),
  timezone: z.string().default('Asia/Kolkata'),
  letterhead: letterheadConfigSchema.default({
    headerTitle: 'THE HERITAGE ACADEMY',
    headerSubtitle: 'Affiliated to CBSE, New Delhi | Affiliation No: 2130042',
    addressLine1: 'Plot 4, Institutional Area, Sector 12, RK Puram',
    addressLine2: 'New Delhi - 110022, India',
    contactInfo: 'Phone: +91 11 2618 4500 | Email: contact@heritageacademy.edu.in',
    signatoryTitle: 'Principal / Authorized Signatory',
  }),
});

export type SchoolProfileInput = z.infer<typeof schoolProfileSchema>;

export const academicYearSchema = z.object({
  name: z.string().min(4, 'e.g., 2025-2026'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  isCurrent: z.boolean().default(false),
});

export type AcademicYearInput = z.infer<typeof academicYearSchema>;

export const termSchema = z.object({
  academicYearId: z.string().min(1, 'Academic year is required'),
  name: z.string().min(1, 'Term name is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
});

export type TermInput = z.infer<typeof termSchema>;

export const holidaySchema = z.object({
  academicYearId: z.string().min(1, 'Academic year is required'),
  name: z.string().min(1, 'Holiday name is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  type: z.enum(['national', 'religious', 'vacation', 'gazetted', 'local']).default('gazetted'),
});

export type HolidayInput = z.infer<typeof holidaySchema>;

export const houseSchema = z.object({
  name: z.string().min(1, 'House name is required'),
  color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Valid HEX color required'),
  motto: z.string().optional(),
});

export type HouseInput = z.infer<typeof houseSchema>;

export const gradingGradeItemSchema = z.object({
  grade: z.string(),
  minMarks: z.number().min(0).max(100),
  maxMarks: z.number().min(0).max(100),
  gradePoint: z.number().min(0).max(10),
  remark: z.string().optional(),
});

export const gradingSchemeSchema = z.object({
  name: z.string().min(1, 'Scheme name is required'),
  type: z.enum(['CBSE_9_POINT', 'MARKS_ONLY', 'LETTER_GRADE', 'CGPA_10']),
  isDefault: z.boolean().default(false),
  grades: z.array(gradingGradeItemSchema),
});

export type GradingSchemeInput = z.infer<typeof gradingSchemeSchema>;

export const notificationSettingsSchema = z.object({
  enableEmail: z.boolean().default(true),
  enableSms: z.boolean().default(false),
  enableWhatsapp: z.boolean().default(false),
  senderName: z.string().default('EduGex Academy'),
  notifyOnAdmission: z.boolean().default(true),
  notifyOnAttendanceAbsence: z.boolean().default(true),
  notifyOnCertificateIssued: z.boolean().default(true),
});

export type NotificationSettingsInput = z.infer<typeof notificationSettingsSchema>;

