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

export interface AdmissionOfferLetterData {
  school: SchoolHeader;
  offerNumber: string;
  applicationNumber: string;
  date: string; // YYYY-MM-DD
  candidateName: string;
  parentName: string;
  offeredClass: string;
  academicSession: string;
  admissionFeeRupees: number;
  paymentDeadline: string; // YYYY-MM-DD
  signatoryName: string;
  signatoryRole: string;
}

export async function generateAdmissionOfferLetterPdf(
  data: AdmissionOfferLetterData
): Promise<Uint8Array> {
  const doc = await newDoc(`Offer of Admission - ${data.candidateName}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(doc, page, data.school, 'PROVISIONAL OFFER OF ADMISSION');

  // Reference details
  text(page, `Ref No: ${safe(data.offerNumber)}`, MARGIN, y, { font: doc.font, size: 8.5, color: MUTED });
  text(page, `Date: ${safe(data.date)}`, w - MARGIN - 100, y, { font: doc.font, size: 8.5, color: MUTED });
  y -= 22;

  // Addressee
  text(page, 'To,', MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 12;
  text(page, safe(data.parentName), MARGIN, y, { font: doc.bold, size: 9.5, color: NAVY });
  y -= 12;
  text(page, `Parent / Guardian of: ${safe(data.candidateName)} (App No: ${safe(data.applicationNumber)})`, MARGIN, y, {
    font: doc.font,
    size: 8.5,
    color: MUTED,
  });
  y -= 20;

  // Subject Banner
  page.drawRectangle({
    x: MARGIN,
    y: y - 20,
    width: w - MARGIN * 2,
    height: 20,
    color: rgb(0.97, 0.96, 0.94),
  });
  text(
    page,
    `SUBJECT: Provisional Offer of Admission to ${safe(data.offeredClass)} for Academic Session ${safe(data.academicSession)}`,
    MARGIN + 8,
    y - 14,
    { font: doc.bold, size: 8.5, color: NAVY }
  );
  y -= 32;

  // Main Offer Body
  const p1 = `Dear ${safe(data.parentName)},`;
  text(page, p1, MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 16;

  const p2 = `Following the comprehensive evaluation of entrance assessment and credentials, we are pleased to offer provisional admission to your ward, ${safe(data.candidateName)}, into ${safe(data.offeredClass)} at ${safe(data.school.name)} for the academic session ${safe(data.academicSession)}.`;
  text(page, p2, MARGIN, y, { font: doc.font, size: 8.5, color: NAVY });
  y -= 26;

  // Seat Lock & Payment Conditions Box
  page.drawRectangle({
    x: MARGIN,
    y: y - 56,
    width: w - MARGIN * 2,
    height: 56,
    color: rgb(0.99, 0.98, 0.96),
    borderColor: rgb(0.66, 0.47, 0.12), // Brass accent border
    borderWidth: 0.75,
  });

  text(page, 'IMPORTANT SEAT LOCK & ADMISSION FEE SCHEDULE', MARGIN + 8, y - 14, {
    font: doc.bold,
    size: 8.5,
    color: NAVY,
  });
  text(
    page,
    `Admission & Term Fee Payable: INR ${data.admissionFeeRupees.toLocaleString('en-IN')}`,
    MARGIN + 8,
    y - 28,
    { font: doc.bold, size: 8.5, color: NAVY }
  );
  text(
    page,
    `Provisional Seat Lock Expiration: ${safe(data.paymentDeadline)} (strictly by 5:00 PM)`,
    MARGIN + 8,
    y - 42,
    { font: doc.font, size: 8.5, color: rgb(0.55, 0.18, 0.22) } // Oxblood urgency
  );
  y -= 70;

  // Conditions
  text(page, 'TERMS AND ENROLLMENT REQUIREMENTS', MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 14;

  const terms = [
    '1. Remit the admission fee via the online portal or school accounts counter on or before the deadline.',
    '2. Submit original Transfer Certificate (countersigned by competent authority) and Character Certificate.',
    '3. Submit certified copy of Birth Certificate, Aadhaar card, and the student medical fitness record.',
    '4. Failure to remit fees within the stipulated deadline will lead to automatic release of the seat to the waiting list.',
  ];

  for (const term of terms) {
    text(page, term, MARGIN + 4, y, { font: doc.font, size: 8, color: NAVY });
    y -= 14;
  }
  y -= 18;

  // Congratulations & Signatures
  text(
    page,
    'We warmly welcome you and your child into our school community and look forward to an enriching educational journey.',
    MARGIN,
    y,
    { font: doc.font, size: 8, color: NAVY }
  );
  y -= 36;

  text(page, 'Yours sincerely,', MARGIN, y, { font: doc.font, size: 8.5, color: NAVY });
  y -= 22;
  text(page, safe(data.signatoryName), MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 12;
  text(page, safe(data.signatoryRole), MARGIN, y, { font: doc.font, size: 8, color: MUTED });
  text(page, safe(data.school.name), MARGIN, y - 10, { font: doc.font, size: 8, color: MUTED });
  y -= 30;

  // Tear-off Acceptance Slip
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: w - MARGIN, y },
    thickness: 0.75,
    dashArray: [4, 3],
    color: LINE,
  });
  text(page, '- - - - - - - - - - - - - - - - - - - - - - - PARENT ACCEPTANCE & ENROLLMENT ACKNOWLEDGEMENT - - - - - - - - - - - - - - - - - - - - - - -', MARGIN + 10, y + 4, {
    font: doc.font,
    size: 6.5,
    color: MUTED,
  });
  y -= 16;

  page.drawRectangle({
    x: MARGIN,
    y: y - 48,
    width: w - MARGIN * 2,
    height: 48,
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `I, ${safe(data.parentName)}, accept the admission offer for ${safe(data.candidateName)} into ${safe(data.offeredClass)}.`, MARGIN + 8, y - 14, {
    font: doc.font,
    size: 7.5,
    color: NAVY,
  });
  text(page, `Fee Paid Ref / Transaction ID: ______________________    Date: _________________`, MARGIN + 8, y - 28, {
    font: doc.font,
    size: 7.5,
    color: MUTED,
  });
  text(page, 'Parent Signature: ________________________________', w - MARGIN - 210, y - 40, {
    font: doc.font,
    size: 7.5,
    color: NAVY,
  });

  footer(doc, page);

  return doc.pdf.save();
}

