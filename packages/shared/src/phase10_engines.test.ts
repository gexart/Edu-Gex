import { describe, it, expect } from 'vitest';
import {
  solveTimetable,
  recommendSubstitutes,
  type SectionRequirement,
  type TeacherAssignment,
} from './timetable_solver_engine.ts';
import {
  checkDateSheetElectiveClashes,
  generateMixedClassSeating,
  generateInvigilationRoster,
  type ExamScheduleEntry,
  type StudentElectiveProfile,
  type ExaminationRoom,
  type SeatingCandidate,
  type InvigilationSlot,
  type FacultyInvigilator,
} from './exam_scheduling_engine.ts';
import {
  calculateLibraryFine,
  screenCanteenOrderAllergens,
  validateCanteenWalletSpend,
} from './library_canteen_engine.ts';

describe('Phase 10 Engines', () => {
  describe('Timetable Solver & Substitutions', () => {
    it('solves weekly timetable allocating required subject demands and fixed slots', () => {
      const sections: SectionRequirement[] = [
        {
          classId: 'cls_06',
          sectionId: 'sec_06a',
          className: 'Class 6',
          sectionName: 'A',
          homeRoomNumber: 'Room 201',
          fixedSlots: [
            { dayOfWeek: 'monday', periodNumber: 1, activityName: 'Assembly' },
          ],
          demands: [
            { subjectId: 'sub_math', subjectName: 'Mathematics', weeklyPeriodsRequired: 4, isHeavyAcademic: true },
            { subjectId: 'sub_sci', subjectName: 'Science', weeklyPeriodsRequired: 3 },
          ],
        },
      ];

      const teachers: TeacherAssignment[] = [
        {
          teacherId: 't_math',
          teacherName: 'Mrs. Rao',
          subjectIds: ['sub_math'],
          maxPeriodsPerWeek: 25,
          maxConsecutivePeriods: 3,
        },
        {
          teacherId: 't_sci',
          teacherName: 'Mr. Malhotra',
          subjectIds: ['sub_sci'],
          maxPeriodsPerWeek: 25,
          maxConsecutivePeriods: 3,
        },
      ];

      const result = solveTimetable(sections, teachers, 6, ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']);
      expect(result.success).toBe(true);
      expect(result.stats.hardConstraintViolations).toBe(0);
      expect(result.schedule.length).toBe(1 + 4 + 3); // 1 fixed + 4 math + 3 science = 8 slots

      const fixed = result.schedule.find((s) => s.subjectName === 'Assembly');
      expect(fixed).toBeDefined();
      expect(fixed?.periodNumber).toBe(1);
    });

    it('recommends eligible substitutes ranked by subject match and duty fairness', () => {
      const teachers: TeacherAssignment[] = [
        { teacherId: 't1', teacherName: 'Teacher One (Math)', subjectIds: ['sub_math'], maxPeriodsPerWeek: 20, maxConsecutivePeriods: 3 },
        { teacherId: 't2', teacherName: 'Teacher Two (Hindi)', subjectIds: ['sub_hindi'], maxPeriodsPerWeek: 20, maxConsecutivePeriods: 3 },
      ];

      const currentSchedule = [
        {
          classId: 'cls_08',
          sectionId: 'sec_08a',
          dayOfWeek: 'wednesday',
          periodNumber: 3,
          subjectId: 'sub_hindi',
          subjectName: 'Hindi',
          teacherId: 't2',
          teacherName: 'Teacher Two (Hindi)',
          roomNumber: 'R104',
        },
      ];

      // At period 3 on Wednesday, Teacher Two is busy, Teacher One is free and matches Math
      const candidates = recommendSubstitutes(
        't_absent',
        'sub_math',
        'wednesday',
        3,
        teachers,
        currentSchedule,
        { t1: 1 }
      );

      expect(candidates.length).toBe(1);
      expect(candidates[0]?.teacherId).toBe('t1');
      expect(candidates[0]?.isSubjectMatch).toBe(true);
    });
  });

  describe('Exam Logistics: Clash Detection, Mixed Seating & Invigilation', () => {
    it('detects elective scheduling clashes when a student has 2 simultaneous exams', () => {
      const dateSheets: ExamScheduleEntry[] = [
        { id: 'ds1', examId: 'ex1', classId: 'cls_11', subjectId: 'sub_cs', subjectName: 'Computer Science', examDate: '2026-03-05', startTime: '09:00', endTime: '12:00' },
        { id: 'ds2', examId: 'ex1', classId: 'cls_11', subjectId: 'sub_eco', subjectName: 'Economics', examDate: '2026-03-05', startTime: '09:00', endTime: '12:00' },
      ];

      const students: StudentElectiveProfile[] = [
        { studentId: 's1', studentName: 'Rohan Sharma', classId: 'cls_11', enrolledSubjectIds: ['sub_cs', 'sub_eco'] },
      ];

      const clashes = checkDateSheetElectiveClashes(dateSheets, students);
      expect(clashes.length).toBe(1);
      expect(clashes[0]?.explanation).toContain('simultaneously');
    });

    it('generates alternating mixed-class seating plan to minimize peer communication', () => {
      const rooms: ExaminationRoom[] = [
        { roomNumber: 'Room 101', benchCount: 2 }, // Can seat 2 left (Class 9) and 2 right (Class 11)
      ];

      const class9: SeatingCandidate[] = [
        { studentId: 'stu_9_1', studentName: 'Aarav (9)', classId: 'cls_09', className: 'Class 9', rollNo: '0901' },
        { studentId: 'stu_9_2', studentName: 'Bhavna (9)', classId: 'cls_09', className: 'Class 9', rollNo: '0902' },
      ];

      const class11: SeatingCandidate[] = [
        { studentId: 'stu_11_1', studentName: 'Chetan (11)', classId: 'cls_11', className: 'Class 11', rollNo: '1101' },
        { studentId: 'stu_11_2', studentName: 'Deepak (11)', classId: 'cls_11', className: 'Class 11', rollNo: '1102' },
      ];

      const result = generateMixedClassSeating(rooms, class9, class11);
      expect(result.allocations.length).toBe(4);
      expect(result.allocations[0]?.position).toBe('left');
      expect(result.allocations[0]?.className).toBe('Class 9');
      expect(result.allocations[1]?.position).toBe('right');
      expect(result.allocations[1]?.className).toBe('Class 11');
      expect(result.allocations[0]?.seatCode).toBe('Room 101-B01-L');
      expect(result.allocations[1]?.seatCode).toBe('Room 101-B01-R');
    });

    it('excludes teachers from invigilating their own taught subject', () => {
      const slots: InvigilationSlot[] = [
        { examId: 'ex1', examDate: '2026-03-10', session: 'morning', subjectId: 'sub_physics', roomNumber: 'R201' },
      ];

      const teachers: FacultyInvigilator[] = [
        { teacherId: 't_phy', teacherName: 'Physics Teacher', taughtSubjectIds: ['sub_physics'] },
        { teacherId: 't_eng', teacherName: 'English Teacher', taughtSubjectIds: ['sub_english'] },
      ];

      const { roster } = generateInvigilationRoster(slots, teachers);
      expect(roster.length).toBe(1);
      expect(roster[0]?.teacherId).toBe('t_eng'); // English teacher assigned to Physics exam, NOT Physics teacher
    });
  });

  describe('Library & Canteen POS Safety Engines', () => {
    it('calculates overdue library fines accurately factoring in grace period', () => {
      // Due 10 days ago, 3 days grace period -> 7 chargeable days @ Rs 5 = Rs 35 (3500 paise)
      const due = '2026-02-01';
      const returned = '2026-02-11';
      const fine = calculateLibraryFine(due, returned, 5, 3);

      expect(fine.isOverdue).toBe(true);
      expect(fine.overdueDays).toBe(10);
      expect(fine.chargeableDays).toBe(7);
      expect(fine.fineRupees).toBe(35);
      expect(fine.finePaise).toBe(3500);
    });

    it('screens canteen orders and flags critical student allergy ingredients', () => {
      const studentAllergens = ['peanut', 'dairy'];
      const orderItems = [
        { name: 'Apple Juice', allergens: [] },
        { name: 'Granola Energy Bar', allergens: ['peanut', 'almond'] },
      ];

      const result = screenCanteenOrderAllergens(studentAllergens, orderItems);
      expect(result.safe).toBe(false);
      expect(result.matchedAllergens).toContain('peanut');
      expect(result.alertMessage).toContain('ALLERGY ALERT');
    });

    it('enforces parent-set daily spend caps on canteen wallet purchases', () => {
      const balancePaise = 50000; // Rs 500 in wallet
      const dailyCapPaise = 20000; // Rs 200 daily cap
      const priorSpendPaise = 15000; // Rs 150 already spent today
      const orderTotalPaise = 8000; // Rs 80 order -> would exceed cap (150 + 80 = 230 > 200)

      const check = validateCanteenWalletSpend(balancePaise, dailyCapPaise, priorSpendPaise, orderTotalPaise);
      expect(check.allowed).toBe(false);
      expect(check.reason).toContain('spend cap');
      expect(check.remainingDailyAllowancePaise).toBe(5000);
    });
  });
});

