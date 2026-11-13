import { z } from 'zod';

export const AccountTypeEnum = z.enum([
  'asset',
  'liability',
  'equity',
  'income',
  'expense',
]);
export type AccountType = z.infer<typeof AccountTypeEnum>;

export const EntryTypeEnum = z.enum(['debit', 'credit']);
export type EntryType = z.infer<typeof EntryTypeEnum>;

export const JournalStatusEnum = z.enum(['draft', 'posted', 'void']);
export type JournalStatus = z.infer<typeof JournalStatusEnum>;

/**
 * Return the normal balance side for an account category
 */
export function getAccountNormalBalance(type: AccountType): 'debit' | 'credit' {
  switch (type) {
    case 'asset':
    case 'expense':
      return 'debit';
    case 'liability':
    case 'equity':
    case 'income':
      return 'credit';
  }
}

/**
 * Double-entry ledger balance invariant:
 * Every journal entry must have at least 2 lines and sum(debits) === sum(credits).
 * Throws an Error if invariant is violated.
 */
export function assertJournalBalanced(
  lines: Array<{ entryType: 'debit' | 'credit'; amountPaise: number }>
): void {
  if (!lines || lines.length < 2) {
    throw new Error('A journal entry must contain at least two line items.');
  }

  let totalDebits = 0;
  let totalCredits = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.amountPaise) || line.amountPaise <= 0) {
      throw new Error(
        `Invalid line amount: ${line.amountPaise}. Line amounts must be strictly positive integer paise.`
      );
    }
    if (line.entryType === 'debit') {
      totalDebits += line.amountPaise;
    } else if (line.entryType === 'credit') {
      totalCredits += line.amountPaise;
    } else {
      throw new Error(`Invalid entry type: ${line.entryType}`);
    }
  }

  if (totalDebits !== totalCredits) {
    throw new Error(
      `Unbalanced journal entry: Total debits (${totalDebits} paise) must equal total credits (${totalCredits} paise). Difference: ${Math.abs(totalDebits - totalCredits)} paise.`
    );
  }
}

/**
 * Trial Balance report computer
 */
export interface AccountBalanceInput {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  totalDebitsPaise: number;
  totalCreditsPaise: number;
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  debitBalancePaise: number;
  creditBalancePaise: number;
}

export interface TrialBalanceResult {
  rows: TrialBalanceRow[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  isBalanced: boolean;
}

export function computeTrialBalance(accounts: AccountBalanceInput[]): TrialBalanceResult {
  const rows: TrialBalanceRow[] = [];
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const acc of accounts) {
    const net = acc.totalDebitsPaise - acc.totalCreditsPaise;
    let debitBalancePaise = 0;
    let creditBalancePaise = 0;

    if (net > 0) {
      debitBalancePaise = net;
      totalDebitPaise += net;
    } else if (net < 0) {
      creditBalancePaise = Math.abs(net);
      totalCreditPaise += Math.abs(net);
    }

    if (debitBalancePaise > 0 || creditBalancePaise > 0) {
      rows.push({
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        debitBalancePaise,
        creditBalancePaise,
      });
    }
  }

  return {
    rows,
    totalDebitPaise,
    totalCreditPaise,
    isBalanced: totalDebitPaise === totalCreditPaise,
  };
}

/**
 * Income & Expenditure statement computer
 */
export interface IncomeExpenditureResult {
  incomeItems: Array<{ code: string; name: string; amountPaise: number }>;
  expenseItems: Array<{ code: string; name: string; amountPaise: number }>;
  totalIncomePaise: number;
  totalExpensePaise: number;
  surplusOrDeficitPaise: number; // positive = surplus, negative = deficit
}

export function computeIncomeAndExpenditure(
  accounts: AccountBalanceInput[]
): IncomeExpenditureResult {
  const incomeItems: Array<{ code: string; name: string; amountPaise: number }> = [];
  const expenseItems: Array<{ code: string; name: string; amountPaise: number }> = [];
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  for (const acc of accounts) {
    if (acc.type === 'income') {
      // Income is credit normal: Credits - Debits
      const netIncome = acc.totalCreditsPaise - acc.totalDebitsPaise;
      if (netIncome > 0) {
        incomeItems.push({ code: acc.code, name: acc.name, amountPaise: netIncome });
        totalIncomePaise += netIncome;
      }
    } else if (acc.type === 'expense') {
      // Expense is debit normal: Debits - Credits
      const netExpense = acc.totalDebitsPaise - acc.totalCreditsPaise;
      if (netExpense > 0) {
        expenseItems.push({ code: acc.code, name: acc.name, amountPaise: netExpense });
        totalExpensePaise += netExpense;
      }
    }
  }

  return {
    incomeItems,
    expenseItems,
    totalIncomePaise,
    totalExpensePaise,
    surplusOrDeficitPaise: totalIncomePaise - totalExpensePaise,
  };
}

/* =====================================================================
 * Schemas
 * ===================================================================== */
export const AccountCreateSchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(2).max(100),
  type: AccountTypeEnum,
  parentAccountId: z.string().optional().nullable(),
  description: z.string().max(255).optional(),
  openingBalancePaise: z.number().int().default(0),
  openingBalanceType: EntryTypeEnum.default('debit'),
});
export type AccountCreate = z.infer<typeof AccountCreateSchema>;

export const JournalLineInputSchema = z.object({
  accountId: z.string().min(1),
  entryType: EntryTypeEnum,
  amountPaise: z.number().int().positive(),
  description: z.string().max(255).optional(),
});
export type JournalLineInput = z.infer<typeof JournalLineInputSchema>;

export const JournalEntryCreateSchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(3).max(255),
  referenceNumber: z.string().max(100).optional(),
  referenceType: z.string().max(50).optional(),
  lines: z.array(JournalLineInputSchema).min(2),
});
export type JournalEntryCreate = z.infer<typeof JournalEntryCreateSchema>;

export const VendorCreateSchema = z.object({
  name: z.string().min(2).max(100),
  contactPerson: z.string().max(100).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(20).optional(),
  gstin: z.string().max(20).optional(),
  pan: z.string().max(15).optional(),
  address: z.string().max(255).optional(),
  bankAccountNumber: z.string().max(50).optional(),
  bankIfsc: z.string().max(20).optional(),
  bankName: z.string().max(100).optional(),
});
export type VendorCreate = z.infer<typeof VendorCreateSchema>;

export const PurchaseBillCreateSchema = z.object({
  vendorId: z.string().min(1),
  billNumber: z.string().min(1).max(50),
  billDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  totalAmountPaise: z.number().int().positive(),
  taxAmountPaise: z.number().int().min(0).default(0),
  debitAccountId: z.string().min(1), // expense account
  r2BillFileKey: z.string().optional(),
  notes: z.string().max(255).optional(),
});
export type PurchaseBillCreate = z.infer<typeof PurchaseBillCreateSchema>;

export const BudgetCreateSchema = z.object({
  academicYearId: z.string().min(1),
  accountId: z.string().min(1),
  allocatedAmountPaise: z.number().int().positive(),
  warningThresholdPercent: z.number().min(50).max(100).default(80),
  notes: z.string().max(255).optional(),
});
export type BudgetCreate = z.infer<typeof BudgetCreateSchema>;

