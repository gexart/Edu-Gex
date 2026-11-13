import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  libraryBooks,
  libraryBookCopies,
  libraryDigitalAssets,
  libraryBookRequests,
  bookIssues,
  students,
} from '../db/schema.ts';
import { calculateLibraryFine } from '@edugex/shared';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const libraryDepthRouter = new Hono<AppEnv>();

// ============================================================================
// 1. ACCESSION COPIES & BARCODES
// ============================================================================

libraryDepthRouter.get('/copies', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const bookId = c.req.query('bookId');

  const conditions = [eq(libraryBookCopies.schoolId, schoolId)];
  if (bookId) conditions.push(eq(libraryBookCopies.bookId, bookId));

  const copies = await db
    .select({
      copy: libraryBookCopies,
      title: libraryBooks.title,
      author: libraryBooks.author,
      shelfLocation: libraryBooks.shelfLocation,
    })
    .from(libraryBookCopies)
    .leftJoin(libraryBooks, eq(libraryBookCopies.bookId, libraryBooks.id))
    .where(and(...conditions))
    .orderBy(desc(libraryBookCopies.createdAt));

  return c.json({ copies });
});

libraryDepthRouter.post('/copies', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const accessionNumber = body.accessionNumber || `ACC-${generateRandomHex(6).toUpperCase()}`;
  const barcode = body.barcode || `BC-${generateRandomHex(8).toUpperCase()}`;
  const copyId = `copy_${generateRandomHex(8)}`;

  await db.insert(libraryBookCopies).values({
    id: copyId,
    schoolId,
    bookId: body.bookId,
    accessionNumber,
    barcode,
    condition: body.condition || 'new',
    status: 'available',
    createdAt: now,
  });

  return c.json({ success: true, copyId, accessionNumber, barcode });
});

// Barcode Scan Issue
libraryDepthRouter.post('/issue-scan', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);
  const { barcode, studentAdmissionNo, days = 14 } = await c.req.json();
  const now = new Date().toISOString();

  // Find copy by barcode
  const copy = await db.select().from(libraryBookCopies).where(and(eq(libraryBookCopies.schoolId, schoolId), eq(libraryBookCopies.barcode, barcode))).get();
  if (!copy) return c.json({ error: 'Book copy not found for scanned barcode' }, 404);
  if (copy.status === 'issued') return c.json({ error: 'This volume is already marked as issued' }, 400);

  // Find student by admissionNo
  const student = await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.admissionNo, studentAdmissionNo))).get();
  if (!student) return c.json({ error: 'Student not found for admission number' }, 404);

  const dueDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const issueId = `iss_${generateRandomHex(8)}`;

  await db.insert(bookIssues).values({
    id: issueId,
    schoolId,
    bookId: copy.bookId,
    borrowerType: 'student',
    borrowerId: student.id,
    issuedAt: now.slice(0, 10),
    dueDate,
    fineAmount: 0.0,
    fineStatus: 'none',
    issuedByStaffId: userId,
  });

  // Mark copy as issued
  await db.update(libraryBookCopies).set({ status: 'issued' }).where(eq(libraryBookCopies.id, copy.id));

  return c.json({
    success: true,
    message: 'Book issued successfully!',
    dueDate,
    borrowerName: `${student.firstName} ${student.lastName}`,
  });
});

// Barcode Scan Return
libraryDepthRouter.post('/return-scan', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { barcode } = await c.req.json();
  const now = new Date().toISOString().slice(0, 10);

  const copy = await db.select().from(libraryBookCopies).where(and(eq(libraryBookCopies.schoolId, schoolId), eq(libraryBookCopies.barcode, barcode))).get();
  if (!copy) return c.json({ error: 'Copy not found' }, 404);

  const issue = await db
    .select()
    .from(bookIssues)
    .where(and(eq(bookIssues.schoolId, schoolId), eq(bookIssues.bookId, copy.bookId), eq(bookIssues.fineStatus, 'none')))
    .orderBy(desc(bookIssues.issuedAt))
    .get();

  let fineResult = { isOverdue: false, fineRupees: 0, overdueDays: 0 };
  if (issue) {
    fineResult = calculateLibraryFine(issue.dueDate, now, 5, 2);

    await db
      .update(bookIssues)
      .set({
        returnedAt: now,
        fineAmount: fineResult.fineRupees,
        fineStatus: fineResult.fineRupees > 0 ? 'pending' : 'none',
      })
      .where(eq(bookIssues.id, issue.id));
  }

  // Restore copy availability
  await db.update(libraryBookCopies).set({ status: 'available' }).where(eq(libraryBookCopies.id, copy.id));

  return c.json({
    success: true,
    message: 'Book returned and checked back into circulation!',
    fine: fineResult,
  });
});

// ============================================================================
// 2. DIGITAL E-LIBRARY & READING CHALLENGES
// ============================================================================

libraryDepthRouter.get('/digital-assets', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const assets = await db
    .select()
    .from(libraryDigitalAssets)
    .where(eq(libraryDigitalAssets.schoolId, schoolId))
    .orderBy(desc(libraryDigitalAssets.readCount));

  return c.json({ assets });
});

libraryDepthRouter.post('/digital-assets', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const assetId = `dig_${generateRandomHex(8)}`;
  await db.insert(libraryDigitalAssets).values({
    id: assetId,
    schoolId,
    title: body.title,
    author: body.author,
    category: body.category || 'Science & Technology',
    allowedClassesJson: JSON.stringify(body.allowedClasses || ['cls_06', 'cls_07', 'cls_08', 'cls_09', 'cls_10']),
    fileKey: body.fileKey || `library/digital/${assetId}.pdf`,
    fileSize: body.fileSize || 5242880,
    readingChallengeTag: body.readingChallengeTag || '2026 Great Readers Challenge',
    readCount: 0,
    createdAt: now,
  });

  return c.json({ success: true, assetId });
});

// ============================================================================
// 3. BOOK ACQUISITION REQUESTS
// ============================================================================

libraryDepthRouter.get('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const requests = await db
    .select()
    .from(libraryBookRequests)
    .where(eq(libraryBookRequests.schoolId, schoolId))
    .orderBy(desc(libraryBookRequests.createdAt));

  return c.json({ requests });
});

libraryDepthRouter.post('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const role = c.get('role');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const reqId = `req_${generateRandomHex(8)}`;
  await db.insert(libraryBookRequests).values({
    id: reqId,
    schoolId,
    requestedByType: role === 'student' ? 'student' : 'staff',
    requestedById: userId,
    bookTitle: body.bookTitle,
    author: body.author,
    isbn: body.isbn,
    reason: body.reason,
    status: 'pending',
    createdAt: now,
  });

  return c.json({ success: true, reqId });
});

