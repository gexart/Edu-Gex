import { describe, it, expect } from 'vitest';
import {
  calculateGradeAndPoints,
  calculateStudentOverallResult,
  generateSeatingPlan,
  type SubjectMarksSummary,
} from './exams.ts';
import { calculateAttendancePercentage } from './attendance.ts';
import { checkTimetableClash } from './timetable.ts';
import { calculateOverdueFine } from './library.ts';

describe('Phase 2 Grading Engine', () => {
  it('correctly maps marks to CBSE 9-point scale grades and grade points', () => {
    expect(calculateGradeAndPoints(95, 100)).toEqual({
      grade: 'A1',
      gradePoint: 10.0,
      percentage: 95,
    });
    expect(calculateGradeAndPoints(85, 100)).toEqual({
      grade: 'A2',
      gradePoint: 9.0,
      percentage: 85,
    });
    expect(calculateGradeAndPoints(75, 100)).toEqual({
      grade: 'B1',
      gradePoint: 8.0,
      percentage: 75,
    });
    expect(calculateGradeAndPoints(65, 100)).toEqual({
      grade: 'B2',
      gradePoint: 7.0,
      percentage: 65,
    });
    expect(calculateGradeAndPoints(55, 100)).toEqual({
      grade: 'C1',
      gradePoint: 6.0,
      percentage: 55,
    });
    expect(calculateGradeAndPoints(45, 100)).toEqual({
      grade: 'C2',
      gradePoint: 5.0,
      percentage: 45,
    });
    expect(calculateGradeAndPoints(35, 100)).toEqual({
      grade: 'D',
      gradePoint: 4.0,
      percentage: 35,
    });
    expect(calculateGradeAndPoints(25, 100)).toEqual({
      grade: 'E1',
      gradePoint: 0.0,
      percentage: 25,
    });
    expect(calculateGradeAndPoints(15, 100)).toEqual({
      grade: 'E2',
      gradePoint: 0.0,
      percentage: 15,
    });
  });

  it('handles absent and exempt edge cases properly', () => {
    expect(calculateGradeAndPoints(null, 100, true, false)).toEqual({
      grade: 'AB',
      gradePoint: 0.0,
      percentage: 0,
    });
    expect(calculateGradeAndPoints(null, 100, false, true)).toEqual({
      grade: 'EX',
      gradePoint: 0.0,
      percentage: 0,
    });
  });

  it('calculates CGPA and compartmental rules accurately', () => {
    const passedSubjects: SubjectMarksSummary[] = [
      { subjectName: 'English', marksObtained: 88, maxMarks: 100, passMarks: 33, grade: 'A2', gradePoint: 9.0 },
      { subjectName: 'Mathematics', marksObtained: 92, maxMarks: 100, passMarks: 33, grade: 'A1', gradePoint: 10.0 },
      { subjectName: 'Science', marksObtained: 78, maxMarks: 100, passMarks: 33, grade: 'B1', gradePoint: 8.0 },
      { subjectName: 'Social Science', marksObtained: 84, maxMarks: 100, passMarks: 33, grade: 'A2', gradePoint: 9.0 },
      { subjectName: 'Hindi', marksObtained: 80, maxMarks: 100, passMarks: 33, grade: 'B1', gradePoint: 8.0 },
    ];
    const passedResult = calculateStudentOverallResult(passedSubjects);
    expect(passedResult.resultStatus).toBe('passed');
    expect(passedResult.overallPercentage).toBe(84.4);
    expect(passedResult.cgpa).toBe(8.8);
    expect(passedResult.failedSubjectsCount).toBe(0);

    // Compartment test: 1 subject failed
    const compartmentSubjects: SubjectMarksSummary[] = [
      { subjectName: 'English', marksObtained: 70, maxMarks: 100, passMarks: 33, grade: 'B2', gradePoint: 7.0 },
      { subjectName: 'Mathematics', marksObtained: 28, maxMarks: 100, passMarks: 33, grade: 'E1', gradePoint: 0.0 }, // failed
      { subjectName: 'Science', marksObtained: 65, maxMarks: 100, passMarks: 33, grade: 'B2', gradePoint: 7.0 },
      { subjectName: 'Social Science', marksObtained: 60, maxMarks: 100, passMarks: 33, grade: 'C1', gradePoint: 6.0 },
      { subjectName: 'Hindi', marksObtained: 55, maxMarks: 100, passMarks: 33, grade: 'C1', gradePoint: 6.0 },
    ];
    const compartmentResult = calculateStudentOverallResult(compartmentSubjects);
    expect(compartmentResult.resultStatus).toBe('compartment');
    expect(compartmentResult.failedSubjectsCount).toBe(1);

    // Essential Repeat: 2 or more subjects failed
    const repeatSubjects: SubjectMarksSummary[] = [
      { subjectName: 'English', marksObtained: 70, maxMarks: 100, passMarks: 33, grade: 'B2', gradePoint: 7.0 },
      { subjectName: 'Mathematics', marksObtained: 20, maxMarks: 100, passMarks: 33, grade: 'E2', gradePoint: 0.0 },
      { subjectName: 'Science', marksObtained: 25, maxMarks: 100, passMarks: 33, grade: 'E1', gradePoint: 0.0 },
      { subjectName: 'Social Science', marksObtained: 60, maxMarks: 100, passMarks: 33, grade: 'C1', gradePoint: 6.0 },
      { subjectName: 'Hindi', marksObtained: 55, maxMarks: 100, passMarks: 33, grade: 'C1', gradePoint: 6.0 },
    ];
    const repeatResult = calculateStudentOverallResult(repeatSubjects);
    expect(repeatResult.resultStatus).toBe('essential_repeat');
    expect(repeatResult.failedSubjectsCount).toBe(2);
  });

  it('supports best-of-N logic for 6-subject curriculum', () => {
    const sixSubjects: SubjectMarksSummary[] = [
      { subjectName: 'English', marksObtained: 85, maxMarks: 100, passMarks: 33, grade: 'A2', gradePoint: 9.0 },
      { subjectName: 'Maths', marksObtained: 95, maxMarks: 100, passMarks: 33, grade: 'A1', gradePoint: 10.0 },
      { subjectName: 'Science', marksObtained: 90, maxMarks: 100, passMarks: 33, grade: 'A2', gradePoint: 9.0 },
      { subjectName: 'Social Science', marksObtained: 70, maxMarks: 100, passMarks: 33, grade: 'B2', gradePoint: 7.0 },
      { subjectName: 'Hindi', marksObtained: 80, maxMarks: 100, passMarks: 33, grade: 'B1', gradePoint: 8.0 },
      { subjectName: 'Computer Science', marksObtained: 98, maxMarks: 100, passMarks: 33, grade: 'A1', gradePoint: 10.0 },
    ];
    // Best 5 should drop Social Science (70) and keep (98, 95, 90, 85, 80) = sum 448 / 500 = 89.6%
    const best5 = calculateStudentOverallResult(sixSubjects, 5);
    expect(best5.totalMarksObtained).toBe(448);
    expect(best5.overallPercentage).toBe(89.6);
  });

  it('generates seating plan distribution correctly', () => {
    const students = [
      { id: 's1', name: 'Student 1' },
      { id: 's2', name: 'Student 2' },
      { id: 's3', name: 'Student 3' },
    ];
    const rooms = [
      { roomNumber: 'Room 101', capacity: 2 },
      { roomNumber: 'Room 102', capacity: 2 },
    ];
    const plan = generateSeatingPlan(students, rooms);
    expect(plan.length).toBe(3);
    expect(plan[0]?.roomNumber).toBe('Room 101');
    expect(plan[0]?.deskNumber).toBe('D-01');
    expect(plan[1]?.roomNumber).toBe('Room 101');
    expect(plan[1]?.deskNumber).toBe('D-02');
    expect(plan[2]?.roomNumber).toBe('Room 102');
    expect(plan[2]?.deskNumber).toBe('D-01');
  });
});

