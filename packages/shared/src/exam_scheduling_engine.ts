/**
 * Phase 10: Exam Scheduling, Mixed-Class Seating & Invigilation Engine
 */

export interface ExamScheduleEntry {
  id: string;
  examId: string;
  classId: string;
  subjectId: string;
  subjectName: string;
  examDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string;
}

export interface StudentElectiveProfile {
  studentId: string;
  studentName: string;
  classId: string;
  enrolledSubjectIds: string[];
}

export interface ClashDiagnostic {
  studentId: string;
  studentName: string;
  examDate: string;
  subjectA: string;
  subjectB: string;
  explanation: string;
}

/**
 * Validates date-sheets to prevent scheduling clashes for students with elective combinations.
 */
export function checkDateSheetElectiveClashes(
  dateSheets: ExamScheduleEntry[],
  students: StudentElectiveProfile[]
): ClashDiagnostic[] {
  const clashes: ClashDiagnostic[] = [];

  for (const student of students) {
    const studentExams = dateSheets.filter(
      (ds) => ds.classId === student.classId && student.enrolledSubjectIds.includes(ds.subjectId)
    );

    // Group by exam date and time
    for (let i = 0; i < studentExams.length; i++) {
      for (let j = i + 1; j < studentExams.length; j++) {
        const e1 = studentExams[i]!;
        const e2 = studentExams[j]!;

        if (e1.examDate === e2.examDate && e1.startTime === e2.startTime) {
          clashes.push({
            studentId: student.studentId,
            studentName: student.studentName,
            examDate: e1.examDate,
            subjectA: e1.subjectName,
            subjectB: e2.subjectName,
            explanation: `Student ${student.studentName} has conflicting examinations (${e1.subjectName} and ${e2.subjectName}) simultaneously at ${e1.startTime} on ${e1.examDate}.`,
          });
        }
      }
    }
  }

  return clashes;
}

export interface ExaminationRoom {
  roomNumber: string;
  benchCount: number; // e.g. 20 benches per room
}

export interface SeatingCandidate {
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  rollNo: string;
}

export interface SeatAllocation {
  roomNumber: string;
  benchNumber: number;
  position: 'left' | 'right';
  seatCode: string; // e.g. "R204-B01-L"
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  rollNo: string;
}

/**
 * Generates an alternating mixed-class seating plan to minimize adjacent peer communication.
 * e.g., Bench Left: Class 9, Bench Right: Class 11.
 */
export function generateMixedClassSeating(
  rooms: ExaminationRoom[],
  classACandidates: SeatingCandidate[],
  classBCandidates: SeatingCandidate[]
): {
  allocations: SeatAllocation[];
  unallocatedA: SeatingCandidate[];
  unallocatedB: SeatingCandidate[];
  roomsUsed: number;
} {
  const allocations: SeatAllocation[] = [];
  let aIdx = 0;
  let bIdx = 0;
  let roomsUsed = 0;

  for (const room of rooms) {
    if (aIdx >= classACandidates.length && bIdx >= classBCandidates.length) break;
    roomsUsed++;

    for (let b = 1; b <= room.benchCount; b++) {
      // Allocate Left seat to Class A candidate
      if (aIdx < classACandidates.length) {
        const candA = classACandidates[aIdx]!;
        allocations.push({
          roomNumber: room.roomNumber,
          benchNumber: b,
          position: 'left',
          seatCode: `${room.roomNumber}-B${String(b).padStart(2, '0')}-L`,
          studentId: candA.studentId,
          studentName: candA.studentName,
          classId: candA.classId,
          className: candA.className,
          rollNo: candA.rollNo,
        });
        aIdx++;
      }

      // Allocate Right seat to Class B candidate
      if (bIdx < classBCandidates.length) {
        const candB = classBCandidates[bIdx]!;
        allocations.push({
          roomNumber: room.roomNumber,
          benchNumber: b,
          position: 'right',
          seatCode: `${room.roomNumber}-B${String(b).padStart(2, '0')}-R`,
          studentId: candB.studentId,
          studentName: candB.studentName,
          classId: candB.classId,
          className: candB.className,
          rollNo: candB.rollNo,
        });
        bIdx++;
      }
    }
  }

  return {
    allocations,
    unallocatedA: classACandidates.slice(aIdx),
    unallocatedB: classBCandidates.slice(bIdx),
    roomsUsed,
  };
}

export interface InvigilationSlot {
  examId: string;
  examDate: string;
  session: 'morning' | 'afternoon';
  subjectId: string;
  roomNumber: string;
}

export interface FacultyInvigilator {
  teacherId: string;
  teacherName: string;
  taughtSubjectIds: string[];
}

export interface InvigilationAssignment {
  examId: string;
  examDate: string;
  session: 'morning' | 'afternoon';
  roomNumber: string;
  teacherId: string;
  teacherName: string;
  role: 'chief_invigilator' | 'assistant_invigilator' | 'relief_reserve';
}

/**
 * Generates an equitable invigilation duty roster ensuring:
 * 1. No teacher is assigned to invigilate their own taught subject exam.
 * 2. Total duty count is distributed fairly across all faculty members.
 */
export function generateInvigilationRoster(
  slots: InvigilationSlot[],
  teachers: FacultyInvigilator[]
): {
  roster: InvigilationAssignment[];
  teacherDutyCounts: Record<string, number>;
} {
  const roster: InvigilationAssignment[] = [];
  const teacherDutyCounts: Record<string, number> = {};
  teachers.forEach((t) => (teacherDutyCounts[t.teacherId] = 0));

  for (const slot of slots) {
    // Eligible teachers: not teaching this subject
    const eligible = teachers.filter((t) => !t.taughtSubjectIds.includes(slot.subjectId));

    // Sort by lowest current duty count to ensure fair distribution
    eligible.sort((a, b) => (teacherDutyCounts[a.teacherId] || 0) - (teacherDutyCounts[b.teacherId] || 0));

    if (eligible.length > 0) {
      const assigned = eligible[0]!;
      teacherDutyCounts[assigned.teacherId] = (teacherDutyCounts[assigned.teacherId] || 0) + 1;

      roster.push({
        examId: slot.examId,
        examDate: slot.examDate,
        session: slot.session,
        roomNumber: slot.roomNumber,
        teacherId: assigned.teacherId,
        teacherName: assigned.teacherName,
        role: 'chief_invigilator',
      });
    }
  }

  return {
    roster,
    teacherDutyCounts,
  };
}

