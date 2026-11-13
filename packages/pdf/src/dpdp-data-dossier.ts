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

export interface DpdpDataDossierData {
  school: SchoolHeader;
  requestId: string;
  requestDate: string;
  completionDate: string;
  student: {
    name: string;
    admissionNumber: string;
    classGrade: string;
    dob: string;
    fatherName: string;
    motherName: string;
    registeredPhone: string;
    residentialAddress: string;
  };
  consentedPurposes: string[];
  attendanceSummary: {
    totalWorkingDays: number;
    daysPresent: number;
    attendancePercent: number;
  };
  examRecords: Array<{
    term: string;
    percentage: number;
    grade: string;
  }>;
  feeHistory: {
    totalBilledRupees: number;
    totalPaidRupees: number;
    duesRupees: number;
  };
  grievanceOfficer: string;
}

export async function generateDpdpDataDossierPdf(
  data: DpdpDataDossierData
): Promise<Uint8Array> {
  const doc = await newDoc(`DPDP Data Principal Access Dossier - ${data.student.name}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(
    doc,
    page,
    data.school,
    'DATA PRINCIPAL ACCESS REQUEST (DSAR) EXPORT DOSSIER'
  );

  // Statutory reference banner
  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: w - 2 * MARGIN,
    height: 18,
    color: rgb(0.96, 0.96, 0.94),
    borderColor: LINE,
    borderWidth: 0.5,
  });
  text(
    page,
    `FURNISHED UNDER SECTION 11 OF THE DIGITAL PERSONAL DATA PROTECTION ACT, 2023`,
    MARGIN + 8,
    y - 12,
    { font: doc.bold, size: 7.5, color: NAVY }
  );
  y -= 30;

  // Metadata block
  text(page, `Request ID: ${safe(data.requestId)}`, MARGIN, y, { font: doc.font, size: 8, color: MUTED });
  text(page, `Request Date: ${safe(data.requestDate)}`, MARGIN + 180, y, { font: doc.font, size: 8, color: MUTED });
  text(page, `Export Date: ${safe(data.completionDate)}`, w - MARGIN - 120, y, { font: doc.font, size: 8, color: MUTED });
  y -= 18;

  // Student Particulars
  text(page, '1. VERIFIED DATA PRINCIPAL PARTICULARS', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;

  const rows = [
    ['Candidate Name:', data.student.name, 'Admission No:', data.student.admissionNumber],
    ['Date of Birth:', data.student.dob, 'Enrolled Class:', data.student.classGrade],
    ['Father / Guardian:', data.student.fatherName, 'Mother:', data.student.motherName],
    ['Registered Phone:', data.student.registeredPhone, 'Address on Record:', data.student.residentialAddress],
  ];

  for (const [k1, v1, k2, v2] of rows) {
    text(page, k1, MARGIN + 10, y, { font: doc.font, size: 8, color: MUTED });
    text(page, safe(v1), MARGIN + 100, y, { font: doc.bold, size: 8, color: NAVY });
    text(page, k2, MARGIN + 260, y, { font: doc.font, size: 8, color: MUTED });
    text(page, safe(v2), MARGIN + 350, y, { font: doc.bold, size: 8, color: NAVY });
    y -= 14;
  }
  y -= 10;

  // Active Consents
  text(page, '2. VERIFIABLE PARENTAL CONSENT PURPOSES ON RECORD', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;
  text(
    page,
    `Active Processing Purposes: ${safe(data.consentedPurposes.join(' • '))}`,
    MARGIN + 10,
    y,
    { font: doc.font, size: 8, color: NAVY }
  );
  y -= 22;

  // Academic & Attendance Summary
  text(page, '3. CURRICULUM, ATTENDANCE & EXAMINATION SUMMARY', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;
  text(
    page,
    `Attendance Record: ${data.attendanceSummary.daysPresent} days present out of ${data.attendanceSummary.totalWorkingDays} instructional days (${data.attendanceSummary.attendancePercent.toFixed(1)}%)`,
    MARGIN + 10,
    y,
    { font: doc.font, size: 8, color: NAVY }
  );
  y -= 14;

  for (const rec of data.examRecords) {
    text(
      page,
      `• ${rec.term}: Score ${rec.percentage.toFixed(1)}% | Grade: ${rec.grade}`,
      MARGIN + 10,
      y,
      { font: doc.font, size: 8, color: MUTED }
    );
    y -= 12;
  }
  y -= 10;

  // Financial Ledger Balance
  text(page, '4. INSTITUTIONAL FEE LEDGER SUMMARY', MARGIN, y, { font: doc.bold, size: 9, color: NAVY });
  y -= 14;
  text(
    page,
    `Total Invoiced: Rs. ${data.feeHistory.totalBilledRupees.toLocaleString('en-IN')}  |  Paid: Rs. ${data.feeHistory.totalPaidRupees.toLocaleString('en-IN')}  |  Outstanding Dues: Rs. ${data.feeHistory.duesRupees.toLocaleString('en-IN')}`,
    MARGIN + 10,
    y,
    { font: doc.font, size: 8, color: NAVY }
  );
  y -= 36;

  // Grievance Officer Certificate Signoff
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: w - MARGIN, y },
    color: LINE,
    thickness: 0.5,
  });
  y -= 16;

  text(
    page,
    'Certified that the above records comprise the full inventory of personal data held under institutional custody.',
    MARGIN,
    y,
    { font: doc.font, size: 7.5, color: MUTED }
  );
  y -= 26;

  text(page, safe(data.grievanceOfficer), w - MARGIN - 160, y, { font: doc.bold, size: 8.5, color: NAVY });
  y -= 10;
  text(page, 'Data Protection & Grievance Redressal Officer', w - MARGIN - 160, y, { font: doc.font, size: 7.5, color: MUTED });

  footer(doc, page, 'Statutory DSAR Personal Data Inventory Export');
  return doc.pdf.save();
}
