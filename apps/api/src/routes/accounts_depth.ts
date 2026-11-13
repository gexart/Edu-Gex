import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  matchBankTransactions,
  calculateStatutoryDeductions,
  generateTallyXmlVouchers,
  type BankTransactionRow,
  type ExpectedLedgerEntry,
  type TallyVoucherInput,
} from '@edugex/shared';
import {
  schools,
  bankAccounts,
  bankStatementTransactions,
  chequeRecords,
  feeRefunds,
  feePayments,
  purchaseBills,
  students,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const accountsDepthRouter = new Hono<AppEnv>();

accountsDepthRouter.use('*', requireAuth());

/**
 * GET /api/accounts-depth/bank-accounts
 */
accountsDepthRouter.get('/bank-accounts', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(bankAccounts)
    .where(eq(bankAccounts.schoolId, schoolId))
    .all();

  return c.json({ items });
});

/**
 * POST /api/accounts-depth/bank-accounts
 */
accountsDepthRouter.post('/bank-accounts', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    branchName: string;
    accountType?: string;
    openingBalancePaise?: number;
    isPrimary?: boolean;
  }>();

  const newId = `ba_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(bankAccounts).values({
    id: newId,
    schoolId,
    bankName: body.bankName,
    accountNumber: body.accountNumber,
    ifscCode: body.ifscCode,
    branchName: body.branchName,
    accountType: body.accountType || 'savings',
    openingBalancePaise: body.openingBalancePaise || 0,
    currentBalancePaise: body.openingBalancePaise || 0,
    isPrimary: body.isPrimary ?? false,
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/accounts-depth/statements
 */
accountsDepthRouter.get('/statements', async (c) => {
  const schoolId = c.get('schoolId');
  const bankAccountId = c.req.query('bankAccountId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(bankStatementTransactions).where(eq(bankStatementTransactions.schoolId, schoolId)).$dynamic();
  if (bankAccountId) query = query.where(eq(bankStatementTransactions.bankAccountId, bankAccountId));

  const items = await query.orderBy(desc(bankStatementTransactions.transactionDate)).limit(100).all();
  return c.json({ items });
});

/**
 * POST /api/accounts-depth/statements/import
 * Ingests bank statement rows
 */
accountsDepthRouter.post('/statements/import', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    bankAccountId: string;
    transactions: Array<{
      transactionDate: string;
      valueDate?: string;
      narration: string;
      referenceUtr?: string;
      debitPaise: number;
      creditPaise: number;
      runningBalancePaise?: number;
    }>;
  }>();

  const now = new Date().toISOString();
  let count = 0;

  for (const t of body.transactions || []) {
    await db.insert(bankStatementTransactions).values({
      id: `bst_${generateRandomHex(8)}`,
      schoolId,
      bankAccountId: body.bankAccountId,
      transactionDate: t.transactionDate,
      valueDate: t.valueDate || t.transactionDate,
      narration: t.narration,
      referenceUtr: t.referenceUtr || null,
      debitPaise: t.debitPaise || 0,
      creditPaise: t.creditPaise || 0,
      runningBalancePaise: t.runningBalancePaise || 0,
      reconciliationStatus: 'unmatched',
      createdAt: now,
    });
    count++;
  }

  return c.json({ success: true, imported: count });
});

/**
 * POST /api/accounts-depth/statements/reconcile
 * Runs automatic reconciliation engine
 */
accountsDepthRouter.post('/statements/reconcile', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  // 1. Fetch unmatched transactions
  const unmatchedTxs = await db
    .select()
    .from(bankStatementTransactions)
    .where(
      and(
        eq(bankStatementTransactions.schoolId, schoolId),
        eq(bankStatementTransactions.reconciliationStatus, 'unmatched')
      )
    )
    .all();

  // 2. Fetch expected fee payments (credits)
  const payments = await db
    .select({
      id: feePayments.id,
      receiptNumber: feePayments.receiptNo,
      amountPaise: feePayments.amountPaise,
      paymentDate: feePayments.paymentDate,
      studentId: feePayments.studentId,
    })
    .from(feePayments)
    .where(eq(feePayments.schoolId, schoolId))
    .all();

  // 3. Fetch purchase bills / expenses (debits)
  const bills = await db
    .select({
      id: purchaseBills.id,
      billNumber: purchaseBills.billNumber,
      amountPaise: purchaseBills.amountPaise,
      billDate: purchaseBills.billDate,
    })
    .from(purchaseBills)
    .where(eq(purchaseBills.schoolId, schoolId))
    .all();

  const expectedEntries: ExpectedLedgerEntry[] = [
    ...payments.map((p) => ({
      id: p.id,
      type: 'fee_receipt' as const,
      date: p.paymentDate,
      amountPaise: p.amountPaise,
      reference: p.receiptNumber,
      entityName: p.studentId,
    })),
    ...bills.map((b) => ({
      id: b.id,
      type: 'vendor_payment' as const,
      date: b.billDate,
      amountPaise: b.amountPaise,
      reference: b.billNumber,
      entityName: 'Vendor',
    })),
  ];

  const txRows: BankTransactionRow[] = unmatchedTxs.map((t) => ({
    id: t.id,
    transactionDate: t.transactionDate,
    narration: t.narration,
    referenceUtr: t.referenceUtr,
    debitPaise: t.debitPaise,
    creditPaise: t.creditPaise,
  }));

  const matches = matchBankTransactions(txRows, expectedEntries);
  const now = new Date().toISOString();
  let matchedCount = 0;

  for (const m of matches) {
    if (m.status !== 'unmatched' && m.matchedEntryId) {
      await db
        .update(bankStatementTransactions)
        .set({
          reconciliationStatus: m.status === 'matched_exact' ? 'matched_receipt' : 'manual_adjustment',
          matchedEntityId: m.matchedEntryId,
          matchedAt: now,
        })
        .where(eq(bankStatementTransactions.id, m.transactionId));
      matchedCount++;
    }
  }

  return c.json({
    success: true,
    totalEvaluated: unmatchedTxs.length,
    matchedCount,
    matches,
  });
});

/**
 * GET /api/accounts-depth/cheques
 */
accountsDepthRouter.get('/cheques', async (c) => {
  const schoolId = c.get('schoolId');
  const status = c.req.query('status');
  const db = drizzle(c.env.DB);

  let query = db.select().from(chequeRecords).where(eq(chequeRecords.schoolId, schoolId)).$dynamic();
  if (status) query = query.where(eq(chequeRecords.status, status));

  const items = await query.orderBy(desc(chequeRecords.receivedDate)).all();
  return c.json({ items });
});

/**
 * POST /api/accounts-depth/cheques
 */
accountsDepthRouter.post('/cheques', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    chequeNumber: string;
    bankName: string;
    amountPaise: number;
    drawerName: string;
    studentId?: string;
    receivedDate?: string;
  }>();

  const newId = `chk_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(chequeRecords).values({
    id: newId,
    schoolId,
    chequeNumber: body.chequeNumber,
    bankName: body.bankName,
    amountPaise: body.amountPaise,
    drawerName: body.drawerName,
    studentId: body.studentId || null,
    status: 'received',
    receivedDate: body.receivedDate || now.substring(0, 10),
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * PUT /api/accounts-depth/cheques/:id/status
 */
accountsDepthRouter.put('/cheques/:id/status', async (c) => {
  const schoolId = c.get('schoolId');
  const chequeId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    status: 'deposited' | 'cleared' | 'bounced';
    date?: string;
    bounceReason?: string;
  }>();

  const now = new Date().toISOString();
  const dateStr = body.date || now.substring(0, 10);

  const updateFields: Partial<typeof chequeRecords.$inferInsert> = { status: body.status };
  if (body.status === 'deposited') updateFields.depositDate = dateStr;
  if (body.status === 'cleared') updateFields.clearanceDate = dateStr;
  if (body.status === 'bounced') {
    updateFields.bounceReason = body.bounceReason || 'Insufficient Funds';
    updateFields.bounceChargePaise = 50000; // Rs. 500 penalty
  }

  await db
    .update(chequeRecords)
    .set(updateFields)
    .where(and(eq(chequeRecords.id, chequeId), eq(chequeRecords.schoolId, schoolId)));

  return c.json({ success: true });
});

/**
 * GET /api/accounts-depth/refunds
 */
accountsDepthRouter.get('/refunds', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select({
      id: feeRefunds.id,
      studentId: feeRefunds.studentId,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      admissionNo: students.admissionNo,
      refundType: feeRefunds.refundType,
      amountPaise: feeRefunds.amountPaise,
      reason: feeRefunds.reason,
      status: feeRefunds.status,
      createdAt: feeRefunds.createdAt,
    })
    .from(feeRefunds)
    .leftJoin(students, eq(feeRefunds.studentId, students.id))
    .where(eq(feeRefunds.schoolId, schoolId))
    .orderBy(desc(feeRefunds.createdAt))
    .all();

  const enriched = items.map((it) => ({
    ...it,
    studentName: `${it.studentFirstName || ''} ${it.studentLastName || ''}`.trim() || 'Student',
  }));

  return c.json({ items: enriched });
});

