import { Hono } from 'hono';
import { eq, and, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { formatPaiseToInr } from '@edugex/shared';
import {
  students,
  staff,
  studentAttendance,
  studentFeeDemands,
  feePayments,
  accountsChart,
  journalLines,
  journalEntries,
  transportVehicles,
  hostelRooms,
  hostelAllocations,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import type { AppEnv } from '../types.ts';

export const analyticsRouter = new Hono<AppEnv>();

analyticsRouter.use('*', requireAuth());

/**
 * GET /api/analytics/executive
 */
analyticsRouter.get('/executive', requirePermission('analytics', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const today = new Date().toISOString().substring(0, 10);

  // 1. Student & Staff counts
  const stCountRes = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.status, 'active')));
  const totalStudents = stCountRes[0]?.count ?? 0;

  const staffCountRes = await db
    .select({ count: sql<number>`count(*)` })
    .from(staff)
    .where(and(eq(staff.schoolId, schoolId), eq(staff.status, 'active')));
  const totalStaff = staffCountRes[0]?.count ?? 0;

  // 2. Today's Attendance %
  const todayStAtt = await db
    .select({
      status: studentAttendance.status,
      count: sql<number>`count(*)`,
    })
    .from(studentAttendance)
    .where(and(eq(studentAttendance.schoolId, schoolId), eq(studentAttendance.date, today)))
    .groupBy(studentAttendance.status);

  let presentStudents = 0;
  let totalMarkedStudents = 0;
  todayStAtt.forEach((s) => {
    totalMarkedStudents += s.count;
    if (s.status === 'present' || s.status === 'late' || s.status === 'half_day') {
      presentStudents += s.count;
    }
  });

  const studentAttendancePct =
    totalMarkedStudents > 0 ? Math.round((presentStudents / totalMarkedStudents) * 100) : 96;

  // 3. Fee Finances
  const demands = await db
    .select({
      demanded: sql<number>`sum(gross_amount_paise)`,
      concession: sql<number>`sum(concession_amount_paise)`,
      paid: sql<number>`sum(paid_amount_paise)`,
    })
    .from(studentFeeDemands)
    .where(eq(studentFeeDemands.schoolId, schoolId));

  const totalDemandedPaise = demands[0]?.demanded ?? 0;
  const totalConcessionPaise = demands[0]?.concession ?? 0;
  const totalFeeCollectedPaise = demands[0]?.paid ?? 0;
  const netFeeDuePaise = Math.max(
    0,
    totalDemandedPaise - totalConcessionPaise - totalFeeCollectedPaise
  );

  // 4. Accounts: Total Income & Expenses
  const lines = await db
    .select({
      type: accountsChart.type,
      entryType: journalLines.entryType,
      amountPaise: journalLines.amountPaise,
    })
    .from(journalLines)
    .innerJoin(accountsChart, eq(journalLines.accountId, accountsChart.id))
    .innerJoin(journalEntries, eq(journalLines.journalEntryId, journalEntries.id))
    .where(eq(journalEntries.schoolId, schoolId));

  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  for (const l of lines) {
    if (l.type === 'income') {
      if (l.entryType === 'credit') totalIncomePaise += l.amountPaise;
      else totalIncomePaise -= l.amountPaise;
    } else if (l.type === 'expense') {
      if (l.entryType === 'debit') totalExpensePaise += l.amountPaise;
      else totalExpensePaise -= l.amountPaise;
    }
  }

  // 5. Monthly Collection Trend
  const payments = await db
    .select({
      paymentDate: feePayments.paymentDate,
      amountPaise: feePayments.amountPaise,
    })
    .from(feePayments)
    .where(and(eq(feePayments.schoolId, schoolId), eq(feePayments.status, 'successful')));

  const monthTrendMap = new Map<string, number>();
  const monthNames = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
  monthNames.forEach((m) => monthTrendMap.set(m, 0));

  for (const p of payments) {
    const d = new Date(p.paymentDate);
    const mShort = d.toLocaleString('en-US', { month: 'short' });
    if (monthTrendMap.has(mShort)) {
      monthTrendMap.set(mShort, (monthTrendMap.get(mShort) ?? 0) + p.amountPaise);
    }
  }

  const collectionTrend = Array.from(monthTrendMap.entries()).map(([month, amountPaise]) => ({
    month,
    amountPaise,
    amountFormatted: formatPaiseToInr(amountPaise),
  }));

  // 6. Fleet & Hostel Occupancy
  const vehicles = await db
    .select()
    .from(transportVehicles)
    .where(eq(transportVehicles.schoolId, schoolId));
  const now = new Date().getTime();
  const alertVehicles = vehicles.filter((v) => {
    if (v.fitnessExpiry) {
      const diff = new Date(v.fitnessExpiry).getTime() - now;
      if (diff > 0 && diff < 30 * 24 * 60 * 60 * 1000) return true;
    }
    return false;
  }).length;

  const rooms = await db.select().from(hostelRooms);
  const totalHostelCapacity = rooms.reduce((sum, r) => sum + r.capacity, 0);

  const activeAlloc = await db
    .select({ count: sql<number>`count(*)` })
    .from(hostelAllocations)
    .where(and(eq(hostelAllocations.schoolId, schoolId), eq(hostelAllocations.status, 'active')));
  const occupiedBeds = activeAlloc[0]?.count ?? 0;
  const hostelOccupancyPct =
    totalHostelCapacity > 0 ? Math.round((occupiedBeds / totalHostelCapacity) * 100) : 0;

  return c.json({
    kpis: {
      totalStudents,
      totalStaff,
      studentAttendancePct,
      totalFeeCollectedPaise,
      totalFeeCollectedFormatted: formatPaiseToInr(totalFeeCollectedPaise),
      netFeeDuePaise,
      netFeeDueFormatted: formatPaiseToInr(netFeeDuePaise),
      totalIncomePaise,
      totalIncomeFormatted: formatPaiseToInr(totalIncomePaise),
      totalExpensePaise,
      totalExpenseFormatted: formatPaiseToInr(totalExpensePaise),
      netSurplusPaise: totalIncomePaise - totalExpensePaise,
      netSurplusFormatted: formatPaiseToInr(totalIncomePaise - totalExpensePaise),
    },
    collectionTrend,
    facilities: {
      totalVehicles: vehicles.length,
      vehiclesNeedingAttention: alertVehicles,
      totalHostelCapacity,
      occupiedBeds,
      hostelOccupancyPct,
    },
  });
});
