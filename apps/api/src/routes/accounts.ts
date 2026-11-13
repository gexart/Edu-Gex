import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  AccountCreateSchema,
  JournalEntryCreateSchema,
  VendorCreateSchema,
  PurchaseBillCreateSchema,
  BudgetCreateSchema,
  assertJournalBalanced,
  computeTrialBalance,
  computeIncomeAndExpenditure,
  formatPaiseToInr,
  getAccountNormalBalance,
  type AccountType,
} from '@edugex/shared';
import {
  accountsChart,
  journalEntries,
  journalLines,
  vendors,
  purchaseBills,
  budgets,
  financialYearLocks,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const accountsRouter = new Hono<AppEnv>();

accountsRouter.use('*', requireAuth());

async function getAccountsWithBalances(db: ReturnType<typeof drizzle>, schoolId: string) {
  const accounts = await db
    .select()
    .from(accountsChart)
    .where(eq(accountsChart.schoolId, schoolId));

  const allLines = await db
    .select({
      accountId: journalLines.accountId,
      entryType: journalLines.entryType,
      amountPaise: journalLines.amountPaise,
    })
    .from(journalLines)
    .innerJoin(journalEntries, eq(journalLines.journalEntryId, journalEntries.id))
    .where(eq(journalEntries.schoolId, schoolId));

  const debitMap = new Map<string, number>();
  const creditMap = new Map<string, number>();

  for (const line of allLines) {
    if (line.entryType === 'debit') {
      debitMap.set(line.accountId, (debitMap.get(line.accountId) ?? 0) + line.amountPaise);
    } else {
      creditMap.set(line.accountId, (creditMap.get(line.accountId) ?? 0) + line.amountPaise);
    }
  }

  return accounts.map((acc) => {
    let debits = debitMap.get(acc.id) ?? 0;
    let credits = creditMap.get(acc.id) ?? 0;

    const accType = acc.type as AccountType;
    const normal = getAccountNormalBalance(accType);

    if (acc.balancePaise > 0) {
      if (normal === 'debit') {
        debits += acc.balancePaise;
      } else {
        credits += acc.balancePaise;
      }
    }
    const netBalancePaise =
      normal === 'debit' ? debits - credits : credits - debits;

    return {
      id: acc.id,
      code: acc.code,
      name: acc.name,
      type: accType,
      parentId: acc.parentId,
      totalDebitsPaise: debits,
      totalCreditsPaise: credits,
      netBalancePaise,
      netBalanceFormatted: formatPaiseToInr(netBalancePaise),
    };
  });
}

/**
 * GET /api/accounts/chart
 */
accountsRouter.get('/chart', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const accounts = await getAccountsWithBalances(db, schoolId);
  return c.json(accounts);
});

/**
 * POST /api/accounts/chart
 */
accountsRouter.post('/chart', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = AccountCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid account payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `acc_${generateRandomHex(8)}`;

  await db.insert(accountsChart).values({
    id,
    schoolId,
    code: parsed.data.code,
    name: parsed.data.name,
    type: parsed.data.type,
    parentId: parsed.data.parentAccountId ?? null,
    balancePaise: parsed.data.openingBalancePaise,
    isSystem: false,
    status: 'active',
  });

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'ACCOUNT_CHART',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ id, message: 'Account created successfully' }, 201);
});

/**
 * GET /api/accounts/journals
 */
