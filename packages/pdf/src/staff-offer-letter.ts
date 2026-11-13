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

export interface StaffOfferLetterData {
  school: SchoolHeader;
  referenceNumber: string;
  date: string; // YYYY-MM-DD
  candidateName: string;
  designation: string;
  department: string;
  reportingDate: string;
  basicSalaryMonthlyRupees: number;
  grossSalaryMonthlyRupees: number;
  probationMonths: number;
  signatoryName: string;
  signatoryTitle: string;
}

export async function generateStaffOfferLetterPdf(data: StaffOfferLetterData): Promise<Uint8Array> {
  const doc = await newDoc(`Offer of Appointment - ${data.candidateName}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(doc, page, data.school, 'LETTER OF FORMAL APPOINTMENT');

  // Ref No & Date
  text(page, `Ref No: ${safe(data.referenceNumber)}`, MARGIN, y, { font: doc.font, size: 8.5, color: MUTED });
  text(page, `Date: ${safe(data.date)}`, w - MARGIN - 100, y, { font: doc.font, size: 8.5, color: MUTED });
  y -= 22;

  // Candidate Address Block
  text(page, 'To,', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 12;
  text(page, safe(data.candidateName), MARGIN, y, { font: doc.bold, size: 10, color: NAVY });
  y -= 12;
  text(page, `Candidate for: ${safe(data.designation)}`, MARGIN, y, { font: doc.font, size: 8.5, color: MUTED });
  y -= 20;

  // Subject
  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: w - MARGIN * 2,
    height: 18,
    color: rgb(0.97, 0.96, 0.94),
  });
  text(
    page,
    `SUBJECT: Offer of Appointment for the Position of ${safe(data.designation)}`,
    MARGIN + 8,
    y - 13,
    { font: doc.bold, size: 8.5, color: NAVY }
  );
  y -= 30;

  // Opening Paragraph
  const p1 = `Dear ${safe(data.candidateName)}, with reference to your recent interview and credentials, the Board of Management is pleased to offer you the position of ${safe(data.designation)} in the Department of ${safe(data.department)} at ${safe(data.school.name)}.`;
  text(page, p1, MARGIN, y, { font: doc.font, size: 8.5, color: NAVY });
  y -= 24;

  // Terms and Compensation Table Box
  const tableH = 92;
  page.drawRectangle({
    x: MARGIN,
    y: y - tableH,
    width: w - MARGIN * 2,
    height: tableH,
    borderColor: LINE,
    borderWidth: 0.75,
  });

  const terms = [
    ['Designation & Department:', `${safe(data.designation)} (${safe(data.department)})`],
    ['Effective Date of Joining:', safe(data.reportingDate)],
    ['Probationary Period:', `${data.probationMonths} Calendar Months`],
    ['Basic Monthly Salary:', `Rs. ${data.basicSalaryMonthlyRupees.toLocaleString('en-IN')}/-`],
    ['Gross Monthly Compensation:', `Rs. ${data.grossSalaryMonthlyRupees.toLocaleString('en-IN')}/-`],
    ['Statutory Deductions:', 'Provident Fund (PF) & Professional Tax as per Government of India norms'],
  ];

  let termY = y - 14;
  for (const [k, v] of terms) {
    if (!k || !v) continue;
    text(page, k, MARGIN + 12, termY, { font: doc.bold, size: 8, color: MUTED });
    text(page, v, MARGIN + 160, termY, { font: doc.font, size: 8, color: NAVY });
    termY -= 14;
  }
  y -= tableH + 18;

  // Conditions
  const conditions = [
    '1. Your service is subject to verification of character certificates, degree credentials, and police clearance.',
    '2. You shall adhere strictly to institutional child protection guidelines, POCSO Act regulations, and code of conduct.',
    '3. Termination during probation requires 30 days notice or pay in lieu thereof by either party.',
  ];

  text(page, 'Terms & Regulatory Conditions:', MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 12;
  for (const c of conditions) {
    text(page, safe(c), MARGIN + 4, y, { font: doc.font, size: 8, color: MUTED });
    y -= 12;
  }
  y -= 24;

  // Signatures
  text(page, 'Sincerely,', MARGIN, y, { font: doc.font, size: 8.5, color: NAVY });
  y -= 28;
  text(page, safe(data.signatoryName), MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 11;
  text(page, safe(data.signatoryTitle), MARGIN, y, { font: doc.font, size: 8, color: MUTED });
  text(page, safe(data.school.name), MARGIN, y - 10, { font: doc.font, size: 8, color: MUTED });

  // Acceptance block on right
  text(page, 'ACCEPTED & CONFIRMED:', w - MARGIN - 180, y + 28, { font: doc.bold, size: 8, color: NAVY });
  page.drawLine({
    start: { x: w - MARGIN - 180, y: y - 8 },
    end: { x: w - MARGIN, y: y - 8 },
    thickness: 0.75,
    color: LINE,
  });
  text(page, "Candidate's Signature & Date", w - MARGIN - 180, y - 18, { font: doc.font, size: 7.5, color: MUTED });

  footer(doc, page);
  return doc.pdf.save();
}
