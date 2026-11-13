import { Hono } from 'hono';
import { eq, and, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  SalaryComponentCreateSchema,
  StaffSalaryStructureCreateSchema,
  PayrollRunGenerateSchema,
  StaffAdvanceCreateSchema,
  calculatePayrollLine,
  formatPaiseToInr,
  assertJournalBalanced,
  hasPermission,
} from '@edugex/shared';
import { generatePayslipPdf } from '@edugex/pdf';
import {
  salaryComponents,
  staffSalaryStructures,
  payrollRuns,
  payrollLineItems,
  staffSalaryAdvances,
  staff,
  staffAttendance,
  schools,
  accountsChart,
  journalEntries,
  journalLines,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const payrollRouter = new Hono<AppEnv>();

payrollRouter.use('*', requireAuth());

/**
 * GET /api/payroll/components
 */
payrollRouter.get('/components', requirePermission('payroll', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const list = await db
    .select()
    .from(salaryComponents)
    .where(eq(salaryComponents.schoolId, schoolId));
  return c.json(list);
});

/**
 * POST /api/payroll/components
 */
payrollRouter.post('/components', requirePermission('payroll', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = SalaryComponentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid component payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `sc_${generateRandomHex(8)}`;

  await db.insert(salaryComponents).values({
    id,
    schoolId,
    name: parsed.data.name,
    type: parsed.data.type,
    calculationType: parsed.data.calculationType,
    defaultValue: 0,
    isStatutory: parsed.data.isStatutory,
  });

  return c.json({ id, message: 'Salary component created successfully' }, 201);
});

/**
 * GET /api/payroll/structures
 */
payrollRouter.get('/structures', requirePermission('payroll', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const list = await db
    .select({
      id: staffSalaryStructures.id,
      staffId: staffSalaryStructures.staffId,
      basicPaise: staffSalaryStructures.basicPaise,
      daPaise: staffSalaryStructures.daPaise,
      hraPaise: staffSalaryStructures.hraPaise,
      allowancesPaise: staffSalaryStructures.allowancesPaise,
      pfApplicable: staffSalaryStructures.pfApplicable,
      esiApplicable: staffSalaryStructures.esiApplicable,
      ptApplicable: staffSalaryStructures.ptApplicable,
      tdsMonthlyPaise: staffSalaryStructures.tdsMonthlyPaise,
      effectiveDate: staffSalaryStructures.effectiveDate,
      staffName: sql<string>`${staff.firstName} || ' ' || ${staff.lastName}`,
      empCode: staff.empCode,
      designation: staff.designation,
    })
    .from(staffSalaryStructures)
    .innerJoin(staff, eq(staffSalaryStructures.staffId, staff.id))
    .where(eq(staffSalaryStructures.schoolId, schoolId));

  const formatted = list.map((s) => {
    const gross = s.basicPaise + s.daPaise + s.hraPaise + s.allowancesPaise;
    return {
      ...s,
      basicFormatted: formatPaiseToInr(s.basicPaise),
      grossPaise: gross,
      grossFormatted: formatPaiseToInr(gross),
    };
  });

  return c.json(formatted);
});

/**
 * POST /api/payroll/structures
 */
payrollRouter.post('/structures', requirePermission('payroll', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = StaffSalaryStructureCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid structure payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `sss_${generateRandomHex(8)}`;

  await db
    .delete(staffSalaryStructures)
    .where(
      and(
        eq(staffSalaryStructures.schoolId, schoolId),
        eq(staffSalaryStructures.staffId, parsed.data.staffId)
      )
    );

  const totalAllowances =
    parsed.data.conveyancePaise +
    parsed.data.medicalAllowancePaise +
    parsed.data.specialAllowancePaise;

  await db.insert(staffSalaryStructures).values({
    id,
    schoolId,
    staffId: parsed.data.staffId,
    basicPaise: parsed.data.basicPaise,
    daPaise: parsed.data.daPaise,
    hraPaise: parsed.data.hraPaise,
    allowancesPaise: totalAllowances,
    pfApplicable: parsed.data.enablePf,
    esiApplicable: parsed.data.enableEsi,
    ptApplicable: parsed.data.enablePt,
    tdsMonthlyPaise: 0,
    effectiveDate: parsed.data.effectiveFrom,
  });

  return c.json({ id, message: 'Salary structure updated successfully' }, 201);
});

/**
 * GET /api/payroll/runs
 */
payrollRouter.get('/runs', requirePermission('payroll', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const runs = await db
    .select()
    .from(payrollRuns)
    .where(eq(payrollRuns.schoolId, schoolId))
    .orderBy(desc(payrollRuns.year), desc(payrollRuns.month));

  const formatted = runs.map((r) => ({
    ...r,
    totalGrossFormatted: formatPaiseToInr(r.totalGrossPaise),
    totalDeductionsFormatted: formatPaiseToInr(r.totalDeductionsPaise),
    totalNetPayFormatted: formatPaiseToInr(r.totalNetPaise),
  }));

  return c.json(formatted);
});

/**
 * POST /api/payroll/runs/generate
 */
payrollRouter.post('/runs/generate', requirePermission('payroll', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const parsed = PayrollRunGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid generate payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const { month, year, workingDaysInMonth } = parsed.data;

  const existing = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.schoolId, schoolId),
        eq(payrollRuns.month, month),
        eq(payrollRuns.year, year)
      )
    );
  if (existing.length > 0) {
    return c.json({ error: `Payroll run for ${month}/${year} already exists.` }, 400);
  }

  const runId = `pr_${generateRandomHex(8)}`;

  const structures = await db
    .select()
    .from(staffSalaryStructures)
    .where(eq(staffSalaryStructures.schoolId, schoolId));

  if (structures.length === 0) {
    return c.json({ error: 'No salary structures configured for school staff.' }, 400);
  }

  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;
  let staffCount = 0;

  const linesToInsert = [];

  for (const s of structures) {
    const monthStr = month.toString().padStart(2, '0');
    const startPrefix = `${year}-${monthStr}`;

    const attRecords = await db
      .select()
      .from(staffAttendance)
      .where(
        and(
          eq(staffAttendance.schoolId, schoolId),
          eq(staffAttendance.staffId, s.staffId),
          sql`${staffAttendance.date} LIKE ${`${startPrefix}%`}`
        )
      );

    const absentDays = attRecords.filter((a) => a.status === 'absent').length;
    const unpaidLeaveDays = absentDays;
    const daysWorked = Math.max(0, workingDaysInMonth - unpaidLeaveDays);

    const advances = await db
      .select()
      .from(staffSalaryAdvances)
      .where(
        and(
          eq(staffSalaryAdvances.schoolId, schoolId),
          eq(staffSalaryAdvances.staffId, s.staffId),
          eq(staffSalaryAdvances.status, 'active')
        )
      );

    const advFirst = advances[0];
    const advanceDeduction = advFirst ? advFirst.monthlyDeductionPaise : 0;

    const calc = calculatePayrollLine({
      basicPaise: s.basicPaise,
      daPaise: s.daPaise,
      hraPaise: s.hraPaise,
      allowancesPaise: s.allowancesPaise,
      workingDays: workingDaysInMonth,
      daysWorked,
      unpaidLeaveDays,
      enablePf: s.pfApplicable,
      enableEsi: s.esiApplicable,
      enablePt: s.ptApplicable,
      advanceDeductionPaise: advanceDeduction,
      tdsPaise: s.tdsMonthlyPaise,
    });

    totalGross += calc.grossPaise;
    totalDeductions += calc.totalDeductionsPaise;
    totalNet += calc.netPayPaise;
    staffCount++;

    linesToInsert.push({
      id: `prl_${generateRandomHex(8)}`,
      schoolId,
      payrollRunId: runId,
      staffId: s.staffId,
      daysWorked,
      daysAbsentUnpaid: unpaidLeaveDays,
      grossPayPaise: calc.grossPaise,
      pfDeductionPaise: calc.pfDeductionPaise,
      esiDeductionPaise: calc.esiDeductionPaise,
      ptDeductionPaise: calc.ptDeductionPaise,
      tdsDeductionPaise: calc.tdsPaise,
      loanDeductionPaise: calc.advanceDeductionPaise,
      netPayPaise: calc.netPayPaise,
      payslipNumber: `PS-${year}-${monthStr}-${staffCount.toString().padStart(4, '0')}`,
      status: 'calculated',
    });
  }

  await db.insert(payrollRuns).values({
    id: runId,
    schoolId,
    month,
    year,
    workingDays: workingDaysInMonth,
    totalGrossPaise: totalGross,
    totalDeductionsPaise: totalDeductions,
    totalNetPaise: totalNet,
    status: 'draft',
    processedByUserId: userId,
    createdAt: new Date().toISOString(),
  });

  for (const line of linesToInsert) {
    await db.insert(payrollLineItems).values(line);
  }

  return c.json({
    id: runId,
    message: `Payroll run generated in draft for ${staffCount} staff members.`,
    totalGrossFormatted: formatPaiseToInr(totalGross),
    totalNetFormatted: formatPaiseToInr(totalNet),
  });
});

