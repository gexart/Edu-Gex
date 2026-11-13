import { rgb } from 'pdf-lib';
import {
  newDoc,
  text,
  A4,
  NAVY,
  MUTED,
  LINE,
  safe,
  type SchoolHeader,
} from './base.ts';

const BRASS = rgb(0.659, 0.467, 0.118);

export interface DigiLockerCertificateData {
  school: SchoolHeader;
  certificateType: string; // e.g. "TRANSFER CERTIFICATE", "BONAFIDE CERTIFICATE", "CHARACTER CERTIFICATE"
  certificateNumber: string;
  issueDate: string; // YYYY-MM-DD
  studentName: string;
  admissionNumber: string;
  parentName: string;
  academicYear: string;
  classCompleted: string;
  generalConduct: string;
  verificationUrl: string;
  digiLockerHash: string;
  principalName: string;
}

export async function generateDigiLockerCertificatePdf(
  data: DigiLockerCertificateData
): Promise<Uint8Array> {
  const doc = await newDoc(`DigiLocker Certificate - ${data.studentName}`);
  const page = doc.pdf.addPage(A4);
  const [w, h] = A4;

  // Double decorative border
  page.drawRectangle({
    x: 20,
    y: 20,
    width: w - 40,
    height: h - 40,
    borderColor: BRASS,
    borderWidth: 1.5,
  });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: w - 48,
    height: h - 48,
    borderColor: LINE,
    borderWidth: 0.5,
  });

  let y = h - 60;

  // Institution title
  const schoolName = safe(data.school.name.toUpperCase());
  const nameWidth = doc.bold.widthOfTextAtSize(schoolName, 15);
  text(page, schoolName, (w - nameWidth) / 2, y, { font: doc.bold, size: 15, color: NAVY });
  y -= 14;

  const address = safe(data.school.address);
  const addrWidth = doc.font.widthOfTextAtSize(address, 8);
  text(page, address, (w - addrWidth) / 2, y, { font: doc.font, size: 8, color: MUTED });
  y -= 12;

  const aff = `${safe(data.school.board)} | Affiliation No: 2130842`;
  const affWidth = doc.font.widthOfTextAtSize(aff, 7.5);
  text(page, aff, (w - affWidth) / 2, y, { font: doc.font, size: 7.5, color: MUTED });
  y -= 24;

  // Certificate Heading Ribbon
  page.drawRectangle({
    x: 80,
    y: y - 18,
    width: w - 160,
    height: 24,
    color: rgb(0.97, 0.95, 0.92),
    borderColor: BRASS,
    borderWidth: 0.75,
  });
  const certTitle = safe(data.certificateType.toUpperCase());
  const titleWidth = doc.bold.widthOfTextAtSize(certTitle, 12);
  text(page, certTitle, (w - titleWidth) / 2, y - 11, { font: doc.bold, size: 12, color: NAVY });
  y -= 44;

  // Certificate Serial & Date
  text(page, `Certificate No: ${safe(data.certificateNumber)}`, 60, y, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, `Date of Issue: ${safe(data.issueDate)}`, w - 180, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 30;

  // Certificate Prose Body
  const lines = [
    `This is to certify that ${safe(data.studentName)}, son / daughter of ${safe(data.parentName)},`,
    `bearing Admission / Scholar Registration No. ${safe(data.admissionNumber)}, was a bonafide student`,
    `of this institution in Class ${safe(data.classCompleted)} during the academic session ${safe(data.academicYear)}.`,
    '',
    `According to the institutional register, the student has cleared all school fee dues`,
    `and maintained a general conduct rating of "${safe(data.generalConduct)}".`,
    '',
    `This document is verified and archived under the National DigiLocker Document Repository.`,
  ];

  for (const line of lines) {
    if (line) {
      text(page, line, 60, y, { font: doc.font, size: 9.5, color: NAVY });
    }
    y -= 16;
  }
  y -= 20;

  // DigiLocker Public Verification Stamp Box
  page.drawRectangle({
    x: 60,
    y: y - 60,
    width: w - 120,
    height: 60,
    color: rgb(0.98, 0.98, 0.98),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  // QR placeholder box
  page.drawRectangle({
    x: 75,
    y: y - 50,
    width: 40,
    height: 40,
    color: rgb(0.92, 0.92, 0.9),
    borderColor: LINE,
    borderWidth: 0.5,
  });
  text(page, 'QR', 88, y - 32, { font: doc.bold, size: 10, color: MUTED });

  text(page, 'VERIFIABLE DIGITAL DOCUMENT (DIGILOCKER READY)', 130, y - 18, { font: doc.bold, size: 8, color: NAVY });
  text(page, `Scan QR or visit: ${safe(data.verificationUrl)}`, 130, y - 30, { font: doc.font, size: 7.5, color: MUTED });
  text(page, `Cryptographic Fingerprint: ${safe(data.digiLockerHash)}`, 130, y - 42, { font: doc.font, size: 7, color: MUTED });

  y -= 110;

  // Signatures
  page.drawLine({ start: { x: 60, y: y + 10 }, end: { x: 200, y: y + 10 }, color: LINE, thickness: 0.5 });
  text(page, 'Prepared By (Registrar)', 70, y, { font: doc.font, size: 8, color: MUTED });

  page.drawLine({ start: { x: w - 200, y: y + 10 }, end: { x: w - 60, y: y + 10 }, color: LINE, thickness: 0.5 });
  text(page, safe(data.principalName), w - 180, y, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, 'Principal & Head of Institution', w - 180, y - 10, { font: doc.font, size: 7.5, color: MUTED });

  return doc.pdf.save();
}
