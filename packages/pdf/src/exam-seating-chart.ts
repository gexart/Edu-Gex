import { rgb } from 'pdf-lib';
import {
  newDoc,
  header,
  footer,
  text,
  A4,
  MARGIN,
  NAVY,
  MUTED,
  LINE,
  safe,
  type SchoolHeader,
} from './base.ts';

export interface ExamSeatingChartData {
  school: SchoolHeader;
  examName: string;
  roomNumber: string;
  date: string;
  session: string; // "Morning (09:30 AM - 12:30 PM)"
  chiefInvigilator: string;
  assistantInvigilator?: string;
  benches: Array<{
    benchNumber: number;
    left: {
      studentName: string;
      className: string;
      rollNo: string;
      seatCode: string;
    };
    right?: {
      studentName: string;
      className: string;
      rollNo: string;
      seatCode: string;
    };
  }>;
}

export async function generateExamSeatingChartPdf(data: ExamSeatingChartData): Promise<Uint8Array> {
  const doc = await newDoc(`Exam Seating Chart - ${data.roomNumber}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(
    doc,
    page,
    data.school,
    `EXAMINATION SEATING CHART & ROOM DOOR SLIP`
  );

  // Room Banner
  page.drawRectangle({
    x: MARGIN,
    y: y - 30,
    width: w - MARGIN * 2,
    height: 30,
    color: rgb(0.96, 0.95, 0.92),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `ROOM NO: ${safe(data.roomNumber)}`, MARGIN + 10, y - 20, {
    font: doc.bold,
    size: 11,
    color: NAVY,
  });
  text(page, `EXAM: ${safe(data.examName)}`, MARGIN + 140, y - 20, {
    font: doc.bold,
    size: 9,
    color: NAVY,
  });
  text(page, `DATE: ${safe(data.date)}`, w - MARGIN - 120, y - 20, {
    font: doc.font,
    size: 8.5,
    color: MUTED,
  });
  y -= 42;

  // Invigilators and Session Strip
  page.drawRectangle({
    x: MARGIN,
    y: y - 20,
    width: w - MARGIN * 2,
    height: 20,
    color: rgb(0.98, 0.98, 0.97),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `SESSION: ${safe(data.session)}`, MARGIN + 8, y - 14, {
    font: doc.font,
    size: 8,
    color: NAVY,
  });
  text(
    page,
    `INVIGILATORS: ${safe(data.chiefInvigilator)} (Chief) ${data.assistantInvigilator ? `| ${safe(data.assistantInvigilator)}` : ''}`,
    MARGIN + 220,
    y - 14,
    { font: doc.bold, size: 8, color: NAVY }
  );
  y -= 28;

  // Seating Table: Bench Number | Left Candidate (Mixed Class A) | Right Candidate (Mixed Class B)
  const tableH = 18;
  const colBenchW = 55;
  const colCandW = (w - MARGIN * 2 - colBenchW) / 2;

  // Header
  page.drawRectangle({
    x: MARGIN,
    y: y - tableH,
    width: w - MARGIN * 2,
    height: tableH,
    color: rgb(0.92, 0.90, 0.85),
    borderColor: LINE,
    borderWidth: 0.5,
  });
  text(page, 'BENCH', MARGIN + 10, y - 12, { font: doc.bold, size: 8, color: NAVY });
  text(page, 'LEFT SEAT (WINDOW / AISLE A)', MARGIN + colBenchW + 10, y - 12, { font: doc.bold, size: 8, color: NAVY });
  text(page, 'RIGHT SEAT (DOOR / AISLE B)', MARGIN + colBenchW + colCandW + 10, y - 12, { font: doc.bold, size: 8, color: NAVY });
  y -= tableH;

  const benches = data.benches.slice(0, 18);
  for (const b of benches) {
    page.drawRectangle({
      x: MARGIN,
      y: y - tableH,
      width: w - MARGIN * 2,
      height: tableH,
      borderColor: LINE,
      borderWidth: 0.5,
    });

    // Bench col
    text(page, `B-${String(b.benchNumber).padStart(2, '0')}`, MARGIN + 12, y - 12, {
      font: doc.bold,
      size: 7.5,
      color: NAVY,
    });

    // Left candidate
    const leftText = `${b.left.rollNo} - ${safe(b.left.studentName)} (${safe(b.left.className)})`;
    text(page, leftText, MARGIN + colBenchW + 8, y - 12, {
      font: doc.font,
      size: 7.5,
      color: NAVY,
    });

    // Right candidate
    if (b.right) {
      const rightText = `${b.right.rollNo} - ${safe(b.right.studentName)} (${safe(b.right.className)})`;
      text(page, rightText, MARGIN + colBenchW + colCandW + 8, y - 12, {
        font: doc.font,
        size: 7.5,
        color: NAVY,
      });
    } else {
      text(page, '[ VACANT ]', MARGIN + colBenchW + colCandW + 8, y - 12, {
        font: doc.font,
        size: 7.5,
        color: MUTED,
      });
    }

    y -= tableH;
  }

  y -= 25;
  // Summary tally and Invigilator endorsement
  page.drawRectangle({
    x: MARGIN,
    y: y - 40,
    width: w - MARGIN * 2,
    height: 40,
    borderColor: LINE,
    borderWidth: 0.5,
    color: rgb(0.98, 0.98, 0.97),
  });

  text(page, `Total Benches: ${benches.length}`, MARGIN + 10, y - 16, { font: doc.bold, size: 8, color: NAVY });
  text(page, `Allotted Candidates: ${benches.length * 2}`, MARGIN + 120, y - 16, { font: doc.bold, size: 8, color: NAVY });
  text(page, 'Present: _____', MARGIN + 260, y - 16, { font: doc.font, size: 8, color: NAVY });
  text(page, 'Absent Roll Nos: ________________________________', MARGIN + 350, y - 16, { font: doc.font, size: 8, color: NAVY });

  text(page, 'Chief Invigilator Signature: ________________________', MARGIN + 10, y - 32, { font: doc.font, size: 7.5, color: MUTED });
  text(page, 'Control Room Officer Seal: ________________________', w - MARGIN - 230, y - 32, { font: doc.font, size: 7.5, color: MUTED });

  footer(doc, page);

  return doc.pdf.save();
}