/**
 * POST /api/accounts-depth/refunds
 */
accountsDepthRouter.post('/refunds', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    refundType: string;
    amountPaise: number;
    reason: string;
  }>();

  const newId = `ref_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(feeRefunds).values({
    id: newId,
    schoolId,
    studentId: body.studentId,
    refundType: body.refundType,
    amountPaise: body.amountPaise,
    reason: body.reason,
    status: 'requested',
    requestedByUserId: userId,
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/accounts-depth/tally-export
 * Produces Tally-compatible XML daybook
 */
accountsDepthRouter.get('/tally-export', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const school = await db.select().from(schools).where(eq(schools.id, schoolId)).get();
  const payments = await db
    .select()
    .from(feePayments)
    .where(eq(feePayments.schoolId, schoolId))
    .limit(50)
    .all();

  const vouchers: TallyVoucherInput[] = payments.map((p) => ({
    voucherNumber: p.receiptNo,
    date: p.paymentDate,
    voucherType: 'Receipt',
    narration: `Tuition Fee Receipt for Student ID ${p.studentId}`,
    debitLedger: 'Bank Operational Account',
    creditLedger: 'Direct Fee Revenue Account',
    amountPaise: p.amountPaise,
  }));

  const xmlStr = generateTallyXmlVouchers(school?.name || 'The Heritage Academy', vouchers);

  return new Response(xmlStr, {
    headers: {
      'Content-Type': 'application/xml',
      'Content-Disposition': 'attachment; filename="Tally_Vouchers_Export.xml"',
    },
  });
});

/**
 * GET /api/accounts-depth/statutory-summary
 */
accountsDepthRouter.get('/statutory-summary', async (c) => {
  const basicSalaryPaise = Number(c.req.query('basic') || 2500000);
  const grossSalaryPaise = Number(c.req.query('gross') || 4500000);

  const calc = calculateStatutoryDeductions(basicSalaryPaise, grossSalaryPaise);
  return c.json({ deductions: calc });
});
