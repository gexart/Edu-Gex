import { Hono } from 'hono';
import { eq, and, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  FeeHeadCreateSchema,
  FeeStructureCreateSchema,
  FeeConcessionCreateSchema,
  StudentConcessionAssignSchema,
  FeeDemandGenerateSchema,
  FeePaymentCollectSchema,
  formatPaiseToInr,
  assertJournalBalanced,
} from '@edugex/shared';
import { generateFeeReceiptPdf } from '@edugex/pdf';
import {
  feeHeads,
  feeStructures,
  feeStructureItems,
  feeInstallments,
  feeConcessions,
  studentConcessions,
  studentFeeDemands,
  studentFeeDemandItems,
  feeReceiptSequences,
  feePayments,
  feePaymentItems,
  paymentGatewayOrders,
  students,
  classes,
  sections,
  academicYears,
  schools,
  accountsChart,
  journalEntries,
  journalLines,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const feesRouter = new Hono<AppEnv>();

feesRouter.use('*', requireAuth());

/**
 * GET /api/fees/heads
 */
feesRouter.get('/heads', requirePermission('fees', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(feeHeads).where(eq(feeHeads.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/fees/heads
 */
feesRouter.post('/heads', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = FeeHeadCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid fee head payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `fh_${generateRandomHex(8)}`;

  await db.insert(feeHeads).values({
    id,
    schoolId,
    name: parsed.data.name,
    code: parsed.data.code.toUpperCase(),
    isRecurring: true,
    accountId: '1001',
    description: parsed.data.description,
    status: 'active',
  });

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'FEE_HEAD',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ id, message: 'Fee head created successfully' }, 201);
});

/**
 * GET /api/fees/structures
 */
feesRouter.get('/structures', requirePermission('fees', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(feeStructures).where(eq(feeStructures.schoolId, schoolId));
  if (classId) {
    query = db
      .select()
      .from(feeStructures)
      .where(and(eq(feeStructures.schoolId, schoolId), eq(feeStructures.classId, classId)));
  }

  const structs = await query;
  const structIds = structs.map((s) => s.id);

  let items: (typeof feeStructureItems.$inferSelect)[] = [];
  if (structIds.length > 0) {
    items = await db
      .select()
      .from(feeStructureItems)
      .where(eq(feeStructureItems.schoolId, schoolId));
  }

  const result = structs.map((s) => ({
    ...s,
    items: items.filter((it) => it.feeStructureId === s.id),
  }));

  return c.json(result);
});

/**
 * POST /api/fees/structures
 */
feesRouter.post('/structures', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = FeeStructureCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid fee structure payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const structId = `fs_${generateRandomHex(8)}`;

  await db.insert(feeStructures).values({
    id: structId,
    schoolId,
    academicYearId: parsed.data.academicYearId,
    classId: parsed.data.classId,
    category: 'general',
    name: parsed.data.name,
    createdAt: new Date().toISOString(),
  });

  for (const item of parsed.data.items) {
    await db.insert(feeStructureItems).values({
      id: `fsi_${generateRandomHex(8)}`,
      schoolId,
      feeStructureId: structId,
      feeHeadId: item.feeHeadId,
      amountPaise: item.amountPaise,
      periodicity: item.frequency ?? 'quarterly',
    });
  }

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'FEE_STRUCTURE',
    resourceId: structId,
    newValues: { name: parsed.data.name, itemsCount: parsed.data.items.length },
  });

  return c.json({ id: structId, message: 'Fee structure created successfully' }, 201);
});

/**
 * GET /api/fees/concessions
 */
feesRouter.get('/concessions', requirePermission('fees', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const concessions = await db
    .select()
    .from(feeConcessions)
    .where(eq(feeConcessions.schoolId, schoolId));
  return c.json(concessions);
});

/**
 * POST /api/fees/concessions
 */
feesRouter.post('/concessions', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = FeeConcessionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid fee concession payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `fcon_${generateRandomHex(8)}`;

  await db.insert(feeConcessions).values({
    id,
    schoolId,
    name: parsed.data.name,
    type: parsed.data.concessionType === 'flat_amount' ? 'fixed_amount' : 'percentage',
    value: parsed.data.value,
    feeHeadId: parsed.data.feeHeadId ?? null,
    description: parsed.data.description,
  });

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'FEE_CONCESSION',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ id, message: 'Fee concession created successfully' }, 201);
});

/**
 * POST /api/fees/concessions/assign
 */
