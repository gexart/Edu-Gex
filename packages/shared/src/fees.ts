import { z } from 'zod';

/**
 * Money utilities: EduGex strictly operates with integer paise (1 INR = 100 paise).
 * No floating point money amounts allowed in storage or calculation.
 */
export function formatPaiseToInr(paise: number): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const fraction = absPaise % 100;
  const fractionStr = fraction.toString().padStart(2, '0');

  // Format integer part using Indian numbering (e.g. 1,23,456)
  const rupeesStr = rupees.toString();
  let formattedRupees = '';
  if (rupeesStr.length <= 3) {
    formattedRupees = rupeesStr;
  } else {
    const lastThree = rupeesStr.substring(rupeesStr.length - 3);
    const otherNumbers = rupeesStr.substring(0, rupeesStr.length - 3);
    const withCommas = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedRupees = `${withCommas},${lastThree}`;
  }

  return `${isNegative ? '-' : ''}₹${formattedRupees}.${fractionStr}`;
}

export function parseInrToPaise(val: number | string): number {
  if (typeof val === 'number') {
    return Math.round(val * 100);
  }
  const cleaned = val.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

/**
 * Concession calculation helper
 */
export function calculateConcessionAmount(
  basePaise: number,
  concessionType: 'percentage' | 'flat_amount',
  value: number
): number {
  if (basePaise <= 0 || value <= 0) return 0;
  if (concessionType === 'percentage') {
    const calculated = Math.round((basePaise * Math.min(value, 100)) / 100);
    return Math.min(basePaise, calculated);
  }
  // flat_amount: value is already in paise
  return Math.min(basePaise, Math.round(value));
}

/**
 * Late fee calculator
 */
export function calculateLateFinePaise(
  dueDateStr: string,
  asOfDateStr: string,
  lateFeePaisePerDay: number,
  graceDays = 0,
  maxLateFeePaise?: number
): number {
  if (lateFeePaisePerDay <= 0) return 0;
  const due = new Date(dueDateStr).getTime();
  const asOf = new Date(asOfDateStr).getTime();
  const diffDays = Math.floor((asOf - due) / (1000 * 60 * 60 * 24));
  const billableDays = diffDays - graceDays;
  if (billableDays <= 0) return 0;

  const fine = billableDays * lateFeePaisePerDay;
  if (maxLateFeePaise && maxLateFeePaise > 0) {
    return Math.min(fine, maxLateFeePaise);
  }
  return fine;
}

/* =====================================================================
 * Enums & Types
 * ===================================================================== */
export const FeeFrequencyEnum = z.enum([
  'one_time',
  'annual',
  'term',
  'quarterly',
  'monthly',
]);
export type FeeFrequency = z.infer<typeof FeeFrequencyEnum>;

export const ConcessionTypeEnum = z.enum(['percentage', 'flat_amount']);
export type ConcessionType = z.infer<typeof ConcessionTypeEnum>;

export const PaymentModeEnum = z.enum([
  'cash',
  'cheque',
  'demand_draft',
  'net_banking',
  'upi',
  'pos_card',
  'online_gateway',
]);
export type PaymentMode = z.infer<typeof PaymentModeEnum>;

export const DemandStatusEnum = z.enum([
  'pending',
  'partial',
  'paid',
  'waived',
  'overdue',
]);
export type DemandStatus = z.infer<typeof DemandStatusEnum>;

/* =====================================================================
 * Schemas
 * ===================================================================== */
export const FeeHeadCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  description: z.string().max(255).optional(),
  isOptional: z.boolean().default(false),
  isRefundable: z.boolean().default(false),
  defaultAmountPaise: z.number().int().min(0).default(0),
  taxRatePercentage: z.number().min(0).max(100).default(0),
});
export type FeeHeadCreate = z.infer<typeof FeeHeadCreateSchema>;

export const FeeStructureItemSchema = z.object({
  feeHeadId: z.string().min(1),
  amountPaise: z.number().int().min(0),
  frequency: FeeFrequencyEnum.default('quarterly'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  isOptional: z.boolean().default(false),
});
export type FeeStructureItem = z.infer<typeof FeeStructureItemSchema>;

export const FeeStructureCreateSchema = z.object({
  name: z.string().min(2).max(100),
  academicYearId: z.string().min(1),
  classId: z.string().min(1),
  description: z.string().max(255).optional(),
  items: z.array(FeeStructureItemSchema).min(1),
});
export type FeeStructureCreate = z.infer<typeof FeeStructureCreateSchema>;

export const FeeInstallmentCreateSchema = z.object({
  feeStructureId: z.string().min(1),
  installmentNumber: z.number().int().min(1),
  title: z.string().min(2).max(100),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lateFeeGraceDays: z.number().int().min(0).default(7),
  lateFeeDailyPaise: z.number().int().min(0).default(5000), // ₹50/day
  maxLateFeePaise: z.number().int().min(0).default(100000), // ₹1,000 cap
});
export type FeeInstallmentCreate = z.infer<typeof FeeInstallmentCreateSchema>;

export const FeeConcessionCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  concessionType: ConcessionTypeEnum,
  value: z.number().min(0),
  feeHeadId: z.string().optional().nullable(),
  description: z.string().max(255).optional(),
});
export type FeeConcessionCreate = z.infer<typeof FeeConcessionCreateSchema>;

export const StudentConcessionAssignSchema = z.object({
  studentId: z.string().min(1),
  feeConcessionId: z.string().min(1),
  academicYearId: z.string().min(1),
  reason: z.string().max(255).optional(),
});
export type StudentConcessionAssign = z.infer<typeof StudentConcessionAssignSchema>;

export const FeeDemandGenerateSchema = z.object({
  academicYearId: z.string().min(1),
  classId: z.string().optional(),
  sectionId: z.string().optional(),
  studentId: z.string().optional(),
  installmentTitle: z.string().min(2).max(100),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  termOrMonth: z.string().optional(),
});
export type FeeDemandGenerate = z.infer<typeof FeeDemandGenerateSchema>;

export const FeePaymentItemCollectSchema = z.object({
  demandItemId: z.string().min(1),
  amountPaise: z.number().int().positive(),
});

export const FeePaymentCollectSchema = z.object({
  studentId: z.string().min(1),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMode: PaymentModeEnum,
  referenceNumber: z.string().max(100).optional(),
  bankName: z.string().max(100).optional(),
  remarks: z.string().max(255).optional(),
  items: z.array(FeePaymentItemCollectSchema).min(1),
});
export type FeePaymentCollect = z.infer<typeof FeePaymentCollectSchema>;

export const RazorpayOrderCreateSchema = z.object({
  studentId: z.string().min(1),
  demandItemIds: z.array(z.string().min(1)).min(1),
  amountPaise: z.number().int().positive(),
});
export type RazorpayOrderCreate = z.infer<typeof RazorpayOrderCreateSchema>;

