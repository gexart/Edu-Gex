import { describe, it, expect } from 'vitest';
import {
  generateClassTimetablePdf,
  generateExamSeatingChartPdf,
} from './index.ts';

describe('Phase 10 PDF Generators', () => {
  const school = {
    name: 'The Heritage Academy',
    address: 'Vasant Kunj Educational Area, New Delhi 110070',
    contact: '+91 11 2618 4500 | academic@heritage.edu.in',
    board: 'CBSE Affiliation No. 2130042',
  };

  it('generates a clean A4 landscape class weekly timetable PDF', async () => {
    const pdfBytes = await generateClassTimetablePdf({
      school,
      className: 'Class 6',
      sectionName: 'A',
      classTeacherName: 'Mrs. Sunita Rao',
      academicYear: '2026-2027',
      effectiveFrom: '2026-04-01',
      periods: [
        { periodNumber: 1, timeSlot: '08:30 - 09:15' },
        { periodNumber: 2, timeSlot: '09:15 - 10:00' },
        { periodNumber: 3, timeSlot: '10:15 - 11:00' },
        { periodNumber: 4, timeSlot: '11:00 - 11:45' },
        { periodNumber: 5, timeSlot: '12:15 - 01:00' },
        { periodNumber: 6, timeSlot: '01:00 - 01:45' },
      ],
      days: [
        {
          dayName: 'Monday',
          slots: [
            { periodNumber: 1, subjectName: 'Assembly', teacherCode: 'SR', roomNumber: 'Quad' },
            { periodNumber: 2, subjectName: 'Mathematics', teacherCode: 'SR', roomNumber: 'R201' },
            { periodNumber: 3, subjectName: 'Physics', teacherCode: 'VM', roomNumber: 'Lab-1' },
            { periodNumber: 4, subjectName: 'English', teacherCode: 'PG', roomNumber: 'R201' },
            { periodNumber: 5, subjectName: 'Social Studies', teacherCode: 'RP', roomNumber: 'R201' },
            { periodNumber: 6, subjectName: 'Hindi', teacherCode: 'KN', roomNumber: 'R201' },
          ],
        },
        {
          dayName: 'Tuesday',
          slots: [
            { periodNumber: 1, subjectName: 'Chemistry', teacherCode: 'AV', roomNumber: 'Lab-2' },
            { periodNumber: 2, subjectName: 'Mathematics', teacherCode: 'SR', roomNumber: 'R201' },
            { periodNumber: 3, subjectName: 'Biology', teacherCode: 'AD', roomNumber: 'R201' },
            { periodNumber: 4, subjectName: 'Computer Science', teacherCode: 'PG', roomNumber: 'CompLab' },
            { periodNumber: 5, subjectName: 'Physical Education', teacherCode: 'RP', roomNumber: 'Ground' },
            { periodNumber: 6, subjectName: 'Library', teacherCode: 'KN', roomNumber: 'Library' },
          ],
        },
      ],
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });

  it('generates an exam room door slip and seating chart PDF', async () => {
    const pdfBytes = await generateExamSeatingChartPdf({
      school,
      examName: 'Mid-Term Scholastic Assessments 2026',
      roomNumber: 'Room 204',
      date: '2026-09-18',
      session: 'Morning (09:30 AM - 12:30 PM)',
      chiefInvigilator: 'Dr. Amit Verma',
      assistantInvigilator: 'Ms. Pooja Gupta',
      benches: [
        {
          benchNumber: 1,
          left: {
            studentName: 'Aarav Sharma',
            className: 'Class 9',
            rollNo: '0901',
            seatCode: 'R204-B01-L',
          },
          right: {
            studentName: 'Chetan Bhagat',
            className: 'Class 11',
            rollNo: '1101',
            seatCode: 'R204-B01-R',
          },
        },
        {
          benchNumber: 2,
          left: {
            studentName: 'Bhavna Sen',
            className: 'Class 9',
            rollNo: '0902',
            seatCode: 'R204-B02-L',
          },
          right: {
            studentName: 'Deepak Chopra',
            className: 'Class 11',
            rollNo: '1102',
            seatCode: 'R204-B02-R',
          },
        },
      ],
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });
});