feesRouter.post('/concessions/assign', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const parsed = StudentConcessionAssignSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid concession assignment payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `scon_${generateRandomHex(8)}`;

  await db.insert(studentConcessions).values({
    id,
    schoolId,
    studentId: parsed.data.studentId,
    feeConcessionId: parsed.data.feeConcessionId,
    academicYearId: parsed.data.academicYearId,
    status: 'approved',
    approvedByStaffId: userId,
    reason: parsed.data.reason,
  });

  return c.json({ id, message: 'Concession assigned to student successfully' });
});

/**
 * GET /api/fees/demands
 */
feesRouter.get('/demands', requirePermission('fees', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId');
  const status = c.req.query('status');
  const db = drizzle(c.env.DB);

  let query = db.select().from(studentFeeDemands).where(eq(studentFeeDemands.schoolId, schoolId));
  if (studentId) {
    query = db
      .select()
      .from(studentFeeDemands)
      .where(
        and(eq(studentFeeDemands.schoolId, schoolId), eq(studentFeeDemands.studentId, studentId))
      );
  }

  const demands = await query;
  const demandIds = demands.map((d) => d.id);

  let items: (typeof studentFeeDemandItems.$inferSelect)[] = [];
  if (demandIds.length > 0) {
    items = await db
      .select()
      .from(studentFeeDemandItems)
      .where(eq(studentFeeDemandItems.schoolId, schoolId));
  }

  const heads = await db.select().from(feeHeads).where(eq(feeHeads.schoolId, schoolId));
  const headMap = new Map(heads.map((h) => [h.id, h.name]));

  let enriched = demands.map((d) => {
    const dItems = items
      .filter((it) => it.demandId === d.id)
      .map((it) => ({
        ...it,
        feeHeadName: headMap.get(it.feeHeadId) ?? 'Fee Item',
        amountFormatted: formatPaiseToInr(it.amountPaise),
        concessionFormatted: formatPaiseToInr(it.concessionAmountPaise),
        netFormatted: formatPaiseToInr(it.netAmountPaise),
      }));
    const netDue = d.netAmountPaise - d.paidAmountPaise;
    return {
      ...d,
      grossAmountFormatted: formatPaiseToInr(d.grossAmountPaise),
      concessionAmountFormatted: formatPaiseToInr(d.concessionAmountPaise),
      netAmountFormatted: formatPaiseToInr(d.netAmountPaise),
      paidAmountFormatted: formatPaiseToInr(d.paidAmountPaise),
      netDuePaise: netDue,
      netDueFormatted: formatPaiseToInr(netDue),
      items: dItems,
    };
  });

  if (status) {
    enriched = enriched.filter((d) => d.status === status);
  }

  return c.json(enriched);
});

/**
 * POST /api/fees/demands/generate
 */
