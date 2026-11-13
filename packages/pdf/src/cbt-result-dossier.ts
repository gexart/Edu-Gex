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

const ACCENT_BRASS = rgb(0.66, 0.47, 0.12);

export interface CbtQuestionResultItem {
  seq: number;
  questionText: string;
  questionType: string;
  studentAnswer: string;
  correctAnswer: string;
  marksObtained: number;
  maxMarks: number;
  isCorrect: boolean;
}

export interface CbtResultDossierData {
  school: SchoolHeader;
  testTitle: string;
  className: string;
  subjectName: string;
  studentName: string;
  rollNo: string;
  admissionNo: string;
  attemptDate: string;
  scoreObtained: number;
  totalMarks: number;
  percentage: number;
  rankInBatch?: number;
  totalStudentsInBatch?: number;
  tabSwitchViolations: number;
  integrityScore: number;
  questions: CbtQuestionResultItem[];
}

export async function generateCbtResultDossierPdf(data: CbtResultDossierData): Promise<Uint8Array> {
  const doc = await newDoc(`CBT Report - ${data.studentName} - ${data.testTitle}`);
  let page = doc.pdf.addPage(A4);
  const [w, h] = A4;

  let y = await header(doc, page, data.school, 'CBT EXAMINATION PERFORMANCE DOSSIER');

  // Candidate & Exam Meta Banner
  const bannerH = 44;
  page.drawRectangle({
    x: MARGIN,
    y: y - bannerH,
    width: w - MARGIN * 2,
    height: bannerH,
    borderColor: LINE,
    borderWidth: 0.75,
    color: rgb(0.98, 0.97, 0.95),
  });

  const row1Y = y - 14;
  text(page, `Candidate: ${safe(data.studentName)}`, MARGIN + 10, row1Y, { font: doc.bold, size: 9, color: NAVY });
  text(page, `Roll No: ${safe(data.rollNo)}`, MARGIN + 210, row1Y, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, `Class: ${safe(data.className)} • ${safe(data.subjectName)}`, MARGIN + 350, row1Y, { font: doc.font, size: 8.5, color: NAVY });

  const row2Y = y - 32;
  text(page, `Test Title: ${safe(data.testTitle)}`, MARGIN + 10, row2Y, { font: doc.font, size: 8.5, color: MUTED });
  text(page, `Date: ${safe(data.attemptDate)}`, MARGIN + 210, row2Y, { font: doc.font, size: 8, color: MUTED });
  text(page, `Admission ID: ${safe(data.admissionNo)}`, MARGIN + 350, row2Y, { font: doc.font, size: 8, color: MUTED });

  y -= bannerH + 16;

  // KPI Score Cards (Score, Percentage, Integrity Index, Batch Rank)
  const cardW = (w - MARGIN * 2 - 24) / 4;
  const cardH = 42;

  const kpis = [
    { label: 'SCORE OBTAINED', val: `${data.scoreObtained} / ${data.totalMarks}`, color: NAVY },
    { label: 'PERCENTAGE', val: `${data.percentage}%`, color: data.percentage >= 40 ? rgb(0.18, 0.42, 0.31) : rgb(0.55, 0.18, 0.22) },
    { label: 'INTEGRITY INDEX', val: `${data.integrityScore} / 100`, color: data.integrityScore >= 80 ? NAVY : rgb(0.55, 0.18, 0.22) },
    { label: 'BATCH STANDING', val: data.rankInBatch ? `Rank ${data.rankInBatch} of ${data.totalStudentsInBatch ?? '-'}` : 'Assessed', color: ACCENT_BRASS },
  ];

  kpis.forEach((kpi, idx) => {
    const cardX = MARGIN + idx * (cardW + 8);
    page.drawRectangle({
      x: cardX,
      y: y - cardH,
      width: cardW,
      height: cardH,
      borderColor: LINE,
      borderWidth: 0.5,
      color: rgb(1, 1, 1),
    });

    text(page, kpi.label, cardX + cardW / 2, y - 12, { font: doc.bold, size: 6.5, color: MUTED, align: 'center' });
    text(page, kpi.val, cardX + cardW / 2, y - 28, {
      font: doc.bold,
      size: 11,
      color: kpi.color,
      align: 'center',
    });
  });

  y -= cardH + 18;

  // Question Breakdown Section Header
  text(page, 'ITEMIZED RESPONSE & EVALUATION BREAKDOWN', MARGIN, y, { font: doc.bold, size: 10.5, color: NAVY });
  y -= 12;

  // Table Headers
  const cols = [
    { label: '#', x: MARGIN + 4, width: 20 },
    { label: 'QUESTION SUMMARY', x: MARGIN + 26, width: 220 },
    { label: 'TYPE', x: MARGIN + 250, width: 45 },
    { label: 'STUDENT RESPONSE', x: MARGIN + 300, width: 95 },
    { label: 'CORRECT ANSWER', x: MARGIN + 400, width: 75 },
    { label: 'MARKS', x: MARGIN + 480, width: 45 },
  ];

  page.drawRectangle({
    x: MARGIN,
    y: y - 16,
    width: w - MARGIN * 2,
    height: 16,
    color: rgb(0.93, 0.91, 0.88),
  });

  for (const c of cols) {
    text(page, c.label, c.x, y - 11, { font: doc.bold, size: 7, color: NAVY });
  }

  y -= 20;

  // Table Rows
  for (const q of data.questions) {
    if (y < 90) {
      footer(doc, page);
      page = doc.pdf.addPage(A4);
      y = h - MARGIN - 20;
    }

    const rowH = 18;
    const isEven = q.seq % 2 === 0;
    if (isEven) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowH + 4,
        width: w - MARGIN * 2,
        height: rowH,
        color: rgb(0.98, 0.98, 0.97),
      });
    }

    const markColor = q.marksObtained > 0
      ? rgb(0.18, 0.42, 0.31)
      : q.marksObtained < 0
        ? rgb(0.55, 0.18, 0.22)
        : MUTED;

    const truncatedQ = q.questionText.length > 55 ? `${q.questionText.substring(0, 52)}...` : q.questionText;
    const truncatedStu = q.studentAnswer.length > 22 ? `${q.studentAnswer.substring(0, 20)}..` : q.studentAnswer;
    const truncatedCor = q.correctAnswer.length > 18 ? `${q.correctAnswer.substring(0, 16)}..` : q.correctAnswer;

    text(page, String(q.seq), cols[0]!.x, y - 8, { font: doc.bold, size: 7.5, color: NAVY });
    text(page, safe(truncatedQ), cols[1]!.x, y - 8, { font: doc.font, size: 7.5, color: NAVY });
    text(page, safe(q.questionType.toUpperCase()), cols[2]!.x, y - 8, { font: doc.font, size: 6.5, color: MUTED });
    text(page, safe(truncatedStu || '-'), cols[3]!.x, y - 8, { font: doc.font, size: 7.5, color: q.isCorrect ? rgb(0.18, 0.42, 0.31) : rgb(0.55, 0.18, 0.22) });
    text(page, safe(truncatedCor), cols[4]!.x, y - 8, { font: doc.font, size: 7.5, color: NAVY });
    text(page, `${q.marksObtained}/${q.maxMarks}`, cols[5]!.x, y - 8, { font: doc.bold, size: 7.5, color: markColor });

    y -= rowH;
  }

  // Footer Signatures block
  if (y < 80) {
    footer(doc, page);
    page = doc.pdf.addPage(A4);
    y = h - MARGIN - 20;
  }

  const signY = 60;
  page.drawLine({
    start: { x: MARGIN, y: signY + 20 },
    end: { x: MARGIN + 140, y: signY + 20 },
    color: LINE,
    thickness: 0.75,
  });
  text(page, 'CBT System Administrator', MARGIN, signY + 8, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'Digital Timestamp Certified', MARGIN, signY - 2, { font: doc.font, size: 6.5, color: MUTED });

  page.drawLine({
    start: { x: w - MARGIN - 140, y: signY + 20 },
    end: { x: w - MARGIN, y: signY + 20 },
    color: LINE,
    thickness: 0.75,
  });
  text(page, 'Controller of Examinations', w - MARGIN - 140, signY + 8, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'Official Assessment Seal', w - MARGIN - 140, signY - 2, { font: doc.font, size: 6.5, color: MUTED });

  footer(doc, page);

  return doc.pdf.save();
}