/**
 * GET /api/payroll/runs/:id
 */
payrollRouter.get('/runs/:id', requirePermission('payroll', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const runs = await db
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.schoolId, schoolId), eq(payrollRuns.id, runId)));

  const run = runs[0];
  if (!run) return c.json({ error: 'Payroll run not found' }, 404);

  const lines = await db
    .select({
      id: payrollLineItems.id,
      staffId: payrollLineItems.staffId,
      daysWorked: payrollLineItems.daysWorked,
      daysAbsentUnpaid: payrollLineItems.daysAbsentUnpaid,
      grossPayPaise: payrollLineItems.grossPayPaise,
      pfDeductionPaise: payrollLineItems.pfDeductionPaise,
      esiDeductionPaise: payrollLineItems.esiDeductionPaise,
      ptDeductionPaise: payrollLineItems.ptDeductionPaise,
      tdsDeductionPaise: payrollLineItems.tdsDeductionPaise,
      loanDeductionPaise: payrollLineItems.loanDeductionPaise,
      netPayPaise: payrollLineItems.netPayPaise,
      payslipNumber: payrollLineItems.payslipNumber,
      staffName: sql<string>`${staff.firstName} || ' ' || ${staff.lastName}`,
      empCode: staff.empCode,
      designation: staff.designation,
    })
    .from(payrollLineItems)
    .innerJoin(staff, eq(payrollLineItems.staffId, staff.id))
    .where(eq(payrollLineItems.payrollRunId, runId));

  const formattedLines = lines.map((l) => ({
    ...l,
    grossFormatted: formatPaiseToInr(l.grossPayPaise),
    deductionsFormatted: formatPaiseToInr(l.grossPayPaise - l.netPayPaise),
    netPayFormatted: formatPaiseToInr(l.netPayPaise),
  }));

  return c.json({
    ...run,
    totalGrossFormatted: formatPaiseToInr(run.totalGrossPaise),
    totalDeductionsFormatted: formatPaiseToInr(run.totalDeductionsPaise),
    totalNetPayFormatted: formatPaiseToInr(run.totalNetPaise),
    lines: formattedLines,
  });
});