feesRouter.post('/demands/generate', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = FeeDemandGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid demand generation payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const { academicYearId, classId, sectionId, studentId, installmentTitle, dueDate } = parsed.data;

  // Find or create installment
  const existingInst = await db
    .select()
    .from(feeInstallments)
    .where(
      and(
        eq(feeInstallments.schoolId, schoolId),
        eq(feeInstallments.name, installmentTitle)
      )
    );

  let installmentId = existingInst[0]?.id;
  if (!installmentId) {
    installmentId = `inst_${generateRandomHex(8)}`;
    await db.insert(feeInstallments).values({
      id: installmentId,
      schoolId,
      academicYearId,
      name: installmentTitle,
      dueDate,
      lateFeeGraceDays: 7,
      lateFeePerDayPaise: 5000,
      maxLateFeePaise: 100000,
    });
  }

  let targetStudents: { id: string; classId: string }[] = [];
  if (studentId) {
    const s = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)));
    const firstS = s[0];
    if (firstS) targetStudents = [{ id: firstS.id, classId: firstS.classId }];
  } else if (sectionId) {
    targetStudents = await db
      .select({ id: students.id, classId: students.classId })
      .from(students)
      .where(
        and(
          eq(students.schoolId, schoolId),
          eq(students.sectionId, sectionId),
          eq(students.status, 'active')
        )
      );
  } else if (classId) {
    targetStudents = await db
      .select({ id: students.id, classId: students.classId })
      .from(students)
      .where(
        and(
          eq(students.schoolId, schoolId),
          eq(students.classId, classId),
          eq(students.status, 'active')
        )
      );
  }

  if (targetStudents.length === 0) {
    return c.json({ error: 'No active students found for target criteria' }, 400);
  }

  let demandsCreated = 0;

  for (const st of targetStudents) {
    const struct = await db
      .select()
      .from(feeStructures)
      .where(
        and(
          eq(feeStructures.schoolId, schoolId),
          eq(feeStructures.classId, st.classId),
          eq(feeStructures.academicYearId, academicYearId)
        )
      );

    const firstStruct = struct[0];
    if (!firstStruct) continue;

    const sItems = await db
      .select()
      .from(feeStructureItems)
      .where(eq(feeStructureItems.feeStructureId, firstStruct.id));

    if (sItems.length === 0) continue;

    const concessions = await db
      .select()
      .from(studentConcessions)
      .where(
        and(
          eq(studentConcessions.schoolId, schoolId),
          eq(studentConcessions.studentId, st.id),
          eq(studentConcessions.academicYearId, academicYearId)
        )
      );

    const concessionMap = new Map<string, number>();
    for (const sc of concessions) {
      const concDef = await db
        .select()
        .from(feeConcessions)
        .where(eq(feeConcessions.id, sc.feeConcessionId));
      const cd = concDef[0];
      if (cd) {
        if (cd.feeHeadId) {
          concessionMap.set(cd.feeHeadId, cd.value);
        } else {
          concessionMap.set('*', cd.value);
        }
      }
    }

    const demandId = `dem_${generateRandomHex(8)}`;
    let grossAmount = 0;
    let concessionTotal = 0;

    const lineItemsToInsert = [];

    for (const item of sItems) {
      const baseAmount = item.amountPaise;
      let concPaise = 0;

      const headDiscount = concessionMap.get(item.feeHeadId) ?? concessionMap.get('*');
      if (headDiscount) {
        concPaise = Math.round((baseAmount * Math.min(headDiscount, 100)) / 100);
      }

      grossAmount += baseAmount;
      concessionTotal += concPaise;

      lineItemsToInsert.push({
        id: `demi_${generateRandomHex(8)}`,
        schoolId,
        demandId,
        feeHeadId: item.feeHeadId,
        amountPaise: baseAmount,
        concessionAmountPaise: concPaise,
        netAmountPaise: baseAmount - concPaise,
      });
    }

    await db.insert(studentFeeDemands).values({
      id: demandId,
      schoolId,
      studentId: st.id,
      academicYearId,
      installmentId,
      grossAmountPaise: grossAmount,
      concessionAmountPaise: concessionTotal,
      fineAmountPaise: 0,
      netAmountPaise: grossAmount - concessionTotal,
      paidAmountPaise: 0,
      status: 'pending',
      dueDate,
      createdAt: new Date().toISOString(),
    });

    for (const l of lineItemsToInsert) {
      await db.insert(studentFeeDemandItems).values(l);
    }

    demandsCreated++;
  }

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'FEE_DEMANDS',
    resourceId: 'BATCH',
    newValues: { demandsCreated, installmentTitle },
  });

  return c.json({
    message: `Fee demands generated successfully for ${demandsCreated} students.`,
    demandsCreated,
  });
});

/**
 * POST /api/fees/collect
 */
