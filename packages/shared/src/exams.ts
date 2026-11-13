import { z } from 'zod';

export const ExamTypeEnum = z.enum([
  'unit_test',
  'mid_term',
  'final',
  'practical',
  'internal',
]);
export type ExamType = z.infer<typeof ExamTypeEnum>;

export const ExamCreateSchema = z.object({
  academicYearId: z.string().min(1),
  termId: z.string().min(1),
  name: z.string().min(2),
  type: ExamTypeEnum,
  weightage: z.number().min(1).max(100).default(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type ExamCreateInput = z.infer<typeof ExamCreateSchema>;

export const ExamScheduleCreateSchema = z.object({
  examId: z.string().min(1),
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  maxMarks: z.number().min(1).default(100),
  passMarks: z.number().min(0).default(33),
  roomNumber: z.string().optional(),
});
export type ExamScheduleCreateInput = z.infer<typeof ExamScheduleCreateSchema>;

export const MarkEntryItemSchema = z.object({
  studentId: z.string().min(1),
  marksObtained: z.number().nullable().optional(),
  isAbsent: z.boolean().default(false),
  isExempt: z.boolean().default(false),
  remarks: z.string().optional(),
});
export type MarkEntryItem = z.infer<typeof MarkEntryItemSchema>;

export const ExamMarksBatchSchema = z.object({
  examScheduleId: z.string().min(1),
  marks: z.array(MarkEntryItemSchema),
  lockImmediately: z.boolean().default(false),
});
export type ExamMarksBatch = z.infer<typeof ExamMarksBatchSchema>;

export const CoScholasticEntrySchema = z.object({
  studentId: z.string().min(1),
  activityName: z.string().min(1),
  grade: z.enum(['A', 'B', 'C', 'D', 'E']),
  remarks: z.string().optional(),
});
export type CoScholasticEntry = z.infer<typeof CoScholasticEntrySchema>;

/**
 * CBSE 9-Point Grading Scale & Grade Point calculation:
 * 91 - 100: A1 (10.0)
 * 81 - 90:  A2 (9.0)
 * 71 - 80:  B1 (8.0)
 * 61 - 70:  B2 (7.0)
 * 51 - 60:  C1 (6.0)
 * 41 - 50:  C2 (5.0)
 * 33 - 40:  D  (4.0)
 * 21 - 32:  E1 (0.0 - Compartment)
 *  0 - 20:  E2 (0.0 - Essential Repeat)
 */
export function calculateGradeAndPoints(
  marksObtained: number | null | undefined,
  maxMarks: number = 100,
  isAbsent: boolean = false,
  isExempt: boolean = false,
): { grade: string; gradePoint: number; percentage: number } {
  if (isAbsent) {
    return { grade: 'AB', gradePoint: 0.0, percentage: 0 };
  }
  if (isExempt) {
    return { grade: 'EX', gradePoint: 0.0, percentage: 0 };
  }
  if (marksObtained === null || marksObtained === undefined || isNaN(marksObtained)) {
    return { grade: '-', gradePoint: 0.0, percentage: 0 };
  }

  const normalized = Math.max(0, Math.min(100, (marksObtained / maxMarks) * 100));
  const rounded = Math.round(normalized * 10) / 10;

  if (rounded >= 91) return { grade: 'A1', gradePoint: 10.0, percentage: rounded };
  if (rounded >= 81) return { grade: 'A2', gradePoint: 9.0, percentage: rounded };
  if (rounded >= 71) return { grade: 'B1', gradePoint: 8.0, percentage: rounded };
  if (rounded >= 61) return { grade: 'B2', gradePoint: 7.0, percentage: rounded };
  if (rounded >= 51) return { grade: 'C1', gradePoint: 6.0, percentage: rounded };
  if (rounded >= 41) return { grade: 'C2', gradePoint: 5.0, percentage: rounded };
  if (rounded >= 33) return { grade: 'D', gradePoint: 4.0, percentage: rounded };
  if (rounded >= 21) return { grade: 'E1', gradePoint: 0.0, percentage: rounded };
  return { grade: 'E2', gradePoint: 0.0, percentage: rounded };
}

export interface SubjectMarksSummary {
  subjectName: string;
  marksObtained: number | null;
  maxMarks: number;
  passMarks: number;
  grade: string;
  gradePoint: number;
  isAbsent?: boolean;
  isElective?: boolean;
}

/**
 * Calculates student's Cumulative Grade Point Average (CGPA) and Overall Result:
 * Supports Best-of-N logic (e.g. best 5 out of 6 subjects for CBSE Class 10/12).
 */
export function calculateStudentOverallResult(
  subjects: SubjectMarksSummary[],
  bestOfN?: number,
): {
  totalMarksObtained: number;
  totalMaxMarks: number;
  overallPercentage: number;
  cgpa: number;
  resultStatus: 'passed' | 'compartment' | 'essential_repeat' | 'withheld';
  failedSubjectsCount: number;
} {
  if (!subjects.length) {
    return {
      totalMarksObtained: 0,
      totalMaxMarks: 0,
      overallPercentage: 0,
      cgpa: 0,
      resultStatus: 'withheld',
      failedSubjectsCount: 0,
    };
  }

  // Count failed subjects (below passMarks or absent)
  let failedSubjectsCount = 0;
  for (const sub of subjects) {
    const marks = sub.marksObtained ?? 0;
    if (sub.isAbsent || marks < sub.passMarks) {
      failedSubjectsCount++;
    }
  }

  // Handle Best of N sorting if requested
  const subjectsToScore = [...subjects];
  if (bestOfN && bestOfN < subjectsToScore.length) {
    subjectsToScore.sort((a, b) => {
      const aPct = (a.marksObtained ?? 0) / (a.maxMarks || 100);
      const bPct = (b.marksObtained ?? 0) / (b.maxMarks || 100);
      return bPct - aPct;
    });
    subjectsToScore.splice(bestOfN);
  }

  let sumMarks = 0;
  let sumMaxMarks = 0;
  let sumGradePoints = 0;

  for (const s of subjectsToScore) {
    const marks = s.marksObtained ?? 0;
    sumMarks += marks;
    sumMaxMarks += s.maxMarks;
    sumGradePoints += s.gradePoint;
  }

  const overallPercentage =
    sumMaxMarks > 0 ? Math.round((sumMarks / sumMaxMarks) * 1000) / 10 : 0;
  const rawCgpa = subjectsToScore.length > 0 ? sumGradePoints / subjectsToScore.length : 0;
  const cgpa = Math.round(rawCgpa * 10) / 10;

  // CBSE Result Logic:
  // 0 failed subjects -> passed
  // 1 failed subject -> compartment (eligible for re-test)
  // 2+ failed subjects -> essential_repeat
  let resultStatus: 'passed' | 'compartment' | 'essential_repeat' = 'passed';
  if (failedSubjectsCount === 1) {
    resultStatus = 'compartment';
  } else if (failedSubjectsCount >= 2) {
    resultStatus = 'essential_repeat';
  }

  return {
    totalMarksObtained: sumMarks,
    totalMaxMarks: sumMaxMarks,
    overallPercentage,
    cgpa,
    resultStatus,
    failedSubjectsCount,
  };
}

/**
 * Generates an automated exam seating plan distributing students across rooms
 */
export function generateSeatingPlan(
  students: { id: string; rollNo?: string | null; name: string }[],
  rooms: { roomNumber: string; capacity: number }[],
): {
  studentId: string;
  roomNumber: string;
  deskNumber: string;
  seatLabel: string;
}[] {
  const plan: {
    studentId: string;
    roomNumber: string;
    deskNumber: string;
    seatLabel: string;
  }[] = [];

  let currentRoomIdx = 0;
  let currentDeskInRoom = 1;

  for (const s of students) {
    while (
      currentRoomIdx < rooms.length &&
      currentDeskInRoom > (rooms[currentRoomIdx]?.capacity ?? 40)
    ) {
      currentRoomIdx++;
      currentDeskInRoom = 1;
    }

    if (currentRoomIdx >= rooms.length) {
      // Wrap around or overflow to last room if needed
      currentRoomIdx = rooms.length - 1;
    }

    const room = rooms[currentRoomIdx] || { roomNumber: 'Hall A', capacity: 40 };
    const deskNumber = `D-${String(currentDeskInRoom).padStart(2, '0')}`;
    const seatLabel = `${room.roomNumber}/${deskNumber}`;

    plan.push({
      studentId: s.id,
      roomNumber: room.roomNumber,
      deskNumber,
      seatLabel,
    });

    currentDeskInRoom++;
  }

  return plan;
}