/**
 * POST /api/payroll/runs/:id/approve
 */
payrollRouter.post('/runs/:id/approve', requirePermission('payroll', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  await db
    .update(payrollRuns)
    .set({
      status: 'approved',
    })
    .where(and(eq(payrollRuns.schoolId, schoolId), eq(payrollRuns.id, runId)));

  return c.json({ message: 'Payroll run approved successfully' });
});

/**
 * POST /api/payroll/runs/:id/disburse
 */
payrollRouter.post('/runs/:id/disburse', requirePermission('payroll', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const runs = await db
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.schoolId, schoolId), eq(payrollRuns.id, runId)));

  const run = runs[0];
  if (!run) return c.json({ error: 'Payroll run not found' }, 404);

  const lines = await db
    .select()
    .from(payrollLineItems)
    .where(eq(payrollLineItems.payrollRunId, run.id));

  let totalGross = 0;
  let totalPf = 0;
  let totalPt = 0;

  for (const l of lines) {
    totalGross += l.grossPayPaise;
    totalPf += l.pfDeductionPaise;
    totalPt += l.ptDeductionPaise;
  }

  const salaryExpAcc = await db
    .select()
    .from(accountsChart)
    .where(and(eq(accountsChart.schoolId, schoolId), eq(accountsChart.code, '5001')));

  const bankAcc = await db
    .select()
    .from(accountsChart)
    .where(and(eq(accountsChart.schoolId, schoolId), eq(accountsChart.code, '1002')));

  const pfPayableAcc = await db
    .select()
    .from(accountsChart)
    .where(and(eq(accountsChart.schoolId, schoolId), eq(accountsChart.code, '2002')));

  const ptPayableAcc = await db
    .select()
    .from(accountsChart)
    .where(and(eq(accountsChart.schoolId, schoolId), eq(accountsChart.code, '2003')));

  const salExp = salaryExpAcc[0];
  const bnk = bankAcc[0];
  const pfAcc = pfPayableAcc[0];
  const ptAcc = ptPayableAcc[0];

  let journalEntryId: string | null = null;

  if (salExp && bnk) {
    journalEntryId = `je_${generateRandomHex(8)}`;
    const jLines: Array<{
      id: string;
      schoolId: string;
      journalEntryId: string;
      accountId: string;
      entryType: 'debit' | 'credit';
      amountPaise: number;
    }> = [
      {
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId,
        accountId: salExp.id,
        entryType: 'debit',
        amountPaise: totalGross,
      },
    ];

    if (totalPf > 0 && pfAcc) {
      jLines.push({
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId,
        accountId: pfAcc.id,
        entryType: 'credit',
        amountPaise: totalPf,
      });
    }

    if (totalPt > 0 && ptAcc) {
      jLines.push({
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId,
        accountId: ptAcc.id,
        entryType: 'credit',
        amountPaise: totalPt,
      });
    }

    const creditedSoFar = jLines
      .filter((l) => l.entryType === 'credit')
      .reduce((sum, l) => sum + l.amountPaise, 0);
    const bankDisbursedAmount = totalGross - creditedSoFar;

    jLines.push({
      id: `jl_${generateRandomHex(8)}`,
      schoolId,
      journalEntryId,
      accountId: bnk.id,
      entryType: 'credit',
      amountPaise: bankDisbursedAmount,
    });

    assertJournalBalanced(jLines);

    await db.insert(journalEntries).values({
      id: journalEntryId,
      schoolId,
      entryNumber: `JRN-PAY-${run.year}-${run.month}`,
      entryDate: new Date().toISOString().substring(0, 10),
      narration: `Disbursement of Payroll ${run.month}/${run.year}`,
      source: 'payroll',
      sourceId: `RUN-${run.id}`,
      isLocked: false,
      createdByUserId: userId,
      createdAt: new Date().toISOString(),
    });

    for (const l of jLines) {
      await db.insert(journalLines).values(l);
    }
  }

  await db
    .update(payrollRuns)
    .set({
      status: 'disbursed',
      disbursedAt: new Date().toISOString(),
      journalEntryId,
    })
    .where(eq(payrollRuns.id, run.id));

  return c.json({
    message: 'Payroll disbursed successfully and journal posted.',
    journalEntryId,
  });
});

