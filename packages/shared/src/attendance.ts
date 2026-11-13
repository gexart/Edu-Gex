import { z } from 'zod';

export const StudentAttendanceStatusEnum = z.enum([
  'present',
  'absent',
  'late',
  'half_day',
  'leave',
]);
export type StudentAttendanceStatus = z.infer<typeof StudentAttendanceStatusEnum>;

export const StudentAttendanceMarkItemSchema = z.object({
  studentId: z.string().min(1),
  status: StudentAttendanceStatusEnum,
  remarks: z.string().optional(),
});
export type StudentAttendanceMarkItem = z.infer<typeof StudentAttendanceMarkItemSchema>;

export const DailyAttendanceBatchSchema = z.object({
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  periodNumber: z.number().int().min(1).max(12).optional(),
  records: z.array(StudentAttendanceMarkItemSchema),
});
export type DailyAttendanceBatch = z.infer<typeof DailyAttendanceBatchSchema>;

export const StaffAttendanceStatusEnum = z.enum([
  'present',
  'absent',
  'late',
  'half_day',
  'on_leave',
]);
export type StaffAttendanceStatus = z.infer<typeof StaffAttendanceStatusEnum>;

export const StaffAttendanceMarkSchema = z.object({
  staffId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  status: StaffAttendanceStatusEnum,
  checkInTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  remarks: z.string().optional(),
});
export type StaffAttendanceMark = z.infer<typeof StaffAttendanceMarkSchema>;

export const LeaveTypeEnum = z.enum(['casual', 'medical', 'earned', 'sick', 'family', 'duty', 'other']);
export type LeaveType = z.infer<typeof LeaveTypeEnum>;

export const LeaveApplicationApplySchema = z.object({
  applicantType: z.enum(['staff', 'student']),
  applicantId: z.string().min(1),
  studentId: z.string().optional(),
  leaveType: LeaveTypeEnum,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
});
export type LeaveApplicationApply = z.infer<typeof LeaveApplicationApplySchema>;

export const LeaveApplicationReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reviewRemarks: z.string().optional(),
});
export type LeaveApplicationReview = z.infer<typeof LeaveApplicationReviewSchema>;

/**
 * Calculates student attendance percentage:
 * (Present + Late*1.0 + Half_day*0.5) / Total Working Days * 100
 */
export function calculateAttendancePercentage(
  records: { status: string }[],
): {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  percentage: number;
  isDefaulter: boolean;
} {
  const totalDays = records.length;
  if (totalDays === 0) {
    return { totalDays: 0, presentDays: 0, absentDays: 0, percentage: 100, isDefaulter: false };
  }

  let effectivePresent = 0;
  let absentCount = 0;

  for (const r of records) {
    const s = r.status.toLowerCase();
    if (s === 'present') {
      effectivePresent += 1.0;
    } else if (s === 'late') {
      effectivePresent += 1.0;
    } else if (s === 'half_day') {
      effectivePresent += 0.5;
    } else if (s === 'leave') {
      // Approved leave counts as excused; for standard CBSE register it counts as non-penalty or excused
      effectivePresent += 1.0;
    } else {
      absentCount += 1;
    }
  }

  const rawPct = (effectivePresent / totalDays) * 100;
  const percentage = Math.round(rawPct * 10) / 10;
  return {
    totalDays,
    presentDays: Math.round(effectivePresent * 10) / 10,
    absentDays: absentCount,
    percentage,
    isDefaulter: percentage < 75.0, // CBSE mandate: 75% minimum
  };
}

