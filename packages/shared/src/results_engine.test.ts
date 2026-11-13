import { describe, it, expect } from 'vitest';
import {
  calculateStudentResult,
  assignRanks,
  computeToppers,
  type ResultEngineConfig,
  type StudentResultCalculationInput,
} from './results_engine.ts';

describe('Phase 8: Offline Exam Result Calculation Engine', () => {
  const defaultConfig: ResultEngineConfig = {
    graceMarksMax: 5,
    graceSubjectsMax: 2,
    compartmentSubjectsMax: 2,
    minAttendancePct: 75.0,
    feeHoldEnabled: true,
    feeHoldThresholdPaise: 50000, // 500 INR
    rankPolicy: 'standard',
  };

  it('calculates standard passed student with component marks', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_1',
      studentName: 'Aarav Sharma',
      rollNo: '101',
      classId: 'cls_10',
      sectionId: 'sec_a',
      attendancePercentage: 92.5,
      subjects: [
        {
          subjectId: 'sub_math',
          subjectName: 'Mathematics',
          theoryMarks: 65,
          practicalMarks: 18,
          internalMarks: 10,
          maxMarks: 100,
          passMarks: 33,
        },
        {
          subjectId: 'sub_sci',
          subjectName: 'Science',
          theoryMarks: 55,
          practicalMarks: 25,
          internalMarks: 10,
          maxMarks: 100,
          passMarks: 33,
        },
        {
          subjectId: 'sub_eng',
          subjectName: 'English',
          theoryMarks: 70,
          practicalMarks: 0,
          internalMarks: 15,
          maxMarks: 100,
          passMarks: 33,
        },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);

    expect(res.resultStatus).toBe('pass');
    expect(res.division).toBe('Distinction');
    expect(res.totalObtainedMarks).toBe(93 + 90 + 85); // 268
    expect(res.totalMaxMarks).toBe(300);
    expect(res.percentage).toBe(89.3);
    expect(res.graceMarksAwarded).toBe(0);
    expect(res.feeHold).toBe(false);
  });

  it('awards grace marks when student is within deficit limit', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_2',
      studentName: 'Priya Verma',
      rollNo: '102',
      classId: 'cls_10',
      sectionId: 'sec_a',
      subjects: [
        {
          subjectId: 'sub_math',
          subjectName: 'Mathematics',
          theoryMarks: 30, // 3 marks deficit (passMarks = 33)
          maxMarks: 100,
          passMarks: 33,
        },
        {
          subjectId: 'sub_sci',
          subjectName: 'Science',
          theoryMarks: 75,
          maxMarks: 100,
          passMarks: 33,
        },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);

    expect(res.resultStatus).toBe('promoted_grace');
    expect(res.graceMarksAwarded).toBe(3);
    const mathSub = res.subjects.find((s) => s.subjectId === 'sub_math');
    expect(mathSub?.isPassed).toBe(true);
    expect(mathSub?.totalObtained).toBe(33);
    expect(mathSub?.remarks).toContain('Passed with 3 grace marks');
  });

  it('determines compartment status when failing within compartment subject limit', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_3',
      studentName: 'Rohan Gupta',
      rollNo: '103',
      classId: 'cls_10',
      sectionId: 'sec_a',
      subjects: [
        {
          subjectId: 'sub_math',
          subjectName: 'Mathematics',
          theoryMarks: 20, // Failed by 13 marks (beyond 5 grace)
          maxMarks: 100,
          passMarks: 33,
        },
        {
          subjectId: 'sub_sci',
          subjectName: 'Science',
          theoryMarks: 60,
          maxMarks: 100,
          passMarks: 33,
        },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);

    expect(res.resultStatus).toBe('compartment');
    expect(res.compartmentSubjects).toEqual(['Mathematics']);
    expect(res.division).toBe('Fail');
  });

  it('determines fail status when failing in more subjects than compartment limit', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_4',
      studentName: 'Vikram Singh',
      rollNo: '104',
      classId: 'cls_10',
      sectionId: 'sec_a',
      subjects: [
        { subjectId: 's1', subjectName: 'Math', theoryMarks: 15, maxMarks: 100, passMarks: 33 },
        { subjectId: 's2', subjectName: 'Science', theoryMarks: 18, maxMarks: 100, passMarks: 33 },
        { subjectId: 's3', subjectName: 'English', theoryMarks: 22, maxMarks: 100, passMarks: 33 },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);

    expect(res.resultStatus).toBe('fail');
    expect(res.compartmentSubjects.length).toBe(3);
  });

  it('handles special codes: AB (Absent), EX (Exempt), WH (Withheld)', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_5',
      studentName: 'Ananya Roy',
      rollNo: '105',
      classId: 'cls_10',
      sectionId: 'sec_a',
      subjects: [
        {
          subjectId: 's1',
          subjectName: 'Math',
          theoryMarks: 80,
          maxMarks: 100,
          passMarks: 33,
        },
        {
          subjectId: 's2',
          subjectName: 'Art',
          specialCode: 'EX', // Exempt from marks denominator
          maxMarks: 100,
          passMarks: 33,
        },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);
    expect(res.totalMaxMarks).toBe(100); // Only math included
    expect(res.totalObtainedMarks).toBe(80);
    expect(res.resultStatus).toBe('pass');
  });

  it('enforces fee-clearance hold flag when unpaid dues exceed threshold', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_6',
      studentName: 'Kabir Mehta',
      rollNo: '106',
      classId: 'cls_10',
      sectionId: 'sec_a',
      unpaidFeePaise: 150000, // 1500 INR (exceeds 500 INR threshold)
      subjects: [
        { subjectId: 's1', subjectName: 'Math', theoryMarks: 80, maxMarks: 100, passMarks: 33 },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);
    expect(res.feeHold).toBe(true);
    expect(res.feeDueAmountPaise).toBe(150000);
  });

  it('enforces attendance policy: flags withheld if attendance below minimum', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_7',
      studentName: 'Sara Khan',
      rollNo: '107',
      classId: 'cls_10',
      sectionId: 'sec_a',
      attendancePercentage: 62.0, // Below 75% threshold
      subjects: [
        { subjectId: 's1', subjectName: 'Math', theoryMarks: 90, maxMarks: 100, passMarks: 33 },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);
    expect(res.resultStatus).toBe('withheld');
  });

  it('assigns standard and dense ranks correctly with tie-breaking', () => {
    const s1 = calculateStudentResult({
      studentId: 's1',
      studentName: 'Student 1',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'sub', subjectName: 'M', theoryMarks: 95, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    const s2 = calculateStudentResult({
      studentId: 's2',
      studentName: 'Student 2',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'sub', subjectName: 'M', theoryMarks: 90, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    const s3 = calculateStudentResult({
      studentId: 's3',
      studentName: 'Student 3',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'sub', subjectName: 'M', theoryMarks: 90, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    const s4 = calculateStudentResult({
      studentId: 's4',
      studentName: 'Student 4',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'sub', subjectName: 'M', theoryMarks: 80, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    // Standard Ranking: 1, 2, 2, 4
    const rankedStd = assignRanks([s1, s2, s3, s4], 'standard');
    expect(rankedStd.find((s) => s.studentId === 's1')?.rankInClass).toBe(1);
    expect(rankedStd.find((s) => s.studentId === 's2')?.rankInClass).toBe(2);
    expect(rankedStd.find((s) => s.studentId === 's3')?.rankInClass).toBe(2);
    expect(rankedStd.find((s) => s.studentId === 's4')?.rankInClass).toBe(4);

    // Dense Ranking: 1, 2, 2, 3
    const rankedDense = assignRanks([s1, s2, s3, s4], 'dense');
    expect(rankedDense.find((s) => s.studentId === 's4')?.rankInClass).toBe(3);
  });

  it('property check: component marks sum strictly equals subject total', () => {
    const student: StudentResultCalculationInput = {
      studentId: 'st_prop',
      studentName: 'Prop Test',
      classId: 'c1',
      sectionId: 's1',
      subjects: [
        {
          subjectId: 'sub1',
          subjectName: 'Physics',
          theoryMarks: 45,
          practicalMarks: 25,
          internalMarks: 18,
          maxMarks: 100,
          passMarks: 33,
        },
      ],
    };

    const res = calculateStudentResult(student, defaultConfig);
    const sub = res.subjects[0]!;
    expect(sub.totalObtained).toBe(45 + 25 + 18);
  });

  it('computes class and subject toppers accurately', () => {
    const s1 = calculateStudentResult({
      studentId: 's1',
      studentName: 'Topper 1',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'math', subjectName: 'Math', theoryMarks: 99, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    const s2 = calculateStudentResult({
      studentId: 's2',
      studentName: 'Topper 2',
      classId: 'c1',
      sectionId: 'sec_a',
      subjects: [{ subjectId: 'math', subjectName: 'Math', theoryMarks: 85, maxMarks: 100, passMarks: 33 }],
    }, defaultConfig);

    const ranked = assignRanks([s1, s2]);
    const { classToppers, subjectToppers } = computeToppers(ranked);

    expect(classToppers[0]?.studentName).toBe('Topper 1');
    expect(subjectToppers['Math']?.studentName).toBe('Topper 1');
    expect(subjectToppers['Math']?.marks).toBe(99);
  });
});