/**
 * GET /api/payroll/line-items/:id/payslip-pdf
 */
payrollRouter.get('/line-items/:id/payslip-pdf', async (c) => {
  const schoolId = c.get('schoolId');
  const role = c.get('role');
  if (!hasPermission(role, 'payroll', 'read')) {
    return c.json({ error: 'Forbidden: insufficient payroll permissions' }, 403);
  }

  const lineId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const lList = await db
    .select()
    .from(payrollLineItems)
    .where(and(eq(payrollLineItems.id, lineId), eq(payrollLineItems.schoolId, schoolId)));

  const line = lList[0];
  if (!line) return c.json({ error: 'Line item not found' }, 404);

  const runList = await db
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.id, line.payrollRunId), eq(payrollRuns.schoolId, schoolId)));
  const run = runList[0];
  if (!run) return c.json({ error: 'Run not found' }, 404);

  const stList = await db
    .select()
    .from(staff)
    .where(and(eq(staff.id, line.staffId), eq(staff.schoolId, schoolId)));
  const st = stList[0];
  if (!st) return c.json({ error: 'Staff not found' }, 404);

  const schList = await db.select().from(schools).where(eq(schools.id, run.schoolId));
  const sch = schList[0];

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = months[run.month - 1] ?? `Month ${run.month}`;

  const earnings = [
    { name: 'Basic & DA Salary', amount: formatPaiseToInr(line.grossPayPaise) },
  ];

  const deductions = [];
  if (line.pfDeductionPaise > 0) deductions.push({ name: 'Provident Fund (EPF 12%)', amount: formatPaiseToInr(line.pfDeductionPaise) });
  if (line.esiDeductionPaise > 0) deductions.push({ name: 'Employee State Insurance (ESI)', amount: formatPaiseToInr(line.esiDeductionPaise) });
  if (line.ptDeductionPaise > 0) deductions.push({ name: 'Professional Tax (PT)', amount: formatPaiseToInr(line.ptDeductionPaise) });
  if (line.tdsDeductionPaise > 0) deductions.push({ name: 'Tax Deducted at Source (TDS)', amount: formatPaiseToInr(line.tdsDeductionPaise) });
  if (line.loanDeductionPaise > 0) deductions.push({ name: 'Salary Advance Recovery', amount: formatPaiseToInr(line.loanDeductionPaise) });

  const totalDeductions = line.grossPayPaise - line.netPayPaise;

  const pdfBytes = await generatePayslipPdf({
    school: {
      name: sch?.name ?? 'EduGex Public School',
      address: sch?.email ?? 'Knowledge Park, New Delhi, India',
      contact: sch?.phone ?? '+91 11 2345 6789',
    },
    payslipMonthYear: `${monthName} ${run.year}`,
    payslipNumber: line.payslipNumber,
    disbursementDate: run.disbursedAt?.substring(0, 10),
    staff: {
      name: `${st.firstName} ${st.lastName}`,
      employeeCode: st.empCode,
      designation: st.designation,
      bankAccountNumber: 'XXXXXX4589',
      bankName: 'HDFC Bank',
    },
    attendance: {
      totalWorkingDays: run.workingDays,
      daysWorked: line.daysWorked,
      unpaidLeaveDays: line.daysAbsentUnpaid,
    },
    earnings,
    deductions,
    grossEarnings: formatPaiseToInr(line.grossPayPaise),
    totalDeductions: formatPaiseToInr(totalDeductions),
    netPay: formatPaiseToInr(line.netPayPaise),
  });

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${line.payslipNumber}.pdf"`,
    },
  });
});

