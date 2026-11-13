import { z } from 'zod';

export const ComponentTypeEnum = z.enum(['earning', 'deduction']);
export type ComponentType = z.infer<typeof ComponentTypeEnum>;

export const CalculationTypeEnum = z.enum(['flat', 'percentage_of_basic', 'formula']);
export type CalculationType = z.infer<typeof CalculationTypeEnum>;

export const PayrollStatusEnum = z.enum(['draft', 'approved', 'disbursed', 'void']);
export type PayrollStatus = z.infer<typeof PayrollStatusEnum>;

export interface PayrollCalculationInput {
  basicPaise: number;
  daPaise?: number;
  hraPaise?: number;
  allowancesPaise?: number;
  workingDays: number;
  daysWorked: number;
  unpaidLeaveDays?: number;
  enablePf?: boolean;
  enableEsi?: boolean;
  enablePt?: boolean;
  ptAmountPaise?: number;
  tdsPaise?: number;
  advanceDeductionPaise?: number;
  otherDeductionsPaise?: number;
}

export interface PayrollCalculationOutput {
  proratedBasicPaise: number;
  proratedDaPaise: number;
  proratedHraPaise: number;
  proratedAllowancesPaise: number;
  grossPaise: number;
  pfDeductionPaise: number;
  esiDeductionPaise: number;
  ptDeductionPaise: number;
  tdsPaise: number;
  advanceDeductionPaise: number;
  otherDeductionsPaise: number;
  totalDeductionsPaise: number;
  netPayPaise: number;
}

/**
 * Calculates Indian salary components prorated for working days & statutory deductions.
 */
export function calculatePayrollLine(input: PayrollCalculationInput): PayrollCalculationOutput {
  const {
    basicPaise,
    daPaise = 0,
    hraPaise = 0,
    allowancesPaise = 0,
    workingDays,
    daysWorked,
    enablePf = true,
    enableEsi = false,
    enablePt = true,
    ptAmountPaise = 20000, // standard ₹200/mo
    tdsPaise = 0,
    advanceDeductionPaise = 0,
    otherDeductionsPaise = 0,
  } = input;

  const validWorkingDays = Math.max(1, workingDays);
  const actualDays = Math.max(0, Math.min(daysWorked, validWorkingDays));
  const ratio = actualDays / validWorkingDays;

  const proratedBasicPaise = Math.round(basicPaise * ratio);
  const proratedDaPaise = Math.round(daPaise * ratio);
  const proratedHraPaise = Math.round(hraPaise * ratio);
  const proratedAllowancesPaise = Math.round(allowancesPaise * ratio);

  const grossPaise =
    proratedBasicPaise + proratedDaPaise + proratedHraPaise + proratedAllowancesPaise;

  // Indian statutory deductions:
  // EPF: 12% of basic
  const pfDeductionPaise = enablePf ? Math.round(proratedBasicPaise * 0.12) : 0;

  // ESI: 0.75% of gross if gross <= ₹21,000 (2,100,000 paise)
  const esiDeductionPaise =
    enableEsi && grossPaise <= 2100000 ? Math.round(grossPaise * 0.0075) : 0;

  // Professional Tax (PT): standard ₹200 if gross > ₹15,000 (1,500,000 paise)
  const ptDeductionPaise =
    enablePt && grossPaise >= 1500000 ? ptAmountPaise : 0;

  const totalDeductionsPaise =
    pfDeductionPaise +
    esiDeductionPaise +
    ptDeductionPaise +
    tdsPaise +
    advanceDeductionPaise +
    otherDeductionsPaise;

  const netPayPaise = Math.max(0, grossPaise - totalDeductionsPaise);

  return {
    proratedBasicPaise,
    proratedDaPaise,
    proratedHraPaise,
    proratedAllowancesPaise,
    grossPaise,
    pfDeductionPaise,
    esiDeductionPaise,
    ptDeductionPaise,
    tdsPaise,
    advanceDeductionPaise,
    otherDeductionsPaise,
    totalDeductionsPaise,
    netPayPaise,
  };
}

/* =====================================================================
 * Schemas
 * ===================================================================== */
export const SalaryComponentCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  type: ComponentTypeEnum,
  calculationType: CalculationTypeEnum.default('flat'),
  isStatutory: z.boolean().default(false),
  description: z.string().max(255).optional(),
});
export type SalaryComponentCreate = z.infer<typeof SalaryComponentCreateSchema>;

export const StaffSalaryStructureCreateSchema = z.object({
  staffId: z.string().min(1),
  basicPaise: z.number().int().min(0),
  daPaise: z.number().int().min(0).default(0),
  hraPaise: z.number().int().min(0).default(0),
  conveyancePaise: z.number().int().min(0).default(0),
  medicalAllowancePaise: z.number().int().min(0).default(0),
  specialAllowancePaise: z.number().int().min(0).default(0),
  enablePf: z.boolean().default(true),
  enableEsi: z.boolean().default(false),
  enablePt: z.boolean().default(true),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type StaffSalaryStructureCreate = z.infer<typeof StaffSalaryStructureCreateSchema>;

export const PayrollRunGenerateSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2050),
  academicYearId: z.string().min(1),
  workingDaysInMonth: z.number().int().min(1).max(31).default(30),
});
export type PayrollRunGenerate = z.infer<typeof PayrollRunGenerateSchema>;

export const StaffAdvanceCreateSchema = z.object({
  staffId: z.string().min(1),
  amountPaise: z.number().int().positive(),
  disbursedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monthlyDeductionPaise: z.number().int().positive(),
  reason: z.string().max(255).optional(),
});
export type StaffAdvanceCreate = z.infer<typeof StaffAdvanceCreateSchema>;