feesRouter.post('/collect', requirePermission('fees', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const parsed = FeePaymentCollectSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid fee collection payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const { studentId, paymentDate, paymentMode, referenceNumber, bankName, remarks, items } =
    parsed.data;

  const totalAmountPaise = items.reduce((sum, it) => sum + it.amountPaise, 0);
  if (totalAmountPaise <= 0) {
    return c.json({ error: 'Payment amount must be greater than zero.' }, 400);
  }

  const st = await db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)));
  if (st.length === 0) return c.json({ error: 'Student not found.' }, 404);

  const curYear = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.isCurrent, true)));
  const academicYearId = curYear[0]?.id ?? 'default_year';

  const currentYearNumber = new Date(paymentDate).getFullYear();
  const seqRecords = await db
    .select()
    .from(feeReceiptSequences)
    .where(
      and(
        eq(feeReceiptSequences.schoolId, schoolId),
        eq(feeReceiptSequences.academicYearId, academicYearId)
      )
    );

  let nextSequenceNumber = 1;
  const seqPrefix = `REC-${currentYearNumber}`;

  const firstSeq = seqRecords[0];
  if (!firstSeq) {
    await db.insert(feeReceiptSequences).values({
      id: `seq_${generateRandomHex(8)}`,
      schoolId,
      academicYearId,
      lastNumber: 1,
      prefix: seqPrefix,
    });
    nextSequenceNumber = 1;
  } else {
    nextSequenceNumber = firstSeq.lastNumber + 1;
    await db
      .update(feeReceiptSequences)
      .set({
        lastNumber: nextSequenceNumber,
      })
      .where(eq(feeReceiptSequences.id, firstSeq.id));
  }

  const receiptNo = `${seqPrefix}-${nextSequenceNumber.toString().padStart(5, '0')}`;
  const paymentId = `pay_${generateRandomHex(8)}`;

  // Double-entry auto posting
  let journalEntryId: string | null = null;
  try {
    const cashOrBankAcc = await db
      .select()
      .from(accountsChart)
      .where(
        and(
          eq(accountsChart.schoolId, schoolId),
          eq(accountsChart.type, 'asset'),
          paymentMode === 'cash'
            ? eq(accountsChart.code, '1001')
            : eq(accountsChart.code, '1002')
        )
      );

    const feeIncomeAcc = await db
      .select()
      .from(accountsChart)
      .where(
        and(
          eq(accountsChart.schoolId, schoolId),
          eq(accountsChart.type, 'income'),
          eq(accountsChart.code, '4001')
        )
      );

    const cashAcc = cashOrBankAcc[0];
    const feeAcc = feeIncomeAcc[0];
    const studentObj = st[0];

    if (cashAcc && feeAcc && studentObj) {
      journalEntryId = `je_${generateRandomHex(8)}`;
      const journalLinesList = [
        {
          id: `jl_${generateRandomHex(8)}`,
          schoolId,
          journalEntryId,
          accountId: cashAcc.id,
          entryType: 'debit' as const,
          amountPaise: totalAmountPaise,
        },
        {
          id: `jl_${generateRandomHex(8)}`,
          schoolId,
          journalEntryId,
          accountId: feeAcc.id,
          entryType: 'credit' as const,
          amountPaise: totalAmountPaise,
        },
      ];

      assertJournalBalanced(journalLinesList);

      await db.insert(journalEntries).values({
        id: journalEntryId,
        schoolId,
        entryNumber: `JRN-${currentYearNumber}-${generateRandomHex(4).toUpperCase()}`,
        entryDate: paymentDate,
        narration: `Fee collection: ${receiptNo} for student ${studentObj.firstName} ${studentObj.lastName}`,
        source: 'fee_receipt',
        sourceId: receiptNo,
        isLocked: false,
        createdByUserId: userId,
        createdAt: new Date().toISOString(),
      });

      for (const line of journalLinesList) {
        await db.insert(journalLines).values(line);
      }
    }
  } catch (journalErr) {
    console.error('Auto-journal posting failed:', journalErr);
  }

  // Get primary demand ID if item lines point to it
  let firstDemandId: string | null = null;
  const firstItem = items[0];
  if (firstItem) {
    const firstDItem = await db
      .select()
      .from(studentFeeDemandItems)
      .where(eq(studentFeeDemandItems.id, firstItem.demandItemId));
    const dRow = firstDItem[0];
    if (dRow) {
      firstDemandId = dRow.demandId;
    }
  }

  await db.insert(feePayments).values({
    id: paymentId,
    schoolId,
    receiptNo,
    studentId,
    academicYearId,
    demandId: firstDemandId,
    amountPaise: totalAmountPaise,
    paymentMode,
    referenceNo: referenceNumber,
    bankName,
    paymentDate,
    collectedByUserId: userId,
    status: 'success',
    journalEntryId,
    remarks,
    createdAt: new Date().toISOString(),
  });

  const touchedDemandIds = new Set<string>();

  for (const it of items) {
    const dItem = await db
      .select()
      .from(studentFeeDemandItems)
      .where(eq(studentFeeDemandItems.id, it.demandItemId));

    const dRow = dItem[0];
    if (dRow) {
      const pItemId = `pitem_${generateRandomHex(8)}`;
      await db.insert(feePaymentItems).values({
        id: pItemId,
        schoolId,
        paymentId,
        feeHeadId: dRow.feeHeadId,
        amountPaise: it.amountPaise,
      });

      touchedDemandIds.add(dRow.demandId);
    }
  }

  // Update demand paid amount and status
  for (const demId of touchedDemandIds) {
    const demRows = await db
      .select()
      .from(studentFeeDemands)
      .where(eq(studentFeeDemands.id, demId));

    const demRow = demRows[0];
    if (demRow) {
      const newPaid = demRow.paidAmountPaise + totalAmountPaise;
      const newStatus =
        newPaid >= demRow.netAmountPaise
          ? 'paid'
          : newPaid > 0
          ? 'partially_paid'
          : 'pending';

      await db
        .update(studentFeeDemands)
        .set({
          paidAmountPaise: newPaid,
          status: newStatus,
        })
        .where(eq(studentFeeDemands.id, demId));
    }
  }

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'FEE_PAYMENT',
    resourceId: paymentId,
    newValues: { receiptNo, amountPaise: totalAmountPaise, studentId },
  });

  return c.json({
    message: 'Payment collected successfully',
    paymentId,
    receiptNumber: receiptNo,
    totalPaidFormatted: formatPaiseToInr(totalAmountPaise),
  });
});

