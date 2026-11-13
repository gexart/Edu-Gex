import { describe, it, expect } from 'vitest';
import {
  formatPaiseToInr,
  parseInrToPaise,
  calculateConcessionAmount,
  calculateLateFinePaise,
  assertJournalBalanced,
  computeTrialBalance,
  computeIncomeAndExpenditure,
  calculatePayrollLine,
  calculateMonthlyDepreciationPaise,
  hasPermission,
} from './index.ts';

describe('Phase 3: Money & Currency Helpers', () => {
  it('formats integer paise to standard Indian INR representation', () => {
    expect(formatPaiseToInr(2450000)).toBe('₹24,500.00');
    expect(formatPaiseToInr(123456789)).toBe('₹12,34,567.89');
    expect(formatPaiseToInr(50)).toBe('₹0.50');
    expect(formatPaiseToInr(0)).toBe('₹0.00');
    expect(formatPaiseToInr(-50000)).toBe('-₹500.00');
  });

  it('parses formatted INR currency strings back into integer paise', () => {
    expect(parseInrToPaise('₹24,500.00')).toBe(2450000);
    expect(parseInrToPaise('12,34,567.89')).toBe(123456789);
    expect(parseInrToPaise('1500')).toBe(150000);
    expect(parseInrToPaise(150.5)).toBe(15050);
  });
});

describe('Phase 3: Fees & Concessions', () => {
  it('calculates percentage concessions correctly', () => {
    // 25% of ₹10,000 (1,000,000 paise)
    const concession = calculateConcessionAmount(1000000, 'percentage', 25);
    expect(concession).toBe(250000); // ₹2,500
  });

  it('calculates flat amount concessions correctly', () => {
    // ₹1,000 flat discount (100,000 paise)
    const concession = calculateConcessionAmount(1000000, 'flat_amount', 100000);
    expect(concession).toBe(100000);
  });

  it('caps concessions to the base fee amount', () => {
    const concession = calculateConcessionAmount(50000, 'percentage', 150);
    expect(concession).toBe(50000);
  });

  it('calculates late fines with grace period and maximum cap', () => {
    const due = '2026-10-01';
    // 5 days after due, grace 7 days -> 0 fine
    expect(calculateLateFinePaise(due, '2026-10-06', 5000, 7)).toBe(0);

    // 10 days after due, grace 7 days -> 3 billable days * ₹50 = ₹150 (15,000 paise)
    expect(calculateLateFinePaise(due, '2026-10-11', 5000, 7)).toBe(15000);

    // 40 days after due, capped at ₹1,000 (100,000 paise)
    expect(calculateLateFinePaise(due, '2026-11-10', 5000, 7, 100000)).toBe(100000);
  });
});

describe('Phase 3: Double-Entry Bookkeeping Invariants', () => {
  it('accepts balanced journal entries', () => {
    expect(() =>
      assertJournalBalanced([
        { entryType: 'debit', amountPaise: 2450000 },
        { entryType: 'credit', amountPaise: 2450000 },
      ])
    ).not.toThrow();
  });

  it('rejects unbalanced journal entries loudly', () => {
    expect(() =>
      assertJournalBalanced([
        { entryType: 'debit', amountPaise: 2450000 },
        { entryType: 'credit', amountPaise: 2000000 },
      ])
    ).toThrowError(/Unbalanced journal entry/);
  });

  it('rejects journal entries with fewer than 2 line items or invalid amounts', () => {
    expect(() =>
      assertJournalBalanced([{ entryType: 'debit', amountPaise: 1000 }])
    ).toThrowError(/at least two line items/);

    expect(() =>
      assertJournalBalanced([
        { entryType: 'debit', amountPaise: 0 },
        { entryType: 'credit', amountPaise: 0 },
      ])
    ).toThrowError(/positive integer paise/);
  });

  it('computes trial balance and income & expenditure statement', () => {
    const accounts = [
      { id: '1', code: '1001', name: 'HDFC Bank', type: 'asset' as const, totalDebitsPaise: 5000000, totalCreditsPaise: 1000000 },
      { id: '2', code: '4001', name: 'Tuition Income', type: 'income' as const, totalDebitsPaise: 0, totalCreditsPaise: 4000000 },
      { id: '3', code: '5001', name: 'Electricity Expense', type: 'expense' as const, totalDebitsPaise: 500000, totalCreditsPaise: 0 },
      { id: '4', code: '2001', name: 'Vendor Payable', type: 'liability' as const, totalDebitsPaise: 0, totalCreditsPaise: 500000 },
    ];

    const tb = computeTrialBalance(accounts);
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebitPaise).toBe(4500000);
    expect(tb.totalCreditPaise).toBe(4500000);

    const ie = computeIncomeAndExpenditure(accounts);
    expect(ie.totalIncomePaise).toBe(4000000);
    expect(ie.totalExpensePaise).toBe(500000);
    expect(ie.surplusOrDeficitPaise).toBe(3500000);
  });
});

describe('Phase 3: Payroll & Indian Statutory Deductions', () => {
  it('calculates full-month salary with EPF and PT', () => {
    const res = calculatePayrollLine({
      basicPaise: 4000000, // ₹40,000
      daPaise: 1000000, // ₹10,000
      hraPaise: 1500000, // ₹15,000
      workingDays: 30,
      daysWorked: 30,
      enablePf: true, // 12% of basic = ₹4,800 (480,000 paise)
      enablePt: true, // ₹200 (20,000 paise)
      tdsPaise: 200000, // ₹2,000
    });

    expect(res.grossPaise).toBe(6500000); // ₹65,000
    expect(res.pfDeductionPaise).toBe(480000);
    expect(res.ptDeductionPaise).toBe(20000);
    expect(res.tdsPaise).toBe(200000);
    expect(res.totalDeductionsPaise).toBe(700000); // 480k + 20k + 200k = 700k
    expect(res.netPayPaise).toBe(5800000); // ₹58,000
  });

  it('prorates salary when staff has unpaid leaves', () => {
    const res = calculatePayrollLine({
      basicPaise: 3000000, // ₹30,000
      workingDays: 30,
      daysWorked: 20, // 10 days unpaid leave -> 2/3 ratio
      enablePf: true,
      enablePt: false,
    });

    expect(res.proratedBasicPaise).toBe(2000000); // ₹20,000
    expect(res.pfDeductionPaise).toBe(240000); // 12% of 20,000 = 2,400
    expect(res.netPayPaise).toBe(1760000); // 20,000 - 2,400 = 17,600
  });
});

describe('Phase 3: Fixed Assets Depreciation', () => {
  it('calculates monthly straight-line depreciation', () => {
    // ₹60,000 projector (6,000,000 paise), 60 months life, 0 salvage
    const monthlyDep = calculateMonthlyDepreciationPaise(6000000, 0, 60);
    expect(monthlyDep).toBe(100000); // ₹1,000 per month
  });
});

describe('Phase 3: RBAC for Financial Roles', () => {
  it('verifies accounts_officer and principal permissions', () => {
    expect(hasPermission('accounts_officer', 'fees', 'create')).toBe(true);
    expect(hasPermission('accounts_officer', 'accounts', 'create')).toBe(true);
    expect(hasPermission('accounts_officer', 'payroll', 'update')).toBe(true);
    expect(hasPermission('principal', 'accounts', 'delete')).toBe(true);
    expect(hasPermission('parent', 'fees', 'read')).toBe(true);
    expect(hasPermission('parent', 'accounts', 'read')).toBe(false);
  });
});