/**
 * GET /api/payroll/runs/:id/bank-advice-csv
 */
payrollRouter.get('/runs/:id/bank-advice-csv', requirePermission('payroll', 'export'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const runList = await db
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.id, runId), eq(payrollRuns.schoolId, schoolId)));
  if (runList.length === 0) {
    return c.json({ error: 'Payroll run not found' }, 404);
  }

  const lines = await db
    .select({
      payslipNumber: payrollLineItems.payslipNumber,
      netPayPaise: payrollLineItems.netPayPaise,
      staffName: sql<string>`${staff.firstName} || ' ' || ${staff.lastName}`,
      empCode: staff.empCode,
    })
    .from(payrollLineItems)
    .innerJoin(staff, eq(payrollLineItems.staffId, staff.id))
    .where(and(eq(payrollLineItems.payrollRunId, runId), eq(payrollLineItems.schoolId, schoolId)));

  let csv = 'Beneficiary Name,Employee Code,Bank Account Number,IFSC Code,Amount INR,Reference Number\n';
  for (const l of lines) {
    const inr = (l.netPayPaise / 100).toFixed(2);
    csv += `"${l.staffName}","${l.empCode}","HDFC0001234","HDFC0001234","${inr}","${l.payslipNumber}"\n`;
  }

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="Bank_Advice_${runId}.csv"`,
    },
  });
});

/**
 * GET /api/payroll/advances
 */
payrollRouter.get('/advances', requirePermission('payroll', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const adv = await db
    .select({
      id: staffSalaryAdvances.id,
      staffId: staffSalaryAdvances.staffId,
      amountPaise: staffSalaryAdvances.amountPaise,
      disbursedAt: staffSalaryAdvances.disbursedAt,
      monthlyDeductionPaise: staffSalaryAdvances.monthlyDeductionPaise,
      balancePaise: staffSalaryAdvances.balancePaise,
      status: staffSalaryAdvances.status,
      reason: staffSalaryAdvances.reason,
      staffName: sql<string>`${staff.firstName} || ' ' || ${staff.lastName}`,
      empCode: staff.empCode,
    })
    .from(staffSalaryAdvances)
    .innerJoin(staff, eq(staffSalaryAdvances.staffId, staff.id))
    .where(eq(staffSalaryAdvances.schoolId, schoolId));

  const formatted = adv.map((a) => ({
    ...a,
    amountFormatted: formatPaiseToInr(a.amountPaise),
    monthlyDeductionFormatted: formatPaiseToInr(a.monthlyDeductionPaise),
    balanceFormatted: formatPaiseToInr(a.balancePaise),
  }));

  return c.json(formatted);
});

/**
 * POST /api/payroll/advances
 */
payrollRouter.post('/advances', requirePermission('payroll', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = StaffAdvanceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid advance payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `adv_${generateRandomHex(8)}`;

  await db.insert(staffSalaryAdvances).values({
    id,
    schoolId,
    staffId: parsed.data.staffId,
    amountPaise: parsed.data.amountPaise,
    monthlyDeductionPaise: parsed.data.monthlyDeductionPaise,
    balancePaise: parsed.data.amountPaise,
    status: 'active',
    reason: parsed.data.reason,
    disbursedAt: parsed.data.disbursedDate,
  });

  return c.json({ id, message: 'Salary advance recorded successfully' }, 201);
});