accountsRouter.get('/journals', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const entries = await db
    .select()
    .from(journalEntries)
    .where(eq(journalEntries.schoolId, schoolId))
    .orderBy(desc(journalEntries.entryDate));

  const entryIds = entries.map((e) => e.id);
  let lines: (typeof journalLines.$inferSelect)[] = [];
  if (entryIds.length > 0) {
    lines = await db
      .select()
      .from(journalLines)
      .where(eq(journalLines.schoolId, schoolId));
  }

  const accounts = await db
    .select()
    .from(accountsChart)
    .where(eq(accountsChart.schoolId, schoolId));
  const accMap = new Map(accounts.map((a) => [a.id, `${a.code} - ${a.name}`]));

  const result = entries.map((e) => {
    const eLines = lines
      .filter((l) => l.journalEntryId === e.id)
      .map((l) => ({
        ...l,
        accountName: accMap.get(l.accountId) ?? 'Unknown Account',
        amountFormatted: formatPaiseToInr(l.amountPaise),
      }));

    const totalAmount = eLines
      .filter((l) => l.entryType === 'debit')
      .reduce((sum, l) => sum + l.amountPaise, 0);

    return {
      ...e,
      totalAmountPaise: totalAmount,
      totalAmountFormatted: formatPaiseToInr(totalAmount),
      lines: eLines,
    };
  });

  return c.json(result);
});

/**
 * POST /api/accounts/journals
 */
accountsRouter.post('/journals', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const parsed = JournalEntryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid journal payload', details: parsed.error.issues }, 400);
  }

  try {
    assertJournalBalanced(parsed.data.lines);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: 'Journal entry validation failed', details: message }, 400);
  }

  const db = drizzle(c.env.DB);
  const entryYear = parsed.data.entryDate.substring(0, 4);
  const locked = await db
    .select()
    .from(financialYearLocks)
    .where(
      and(
        eq(financialYearLocks.schoolId, schoolId),
        eq(financialYearLocks.financialYear, entryYear)
      )
    );
  if (locked.length > 0) {
    return c.json({ error: `Financial year ${entryYear} is locked.` }, 403);
  }

  const entryId = `je_${generateRandomHex(8)}`;
  const entryNumber = `JRN-${entryYear}-${generateRandomHex(5).toUpperCase()}`;

  await db.insert(journalEntries).values({
    id: entryId,
    schoolId,
    entryNumber,
    entryDate: parsed.data.entryDate,
    narration: parsed.data.description,
    source: parsed.data.referenceType ?? 'manual_adjustment',
    sourceId: parsed.data.referenceNumber ?? null,
    isLocked: false,
    createdByUserId: userId,
    createdAt: new Date().toISOString(),
  });

  for (const line of parsed.data.lines) {
    await db.insert(journalLines).values({
      id: `jl_${generateRandomHex(8)}`,
      schoolId,
      journalEntryId: entryId,
      accountId: line.accountId,
      entryType: line.entryType,
      amountPaise: line.amountPaise,
    });
  }

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'JOURNAL_ENTRY',
    resourceId: entryId,
    newValues: { entryNumber, linesCount: parsed.data.lines.length },
  });

  return c.json({ id: entryId, entryNumber, message: 'Journal entry posted successfully' }, 201);
});

/**
 * GET /api/accounts/trial-balance
 */
accountsRouter.get('/trial-balance', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const accounts = await getAccountsWithBalances(db, schoolId);
  const tb = computeTrialBalance(accounts);

  const formattedRows = tb.rows.map((r) => ({
    ...r,
    debitBalanceFormatted: formatPaiseToInr(r.debitBalancePaise),
    creditBalanceFormatted: formatPaiseToInr(r.creditBalancePaise),
  }));

  return c.json({
    rows: formattedRows,
    totalDebitPaise: tb.totalDebitPaise,
    totalCreditPaise: tb.totalCreditPaise,
    totalDebitFormatted: formatPaiseToInr(tb.totalDebitPaise),
    totalCreditFormatted: formatPaiseToInr(tb.totalCreditPaise),
    isBalanced: tb.isBalanced,
  });
});

/**
 * GET /api/accounts/income-expenditure
 */
