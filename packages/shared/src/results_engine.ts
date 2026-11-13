import { z } from 'zod';
import { calculateGradeAndPoints } from './exams.ts';

export const SpecialCodeEnum = z.enum(['AB', 'ML', 'EX', 'NA', 'WH']);
export type SpecialCode = z.infer<typeof SpecialCodeEnum>;

export interface SubjectComponentInput {
  subjectId: string;
  subjectName: string;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  internalMarks?: number | null;
  maxMarks: number;
  passMarks: number;
  isElective?: boolean;
  specialCode?: SpecialCode | null;
}

export interface StudentResultCalculationInput {
  studentId: string;
  studentName: string;
  rollNo?: string | null;
  classId: string;
  sectionId: string;
  subjects: SubjectComponentInput[];
  attendancePercentage?: number;
  unpaidFeePaise?: number;
}

export interface ResultEngineConfig {
  academicYearId?: string;
  termWeights?: Record<string, number>; // e.g. { "term_1": 20, "term_2": 30, "term_3": 50 }
  graceMarksMax: number; // e.g. 5 marks max
  graceSubjectsMax: number; // e.g. in at most 2 subjects
  compartmentSubjectsMax: number; // e.g. fail in <= 2 subjects -> compartment; > 2 -> fail
  bestOfN?: number; // e.g. best 5 of 6
  minAttendancePct: number; // e.g. 75.0%
  feeHoldEnabled: boolean;
  feeHoldThresholdPaise: number;
  rankPolicy?: 'standard' | 'dense'; // standard: 1, 2, 2, 4; dense: 1, 2, 2, 3
}

export interface EvaluatedSubjectResult {
  subjectId: string;
  subjectName: string;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  internalMarks?: number | null;
  totalObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  gradePoint: number;
  isPassed: boolean;
  graceMarks: number;
  specialCode?: SpecialCode | null;
  remarks?: string;
}

export interface EvaluatedStudentResult {
  studentId: string;
  studentName: string;
  rollNo?: string | null;
  classId: string;
  sectionId: string;
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  cgpa: number;
  grade: string;
  division: 'Distinction' | 'First' | 'Second' | 'Third' | 'Fail';
  resultStatus: 'pass' | 'fail' | 'compartment' | 'promoted_grace' | 'withheld' | 'absent';
  compartmentSubjects: string[];
  graceMarksAwarded: number;
  attendancePercentage: number;
  feeHold: boolean;
  feeDueAmountPaise: number;
  subjects: EvaluatedSubjectResult[];
  rankInClass?: number;
  rankInSection?: number;
}

/**
 * Determine division from percentage
 */
export function determineDivision(percentage: number, isPassed: boolean): 'Distinction' | 'First' | 'Second' | 'Third' | 'Fail' {
  if (!isPassed) return 'Fail';
  if (percentage >= 75) return 'Distinction';
  if (percentage >= 60) return 'First';
  if (percentage >= 50) return 'Second';
  if (percentage >= 33) return 'Third';
  return 'Fail';
}

/**
 * Calculate single student's subject marks, grace marks, best-of-N, status, fee hold
 */
