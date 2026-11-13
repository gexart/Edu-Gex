import {
  A4,
  MARGIN,
  newDoc,
  header,
  footer,
  table,
  text,
  LINE,
  MUTED,
  NAVY,
  type SchoolHeader,
} from './base.ts';

export interface AdmitCardScheduleRow {
  examDate: string;
  dayOfWeek: string;
  timeSlot: string;
  subjectName: string;
  roomNumber: string;
  deskNumber?: string;
}

export interface AdmitCardData {
  school: SchoolHeader;
  examTitle: string;
  academicYear: string;
  student: {
    name: string;
    admissionNo: string;
    rollNo: string;
    className: string;
    sectionName: string;
    fatherName?: string;
    photoUrl?: string;
  };
  schedules: AdmitCardScheduleRow[];
  instructions?: string[];
}

export async function generateAdmitCardPdf(data: AdmitCardData): Promise<Uint8Array> {
  const doc = await newDoc(`Admit Card - ${data.student.name}`);
  const page = doc.pdf.addPage(A4);
  const w = page.getWidth();

  let y = await header(doc, page, data.school, 'EXAMINATION HALL TICKET / ADMIT CARD');

  // Candidate particulars box
  const boxHeight = 70;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight,
    width: w - MARGIN * 2,
    height: boxHeight,
    borderWidth: 1,
    borderColor: LINE,
  });

  const col1X = MARGIN + 12;
  const col2X = MARGIN + 210;

  text(page, `Candidate Name:`, col1X, y - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.name, col1X + 90, y - 18, { font: doc.bold, size: 9.5, color: NAVY });

  text(page, `Roll Number:`, col1X, y - 36, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.rollNo, col1X + 90, y - 36, { font: doc.bold, size: 9.5 });

  text(page, `Admission No:`, col1X, y - 54, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.admissionNo, col1X + 90, y - 54, { font: doc.font, size: 9 });

  text(page, `Class & Section:`, col2X, y - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, `${data.student.className} - ${data.student.sectionName}`, col2X + 85, y - 18, {
    font: doc.font,
    size: 9,
  });

  text(page, `Father's Name:`, col2X, y - 36, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.fatherName || '-', col2X + 85, y - 36, { font: doc.font, size: 9 });

  text(page, `Examination:`, col2X, y - 54, { font: doc.bold, size: 9, color: MUTED });
  text(page, `${data.examTitle} (${data.academicYear})`, col2X + 85, y - 54, { font: doc.bold, size: 9 });

  y -= boxHeight + 20;

  // Timetable Schedule
  text(page, 'EXAMINATION SCHEDULE & DATESHEET', MARGIN, y, { font: doc.bold, size: 10, color: NAVY });
  y -= 10;

  const cols = [
    { header: 'DATE', width: 85, align: 'left' as const },
    { header: 'DAY', width: 85, align: 'left' as const },
    { header: 'TIMING', width: 110, align: 'center' as const },
    { header: 'SUBJECT', width: 155, align: 'left' as const },
    { header: 'HALL / DESK', width: 80, align: 'center' as const },
  ];

  const rows = data.schedules.map((s) => [
    s.examDate,
    s.dayOfWeek,
    s.timeSlot,
    s.subjectName,
    s.deskNumber ? `${s.roomNumber} (${s.deskNumber})` : s.roomNumber,
  ]);

  y = table(doc, page, MARGIN, y, cols, rows, { rowHeight: 22, size: 9 });

  y -= 25;

  // Instructions
  text(page, 'IMPORTANT CANDIDATE INSTRUCTIONS', MARGIN, y, { font: doc.bold, size: 9.5, color: NAVY });
  y -= 14;

  const instructions = data.instructions || [
    '1. Candidates must carry this Admit Card and School ID to every examination session.',
    '2. Reporting time is 15 minutes prior to the commencement of the exam. No entry after start time.',
    '3. Strict prohibition of electronic gadgets, mobile phones, smartwatches, or programmable calculators.',
    '4. Writing materials must be kept in transparent pouches. Answer sheets must bear roll number clearly.',
    '5. Any unfair means or possession of unauthorized material will lead to immediate cancellation.',
  ];

  for (const inst of instructions) {
    text(page, inst, MARGIN, y, { font: doc.font, size: 8, color: MUTED });
    y -= 14;
  }

  // Signatures
  const sigY = 65;
  text(page, "Candidate's Signature", MARGIN + 20, sigY, { font: doc.bold, size: 8.5, color: MUTED });
  page.drawLine({
    start: { x: MARGIN + 10, y: sigY + 15 },
    end: { x: MARGIN + 140, y: sigY + 15 },
    thickness: 0.5,
    color: MUTED,
  });

  text(page, 'Center Superintendent Signature', w - MARGIN - 170, sigY, {
    font: doc.bold,
    size: 8.5,
    color: MUTED,
  });
  page.drawLine({
    start: { x: w - MARGIN - 180, y: sigY + 15 },
    end: { x: w - MARGIN - 10, y: sigY + 15 },
    thickness: 0.5,
    color: MUTED,
  });

  footer(doc, page, `EduGex Verified Admit Card | Valid for Session ${data.academicYear}`);

  return doc.pdf.save();
}
