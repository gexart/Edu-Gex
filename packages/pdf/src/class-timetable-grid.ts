import { rgb } from 'pdf-lib';
import {
  newDoc,
  header,
  footer,
  text,
  MARGIN,
  NAVY,
  MUTED,
  LINE,
  safe,
  type SchoolHeader,
} from './base.ts';

// Landscape A4: 841.89 x 595.28
const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

export interface ClassTimetablePdfData {
  school: SchoolHeader;
  className: string;
  sectionName: string;
  classTeacherName: string;
  academicYear: string;
  effectiveFrom: string;
  periods: Array<{ periodNumber: number; timeSlot: string }>;
  days: Array<{
    dayName: string;
    slots: Array<{
      periodNumber: number;
      subjectName: string;
      teacherCode: string;
      roomNumber: string;
    }>;
  }>;
}

export async function generateClassTimetablePdf(data: ClassTimetablePdfData): Promise<Uint8Array> {
  const doc = await newDoc(`Class Timetable - ${data.className} ${data.sectionName}`);
  const page = doc.pdf.addPage(A4_LANDSCAPE);
  const [w] = A4_LANDSCAPE;

  let y = await header(
    doc,
    page,
    data.school,
    `CLASS TIMETABLE: ${safe(data.className)} - SECTION ${safe(data.sectionName)}`
  );

  // Metadata strip
  page.drawRectangle({
    x: MARGIN,
    y: y - 22,
    width: w - MARGIN * 2,
    height: 22,
    color: rgb(0.97, 0.96, 0.94),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `CLASS TEACHER: ${safe(data.classTeacherName)}`, MARGIN + 8, y - 15, {
    font: doc.bold,
    size: 8.5,
    color: NAVY,
  });
  text(page, `ACADEMIC YEAR: ${safe(data.academicYear)}`, MARGIN + 280, y - 15, {
    font: doc.font,
    size: 8.5,
    color: NAVY,
  });
  text(page, `EFFECTIVE FROM: ${safe(data.effectiveFrom)}`, w - MARGIN - 180, y - 15, {
    font: doc.font,
    size: 8.5,
    color: MUTED,
  });
  y -= 32;

  // Timetable Grid Layout
  const dayColW = 85;
  const numPeriods = data.periods.length || 7;
  const periodColW = (w - MARGIN * 2 - dayColW) / numPeriods;
  const rowH = 48;

  // Header Row: Days & Period Time Slots
  page.drawRectangle({
    x: MARGIN,
    y: y - 24,
    width: w - MARGIN * 2,
    height: 24,
    color: rgb(0.92, 0.90, 0.85),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, 'DAY / TIME', MARGIN + 10, y - 16, { font: doc.bold, size: 8, color: NAVY });

  data.periods.forEach((p, idx) => {
    const colX = MARGIN + dayColW + idx * periodColW;
    page.drawLine({
      start: { x: colX, y: y },
      end: { x: colX, y: y - 24 },
      thickness: 0.5,
      color: LINE,
    });
    text(page, `P${p.periodNumber}`, colX + 6, y - 11, { font: doc.bold, size: 8, color: NAVY });
    text(page, p.timeSlot, colX + 6, y - 21, { font: doc.font, size: 6.5, color: MUTED });
  });
  y -= 24;

  // Day Rows
  for (const day of data.days) {
    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: w - MARGIN * 2,
      height: rowH,
      borderColor: LINE,
      borderWidth: 0.5,
    });

    // Day name column
    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: dayColW,
      height: rowH,
      color: rgb(0.98, 0.97, 0.95),
      borderColor: LINE,
      borderWidth: 0.5,
    });
    text(page, day.dayName.toUpperCase(), MARGIN + 10, y - 26, { font: doc.bold, size: 8.5, color: NAVY });

    // Period cells
    data.periods.forEach((p, idx) => {
      const colX = MARGIN + dayColW + idx * periodColW;
      page.drawLine({
        start: { x: colX, y: y },
        end: { x: colX, y: y - rowH },
        thickness: 0.5,
        color: LINE,
      });

      const slot = day.slots.find((s) => s.periodNumber === p.periodNumber);
      if (slot) {
        text(page, safe(slot.subjectName), colX + 6, y - 16, {
          font: doc.bold,
          size: 8,
          color: NAVY,
        });
        text(page, `Faculty: ${safe(slot.teacherCode)}`, colX + 6, y - 28, {
          font: doc.font,
          size: 7,
          color: MUTED,
        });
        text(page, `Room: ${safe(slot.roomNumber)}`, colX + 6, y - 38, {
          font: doc.font,
          size: 6.5,
          color: rgb(0.66, 0.47, 0.12),
        });
      } else {
        text(page, '—', colX + 20, y - 26, { font: doc.font, size: 8, color: MUTED });
      }
    });

    y -= rowH;
  }

  y -= 25;
  // Signature footer block
  text(page, 'Class Teacher Signature: _______________________', MARGIN + 20, y, {
    font: doc.font,
    size: 8,
    color: NAVY,
  });
  text(page, 'Academic Coordinator: _______________________', MARGIN + 320, y, {
    font: doc.font,
    size: 8,
    color: NAVY,
  });
  text(page, 'Principal & Dean of Studies Seal: _______________________', w - MARGIN - 260, y, {
    font: doc.font,
    size: 8,
    color: NAVY,
  });

  footer(doc, page);

  return doc.pdf.save();
}