export function calculateStudentResult(
  student: StudentResultCalculationInput,
  config: ResultEngineConfig,
): EvaluatedStudentResult {
  let remainingGrace = Math.max(0, config.graceMarksMax);
  let graceSubjectsUsed = 0;
  let totalGraceAwarded = 0;

  const evaluatedSubjects: EvaluatedSubjectResult[] = [];
  const failingSubjects: { index: number; deficit: number }[] = [];

  // Pass 1: compute initial totals per subject
  student.subjects.forEach((sub, idx) => {
    let obtained = 0;
    const isSpecial = Boolean(sub.specialCode);
    const isAbsent = sub.specialCode === 'AB';
    const isExempt = sub.specialCode === 'EX';

    if (!isSpecial) {
      if (typeof sub.theoryMarks === 'number') obtained += sub.theoryMarks;
      if (typeof sub.practicalMarks === 'number') obtained += sub.practicalMarks;
      if (typeof sub.internalMarks === 'number') obtained += sub.internalMarks;
    }

    const { grade, gradePoint, percentage } = calculateGradeAndPoints(
      isSpecial ? (isAbsent ? 0 : null) : obtained,
      sub.maxMarks,
      isAbsent,
      isExempt,
    );

    const isPassed = !isSpecial && obtained >= sub.passMarks;

    if (!isPassed && !isExempt && !isAbsent) {
      const deficit = sub.passMarks - obtained;
      failingSubjects.push({ index: idx, deficit });
    }

    evaluatedSubjects.push({
      subjectId: sub.subjectId,
      subjectName: sub.subjectName,
      theoryMarks: sub.theoryMarks,
      practicalMarks: sub.practicalMarks,
      internalMarks: sub.internalMarks,
      totalObtained: isSpecial && isAbsent ? 0 : obtained,
      maxMarks: sub.maxMarks,
      percentage,
      grade,
      gradePoint,
      isPassed,
      graceMarks: 0,
      specialCode: sub.specialCode,
    });
  });

  // Pass 2: Apply grace marks if eligible (smallest deficits first)
  failingSubjects.sort((a, b) => a.deficit - b.deficit);

  for (const fail of failingSubjects) {
    if (graceSubjectsUsed >= config.graceSubjectsMax) break;
    if (fail.deficit <= remainingGrace && fail.deficit > 0) {
      const sub = evaluatedSubjects[fail.index];
      if (sub) {
        sub.totalObtained += fail.deficit;
        sub.graceMarks = fail.deficit;
        sub.isPassed = true;
        sub.remarks = `Passed with ${fail.deficit} grace marks`;

        const recalculated = calculateGradeAndPoints(sub.totalObtained, sub.maxMarks);
        sub.grade = recalculated.grade;
        sub.gradePoint = recalculated.gradePoint;
        sub.percentage = recalculated.percentage;

        remainingGrace -= fail.deficit;
        totalGraceAwarded += fail.deficit;
        graceSubjectsUsed++;
      }
    }
  }

  // Pass 3: Aggregate totals across scored subjects (apply Best of N if configured)
  let subjectsToScore = [...evaluatedSubjects];
  if (config.bestOfN && config.bestOfN < subjectsToScore.length) {
    // Sort descending by percentage
    subjectsToScore.sort((a, b) => b.percentage - a.percentage);
    subjectsToScore = subjectsToScore.slice(0, config.bestOfN);
  }

  let totalObtained = 0;
  let totalMax = 0;
  let gradePointsSum = 0;

  for (const s of subjectsToScore) {
    if (s.specialCode !== 'EX') {
      totalObtained += s.totalObtained;
      totalMax += s.maxMarks;
      gradePointsSum += s.gradePoint;
    }
  }

  const overallPercentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  const rawCgpa = subjectsToScore.length > 0 ? gradePointsSum / subjectsToScore.length : 0;
  const cgpa = Math.round(rawCgpa * 10) / 10;
  const overallGrade = calculateGradeAndPoints(totalObtained, totalMax).grade;

  // Compartment and Fail status determination
  const failedList = evaluatedSubjects.filter((s) => !s.isPassed && s.specialCode !== 'EX');
  const compartmentSubjectNames = failedList.map((s) => s.subjectName);

  let resultStatus: 'pass' | 'fail' | 'compartment' | 'promoted_grace' | 'withheld' | 'absent' = 'pass';

  const allAbsent = evaluatedSubjects.every((s) => s.specialCode === 'AB');
  const hasWithheld = evaluatedSubjects.some((s) => s.specialCode === 'WH');

  if (allAbsent) {
    resultStatus = 'absent';
  } else if (hasWithheld) {
    resultStatus = 'withheld';
  } else if (failedList.length === 0) {
    resultStatus = totalGraceAwarded > 0 ? 'promoted_grace' : 'pass';
  } else if (failedList.length <= config.compartmentSubjectsMax) {
    resultStatus = 'compartment';
  } else {
    resultStatus = 'fail';
  }

  // Attendance check
  const attPct = student.attendancePercentage ?? 100.0;
  if (attPct < config.minAttendancePct && resultStatus === 'pass') {
    resultStatus = 'withheld';
  }

  // Fee clearance hold check
  const feeDue = student.unpaidFeePaise ?? 0;
  const feeHold = config.feeHoldEnabled && feeDue > config.feeHoldThresholdPaise;

  const isOverallPassed = resultStatus === 'pass' || resultStatus === 'promoted_grace';
  const division = determineDivision(overallPercentage, isOverallPassed);

  return {
    studentId: student.studentId,
    studentName: student.studentName,
    rollNo: student.rollNo,
    classId: student.classId,
    sectionId: student.sectionId,
    totalMaxMarks: totalMax,
    totalObtainedMarks: totalObtained,
    percentage: overallPercentage,
    cgpa,
    grade: overallGrade,
    division,
    resultStatus,
    compartmentSubjects: compartmentSubjectNames,
    graceMarksAwarded: totalGraceAwarded,
    attendancePercentage: attPct,
    feeHold,
    feeDueAmountPaise: feeDue,
    subjects: evaluatedSubjects,
  };
}

