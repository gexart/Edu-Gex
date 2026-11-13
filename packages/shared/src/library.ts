import { z } from 'zod';

export const LibraryBookCreateSchema = z.object({
  isbn: z.string().optional(),
  title: z.string().min(2),
  author: z.string().min(2),
  publisher: z.string().optional(),
  category: z.string().default('General'),
  totalCopies: z.number().int().min(1).default(1),
  shelfLocation: z.string().optional(),
  callNumber: z.string().optional(),
});
export type LibraryBookCreate = z.infer<typeof LibraryBookCreateSchema>;

export const BookIssueSchema = z.object({
  bookId: z.string().min(1),
  borrowerType: z.enum(['student', 'staff']),
  borrowerId: z.string().min(1),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type BookIssueInput = z.infer<typeof BookIssueSchema>;

export const BookReturnSchema = z.object({
  fineStatus: z.enum(['paid', 'waived', 'pending']).default('paid'),
  fineAmount: z.number().min(0).default(0),
});
export type BookReturnInput = z.infer<typeof BookReturnSchema>;

/**
 * Calculates library overdue fines.
 * Standard rule: Rs. 2.00 per day after due date.
 */
export function calculateOverdueFine(
  dueDateStr: string,
  returnDateStr: string = new Date().toISOString().split('T')[0]!,
  dailyFineRate: number = 2.0,
): { daysOverdue: number; fineAmount: number } {
  const due = new Date(dueDateStr).getTime();
  const returned = new Date(returnDateStr).getTime();

  if (isNaN(due) || isNaN(returned) || returned <= due) {
    return { daysOverdue: 0, fineAmount: 0 };
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysOverdue = Math.ceil((returned - due) / msPerDay);
  const fineAmount = Math.max(0, daysOverdue * dailyFineRate);

  return { daysOverdue, fineAmount };
}