describe('Phase 2 Attendance Calculations', () => {
  it('accurately computes student attendance percentage and defaulter status', () => {
    // 20 total days: 14 present, 2 late, 2 half-day (1.0), 2 absent = 17 effective / 20 = 85%
    const records = [
      ...Array(14).fill({ status: 'present' }),
      ...Array(2).fill({ status: 'late' }),
      ...Array(2).fill({ status: 'half_day' }),
      ...Array(2).fill({ status: 'absent' }),
    ];
    const summary = calculateAttendancePercentage(records);
    expect(summary.totalDays).toBe(20);
    expect(summary.presentDays).toBe(17);
    expect(summary.absentDays).toBe(2);
    expect(summary.percentage).toBe(85);
    expect(summary.isDefaulter).toBe(false);

    // Defaulter case (< 75%)
    const defaulterRecords = [
      ...Array(12).fill({ status: 'present' }),
      ...Array(8).fill({ status: 'absent' }),
    ];
    const defaulterSummary = calculateAttendancePercentage(defaulterRecords);
    expect(defaulterSummary.percentage).toBe(60);
    expect(defaulterSummary.isDefaulter).toBe(true);
  });
});

describe('Phase 2 Timetable Clash Detection', () => {
  const existing = [
    {
      id: 'tt-1',
      dayOfWeek: 'monday',
      periodId: 'p-1',
      teacherId: 'teacher-101',
      roomNumber: 'Room 201',
      classId: 'c-1',
      sectionId: 's-1',
    },
  ];

  it('flags teacher clash when same teacher is booked in same period', () => {
    const clash = checkTimetableClash(existing, {
      dayOfWeek: 'monday',
      periodId: 'p-1',
      teacherId: 'teacher-101', // same teacher
      roomNumber: 'Room 202', // different room
      classId: 'c-2',
      sectionId: 's-2',
    });
    expect(clash.hasClash).toBe(true);
    expect(clash.type).toBe('teacher');
  });

  it('flags room clash when same room is booked in same period', () => {
    const clash = checkTimetableClash(existing, {
      dayOfWeek: 'monday',
      periodId: 'p-1',
      teacherId: 'teacher-102', // different teacher
      roomNumber: 'Room 201', // same room
      classId: 'c-2',
      sectionId: 's-2',
    });
    expect(clash.hasClash).toBe(true);
    expect(clash.type).toBe('room');
  });

  it('permits booking when day or period differs', () => {
    const noClash = checkTimetableClash(existing, {
      dayOfWeek: 'tuesday',
      periodId: 'p-1',
      teacherId: 'teacher-101',
      roomNumber: 'Room 201',
      classId: 'c-2',
      sectionId: 's-2',
    });
    expect(noClash.hasClash).toBe(false);
  });
});

describe('Phase 2 Library Fines Calculation', () => {
  it('correctly calculates overdue days and fines at Rs 2/day', () => {
    const fine = calculateOverdueFine('2026-11-01', '2026-11-06', 2.0);
    expect(fine.daysOverdue).toBe(5);
    expect(fine.fineAmount).toBe(10.0);

    const onTime = calculateOverdueFine('2026-11-10', '2026-11-05', 2.0);
    expect(onTime.daysOverdue).toBe(0);
    expect(onTime.fineAmount).toBe(0);
  });
});

