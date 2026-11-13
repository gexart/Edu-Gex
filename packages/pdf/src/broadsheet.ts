import {
  MARGIN,
  newDoc,
  footer,
  text,
  LINE,
  MUTED,
  NAVY,
  safe,
  type SchoolHeader,
} from './base.ts';
import { rgb, degrees } from 'pdf-lib';

export const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

export interface BroadsheetStudentSubject {
  subjectName: string;
  marksObtained: number | string;
  grade: string;
  isPassed: boolean;
}

export interface BroadsheetStudentRow {
  rollNo?: string | null;
  admissionNo: string;
  name: string;
  subjects: BroadsheetStudentSubject[];
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  cgpa: number;
  rank?: number;
  resultStatus: string;
  division: string;
}

export interface BroadsheetData {
  school: SchoolHeader;
  examTitle: string;
  academicYear: string;
  className: string;
  sectionName?: string;
  subjectNames: string[];
  students: BroadsheetStudentRow[];
  summary: {
    totalStudents: number;
    passedStudents: number;
    failedStudents: number;
    compartmentStudents: number;
    passPercentage: number;
    classAverage: number;
    classHighest: number;
  };
  isDraft?: boolean;
}

export async function generateTabulationBroadsheetPdf(data: BroadsheetData): Promise<Uint8Array> {
  const doc = await newDoc(`Broadsheet - Class ${data.className} - ${data.examTitle}`);
  const page = doc.pdf.addPage(A4_LANDSCAPE);
  const w = page.getWidth();
  const h = page.getHeight();

  let y = h - MARGIN;

  // Header Title
  text(page, safe(data.school.name.toUpperCase()), MARGIN, y, { font: doc.bold, size: 14, color: NAVY });
  y -= 14;
  text(
    page,
    safe(`${data.school.address ?? 'New Delhi'} | Affiliation No: CBSE-103049`),
    MARGIN,
    y,
    { font: doc.font, size: 8, color: MUTED }
  );
  y -= 16;

  // Document Title & Info Bar
  text(
    page,
    safe(`TABULATION BROADSHEET - ${data.examTitle.toUpperCase()} (${data.academicYear})`),
    MARGIN,
    y,
    { font: doc.bold, size: 11, color: NAVY }
  );
  const classInfo = `Class: ${data.className}${data.sectionName ? ` (Sec ${data.sectionName})` : ''} | Total Students: ${data.students.length}`;
  text(page, safe(classInfo), w - MARGIN - 200, y, { font: doc.bold, size: 9, color: NAVY });

  y -= 12;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: w - MARGIN, y },
    thickness: 1,
    color: LINE,
  });
  y -= 14;

  // Draft Watermark
  if (data.isDraft) {
    page.drawText('DRAFT - FOR REVIEW ONLY', {
      x: w / 2 - 160,
      y: h / 2,
      size: 32,
      color: rgb(0.85, 0.85, 0.85),
      rotate: degrees(25),
    });
  }

  // Table Columns
  const leftW = 165;
  const rightW = 160;
  const availableSubW = w - 2 * MARGIN - leftW - rightW;
  const subCount = Math.max(1, data.subjectNames.length);
  const colSubW = Math.min(80, Math.max(45, Math.floor(availableSubW / subCount)));

  // Table Header Row
  page.drawRectangle({
    x: MARGIN,
    y: y - 16,
    width: w - 2 * MARGIN,
    height: 18,
    color: rgb(0.95, 0.95, 0.95),
  });

  let curX = MARGIN + 4;
  text(page, 'Roll', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 30;
  text(page, 'Adm No', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 45;
  text(page, 'Student Name', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 90;

  for (const sName of data.subjectNames) {
    const truncated = sName.length > 10 ? sName.substring(0, 9) + '.' : sName;
    text(page, safe(truncated), curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
    curX += colSubW;
  }

  text(page, 'Total', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 40;
  text(page, '%', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 35;
  text(page, 'Rank', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  curX += 30;
  text(page, 'Result', curX, y - 12, { font: doc.bold, size: 7.5, color: NAVY });

  y -= 20;

  // Student Rows
  const rowHeight = 14;
  for (const st of data.students) {
    if (y < MARGIN + 45) {
      break;
    }

    curX = MARGIN + 4;
    text(page, safe(st.rollNo ?? '-'), curX, y - 10, { font: doc.font, size: 7, color: NAVY });
    curX += 30;
    text(page, safe(st.admissionNo), curX, y - 10, { font: doc.font, size: 7, color: MUTED });
    curX += 45;
    const sName = st.name.length > 16 ? st.name.substring(0, 15) + '.' : st.name;
    text(page, safe(sName), curX, y - 10, { font: doc.bold, size: 7.5, color: NAVY });
    curX += 90;

    for (const sName of data.subjectNames) {
      const match = st.subjects.find((s) => s.subjectName.toLowerCase() === sName.toLowerCase());
      const cellText = match ? `${match.marksObtained} (${match.grade})` : '-';
      text(page, safe(cellText), curX, y - 10, { font: doc.font, size: 7, color: match?.isPassed ? NAVY : rgb(0.7, 0.1, 0.1) });
      curX += colSubW;
    }

    text(page, String(st.totalMarks), curX, y - 10, { font: doc.bold, size: 7.5, color: NAVY });
    curX += 40;
    text(page, `${st.percentage}%`, curX, y - 10, { font: doc.font, size: 7, color: NAVY });
    curX += 35;
    text(page, st.rank ? `#${st.rank}` : '-', curX, y - 10, { font: doc.bold, size: 7.5, color: NAVY });
    curX += 30;

    const resColor = st.resultStatus === 'pass' || st.resultStatus === 'promoted_grace' ? rgb(0.1, 0.5, 0.2) : rgb(0.7, 0.1, 0.1);
    text(page, safe(st.resultStatus.toUpperCase()), curX, y - 10, { font: doc.bold, size: 7, color: resColor });

    // Underline
    page.drawLine({
      start: { x: MARGIN, y: y - 13 },
      end: { x: w - MARGIN, y: y - 13 },
      thickness: 0.5,
      color: LINE,
    });

    y -= rowHeight;
  }

  // Summary Box at bottom
  y -= 10;
  const sumText = `SUMMARY: Total: ${data.summary.totalStudents} | Passed: ${data.summary.passedStudents} | Compartment: ${data.summary.compartmentStudents} | Failed: ${data.summary.failedStudents} | Pass %: ${data.summary.passPercentage}% | Avg: ${data.summary.classAverage}% | Highest: ${data.summary.classHighest}%`;
  page.drawRectangle({
    x: MARGIN,
    y: y - 14,
    width: w - 2 * MARGIN,
    height: 18,
    color: rgb(0.97, 0.97, 0.96),
    borderColor: LINE,
    borderWidth: 0.5,
  });
  text(page, safe(sumText), MARGIN + 8, y - 10, { font: doc.bold, size: 7.5, color: NAVY });

  // Signatures
  y -= 30;
  text(page, 'Prepared By: ___________________', MARGIN + 20, y, { font: doc.font, size: 8, color: MUTED });
  text(page, 'Checked By (Exam Cell): ___________________', MARGIN + 280, y, { font: doc.font, size: 8, color: MUTED });
  text(page, "Principal's Signature: ___________________", w - MARGIN - 200, y, { font: doc.bold, size: 8, color: NAVY });

  await footer(doc, page);

  return doc.pdf.save();
}
