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

export interface AdmissionAdmitCardData {
  school: SchoolHeader;
  admitCardNumber: string;
  applicationNumber: string;
  candidateName: string;
  seekingClass: string;
  testDate: string;
  timeSlot: string; // e.g. "09:30 AM - 11:30 AM"
  venue: string; // e.g. "Auditorium Hall, Main Academic Block"
  instructions?: string[];
  reportingTime: string;
}

export async function generateAdmissionAdmitCardPdf(
  data: AdmissionAdmitCardData
): Promise<Uint8Array> {
  const doc = await newDoc(`Admit Card - ${data.admitCardNumber}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(doc, page, data.school, 'ENTRANCE ASSESSMENT ADMIT CARD');

  // Title badge
  page.drawRectangle({
    x: MARGIN,
    y: y - 26,
    width: w - MARGIN * 2,
    height: 26,
    color: rgb(0.96, 0.95, 0.92),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `ADMIT CARD NO: ${safe(data.admitCardNumber)}`, MARGIN + 8, y - 17, {
    font: doc.bold,
    size: 9.5,
    color: NAVY,
  });
  text(page, `APPLICATION NO: ${safe(data.applicationNumber)}`, w - MARGIN - 180, y - 17, {
    font: doc.bold,
    size: 9,
    color: NAVY,
  });
  y -= 40;

  // Candidate particulars box
  page.drawRectangle({
    x: MARGIN,
    y: y - 84,
    width: w - MARGIN * 2,
    height: 84,
    borderColor: LINE,
    borderWidth: 0.5,
  });

  // Photo placeholder box
  const photoW = 65;
  const photoH = 72;
  page.drawRectangle({
    x: w - MARGIN - photoW - 8,
    y: y - 78,
    width: photoW,
    height: photoH,
    borderColor: LINE,
    borderWidth: 0.5,
    color: rgb(0.98, 0.98, 0.98),
  });
  text(page, 'AFFIX PHOTO', w - MARGIN - photoW + 2, y - 40, { font: doc.font, size: 7, color: MUTED });

  text(page, `Candidate Name:`, MARGIN + 8, y - 18, { font: doc.font, size: 8.5, color: MUTED });
  text(page, safe(data.candidateName), MARGIN + 110, y - 18, { font: doc.bold, size: 9.5, color: NAVY });

  text(page, `Seeking Class:`, MARGIN + 8, y - 34, { font: doc.font, size: 8.5, color: MUTED });
  text(page, safe(data.seekingClass), MARGIN + 110, y - 34, { font: doc.bold, size: 9, color: NAVY });

  text(page, `Reporting Time:`, MARGIN + 8, y - 50, { font: doc.font, size: 8.5, color: MUTED });
  text(page, safe(data.reportingTime), MARGIN + 110, y - 50, { font: doc.bold, size: 9, color: NAVY });

  text(page, `Test Slot Time:`, MARGIN + 8, y - 66, { font: doc.font, size: 8.5, color: MUTED });
  text(page, `${safe(data.testDate)}  |  ${safe(data.timeSlot)}`, MARGIN + 110, y - 66, { font: doc.bold, size: 9, color: NAVY });
  y -= 100;

  // Venue details
  page.drawRectangle({
    x: MARGIN,
    y: y - 30,
    width: w - MARGIN * 2,
    height: 30,
    color: rgb(0.97, 0.97, 0.96),
    borderColor: LINE,
    borderWidth: 0.5,
  });
  text(page, `EXAMINATION VENUE:`, MARGIN + 8, y - 18, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, safe(data.venue), MARGIN + 140, y - 18, { font: doc.font, size: 8.5, color: NAVY });
  y -= 44;

  // Instructions
  text(page, 'IMPORTANT INSTRUCTIONS FOR APPLICANT & PARENTS', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;

  const instructions = data.instructions && data.instructions.length > 0
    ? data.instructions
    : [
        '1. Candidates must arrive at least 30 minutes before the scheduled reporting time.',
        '2. Bring this printed Admit Card along with a valid ID proof (Aadhaar or Birth Certificate copy).',
        '3. Stationery required: Black/Blue ballpoint pen, pencils, and eraser. Calculators or electronic gadgets are strictly prohibited.',
        '4. At least one parent/guardian must accompany the student for the interactive briefing.',
        '5. Entry into the examination hall will not be permitted after the test commences.',
      ];

  for (const inst of instructions) {
    text(page, inst, MARGIN + 4, y, { font: doc.font, size: 8, color: NAVY });
    y -= 16;
  }
  y -= 24;

  // Signatures block
  const sigBoxW = (w - MARGIN * 2) / 3;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + sigBoxW - 20, y }, thickness: 0.75, color: LINE });
  text(page, "Candidate's Signature", MARGIN + 10, y - 12, { font: doc.font, size: 7.5, color: MUTED });

  page.drawLine({ start: { x: MARGIN + sigBoxW, y }, end: { x: MARGIN + sigBoxW * 2 - 20, y }, thickness: 0.75, color: LINE });
  text(page, "Parent / Guardian Signature", MARGIN + sigBoxW + 10, y - 12, { font: doc.font, size: 7.5, color: MUTED });

  page.drawLine({ start: { x: MARGIN + sigBoxW * 2, y }, end: { x: w - MARGIN, y }, thickness: 0.75, color: LINE });
  text(page, 'Invigilator & Officer Stamp', MARGIN + sigBoxW * 2 + 10, y - 12, { font: doc.font, size: 7.5, color: MUTED });

  footer(doc, page);

  return doc.pdf.save();
}

