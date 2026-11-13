import { z } from 'zod';

export const DayOfWeekEnum = z.enum([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]);
export type DayOfWeek = z.infer<typeof DayOfWeekEnum>;

export const PeriodSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  periodNumber: z.number().int().min(0).max(12),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  isBreak: z.boolean().default(false),
});
export type PeriodInput = z.infer<typeof PeriodSchema>;

export const TimetableEntrySchema = z.object({
  id: z.string().optional(),
  academicYearId: z.string().min(1),
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  dayOfWeek: DayOfWeekEnum,
  periodId: z.string().min(1),
  subjectId: z.string().min(1),
  teacherId: z.string().min(1),
  roomNumber: z.string().optional(),
});
export type TimetableEntryInput = z.infer<typeof TimetableEntrySchema>;

export interface TimetableClashResult {
  hasClash: boolean;
  type?: 'teacher' | 'room' | 'both';
  message?: string;
  conflictingEntryId?: string;
}

/**
 * Validates whether a proposed timetable entry clashes with existing entries:
 * 1. Teacher cannot be assigned to two classes on the same day & period.
 * 2. Room cannot be occupied by two classes on the same day & period.
 */
export function checkTimetableClash(
  existingEntries: {
    id: string;
    dayOfWeek: string;
    periodId: string;
    teacherId: string;
    roomNumber?: string | null;
    classId: string;
    sectionId: string;
  }[],
  candidate: {
    id?: string;
    dayOfWeek: string;
    periodId: string;
    teacherId: string;
    roomNumber?: string | null;
    classId: string;
    sectionId: string;
  },
): TimetableClashResult {
  for (const entry of existingEntries) {
    // Skip if checking against itself (during edit)
    if (candidate.id && entry.id === candidate.id) {
      continue;
    }

    if (
      entry.dayOfWeek.toLowerCase() === candidate.dayOfWeek.toLowerCase() &&
      entry.periodId === candidate.periodId
    ) {
      // Check teacher conflict
      const teacherClash = entry.teacherId === candidate.teacherId;
      // Check room conflict
      const roomClash =
        Boolean(candidate.roomNumber) &&
        Boolean(entry.roomNumber) &&
        candidate.roomNumber?.trim().toLowerCase() === entry.roomNumber?.trim().toLowerCase();

      if (teacherClash && roomClash) {
        return {
          hasClash: true,
          type: 'both',
          message: `Double conflict: Teacher and Room ${candidate.roomNumber} are already assigned at this time.`,
          conflictingEntryId: entry.id,
        };
      }
      if (teacherClash) {
        return {
          hasClash: true,
          type: 'teacher',
          message: `Teacher clash: The assigned faculty already has a class during this period.`,
          conflictingEntryId: entry.id,
        };
      }
      if (roomClash) {
        return {
          hasClash: true,
          type: 'room',
          message: `Room clash: Room ${candidate.roomNumber} is already occupied during this period.`,
          conflictingEntryId: entry.id,
        };
      }
    }
  }

  return { hasClash: false };
}

