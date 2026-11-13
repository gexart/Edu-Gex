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
import { rgb, degrees } from 'pdf-lib';

export interface ReportCardSubjectRow {
  subjectName: string;
  maxMarks: number;
  marksObtained: number | string;
  grade: string;
  gradePoint: number | string;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  internalMarks?: number | null;
  graceMarks?: number;
}

export interface ReportCardData {
  school: SchoolHeader;
  examTitle: string;
  academicYear: string;
  student: {
    name: string;
    admissionNo: string;
    rollNo?: string;
    className: string;
    sectionName: string;
    fatherName?: string;
    motherName?: string;
    dob?: string;
    attendanceDays?: number;
    totalWorkingDays?: number;
    attendancePercentage?: number;
  };
  subjects: ReportCardSubjectRow[];
  coScholastic?: { activity: string; grade: string }[];
  summary: {
    totalMarks: number;
    maxMarks: number;
    percentage: number;
    cgpa: number;
    resultStatus: string;
    division?: string;
    rank?: number;
  };
  remarks?: {
    classTeacher?: string;
    principal?: string;
  };
  isDraft?: boolean;
  feeHold?: boolean;
}

export async function generateReportCardPdf(data: ReportCardData): Promise<Uint8Array> {
  const doc = await newDoc(`Report Card - ${data.student.name}`);
  const page = doc.pdf.addPage(A4);
  const w = page.getWidth();
  const h = page.getHeight();

  // Watermarks
  if (data.isDraft) {
    page.drawText('DRAFT - FOR REVIEW ONLY', {
      x: w / 2 - 170,
      y: h / 2,
      size: 34,
      color: rgb(0.88, 0.88, 0.88),
      rotate: degrees(30),
    });
  }

  if (data.feeHold) {
    page.drawRectangle({
      x: MARGIN,
      y: h - 18,
      width: w - 2 * MARGIN,
      height: 14,
      color: rgb(0.9, 0.2, 0.2),
    });
    text(page, 'WITHHELD PENDING FEE CLEARANCE', w / 2 - 80, h - 14, {
      font: doc.bold,
      size: 8,
      color: rgb(1, 1, 1),
    });
  }

  let y = await header(doc, page, data.school, 'ACADEMIC REPORT CARD');

  // Student details panel
  const boxTop = y;
  const boxHeight = 64;
  page.drawRectangle({
    x: MARGIN,
    y: boxTop - boxHeight,
    width: w - MARGIN * 2,
    height: boxHeight,
    borderWidth: 1,
    borderColor: LINE,
  });

  const col1X = MARGIN + 12;
  const col2X = MARGIN + 180;
  const col3X = MARGIN + 350;

  text(page, `Student Name:`, col1X, boxTop - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.name, col1X + 75, boxTop - 18, { font: doc.bold, size: 9, color: NAVY });

  text(page, `Admission No:`, col1X, boxTop - 34, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.admissionNo, col1X + 75, boxTop - 34, { font: doc.font, size: 9 });

  text(page, `Class & Sec:`, col1X, boxTop - 50, { font: doc.bold, size: 9, color: MUTED });
  text(page, `${data.student.className} - ${data.student.sectionName}`, col1X + 75, boxTop - 50, {
    font: doc.font,
    size: 9,
  });

  text(page, `Roll No:`, col2X, boxTop - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.rollNo || '-', col2X + 50, boxTop - 18, { font: doc.font, size: 9 });

  text(page, `Date of Birth:`, col2X, boxTop - 34, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.dob || '-', col2X + 70, boxTop - 34, { font: doc.font, size: 9 });

  text(page, `Academic Session:`, col2X, boxTop - 50, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.academicYear, col2X + 90, boxTop - 50, { font: doc.font, size: 9 });

  text(page, `Attendance:`, col3X, boxTop - 18, { font: doc.bold, size: 9, color: MUTED });
  text(
    page,
    `${data.student.attendancePercentage ?? 100}% (${data.student.attendanceDays ?? 0}/${data.student.totalWorkingDays ?? 0})`,
    col3X + 65,
    boxTop - 18,
    { font: doc.bold, size: 9 },
  );

  text(page, `Father's Name:`, col3X, boxTop - 34, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.fatherName || '-', col3X + 75, boxTop - 34, { font: doc.font, size: 9 });

  y = boxTop - boxHeight - 20;

  // Section Heading
  text(page, 'PART 1: SCHOLASTIC PERFORMANCE', MARGIN, y, { font: doc.bold, size: 10, color: NAVY });
  y -= 10;

  // Subjects Table
  const tableCols = [
    { header: 'SUBJECT', width: 200, align: 'left' as const },
    { header: 'MAX MARKS', width: 80, align: 'right' as const },
    { header: 'OBTAINED', width: 80, align: 'right' as const },
    { header: 'GRADE', width: 75, align: 'center' as const },
    { header: 'GRADE POINT', width: 80, align: 'right' as const },
  ];

  const tableRows = data.subjects.map((s) => [
    s.subjectName,
    String(s.maxMarks),
    String(s.marksObtained),
    s.grade,
    String(s.gradePoint),
  ]);

  // Append total summary row
  tableRows.push([
    'TOTAL / OVERALL RESULT',
    String(data.summary.maxMarks),
    `${data.summary.totalMarks} (${data.summary.percentage}%)`,
    data.summary.resultStatus.toUpperCase(),
    `CGPA: ${data.summary.cgpa}`,
  ]);

  y = table(doc, page, MARGIN, y, tableCols, tableRows, { rowHeight: 20, size: 9 });

  y -= 16;

  // Co-Scholastic section if present
  if (data.coScholastic && data.coScholastic.length > 0) {
    text(page, 'PART 2: CO-SCHOLASTIC ACTIVITIES', MARGIN, y, {
      font: doc.bold,
      size: 10,
      color: NAVY,
    });
    y -= 10;
    const coCols = [
      { header: 'ACTIVITY / DOMAIN', width: 360, align: 'left' as const },
      { header: 'GRADE (A to E)', width: 155, align: 'center' as const },
    ];
    const coRows = data.coScholastic.map((c) => [c.activity, c.grade]);
    y = table(doc, page, MARGIN, y, coCols, coRows, { rowHeight: 18, size: 8.5 });
    y -= 16;
  }

  // Remarks box
  page.drawRectangle({
    x: MARGIN,
    y: y - 50,
    width: w - MARGIN * 2,
    height: 50,
    borderWidth: 1,
    borderColor: LINE,
  });
  text(page, `Class Teacher Remarks:`, MARGIN + 8, y - 16, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.remarks?.classTeacher || 'Good progress. Regular and diligent.', MARGIN + 125, y - 16, {
    font: doc.font,
    size: 8.5,
  });

  text(page, `Principal Remarks:`, MARGIN + 8, y - 34, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.remarks?.principal || 'Promoted to the next academic grade.', MARGIN + 105, y - 34, {
    font: doc.font,
    size: 8.5,
  });

  // Signature blocks
  const sigY = 70;
  text(page, 'Class Teacher Signature', MARGIN + 30, sigY, { font: doc.bold, size: 8.5, color: MUTED });
  page.drawLine({
    start: { x: MARGIN + 10, y: sigY + 15 },
    end: { x: MARGIN + 150, y: sigY + 15 },
    thickness: 0.5,
    color: MUTED,
  });

  text(page, 'Parent / Guardian Signature', w / 2 - 50, sigY, {
    font: doc.bold,
    size: 8.5,
    color: MUTED,
  });
  page.drawLine({
    start: { x: w / 2 - 70, y: sigY + 15 },
    end: { x: w / 2 + 70, y: sigY + 15 },
    thickness: 0.5,
    color: MUTED,
  });

  text(page, 'Principal Signature & Seal', w - MARGIN - 140, sigY, {
    font: doc.bold,
    size: 8.5,
    color: MUTED,
  });
  page.drawLine({
    start: { x: w - MARGIN - 160, y: sigY + 15 },
    end: { x: w - MARGIN - 10, y: sigY + 15 },
    thickness: 0.5,
    color: MUTED,
  });

  footer(doc, page, `Official Computerized Grade Card | Generated on ${new Date().toLocaleDateString('en-IN')}`);

  return doc.pdf.save();
}
