import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  LibraryBookCreateSchema,
  BookIssueSchema,
  BookReturnSchema,
  calculateOverdueFine,
} from '@edugex/shared';
import {
  libraryBooks,
  bookIssues,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const libraryRouter = new Hono<AppEnv>();

libraryRouter.use('*', requireAuth());

/**
 * GET /api/library/books
 */
libraryRouter.get('/books', requirePermission('library', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const q = c.req.query('q')?.toLowerCase();
  const db = drizzle(c.env.DB);

  const query = db.select().from(libraryBooks).where(eq(libraryBooks.schoolId, schoolId));
  const books = await query;

  if (q) {
    return c.json(
      books.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.isbn && b.isbn.toLowerCase().includes(q))
      )
    );
  }

  return c.json(books);
});

/**
 * POST /api/library/books
 */
libraryRouter.post('/books', requirePermission('library', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = LibraryBookCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `bk_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(libraryBooks).values({
    id,
    schoolId,
    isbn: parsed.data.isbn ?? null,
    title: parsed.data.title,
    author: parsed.data.author,
    publisher: parsed.data.publisher ?? null,
    category: parsed.data.category,
    totalCopies: parsed.data.totalCopies,
    availableCopies: parsed.data.totalCopies,
    shelfLocation: parsed.data.shelfLocation ?? null,
    callNumber: parsed.data.callNumber ?? null,
  });

  await logAuditEvent(c, {
    action: 'add_library_book',
    resource: 'library',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/library/issues
 */
libraryRouter.get('/issues', requirePermission('library', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select({
      id: bookIssues.id,
      bookId: bookIssues.bookId,
      borrowerType: bookIssues.borrowerType,
      borrowerId: bookIssues.borrowerId,
      issuedAt: bookIssues.issuedAt,
      dueDate: bookIssues.dueDate,
      returnedAt: bookIssues.returnedAt,
      fineAmount: bookIssues.fineAmount,
      fineStatus: bookIssues.fineStatus,
      bookTitle: libraryBooks.title,
      bookAuthor: libraryBooks.author,
    })
    .from(bookIssues)
    .innerJoin(libraryBooks, eq(bookIssues.bookId, libraryBooks.id))
    .where(eq(bookIssues.schoolId, schoolId))
    .orderBy(desc(bookIssues.issuedAt));

  return c.json(items);
});

/**
 * POST /api/library/issues
 */
libraryRouter.post('/issues', requirePermission('library', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = BookIssueSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const book = await db
    .select()
    .from(libraryBooks)
    .where(and(eq(libraryBooks.schoolId, schoolId), eq(libraryBooks.id, parsed.data.bookId)))
    .get();

  if (!book || book.availableCopies <= 0) {
    return c.json({ error: 'No copies available for issue' }, 400);
  }

  const id = `iss_${Date.now()}_${generateRandomHex(3)}`;
  const now = new Date().toISOString().split('T')[0]!;

  await db.insert(bookIssues).values({
    id,
    schoolId,
    bookId: parsed.data.bookId,
    borrowerType: parsed.data.borrowerType,
    borrowerId: parsed.data.borrowerId,
    issuedAt: now,
    dueDate: parsed.data.dueDate,
    fineAmount: 0.0,
    fineStatus: 'none',
    issuedByStaffId: session.userId,
  });

  await db
    .update(libraryBooks)
    .set({ availableCopies: book.availableCopies - 1 })
    .where(eq(libraryBooks.id, book.id));

  await logAuditEvent(c, {
    action: 'issue_book',
    resource: 'library',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/library/issues/:id/return
 */
libraryRouter.post('/issues/:id/return', requirePermission('library', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const issueId = c.req.param('id');
  const body = await c.req.json();
  const parsed = BookReturnSchema.safeParse(body);

  const db = drizzle(c.env.DB);
  const issue = await db
    .select()
    .from(bookIssues)
    .where(and(eq(bookIssues.schoolId, schoolId), eq(bookIssues.id, issueId)))
    .get();

  if (!issue || issue.returnedAt) {
    return c.json({ error: 'Invalid or already returned issue' }, 400);
  }

  const now = new Date().toISOString().split('T')[0]!;
  const fine = calculateOverdueFine(issue.dueDate, now, 2.0);

  await db
    .update(bookIssues)
    .set({
      returnedAt: now,
      fineAmount: parsed.success ? parsed.data.fineAmount : fine.fineAmount,
      fineStatus: parsed.success ? parsed.data.fineStatus : fine.fineAmount > 0 ? 'pending' : 'none',
    })
    .where(eq(bookIssues.id, issueId));

  const book = await db.select().from(libraryBooks).where(eq(libraryBooks.id, issue.bookId)).get();
  if (book) {
    await db
      .update(libraryBooks)
      .set({ availableCopies: book.availableCopies + 1 })
      .where(eq(libraryBooks.id, book.id));
  }

  await logAuditEvent(c, {
    action: 'return_book',
    resource: 'library',
    resourceId: issueId,
    newValues: { returnedAt: now, fine: fine.fineAmount },
  });

  return c.json({ success: true, overdueDays: fine.daysOverdue, fineAmount: fine.fineAmount });
});