/**
 * GET /api/fees/payments
 */
feesRouter.get('/payments', requirePermission('fees', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId');
  const db = drizzle(c.env.DB);

  let query = db
    .select({
      id: feePayments.id,
      receiptNumber: feePayments.receiptNo,
      paymentDate: feePayments.paymentDate,
      amountPaise: feePayments.amountPaise,
      paymentMode: feePayments.paymentMode,
      referenceNumber: feePayments.referenceNo,
      status: feePayments.status,
      remarks: feePayments.remarks,
      studentId: feePayments.studentId,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
    })
    .from(feePayments)
    .innerJoin(students, eq(feePayments.studentId, students.id))
    .where(eq(feePayments.schoolId, schoolId))
    .orderBy(desc(feePayments.paymentDate));

  if (studentId) {
    query = db
      .select({
        id: feePayments.id,
        receiptNumber: feePayments.receiptNo,
        paymentDate: feePayments.paymentDate,
        amountPaise: feePayments.amountPaise,
        paymentMode: feePayments.paymentMode,
        referenceNumber: feePayments.referenceNo,
        status: feePayments.status,
        remarks: feePayments.remarks,
        studentId: feePayments.studentId,
        studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
        admissionNo: students.admissionNo,
        rollNo: students.rollNo,
      })
      .from(feePayments)
      .innerJoin(students, eq(feePayments.studentId, students.id))
      .where(and(eq(feePayments.schoolId, schoolId), eq(feePayments.studentId, studentId)))
      .orderBy(desc(feePayments.paymentDate));
  }

  const list = await query;
  return c.json(list);
});

/**
 * GET /api/fees/payments/:id/receipt-pdf
 */
feesRouter.get('/payments/:id/receipt-pdf', async (c) => {
  const schoolId = c.get('schoolId');
  const paymentId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const pays = await db
    .select()
    .from(feePayments)
    .where(and(eq(feePayments.schoolId, schoolId), eq(feePayments.id, paymentId)));

  const pay = pays[0];
  if (!pay) {
    return c.json({ error: 'Payment not found' }, 404);
  }

  const stList = await db
    .select({
      id: students.id,
      firstName: students.firstName,
      lastName: students.lastName,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      classId: students.classId,
      sectionId: students.sectionId,
    })
    .from(students)
    .where(eq(students.id, pay.studentId));

  const st = stList[0];
  if (!st) {
    return c.json({ error: 'Student not found' }, 404);
  }
  const schList = await db.select().from(schools).where(eq(schools.id, schoolId));
  const sch = schList[0];

  const cls = await db.select().from(classes).where(eq(classes.id, st.classId));
  const sec = st.sectionId
    ? await db.select().from(sections).where(eq(sections.id, st.sectionId))
    : [];

  const pItems = await db
    .select()
    .from(feePaymentItems)
    .where(eq(feePaymentItems.paymentId, pay.id));

  const heads = await db.select().from(feeHeads).where(eq(feeHeads.schoolId, schoolId));
  const headMap = new Map(heads.map((h) => [h.id, h.name]));

  const itemRows = [];
  for (const it of pItems) {
    const hName = headMap.get(it.feeHeadId) ?? 'Fee Head';
    itemRows.push({
      headName: hName,
      period: 'Term 1 / Annual',
      demandAmount: formatPaiseToInr(it.amountPaise),
      paidAmount: formatPaiseToInr(it.amountPaise),
    });
  }

  if (itemRows.length === 0) {
    itemRows.push({
      headName: 'School Comprehensive Fee',
      period: 'Current Academic Term',
      demandAmount: formatPaiseToInr(pay.amountPaise),
      paidAmount: formatPaiseToInr(pay.amountPaise),
    });
  }

  const pdfBytes = await generateFeeReceiptPdf({
    school: {
      name: sch?.name ?? 'EduGex Public School',
      address: sch?.email ?? 'Knowledge Park, New Delhi, India',
      contact: sch?.phone ?? '+91 11 2345 6789',
      board: sch?.board ?? 'CBSE Affiliated',
    },
    receiptNumber: pay.receiptNo,
    paymentDate: pay.paymentDate,
    paymentMode: pay.paymentMode,
    referenceNumber: pay.referenceNo ?? undefined,
    student: {
      name: `${st.firstName} ${st.lastName}`,
      admissionNo: st.admissionNo,
      className: cls[0]?.name ?? 'Standard',
      sectionName: sec[0]?.name,
      rollNo: st.rollNo ?? undefined,
    },
    items: itemRows,
    totalAmountPaid: formatPaiseToInr(pay.amountPaise),
    notes: pay.remarks ?? undefined,
  });

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${pay.receiptNo}.pdf"`,
    },
  });
});