/**
 * Assign Class Ranks and Section Ranks to a batch of student results
 * Respects tie policy: 'standard' (1, 2, 2, 4) or 'dense' (1, 2, 2, 3)
 */
export function assignRanks(
  results: EvaluatedStudentResult[],
  policy: 'standard' | 'dense' = 'standard',
): EvaluatedStudentResult[] {
  // Sort descending by percentage, then by totalObtainedMarks
  const sorted = [...results].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return b.totalObtainedMarks - a.totalObtainedMarks;
  });

  // 1. Class Ranks
  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i]!;
    if (i > 0) {
      const prev = sorted[i - 1]!;
      if (item.percentage < prev.percentage) {
        currentRank = policy === 'dense' ? (prev.rankInClass ?? 1) + 1 : i + 1;
      } else {
        currentRank = prev.rankInClass ?? currentRank;
      }
    }
    item.rankInClass = currentRank;
  }

  // 2. Section Ranks (group by sectionId)
  const sectionsMap = new Map<string, EvaluatedStudentResult[]>();
  for (const item of sorted) {
    const list = sectionsMap.get(item.sectionId) ?? [];
    list.push(item);
    sectionsMap.set(item.sectionId, list);
  }

  for (const [, secList] of sectionsMap) {
    let secRank = 1;
    for (let i = 0; i < secList.length; i++) {
      const item = secList[i]!;
      if (i > 0) {
        const prev = secList[i - 1]!;
        if (item.percentage < prev.percentage) {
          secRank = policy === 'dense' ? (prev.rankInSection ?? 1) + 1 : i + 1;
        } else {
          secRank = prev.rankInSection ?? secRank;
        }
      }
      item.rankInSection = secRank;
    }
  }

  return sorted;
}

/**
 * Identify Class Toppers (Top N) and Subject-wise Toppers
 */
export function computeToppers(results: EvaluatedStudentResult[], topN: number = 3): {
  classToppers: { rank: number; studentId: string; studentName: string; rollNo?: string | null; percentage: number }[];
  subjectToppers: Record<string, { studentId: string; studentName: string; marks: number; maxMarks: number }>;
} {
  const classToppers = results
    .filter((r) => r.resultStatus === 'pass' || r.resultStatus === 'promoted_grace')
    .slice(0, topN)
    .map((r, i) => ({
      rank: r.rankInClass ?? i + 1,
      studentId: r.studentId,
      studentName: r.studentName,
      rollNo: r.rollNo,
      percentage: r.percentage,
    }));

  const subjectToppers: Record<string, { studentId: string; studentName: string; marks: number; maxMarks: number }> = {};

  for (const student of results) {
    for (const sub of student.subjects) {
      const current = subjectToppers[sub.subjectName];
      if (!current || sub.totalObtained > current.marks) {
        subjectToppers[sub.subjectName] = {
          studentId: student.studentId,
          studentName: student.studentName,
          marks: sub.totalObtained,
          maxMarks: sub.maxMarks,
        };
      }
    }
  }

  return { classToppers, subjectToppers };
}

