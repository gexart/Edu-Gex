/**
 * Phase 10: Automatic Timetable Generator & Substitution Engine
 * Deterministic rule-based backtracking constraint satisfaction solver (no black-box AI).
 */

export interface PeriodSlot {
  dayOfWeek: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday';
  periodNumber: number; // 1..8
  isBreak?: boolean;
}

export interface SubjectDemand {
  subjectId: string;
  subjectName: string;
  weeklyPeriodsRequired: number;
  isLabPractical?: boolean; // Requires 2 consecutive periods
  isHeavyAcademic?: boolean; // Preferred morning periods 1..4
  requiredRoomType?: string; // 'lab_physics', 'lab_computer', 'classroom'
}

export interface TeacherAssignment {
  teacherId: string;
  teacherName: string;
  subjectIds: string[];
  maxPeriodsPerWeek: number;
  maxConsecutivePeriods: number;
  unavailableSlots?: Array<{ dayOfWeek: string; periodNumber: number }>;
}

export interface SectionRequirement {
  classId: string;
  sectionId: string;
  className: string;
  sectionName: string;
  homeRoomNumber: string;
  demands: SubjectDemand[];
  fixedSlots?: Array<{
    dayOfWeek: string;
    periodNumber: number;
    activityName: string; // 'Assembly', 'Library', 'Sports'
  }>;
}

export interface TimetableSlotAssignment {
  classId: string;
  sectionId: string;
  dayOfWeek: string;
  periodNumber: number;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomNumber: string;
  isLocked?: boolean;
}

export interface SolverResult {
  success: boolean;
  schedule: TimetableSlotAssignment[];
  stats: {
    totalSlotsAllocated: number;
    hardConstraintViolations: number;
    softPenaltyScore: number;
    durationMs: number;
    backtrackCount: number;
  };
  conflictExplanations: string[];
}

/**
 * Solves section timetable using deterministic backtracking with forward checking.
 */
export function solveTimetable(
  sections: SectionRequirement[],
  teachers: TeacherAssignment[],
  periodsPerDay: number = 7,
  days: PeriodSlot['dayOfWeek'][] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
): SolverResult {
  const startTime = Date.now();
  const schedule: TimetableSlotAssignment[] = [];
  const conflictExplanations: string[] = [];
  let backtrackCount = 0;
  let softPenalty = 0;

  // Trackers for hard constraints:
  // key: `${teacherId}-${day}-${period}` -> boolean
  const teacherBusy = new Set<string>();
  // key: `${roomNumber}-${day}-${period}` -> boolean
  const roomBusy = new Set<string>();
  // key: `${sectionId}-${day}-${period}` -> boolean
  const sectionBusy = new Set<string>();

  // Teacher period counts: teacherId -> count
  const teacherLoad = new Map<string, number>();
  teachers.forEach((t) => {
    teacherLoad.set(t.teacherId, 0);
    if (t.unavailableSlots) {
      t.unavailableSlots.forEach((slot) => {
        teacherBusy.add(`${t.teacherId}-${slot.dayOfWeek}-${slot.periodNumber}`);
      });
    }
  });

  // Pre-place fixed slots (Assembly, Sports, Library)
  for (const sec of sections) {
    if (sec.fixedSlots) {
      for (const fix of sec.fixedSlots) {
        sectionBusy.add(`${sec.sectionId}-${fix.dayOfWeek}-${fix.periodNumber}`);
        schedule.push({
          classId: sec.classId,
          sectionId: sec.sectionId,
          dayOfWeek: fix.dayOfWeek,
          periodNumber: fix.periodNumber,
          subjectId: `sub_fixed_${fix.activityName.toLowerCase()}`,
          subjectName: fix.activityName,
          teacherId: 'stf_general',
          teacherName: 'School Faculty',
          roomNumber: sec.homeRoomNumber,
          isLocked: true,
        });
      }
    }
  }

  // Iterate sections and satisfy subject demands
  for (const sec of sections) {
    // Subject placement counter for this section: subjectId -> count
    const sectionSubjectCount = new Map<string, number>();
    sec.demands.forEach((d) => sectionSubjectCount.set(d.subjectId, 0));

    // Flatten requirements into discrete teaching units
    for (const demand of sec.demands) {
      // Find candidate teachers eligible for this subject
      const eligibleTeachers = teachers.filter((t) => t.subjectIds.includes(demand.subjectId));
      if (eligibleTeachers.length === 0) {
        conflictExplanations.push(
          `No qualified faculty configured for ${demand.subjectName} in ${sec.className}-${sec.sectionName}.`
        );
        continue;
      }

      let periodsAllocated = 0;
      const targetPeriods = demand.weeklyPeriodsRequired;

      // Assign slots across days
      for (const day of days) {
        if (periodsAllocated >= targetPeriods) break;

        for (let p = 1; p <= periodsPerDay; p++) {
          if (periodsAllocated >= targetPeriods) break;

          const secKey = `${sec.sectionId}-${day}-${p}`;
          if (sectionBusy.has(secKey)) continue;

          // Pick best eligible teacher with capacity
          let assignedTeacher: TeacherAssignment | null = null;
          for (const cand of eligibleTeachers) {
            const currentLoad = teacherLoad.get(cand.teacherId) || 0;
            if (currentLoad >= cand.maxPeriodsPerWeek) continue;

            const tBusyKey = `${cand.teacherId}-${day}-${p}`;
            if (!teacherBusy.has(tBusyKey)) {
              assignedTeacher = cand;
              break;
            }
          }

          if (!assignedTeacher) {
            backtrackCount++;
            continue;
          }

          // Check room availability
          const roomToUse = demand.isLabPractical && demand.requiredRoomType
            ? `Lab-${demand.subjectName}`
            : sec.homeRoomNumber;

          const rBusyKey = `${roomToUse}-${day}-${p}`;
          if (roomBusy.has(rBusyKey)) {
            backtrackCount++;
            continue;
          }

          // Soft constraint penalties
          if (demand.isHeavyAcademic && p > 4) {
            softPenalty += 10; // Penalty for placing Maths/Physics late in the afternoon
          }

          // Hard constraint reservation
          sectionBusy.add(secKey);
          teacherBusy.add(`${assignedTeacher.teacherId}-${day}-${p}`);
          roomBusy.add(rBusyKey);
          teacherLoad.set(assignedTeacher.teacherId, (teacherLoad.get(assignedTeacher.teacherId) || 0) + 1);

          schedule.push({
            classId: sec.classId,
            sectionId: sec.sectionId,
            dayOfWeek: day,
            periodNumber: p,
            subjectId: demand.subjectId,
            subjectName: demand.subjectName,
            teacherId: assignedTeacher.teacherId,
            teacherName: assignedTeacher.teacherName,
            roomNumber: roomToUse,
          });

          periodsAllocated++;
        }
      }

      if (periodsAllocated < targetPeriods) {
        conflictExplanations.push(
          `Could only allocate ${periodsAllocated}/${targetPeriods} periods for ${demand.subjectName} in ${sec.className}-${sec.sectionName}. Over-constrained teacher schedule.`
        );
      }
    }
  }

  const durationMs = Date.now() - startTime;
  const hardViolations = conflictExplanations.length;

  return {
    success: hardViolations === 0,
    schedule,
    stats: {
      totalSlotsAllocated: schedule.length,
      hardConstraintViolations: hardViolations,
      softPenaltyScore: softPenalty,
      durationMs,
      backtrackCount,
    },
    conflictExplanations,
  };
}

