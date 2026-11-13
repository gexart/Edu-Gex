import { rgb } from 'pdf-lib';
import { newDoc, text, safe, hexColor, type SchoolHeader, NAVY, MUTED, LINE } from './base';

export interface StudentIdCardData {
  school: SchoolHeader;
  student: {
    admissionNo: string;
    rollNo?: string | null;
    fullName: string;
    className: string;
    sectionName: string;
    dob: string;
    bloodGroup?: string | null;
    emergencyPhone: string;
    validThrough: string;
    busRoute?: string | null;
  };
}

/**
 * CR80 Card Dimensions (Standard Wallet ID: 85.6mm x 53.98mm = 242.6pt x 153pt)
 */
export const CR80_WIDTH = 242.6;
export const CR80_HEIGHT = 153.0;

/**
 * Generates an individual CR80 student e-ID card vector PDF.
 */
export async function generateStudentIdCardPdf(data: StudentIdCardData): Promise<Uint8Array> {
  const doc = await newDoc(`ID Card - ${data.student.admissionNo}`);
  const page = doc.pdf.addPage([CR80_WIDTH, CR80_HEIGHT]);

  const [w, h] = [CR80_WIDTH, CR80_HEIGHT];
  const accent = hexColor(data.school.accent, rgb(0.658, 0.466, 0.117)); // Brass / Gold

  // Top header color band
  page.drawRectangle({
    x: 0,
    y: h - 34,
    width: w,
    height: 34,
    color: NAVY,
  });

  // Thin accent line below band
  page.drawRectangle({
    x: 0,
    y: h - 36,
    width: w,
    height: 2,
    color: accent,
  });

  // School Name in Header
  text(page, data.school.name.toUpperCase(), w / 2, h - 18, {
    font: doc.bold,
    size: 9,
    color: rgb(1, 1, 1),
    align: 'center',
    maxWidth: w - 20,
  });

  text(page, 'STUDENT IDENTITY CARD', w / 2, h - 28, {
    font: doc.font,
    size: 6,
    color: rgb(0.9, 0.9, 0.9),
    align: 'center',
  });

  // Student Photo Placeholder Box
  const photoX = 14;
  const photoY = 40;
  const photoW = 56;
  const photoH = 68;

  page.drawRectangle({
    x: photoX,
    y: photoY,
    width: photoW,
    height: photoH,
    color: rgb(0.96, 0.96, 0.97),
    borderColor: LINE,
    borderWidth: 1,
  });

  text(page, 'PHOTO', photoX + photoW / 2, photoY + photoH / 2 - 3, {
    font: doc.font,
    size: 7,
    color: MUTED,
    align: 'center',
  });

  // Student Particulars
  const infoX = 78;
  let currY = h - 48;

  text(page, safe(data.student.fullName), infoX, currY, {
    font: doc.bold,
    size: 10,
    color: NAVY,
    maxWidth: w - infoX - 10,
  });

  currY -= 13;
  text(page, `Adm No: ${safe(data.student.admissionNo)}`, infoX, currY, {
    font: doc.font,
    size: 7.5,
    color: NAVY,
  });

  currY -= 11;
  text(page, `Class: ${safe(data.student.className)} - ${safe(data.student.sectionName)}${data.student.rollNo ? ` (Roll: ${data.student.rollNo})` : ''}`, infoX, currY, {
    font: doc.font,
    size: 7.5,
    color: NAVY,
  });

  currY -= 11;
  text(page, `DOB: ${safe(data.student.dob)}  |  Blood: ${safe(data.student.bloodGroup || 'N/A')}`, infoX, currY, {
    font: doc.font,
    size: 7.5,
    color: NAVY,
  });

  currY -= 11;
  text(page, `Emergency: ${safe(data.student.emergencyPhone)}`, infoX, currY, {
    font: doc.bold,
    size: 7.5,
    color: NAVY,
  });

  if (data.student.busRoute) {
    currY -= 11;
    text(page, `Route: ${safe(data.student.busRoute)}`, infoX, currY, {
      font: doc.font,
      size: 7,
      color: MUTED,
    });
  }

  // QR / Barcode Verification Box at bottom left
  page.drawRectangle({
    x: photoX,
    y: 10,
    width: photoW,
    height: 22,
    color: rgb(0.98, 0.98, 0.98),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, safe(`*${data.student.admissionNo}*`), photoX + photoW / 2, 17, {
    font: doc.font,
    size: 7,
    color: NAVY,
    align: 'center',
  });

  // Bottom Footer band
  page.drawRectangle({
    x: 0,
    y: 0,
    width: w,
    height: 10,
    color: rgb(0.94, 0.93, 0.91),
  });

  text(page, `Valid: ${data.student.validThrough}  •  Authorized Signatory`, w / 2, 3, {
    font: doc.font,
    size: 5.5,
    color: MUTED,
    align: 'center',
  });

  return doc.pdf.save();
}

/**
 * Generates an 8-up A4 sheet of student ID cards for laser printing.
 */
export async function generateBulkIdCardsPdf(
  school: SchoolHeader,
  students: Array<StudentIdCardData['student']>
): Promise<Uint8Array> {
  const doc = await newDoc(`Bulk ID Cards - ${school.name}`);
  const a4Width = 595.28;
  const a4Height = 841.89;

  const cardW = 242.6;
  const cardH = 153.0;
  const marginLeft = 40;
  const marginTop = 50;
  const gapX = 30;
  const gapY = 35;

  const cardsPerPage = 8;
  const totalPages = Math.ceil(students.length / cardsPerPage);

  for (let p = 0; p < totalPages; p++) {
    const page = doc.pdf.addPage([a4Width, a4Height]);
    const pageStudents = students.slice(p * cardsPerPage, (p + 1) * cardsPerPage);

    for (let i = 0; i < pageStudents.length; i++) {
      const st = pageStudents[i];
      if (!st) continue;
      const col = i % 2;
      const row = Math.floor(i / 2);

      const x = marginLeft + col * (cardW + gapX);
      const y = a4Height - marginTop - (row + 1) * cardH - row * gapY;

      // Card boundary box with dashed line
      page.drawRectangle({
        x,
        y,
        width: cardW,
        height: cardH,
        borderColor: LINE,
        borderWidth: 0.75,
      });

      // Header band
      page.drawRectangle({
        x,
        y: y + cardH - 32,
        width: cardW,
        height: 32,
        color: NAVY,
      });

      text(page, school.name.toUpperCase(), x + cardW / 2, y + cardH - 18, {
        font: doc.bold,
        size: 8.5,
        color: rgb(1, 1, 1),
        align: 'center',
        maxWidth: cardW - 16,
      });

      text(page, 'STUDENT IDENTITY CARD', x + cardW / 2, y + cardH - 28, {
        font: doc.font,
        size: 5.5,
        color: rgb(0.9, 0.9, 0.9),
        align: 'center',
      });

      // Photo Box
      page.drawRectangle({
        x: x + 12,
        y: y + 36,
        width: 50,
        height: 60,
        color: rgb(0.96, 0.96, 0.97),
        borderColor: LINE,
        borderWidth: 1,
      });

      text(page, 'PHOTO', x + 37, y + 63, {
        font: doc.font,
        size: 6.5,
        color: MUTED,
        align: 'center',
      });

      // Details
      const dx = x + 70;
      let dy = y + cardH - 46;

      text(page, safe(st.fullName), dx, dy, {
        font: doc.bold,
        size: 9,
        color: NAVY,
        maxWidth: cardW - 75,
      });

      dy -= 11;
      text(page, `Adm No: ${safe(st.admissionNo)}`, dx, dy, { font: doc.font, size: 7, color: NAVY });

      dy -= 10;
      text(page, `Class: ${safe(st.className)} - ${safe(st.sectionName)}`, dx, dy, { font: doc.font, size: 7, color: NAVY });

      dy -= 10;
      text(page, `DOB: ${safe(st.dob)} | Blood: ${safe(st.bloodGroup || 'N/A')}`, dx, dy, { font: doc.font, size: 7, color: NAVY });

      dy -= 10;
      text(page, `Emergency: ${safe(st.emergencyPhone)}`, dx, dy, { font: doc.bold, size: 7, color: NAVY });

      // Barcode box
      text(page, `*${st.admissionNo}*`, x + 37, y + 18, {
        font: doc.font,
        size: 6.5,
        color: NAVY,
        align: 'center',
      });

      // Footer
      text(page, `Valid: ${st.validThrough}  •  Authorized Signatory`, x + cardW / 2, y + 5, {
        font: doc.font,
        size: 5.5,
        color: MUTED,
        align: 'center',
      });
    }
  }

  return doc.pdf.save();
}
