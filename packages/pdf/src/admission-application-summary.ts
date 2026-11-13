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

export interface AdmissionApplicationSummaryData {
  school: SchoolHeader;
  applicationNumber: string;
  seekingClass: string;
  academicSession: string;
  applicantFirstName: string;
  applicantLastName: string;
  dob: string;
  gender: string;
  category: string;
  fatherName: string;
  fatherPhone: string;
  fatherEmail?: string;
  fatherOccupation?: string;
  motherName: string;
  motherPhone?: string;
  residentialAddress: string;
  previousSchool?: string;
  previousPercentage?: number;
  hasSibling: boolean;
  isStaffWard: boolean;
  uploadedDocuments: Array<{
    name: string;
    status: string;
  }>;
  eSignatureName: string;
  submissionDate: string;
  applicationFeePaid: boolean;
  feeReceiptNumber?: string;
}

export async function generateAdmissionApplicationSummaryPdf(
  data: AdmissionApplicationSummaryData
): Promise<Uint8Array> {
  const doc = await newDoc(`Application Summary - ${data.applicationNumber}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(doc, page, data.school, 'ADMISSION APPLICATION SUMMARY');

  // Metadata strip
  page.drawRectangle({
    x: MARGIN,
    y: y - 24,
    width: w - MARGIN * 2,
    height: 24,
    color: rgb(0.97, 0.96, 0.94),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `APPLICATION NO: ${safe(data.applicationNumber)}`, MARGIN + 8, y - 16, {
    font: doc.bold,
    size: 9,
    color: NAVY,
  });
  text(page, `CLASS: ${safe(data.seekingClass)}`, MARGIN + 220, y - 16, {
    font: doc.font,
    size: 8.5,
    color: NAVY,
  });
  text(page, `SESSION: ${safe(data.academicSession)}`, w - MARGIN - 130, y - 16, {
    font: doc.font,
    size: 8.5,
    color: MUTED,
  });
  y -= 34;

  // Applicant Photo Box on right side
  const photoW = 75;
  const photoH = 90;
  const photoX = w - MARGIN - photoW;
  const photoY = y - photoH + 10;
  page.drawRectangle({
    x: photoX,
    y: photoY,
    width: photoW,
    height: photoH,
    borderColor: LINE,
    borderWidth: 0.75,
    color: rgb(0.98, 0.98, 0.98),
  });
  text(page, 'PASSPORT', photoX + 15, photoY + 50, { font: doc.font, size: 7, color: MUTED });
  text(page, 'PHOTO', photoX + 24, photoY + 38, { font: doc.font, size: 7, color: MUTED });

  // Section 1: Candidate Details (Left of photo)
  text(page, '1. CANDIDATE PROFILE', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;

  const drawRow = (label: string, val: string, currY: number) => {
    text(page, label, MARGIN + 4, currY, { font: doc.font, size: 8, color: MUTED });
    text(page, safe(val), MARGIN + 120, currY, { font: doc.bold, size: 8.5, color: NAVY });
  };

  drawRow('Full Name:', `${data.applicantFirstName} ${data.applicantLastName}`, y);
  y -= 14;
  drawRow('Date of Birth:', `${data.dob} (DOB)`, y);
  y -= 14;
  drawRow('Gender / Category:', `${data.gender} / ${data.category.toUpperCase()}`, y);
  y -= 14;
  drawRow('Previous School:', data.previousSchool || 'First-time Admission / None', y);
  y -= 14;
  if (data.previousPercentage) {
    drawRow('Previous Marks:', `${data.previousPercentage}%`, y);
    y -= 14;
  }
  drawRow('Sibling / Staff Ward:', `${data.hasSibling ? 'Yes (Sibling)' : 'No'} | ${data.isStaffWard ? 'Yes (Staff Ward)' : 'No'}`, y);
  y -= 22;

  // Section 2: Parent & Guardian Information
  text(page, '2. PARENT & GUARDIAN DETAILS', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;

  page.drawRectangle({
    x: MARGIN,
    y: y - 56,
    width: w - MARGIN * 2,
    height: 56,
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, `Father Name: ${safe(data.fatherName)}`, MARGIN + 8, y - 14, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, `Phone: ${safe(data.fatherPhone)}`, MARGIN + 220, y - 14, { font: doc.font, size: 8, color: MUTED });
  if (data.fatherOccupation) {
    text(page, `Occupation: ${safe(data.fatherOccupation)}`, MARGIN + 360, y - 14, { font: doc.font, size: 8, color: MUTED });
  }

  text(page, `Mother Name: ${safe(data.motherName)}`, MARGIN + 8, y - 28, { font: doc.bold, size: 8.5, color: NAVY });
  if (data.motherPhone) {
    text(page, `Phone: ${safe(data.motherPhone)}`, MARGIN + 220, y - 28, { font: doc.font, size: 8, color: MUTED });
  }

  text(page, `Residential Address: ${safe(data.residentialAddress)}`, MARGIN + 8, y - 44, { font: doc.font, size: 8, color: NAVY });
  y -= 68;

  // Section 3: Uploaded Documents Verification Checklist
  text(page, '3. ENCLOSED DOCUMENTS CHECKLIST', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;

  const docBoxH = 50;
  page.drawRectangle({
    x: MARGIN,
    y: y - docBoxH,
    width: w - MARGIN * 2,
    height: docBoxH,
    borderColor: LINE,
    borderWidth: 0.5,
  });

  const docs = data.uploadedDocuments.length > 0 ? data.uploadedDocuments : [
    { name: 'Birth Certificate', status: 'Submitted' },
    { name: 'Previous Academic Record', status: 'Submitted' },
    { name: 'Aadhaar / Identity Proof', status: 'Submitted' },
    { name: 'Passport Photograph', status: 'Submitted' },
  ];

  let docX = MARGIN + 8;
  let docY = y - 14;
  docs.slice(0, 6).forEach((docItem, idx) => {
    if (idx === 3) {
      docX = MARGIN + 8;
      docY -= 20;
    }
    const checkSymbol = '[X]';
    text(page, `${checkSymbol} ${docItem.name}`, docX, docY, { font: doc.font, size: 8, color: NAVY });
    text(page, `(${docItem.status})`, docX + 110, docY, { font: doc.bold, size: 7.5, color: MUTED });
    docX += 165;
  });
  y -= 62;

  // Section 4: Declaration & E-Signature
  text(page, '4. DECLARATION BY PARENT / GUARDIAN', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 12;

  const declText =
    'I hereby declare that all particulars stated in this application are true and correct to the best of my knowledge. I understand that false statements or document anomalies will lead to cancellation of admission. I agree to abide by school regulations, fees schedule, and code of conduct.';
  text(page, declText, MARGIN, y, { font: doc.font, size: 7.5, color: MUTED });
  y -= 26;

  text(page, `Electronically Signed By: ${safe(data.eSignatureName)}`, MARGIN, y, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, `Date of Submission: ${safe(data.submissionDate)}`, w - MARGIN - 160, y, { font: doc.font, size: 8, color: MUTED });
  y -= 26;

  // Section 5: Tear-off Official Receipt Slip
  // Perforated line
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: w - MARGIN, y },
    thickness: 0.75,
    dashArray: [4, 3],
    color: LINE,
  });
  text(page, '- - - - - - - - - - - - - - - - - - - - - - - TEAR-OFF ADMISSION DESK RECEIPT SLIP - - - - - - - - - - - - - - - - - - - - - - -', MARGIN + 20, y + 4, {
    font: doc.font,
    size: 6.5,
    color: MUTED,
  });
  y -= 18;

  page.drawRectangle({
    x: MARGIN,
    y: y - 56,
    width: w - MARGIN * 2,
    height: 56,
    borderColor: LINE,
    borderWidth: 0.5,
    color: rgb(0.98, 0.98, 0.97),
  });

  text(page, `${safe(data.school.name)} - ADMISSION DESK RECEIPT`, MARGIN + 8, y - 14, { font: doc.bold, size: 8.5, color: NAVY });
  text(page, `App No: ${safe(data.applicationNumber)}`, MARGIN + 8, y - 28, { font: doc.bold, size: 8, color: NAVY });
  text(page, `Candidate: ${safe(data.applicantFirstName)} ${safe(data.applicantLastName)}`, MARGIN + 140, y - 28, { font: doc.font, size: 8, color: NAVY });
  text(page, `Class: ${safe(data.seekingClass)}`, MARGIN + 310, y - 28, { font: doc.font, size: 8, color: NAVY });

  const feeStatus = data.applicationFeePaid ? `PAID (Ref: ${data.feeReceiptNumber || 'TXN-APP-OK'})` : 'PENDING';
  text(page, `Fee Status: ${feeStatus}`, MARGIN + 8, y - 44, { font: doc.font, size: 8, color: NAVY });
  text(page, 'Authorised Admissions Officer Seal & Sign', w - MARGIN - 180, y - 44, { font: doc.bold, size: 7.5, color: MUTED });

  footer(doc, page);

  return doc.pdf.save();
}