accountsRouter.get('/income-expenditure', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const accounts = await getAccountsWithBalances(db, schoolId);
  const ie = computeIncomeAndExpenditure(accounts);

  return c.json({
    incomeItems: ie.incomeItems.map((i) => ({
      ...i,
      amountFormatted: formatPaiseToInr(i.amountPaise),
    })),
    expenseItems: ie.expenseItems.map((e) => ({
      ...e,
      amountFormatted: formatPaiseToInr(e.amountPaise),
    })),
    totalIncomePaise: ie.totalIncomePaise,
    totalIncomeFormatted: formatPaiseToInr(ie.totalIncomePaise),
    totalExpensePaise: ie.totalExpensePaise,
    totalExpenseFormatted: formatPaiseToInr(ie.totalExpensePaise),
    surplusOrDeficitPaise: ie.surplusOrDeficitPaise,
    surplusOrDeficitFormatted: formatPaiseToInr(ie.surplusOrDeficitPaise),
  });
});

/**
 * GET /api/accounts/balance-sheet
 */
accountsRouter.get('/balance-sheet', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const accounts = await getAccountsWithBalances(db, schoolId);
  const ie = computeIncomeAndExpenditure(accounts);

  const assets = accounts
    .filter((a) => a.type === 'asset' && a.netBalancePaise > 0)
    .map((a) => ({ ...a, amountFormatted: formatPaiseToInr(a.netBalancePaise) }));

  const liabilities = accounts
    .filter((a) => a.type === 'liability' && a.netBalancePaise > 0)
    .map((a) => ({ ...a, amountFormatted: formatPaiseToInr(a.netBalancePaise) }));

  const equity = accounts
    .filter((a) => a.type === 'equity' && a.netBalancePaise > 0)
    .map((a) => ({ ...a, amountFormatted: formatPaiseToInr(a.netBalancePaise) }));

  const totalAssetsPaise = assets.reduce((s, a) => s + a.netBalancePaise, 0);
  const totalLiabilitiesPaise = liabilities.reduce((s, a) => s + a.netBalancePaise, 0);
  const totalEquityPaise =
    equity.reduce((s, a) => s + a.netBalancePaise, 0) + ie.surplusOrDeficitPaise;

  return c.json({
    assets,
    liabilities,
    equity,
    currentSurplusOrDeficitPaise: ie.surplusOrDeficitPaise,
    currentSurplusOrDeficitFormatted: formatPaiseToInr(ie.surplusOrDeficitPaise),
    totalAssetsPaise,
    totalAssetsFormatted: formatPaiseToInr(totalAssetsPaise),
    totalLiabilitiesAndEquityPaise: totalLiabilitiesPaise + totalEquityPaise,
    totalLiabilitiesAndEquityFormatted: formatPaiseToInr(
      totalLiabilitiesPaise + totalEquityPaise
    ),
  });
});

/**
 * GET /api/accounts/vendors
 */
accountsRouter.get('/vendors', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const vList = await db.select().from(vendors).where(eq(vendors.schoolId, schoolId));
  return c.json(vList);
});

/**
 * POST /api/accounts/vendors
 */
accountsRouter.post('/vendors', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = VendorCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid vendor payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `vnd_${generateRandomHex(8)}`;

  await db.insert(vendors).values({
    id,
    schoolId,
    name: parsed.data.name,
    category: 'supplies',
    contactPerson: parsed.data.contactPerson,
    phone: parsed.data.phone,
    email: parsed.data.email || null,
    gstin: parsed.data.gstin,
    pan: parsed.data.pan,
    bankDetailsJson: JSON.stringify({
      bankAccountNumber: parsed.data.bankAccountNumber,
      bankIfsc: parsed.data.bankIfsc,
      bankName: parsed.data.bankName,
    }),
    status: 'active',
  });

  return c.json({ id, message: 'Vendor created successfully' }, 201);
});

/**
 * GET /api/accounts/purchase-bills
 */
