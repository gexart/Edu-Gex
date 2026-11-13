import { z } from 'zod';
import { indianPhoneRegex } from './auth.ts';

export const GENDERS = ['male', 'female', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const SOCIAL_CATEGORIES = ['GENERAL', 'OBC', 'SC', 'ST', 'EWS'] as const;
export type SocialCategory = (typeof SOCIAL_CATEGORIES)[number];

export const STUDENT_STATUSES = ['active', 'inactive', 'transferred', 'alumni'] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const addressSchema = z.object({
  line1: z.string().min(1, 'Street address is required'),
  line2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Must be a 6-digit PIN code'),
  country: z.string().default('India'),
});

export type Address = z.infer<typeof addressSchema>;

export const medicalDetailsSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  allergies: z.string().optional(),
  chronicConditions: z.string().optional(),
  medications: z.string().optional(),
  emergencyContactName: z.string().min(1, 'Emergency contact name is required'),
  emergencyContactPhone: z.string().regex(indianPhoneRegex, 'Valid 10-digit Indian phone number required'),
});

export type MedicalDetails = z.infer<typeof medicalDetailsSchema>;

export const previousSchoolDetailsSchema = z.object({
  schoolName: z.string().optional(),
  board: z.string().optional(),
  lastClassPassed: z.string().optional(),
  tcNumber: z.string().optional(),
  tcDate: z.string().optional(),
});

export type PreviousSchoolDetails = z.infer<typeof previousSchoolDetailsSchema>;

export const studentMasterSchema = z.object({
  admissionNo: z.string().min(1, 'Admission number is required'),
  rollNo: z.string().optional(),
  firstName: z.string().min(1, 'First name is required'),
  middleName: z.string().optional(),
  lastName: z.string().min(1, 'Last name is required'),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  gender: z.enum(GENDERS),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  category: z.enum(SOCIAL_CATEGORIES).default('GENERAL'),
  aadhaarNumber: z.string().regex(/^\d{12}$/, 'Must be a 12-digit Aadhaar number').optional().or(z.literal('')),
  nationality: z.string().default('Indian'),
  religion: z.string().optional(),
  classId: z.string().min(1, 'Class is required'),
  sectionId: z.string().min(1, 'Section is required'),
  academicYearId: z.string().min(1, 'Academic year is required'),
  houseId: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  address: addressSchema,
  permanentAddress: addressSchema.optional(),
  medical: medicalDetailsSchema.optional(),
  previousSchool: previousSchoolDetailsSchema.optional(),
  status: z.enum(STUDENT_STATUSES).default('active'),
});

export type StudentMasterInput = z.infer<typeof studentMasterSchema>;

export const guardianMasterSchema = z.object({
  name: z.string().min(1, 'Guardian name is required'),
  relation: z.enum(['father', 'mother', 'guardian', 'other']),
  phone: z.string().regex(indianPhoneRegex, 'Valid 10-digit Indian phone number required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  occupation: z.string().optional(),
  employer: z.string().optional(),
  annualIncome: z.number().nonnegative().optional(),
  aadhaarNumber: z.string().regex(/^\d{12}$/, 'Must be 12-digit Aadhaar').optional().or(z.literal('')),
  address: addressSchema.optional(),
});

export type GuardianMasterInput = z.infer<typeof guardianMasterSchema>;

export const studentGuardianLinkSchema = z.object({
  studentId: z.string().min(1),
  guardianId: z.string().min(1),
  isPrimary: z.boolean().default(false),
  isEmergencyContact: z.boolean().default(false),
});

export type StudentGuardianLinkInput = z.infer<typeof studentGuardianLinkSchema>;

export const siblingLinkSchema = z.object({
  studentId: z.string().min(1),
  siblingStudentId: z.string().min(1),
});

export type SiblingLinkInput = z.infer<typeof siblingLinkSchema>;

export const qualificationItemSchema = z.object({
  degree: z.string().min(1),
  institution: z.string().min(1),
  year: z.number().int().min(1950).max(2035),
  specialization: z.string().optional(),
});

export const STAFF_STATUSES = ['active', 'on_leave', 'resigned', 'terminated'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

export const staffMasterSchema = z.object({
  empCode: z.string().min(1, 'Employee code is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().regex(indianPhoneRegex, 'Valid phone number required'),
  gender: z.enum(GENDERS),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  designation: z.string().min(1, 'Designation is required'),
  department: z.string().min(1, 'Department is required'),
  isTeaching: z.boolean().default(true),
  qualifications: z.array(qualificationItemSchema).default([]),
  salaryBand: z.string().optional(),
  photoUrl: z.string().optional().nullable(),
  address: addressSchema.optional(),
  status: z.enum(STAFF_STATUSES).default('active'),
});

export type StaffMasterInput = z.infer<typeof staffMasterSchema>;

/**
 * CSV Import row schema for Students
 */
export const studentImportRowSchema = z.object({
  admissionNo: z.string().min(1, 'Admission No is required'),
  rollNo: z.string().optional(),
  firstName: z.string().min(1, 'First Name is required'),
  lastName: z.string().min(1, 'Last Name is required'),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'DOB must be YYYY-MM-DD'),
  gender: z.enum(['male', 'female', 'other'], { message: 'Gender must be male, female, or other' }),
  className: z.string().min(1, 'Class is required'),
  sectionName: z.string().min(1, 'Section is required'),
  fatherName: z.string().min(1, 'Father/Guardian Name is required'),
  guardianPhone: z.string().regex(indianPhoneRegex, 'Valid 10-digit phone required'),
  guardianEmail: z.string().email().optional().or(z.literal('')),
  addressLine: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  pincode: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
});

export type StudentImportRow = z.infer<typeof studentImportRowSchema>;

/**
 * CSV Import row schema for Staff
 */
export const staffImportRowSchema = z.object({
  empCode: z.string().min(1, 'Emp Code is required'),
  firstName: z.string().min(1, 'First Name is required'),
  lastName: z.string().min(1, 'Last Name is required'),
  email: z.string().email('Invalid email'),
  phone: z.string().regex(indianPhoneRegex, 'Valid phone required'),
  designation: z.string().min(1, 'Designation is required'),
  department: z.string().min(1, 'Department is required'),
  isTeaching: z.boolean().or(z.string().transform((v) => v.toLowerCase() === 'true' || v === '1')),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining Date must be YYYY-MM-DD'),
  gender: z.enum(['male', 'female', 'other']),
});

export type StaffImportRow = z.infer<typeof staffImportRowSchema>;

