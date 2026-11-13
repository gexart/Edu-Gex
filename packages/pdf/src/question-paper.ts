import { rgb, type PDFPage } from 'pdf-lib';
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

export interface QuestionPaperSectionPdf {
  sectionName: string;
  sectionInstructions?: string;
  questions: Array<{
    questionNumber: number;
    questionText: string;
    questionType: string;
    options?: string[];
    marks: number;
  }>;
}

export interface QuestionPaperPdfData {
  school: SchoolHeader;
  paperTitle: string;
  className: string;
  subjectName: string;
  setCode: string; // 'Set A', 'Set B'
  totalMarks: number;
  durationMinutes: number;
  generalInstructions?: string[];
  sections: QuestionPaperSectionPdf[];
}

export async function generateQuestionPaperPdf(data: QuestionPaperPdfData): Promise<Uint8Array> {
  const doc = await newDoc(`${data.subjectName} - ${data.setCode} - Question Paper`);
  let page = doc.pdf.addPage(A4);
  const [w, h] = A4;

  let y = await header(doc, page, data.school, data.paperTitle.toUpperCase());

  // Exam Meta Banner (Class, Subject, Set, Duration, Max Marks)
  const metaBoxH = 34;
  page.drawRectangle({
    x: MARGIN,
    y: y - metaBoxH,
    width: w - MARGIN * 2,
    height: metaBoxH,
    color: rgb(0.97, 0.96, 0.94),
    borderColor: LINE,
    borderWidth: 0.75,
  });

  const durationHours = (data.durationMinutes / 60).toFixed(1).replace('.0', '');
  text(page, `CLASS: ${safe(data.className)}`, MARGIN + 10, y - 14, { font: doc.bold, size: 9, color: NAVY });
  text(page, `SUBJECT: ${safe(data.subjectName)}`, MARGIN + 120, y - 14, { font: doc.bold, size: 9, color: NAVY });
  text(page, `SET: ${safe(data.setCode)}`, MARGIN + 310, y - 14, { font: doc.bold, size: 9, color: rgb(0.55, 0.18, 0.22) });

  text(page, `Time Allowed: ${durationHours} Hours`, MARGIN + 10, y - 27, { font: doc.font, size: 8.5, color: MUTED });
  text(page, `Maximum Marks: ${data.totalMarks}`, w - MARGIN - 120, y - 27, { font: doc.font, size: 8.5, color: NAVY });

  y -= metaBoxH + 12;

  // General Instructions Box
  const instructions = data.generalInstructions || [
    '1. This question paper consists of the declared sections. All questions are compulsory.',
    '2. 15 minutes of reading time has been allotted. Do not write during reading time.',
    '3. Internal choice has been provided in select questions.',
    '4. Use of calculators or electronic devices is strictly prohibited.',
  ];

  text(page, 'GENERAL INSTRUCTIONS:', MARGIN, y, { font: doc.bold, size: 8, color: NAVY });
  y -= 11;

  for (const inst of instructions) {
    text(page, safe(inst), MARGIN + 4, y, { font: doc.font, size: 7.5, color: MUTED });
    y -= 10;
  }

  y -= 4;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: w - MARGIN, y },
    thickness: 0.75,
    color: LINE,
  });
  y -= 14;

  const checkPageOverflow = (neededHeight: number): PDFPage => {
    if (y - neededHeight < MARGIN + 40) {
      footer(doc, page);
      page = doc.pdf.addPage(A4);
      y = h - MARGIN - 20;
    }
    return page;
  };

  // Render Sections & Questions
  for (const sec of data.sections) {
    page = checkPageOverflow(40);

    // Section Header Banner
    page.drawRectangle({
      x: MARGIN,
      y: y - 16,
      width: w - MARGIN * 2,
      height: 16,
      color: rgb(0.93, 0.94, 0.96),
    });
    text(page, safe(sec.sectionName.toUpperCase()), MARGIN + 8, y - 12, { font: doc.bold, size: 8.5, color: NAVY });
    if (sec.sectionInstructions) {
      text(
        page,
        safe(`(${sec.sectionInstructions})`),
        MARGIN + 180,
        y - 12,
        { font: doc.font, size: 7.5, color: MUTED }
      );
    }
    y -= 26;

    for (const q of sec.questions) {
      const optionCount = q.options ? q.options.length : 0;
      const neededHeight = 24 + (optionCount > 0 ? optionCount * 12 : 0);
      page = checkPageOverflow(neededHeight);

      // Question Number & Text
      const qNumText = `Q${q.questionNumber}.`;
      text(page, qNumText, MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });

      // Marks tag aligned right
      const marksText = `[${q.marks} Mark${q.marks > 1 ? 's' : ''}]`;
      text(page, marksText, w - MARGIN - 45, y, { font: doc.bold, size: 8, color: MUTED });

      // Question text lines
      const maxTextWidth = w - MARGIN * 2 - 80;
      const qWords = safe(q.questionText).split(' ');
      let currentLine = '';
      const lines: string[] = [];

      for (const word of qWords) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (doc.font.widthOfTextAtSize(testLine, 8.5) > maxTextWidth) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      let textY = y;
      for (let i = 0; i < lines.length; i++) {
        const lineStr = lines[i];
        if (lineStr) {
          text(page, lineStr, MARGIN + 28, textY, { font: doc.font, size: 8.5, color: NAVY });
        }
        textY -= 11;
      }
      y = textY;

      // Render MCQ options if present
      if (q.options && q.options.length > 0) {
        const optionLabels = ['(a)', '(b)', '(c)', '(d)', '(e)'];
        for (let optIdx = 0; optIdx < q.options.length; optIdx++) {
          const optText = q.options[optIdx];
          if (!optText) continue;
          const optLabel = optionLabels[optIdx] || `(${optIdx + 1})`;
          text(
            page,
            `${optLabel} ${safe(optText)}`,
            MARGIN + 36,
            y,
            { font: doc.font, size: 8, color: rgb(0.2, 0.25, 0.35) }
          );
          y -= 11;
        }
      }

      y -= 6; // Spacing between questions
    }

    y -= 8; // Spacing between sections
  }

  footer(doc, page);
  return doc.pdf.save();
}