accountsRouter.get('/purchase-bills', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const bills = await db
    .select({
      id: purchaseBills.id,
      vendorId: purchaseBills.vendorId,
      billNumber: purchaseBills.billNumber,
      billDate: purchaseBills.billDate,
      dueDate: purchaseBills.dueDate,
      amountPaise: purchaseBills.amountPaise,
      category: purchaseBills.category,
      description: purchaseBills.description,
      status: purchaseBills.status,
      attachmentUrl: purchaseBills.attachmentUrl,
      vendorName: vendors.name,
    })
    .from(purchaseBills)
    .innerJoin(vendors, eq(purchaseBills.vendorId, vendors.id))
    .where(eq(purchaseBills.schoolId, schoolId))
    .orderBy(desc(purchaseBills.billDate));

  const formatted = bills.map((b) => ({
    ...b,
    amountFormatted: formatPaiseToInr(b.amountPaise),
  }));

  return c.json(formatted);
});

/**
 * POST /api/accounts/purchase-bills
 */
accountsRouter.post('/purchase-bills', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const parsed = PurchaseBillCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid bill payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const billId = `pb_${generateRandomHex(8)}`;

  const apAccounts = await db
    .select()
    .from(accountsChart)
    .where(
      and(
        eq(accountsChart.schoolId, schoolId),
        eq(accountsChart.type, 'liability'),
        eq(accountsChart.code, '2001')
      )
    );

  let journalEntryId: string | null = null;
  const apAcc = apAccounts[0];
  if (apAcc) {
    journalEntryId = `je_${generateRandomHex(8)}`;
    const jLines = [
      {
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId,
        accountId: parsed.data.debitAccountId,
        entryType: 'debit' as const,
        amountPaise: parsed.data.totalAmountPaise,
      },
      {
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId,
        accountId: apAcc.id,
        entryType: 'credit' as const,
        amountPaise: parsed.data.totalAmountPaise,
      },
    ];

    assertJournalBalanced(jLines);

    await db.insert(journalEntries).values({
      id: journalEntryId,
      schoolId,
      entryNumber: `JRN-VND-${generateRandomHex(5).toUpperCase()}`,
      entryDate: parsed.data.billDate,
      narration: `Purchase Bill #${parsed.data.billNumber}`,
      source: 'expense',
      sourceId: parsed.data.billNumber,
      isLocked: false,
      createdByUserId: userId,
      createdAt: new Date().toISOString(),
    });

    for (const l of jLines) {
      await db.insert(journalLines).values(l);
    }
  }

  await db.insert(purchaseBills).values({
    id: billId,
    schoolId,
    vendorId: parsed.data.vendorId,
    billNumber: parsed.data.billNumber,
    billDate: parsed.data.billDate,
    dueDate: parsed.data.dueDate ?? parsed.data.billDate,
    amountPaise: parsed.data.totalAmountPaise,
    category: 'supplies',
    description: parsed.data.notes ?? `Purchase Bill #${parsed.data.billNumber}`,
    attachmentUrl: parsed.data.r2BillFileKey,
    status: 'submitted',
    journalEntryId,
    createdAt: new Date().toISOString(),
  });

  return c.json({ id: billId, message: 'Purchase bill recorded successfully' }, 201);
});

/**
 * POST /api/accounts/purchase-bills/:id/pay
 */