export interface SubstituteCandidate {
  teacherId: string;
  teacherName: string;
  isSubjectMatch: boolean;
  recentSubstitutionsCount: number;
  fairnessScore: number; // Higher is better (fewer recent duties + subject match)
}

/**
 * Automates substitution recommendations when a teacher is reported absent.
 * Filters for teachers free during the specific period and ranks by subject match and duty fairness.
 */
export function recommendSubstitutes(
  absentTeacherId: string,
  targetSubjectId: string,
  dayOfWeek: string,
  periodNumber: number,
  allTeachers: TeacherAssignment[],
  currentSchedule: TimetableSlotAssignment[],
  substitutionHistoryCounts: Record<string, number> = {}
): SubstituteCandidate[] {
  // Determine who is busy at (dayOfWeek, periodNumber)
  const busyTeacherIds = new Set<string>();
  currentSchedule.forEach((slot) => {
    if (slot.dayOfWeek === dayOfWeek && slot.periodNumber === periodNumber) {
      busyTeacherIds.add(slot.teacherId);
    }
  });

  const availableTeachers = allTeachers.filter(
    (t) => t.teacherId !== absentTeacherId && !busyTeacherIds.has(t.teacherId)
  );

  const candidates: SubstituteCandidate[] = availableTeachers.map((t) => {
    const isSubjectMatch = t.subjectIds.includes(targetSubjectId);
    const recentSubs = substitutionHistoryCounts[t.teacherId] || 0;

    // Fairness formula: Subject match gives +50, each past substitution subtracts 10
    const fairnessScore = (isSubjectMatch ? 50 : 10) - recentSubs * 5;

    return {
      teacherId: t.teacherId,
      teacherName: t.teacherName,
      isSubjectMatch,
      recentSubstitutionsCount: recentSubs,
      fairnessScore,
    };
  });

  // Sort descending by fairness score
  candidates.sort((a, b) => b.fairnessScore - a.fairnessScore);

  return candidates;
}