/**
 * POST /api/fees/razorpay/create-order
 */
feesRouter.post('/razorpay/create-order', async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const { studentId, demandItemIds, amountPaise } = body;

  if (!studentId || !amountPaise || amountPaise <= 0) {
    return c.json({ error: 'Invalid order parameters' }, 400);
  }

  const db = drizzle(c.env.DB);
  const mockOrderId = `order_${generateRandomHex(14)}`;

  await db.insert(paymentGatewayOrders).values({
    id: `pgo_${generateRandomHex(8)}`,
    schoolId,
    studentId,
    demandId: demandItemIds?.[0] ?? 'dem_online',
    orderId: mockOrderId,
    amountPaise,
    currency: 'INR',
    status: 'created',
    createdAt: new Date().toISOString(),
  });

  return c.json({
    orderId: mockOrderId,
    amountPaise,
    currency: 'INR',
    keyId: 'rzp_test_edugex2026',
    name: 'EduGex Online Fee Desk',
    description: `Online Fee Payment of ${formatPaiseToInr(amountPaise)}`,
  });
});

/**
 * POST /api/fees/razorpay/webhook
 */
feesRouter.post('/razorpay/webhook', async (c) => {
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const orderId = body?.payload?.payment?.entity?.order_id || body?.orderId;
  const paymentId = body?.payload?.payment?.entity?.id || body?.razorpayPaymentId;

  if (orderId) {
    const orders = await db
      .select()
      .from(paymentGatewayOrders)
      .where(eq(paymentGatewayOrders.orderId, orderId));

    const orderObj = orders[0];
    if (orderObj) {
      await db
        .update(paymentGatewayOrders)
        .set({
          status: 'paid',
          paymentId: paymentId,
        })
        .where(eq(paymentGatewayOrders.id, orderObj.id));
    }
  }

  return c.json({ received: true });
});

/**
 * GET /api/fees/dues-report
 */
feesRouter.get('/dues-report', requirePermission('fees', 'read'), async (c) => {
  const role = c.get('role');
  if (!['super_admin', 'principal', 'vice_principal', 'accounts_officer', 'office_staff'].includes(role)) {
    return c.json({ error: 'Forbidden: Insufficient privileges' }, 403);
  }
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const demands = await db
    .select({
      id: studentFeeDemands.id,
      studentId: studentFeeDemands.studentId,
      dueDate: studentFeeDemands.dueDate,
      grossAmountPaise: studentFeeDemands.grossAmountPaise,
      concessionAmountPaise: studentFeeDemands.concessionAmountPaise,
      netAmountPaise: studentFeeDemands.netAmountPaise,
      paidAmountPaise: studentFeeDemands.paidAmountPaise,
      status: studentFeeDemands.status,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      classId: students.classId,
    })
    .from(studentFeeDemands)
    .innerJoin(students, eq(studentFeeDemands.studentId, students.id))
    .where(
      and(
        eq(studentFeeDemands.schoolId, schoolId),
        sql`${studentFeeDemands.status} IN ('pending', 'partially_paid')`
      )
    );

  const classesList = await db.select().from(classes).where(eq(classes.id, schoolId));
  const classMap = new Map(classesList.map((cl) => [cl.id, cl.name]));

  const rows = demands.map((d) => {
    const netDue = d.netAmountPaise - d.paidAmountPaise;
    return {
      ...d,
      className: classMap.get(d.classId) ?? 'Class 10',
      netDuePaise: netDue,
      netDueFormatted: formatPaiseToInr(netDue),
    };
  });

  return c.json(rows);
});