accountsRouter.post('/purchase-bills/:id/pay', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const billId = c.req.param('id');
  const body = await c.req.json();
  const paymentMode = body.paymentMode ?? 'bank';
  const db = drizzle(c.env.DB);

  const bList = await db
    .select()
    .from(purchaseBills)
    .where(and(eq(purchaseBills.schoolId, schoolId), eq(purchaseBills.id, billId)));

  if (bList.length === 0 || !bList[0]) return c.json({ error: 'Bill not found' }, 404);
  const bill = bList[0];

  const apAccounts = await db
    .select()
    .from(accountsChart)
    .where(and(eq(accountsChart.schoolId, schoolId), eq(accountsChart.code, '2001')));

  const bankAccounts = await db
    .select()
    .from(accountsChart)
    .where(
      and(
        eq(accountsChart.schoolId, schoolId),
        paymentMode === 'cash' ? eq(accountsChart.code, '1001') : eq(accountsChart.code, '1002')
      )
    );

  const apAcc = apAccounts[0];
  const bankAcc = bankAccounts[0];

  if (apAcc && bankAcc) {
    const settleJeId = `je_${generateRandomHex(8)}`;
    const jLines = [
      {
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId: settleJeId,
        accountId: apAcc.id,
        entryType: 'debit' as const,
        amountPaise: bill.amountPaise,
      },
      {
        id: `jl_${generateRandomHex(8)}`,
        schoolId,
        journalEntryId: settleJeId,
        accountId: bankAcc.id,
        entryType: 'credit' as const,
        amountPaise: bill.amountPaise,
      },
    ];

    assertJournalBalanced(jLines);

    await db.insert(journalEntries).values({
      id: settleJeId,
      schoolId,
      entryNumber: `JRN-PAY-${generateRandomHex(5).toUpperCase()}`,
      entryDate: new Date().toISOString().substring(0, 10),
      narration: `Payment for Bill #${bill.billNumber}`,
      source: 'expense',
      sourceId: bill.billNumber,
      isLocked: false,
      createdByUserId: userId,
      createdAt: new Date().toISOString(),
    });

    for (const l of jLines) {
      await db.insert(journalLines).values(l);
    }
  }

  await db
    .update(purchaseBills)
    .set({
      status: 'paid',
      paymentMode,
      paymentDate: new Date().toISOString().substring(0, 10),
    })
    .where(eq(purchaseBills.id, bill.id));

  return c.json({ message: 'Bill marked as paid and journal posted.' });
});

/**
 * GET /api/accounts/budgets
 */
accountsRouter.get('/budgets', requirePermission('accounts', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const budgetList = await db
    .select({
      id: budgets.id,
      accountId: budgets.accountId,
      accountCode: accountsChart.code,
      accountName: accountsChart.name,
      allocatedPaise: budgets.allocatedPaise,
      spentPaise: budgets.spentPaise,
    })
    .from(budgets)
    .innerJoin(accountsChart, eq(budgets.accountId, accountsChart.id))
    .where(eq(budgets.schoolId, schoolId));

  const accounts = await getAccountsWithBalances(db, schoolId);
  const spentMap = new Map(accounts.map((a) => [a.id, a.totalDebitsPaise]));

  const result = budgetList.map((b) => {
    const spent = spentMap.get(b.accountId) ?? b.spentPaise;
    const variance = b.allocatedPaise - spent;
    const utilizationPct = Math.round((spent / b.allocatedPaise) * 100);

    return {
      ...b,
      allocatedFormatted: formatPaiseToInr(b.allocatedPaise),
      spentPaise: spent,
      spentFormatted: formatPaiseToInr(spent),
      variancePaise: variance,
      varianceFormatted: formatPaiseToInr(variance),
      utilizationPct,
      isWarning: utilizationPct >= 80,
    };
  });

  return c.json(result);
});

/**
 * POST /api/accounts/budgets
 */
accountsRouter.post('/budgets', requirePermission('accounts', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = BudgetCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid budget payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `bdg_${generateRandomHex(8)}`;

  await db.insert(budgets).values({
    id,
    schoolId,
    academicYearId: parsed.data.academicYearId,
    accountId: parsed.data.accountId,
    allocatedPaise: parsed.data.allocatedAmountPaise,
    spentPaise: 0,
    createdAt: new Date().toISOString(),
  });

  return c.json({ id, message: 'Budget allocated successfully' }, 201);
});

/**
 * POST /api/accounts/lock-year
 */
accountsRouter.post('/lock-year', requirePermission('accounts', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const { financialYear, reason: _reason } = body;

  if (!financialYear) {
    return c.json({ error: 'Financial year is required (e.g. "2025")' }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `fyl_${generateRandomHex(8)}`;

  await db.insert(financialYearLocks).values({
    id,
    schoolId,
    financialYear,
    isLocked: true,
    lockedByUserId: userId,
    lockedAt: new Date().toISOString(),
  });

  return c.json({ message: `Financial year ${financialYear} locked successfully.` });
});
