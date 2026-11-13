import {
  A4,
  MARGIN,
  newDoc,
  text,
  NAVY,
  safe,
  type SchoolHeader,
} from './base.ts';
import { rgb } from 'pdf-lib';

export interface TopperCertificateData {
  school: SchoolHeader;
  student: {
    name: string;
    admissionNo: string;
    className: string;
    sectionName?: string;
  };
  examTitle: string;
  academicYear: string;
  rank: number;
  percentage: number;
  subjectName?: string; // Optional: if subject topper
  issueDate: string;
}

export async function generateTopperCertificatePdf(data: TopperCertificateData): Promise<Uint8Array> {
  const doc = await newDoc(`Certificate - ${data.student.name}`);
  const page = doc.pdf.addPage(A4);
  const w = page.getWidth();
  const h = page.getHeight();

  // Double Border
  page.drawRectangle({
    x: MARGIN - 10,
    y: MARGIN - 10,
    width: w - 2 * (MARGIN - 10),
    height: h - 2 * (MARGIN - 10),
    borderColor: rgb(0.66, 0.47, 0.12), // Antique Brass
    borderWidth: 2,
  });

  page.drawRectangle({
    x: MARGIN - 4,
    y: MARGIN - 4,
    width: w - 2 * (MARGIN - 4),
    height: h - 2 * (MARGIN - 4),
    borderColor: rgb(0.08, 0.13, 0.24), // Ink Navy
    borderWidth: 0.75,
  });

  let y = h - MARGIN - 60;

  // School Letterhead
  const schName = data.school.name.toUpperCase();
  text(page, safe(schName), w / 2 - (schName.length * 4.5), y, { font: doc.bold, size: 18, color: NAVY });
  y -= 18;
  const subAddress = safe(`${data.school.address ?? 'New Delhi'} | CBSE Affiliated`);
  text(page, subAddress, w / 2 - (subAddress.length * 2.2), y, { font: doc.font, size: 9, color: rgb(0.36, 0.39, 0.47) });
  y -= 50;

  // Certificate Header
  const certTitle = 'CERTIFICATE OF ACADEMIC EXCELLENCE';
  text(page, certTitle, w / 2 - (certTitle.length * 4.2), y, { font: doc.bold, size: 15, color: rgb(0.66, 0.47, 0.12) });
  y -= 40;

  // Body Text
  const line1 = 'This certificate is proudly awarded to';
  text(page, line1, w / 2 - (line1.length * 2.8), y, { font: doc.font, size: 11, color: NAVY });
  y -= 35;

  const stName = data.student.name.toUpperCase();
  text(page, safe(stName), w / 2 - (stName.length * 5.5), y, { font: doc.bold, size: 20, color: NAVY });
  y -= 25;

  const classText = `of Class ${data.student.className} (Admission No: ${data.student.admissionNo})`;
  text(page, safe(classText), w / 2 - (classText.length * 2.6), y, { font: doc.font, size: 11, color: NAVY });
  y -= 35;

  const rankText = data.subjectName
    ? `for securing FIRST POSITION in ${data.subjectName.toUpperCase()}`
    : `for securing RANK #${data.rank} in the Overall Class Standings`;
  text(page, safe(rankText), w / 2 - (rankText.length * 3.3), y, { font: doc.bold, size: 12, color: rgb(0.18, 0.42, 0.31) });
  y -= 25;

  const examText = `in the ${data.examTitle} during Academic Session ${data.academicYear}`;
  text(page, safe(examText), w / 2 - (examText.length * 2.7), y, { font: doc.font, size: 11, color: NAVY });
  y -= 20;

  const scoreText = `with an outstanding score of ${data.percentage}%.`;
  text(page, safe(scoreText), w / 2 - (scoreText.length * 3.2), y, { font: doc.bold, size: 11, color: NAVY });
  y -= 80;

  // Signatures & Seals
  const signY = y;
  text(page, `Date: ${data.issueDate}`, MARGIN + 40, signY, { font: doc.font, size: 9, color: NAVY });

  page.drawLine({
    start: { x: w / 2 - 40, y: signY + 15 },
    end: { x: w / 2 + 40, y: signY + 15 },
    thickness: 0.5,
    color: rgb(0.66, 0.47, 0.12),
  });
  text(page, 'SEAL', w / 2 - 12, signY, { font: doc.font, size: 8, color: rgb(0.66, 0.47, 0.12) });

  page.drawLine({
    start: { x: w - MARGIN - 150, y: signY + 15 },
    end: { x: w - MARGIN - 30, y: signY + 15 },
    thickness: 0.75,
    color: NAVY,
  });
  text(page, 'Principal / Head of School', w - MARGIN - 150, signY, { font: doc.bold, size: 9, color: NAVY });

  return doc.pdf.save();
}
