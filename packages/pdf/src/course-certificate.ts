import { rgb } from 'pdf-lib';
import {
  newDoc,
  text,
  NAVY,
  MUTED,
  LINE,
  safe,
  type SchoolHeader,
} from './base.ts';

const ACCENT_BRASS = rgb(0.66, 0.47, 0.12);

export interface CourseCertificateData {
  school: SchoolHeader;
  studentName: string;
  admissionNo: string;
  courseTitle: string;
  courseCode: string;
  completionDate: string;
  verificationCode: string;
  instructorName: string;
  principalName: string;
}

const LANDSCAPE_A4: [number, number] = [841.89, 595.28];

export async function generateCourseCertificatePdf(data: CourseCertificateData): Promise<Uint8Array> {
  const doc = await newDoc(`Certificate - ${data.studentName} - ${data.courseTitle}`);
  const page = doc.pdf.addPage(LANDSCAPE_A4);
  const [w, h] = LANDSCAPE_A4;

  // Outer Border (Hairline Double Border in Accent Brass & Line)
  page.drawRectangle({
    x: 24,
    y: 24,
    width: w - 48,
    height: h - 48,
    borderColor: ACCENT_BRASS,
    borderWidth: 1.5,
  });

  page.drawRectangle({
    x: 30,
    y: 30,
    width: w - 60,
    height: h - 60,
    borderColor: LINE,
    borderWidth: 0.75,
  });

  // Top Crest / School Header
  let y = h - 75;
  text(page, safe(data.school.name.toUpperCase()), w / 2, y, {
    font: doc.bold,
    size: 16,
    color: NAVY,
    align: 'center',
  });

  y -= 16;
  text(page, safe(`${data.school.address ?? ''} • Board: ${data.school.board ?? 'CBSE'}`), w / 2, y, {
    font: doc.font,
    size: 8.5,
    color: MUTED,
    align: 'center',
  });

  // Certificate Title Banner
  y -= 44;
  text(page, 'CERTIFICATE OF COMPLETION', w / 2, y, {
    font: doc.bold,
    size: 20,
    color: ACCENT_BRASS,
    align: 'center',
  });

  y -= 14;
  page.drawLine({
    start: { x: w / 2 - 120, y },
    end: { x: w / 2 + 120, y },
    color: ACCENT_BRASS,
    thickness: 1,
  });

  // Body Text
  y -= 38;
  text(page, 'This is formally presented to acknowledge that', w / 2, y, {
    font: doc.font,
    size: 11,
    color: MUTED,
    align: 'center',
  });

  y -= 30;
  text(page, safe(data.studentName.toUpperCase()), w / 2, y, {
    font: doc.bold,
    size: 24,
    color: NAVY,
    align: 'center',
  });

  y -= 18;
  text(page, safe(`Student Admission ID: ${data.admissionNo}`), w / 2, y, {
    font: doc.font,
    size: 9.5,
    color: MUTED,
    align: 'center',
  });

  y -= 32;
  text(page, 'has rigorously pursued and successfully demonstrated mastery in', w / 2, y, {
    font: doc.font,
    size: 11,
    color: MUTED,
    align: 'center',
  });

  y -= 26;
  text(page, safe(data.courseTitle), w / 2, y, {
    font: doc.bold,
    size: 15,
    color: NAVY,
    align: 'center',
  });

  y -= 14;
  text(page, safe(`Course Code: ${data.courseCode}`), w / 2, y, {
    font: doc.font,
    size: 9,
    color: MUTED,
    align: 'center',
  });

  // Footer metadata: Verification QR Box, Date, and Signatures
  const sigY = 90;

  // Left: Date & Verification
  text(page, `Issued on: ${data.completionDate}`, 60, sigY + 20, {
    font: doc.font,
    size: 9,
    color: NAVY,
  });
  text(page, `Verification Code: ${data.verificationCode}`, 60, sigY + 6, {
    font: doc.font,
    size: 8,
    color: MUTED,
  });

  // Center QR Placeholder box
  page.drawRectangle({
    x: w / 2 - 24,
    y: sigY - 14,
    width: 48,
    height: 48,
    borderColor: LINE,
    borderWidth: 0.5,
    color: rgb(0.97, 0.96, 0.94),
  });
  text(page, 'VERIFIED', w / 2, sigY + 8, {
    font: doc.bold,
    size: 6.5,
    color: ACCENT_BRASS,
    align: 'center',
  });
  text(page, 'DIGITAL CREDENTIAL', w / 2, sigY - 2, {
    font: doc.font,
    size: 5,
    color: MUTED,
    align: 'center',
  });

  // Right Signatures
  // Instructor Signature
  const insSigX = w - 240;
  page.drawLine({
    start: { x: insSigX, y: sigY + 15 },
    end: { x: insSigX + 90, y: sigY + 15 },
    color: LINE,
    thickness: 0.75,
  });
  text(page, safe(data.instructorName), insSigX + 45, sigY + 2, {
    font: doc.bold,
    size: 9,
    color: NAVY,
    align: 'center',
  });
  text(page, 'Lead Instructor', insSigX + 45, sigY - 10, {
    font: doc.font,
    size: 8,
    color: MUTED,
    align: 'center',
  });

  // Principal Signature
  const princSigX = w - 120;
  page.drawLine({
    start: { x: princSigX, y: sigY + 15 },
    end: { x: princSigX + 90, y: sigY + 15 },
    color: LINE,
    thickness: 0.75,
  });
  text(page, safe(data.principalName), princSigX + 45, sigY + 2, {
    font: doc.bold,
    size: 9,
    color: NAVY,
    align: 'center',
  });
  text(page, 'Head of Institution', princSigX + 45, sigY - 10, {
    font: doc.font,
    size: 8,
    color: MUTED,
    align: 'center',
  });

  return doc.pdf.save();
}
