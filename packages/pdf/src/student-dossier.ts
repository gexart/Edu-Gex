import { rgb } from 'pdf-lib';
import {
  newDoc,
  text,
  header,
  footer,
  safe,
  type SchoolHeader,
  A4,
  MARGIN,
  NAVY,
  MUTED,
  LINE,
} from './base';

export interface StudentDossierData {
  school: SchoolHeader;
  student: {
    admissionNo: string;
    rollNo?: string | null;
    fullName: string;
    className: string;
    sectionName: string;
    dob: string;
    gender: string;
    bloodGroup?: string | null;
    houseName?: string | null;
    admissionDate: string;
    primaryGuardianName: string;
    emergencyPhone: string;
    address?: string | null;
  };
  metrics: {
    overallAttendanceRate: number;
    cumulativeCgpa: number;
    totalConductPoints: number;
    totalAchievements: number;
  };
  academics: Array<{
    academicYear: string;
    examName: string;
    totalMarks: number;
    obtainedMarks: number;
    percentage: number;
    grade: string;
    rank?: number | null;
    status: string;
  }>;
  health: {
    allergies?: string | null;
    knownConditions?: string | null;
    bmi?: number | null;
    infirmaryVisitsCount: number;
    lastScreeningDate?: string | null;
  };
  achievements: Array<{
    date: string;
    activityType: string;
    title: string;
    position: string;
  }>;
}

export async function generateStudentDossierPdf(data: StudentDossierData): Promise<Uint8Array> {
  const doc = await newDoc(`Student Cumulative Dossier - ${data.student.admissionNo}`);
  const page = doc.pdf.addPage(A4);
  const [w] = A4;

  let y = await header(doc, page, data.school, 'CUMULATIVE STUDENT DOSSIER');

  // Student Profile Summary Box
  const boxH = 92;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxH,
    width: w - MARGIN * 2,
    height: boxH,
    color: rgb(0.98, 0.98, 0.97),
    borderColor: LINE,
    borderWidth: 1,
  });

  // Photo placeholder box
  page.drawRectangle({
    x: MARGIN + 12,
    y: y - boxH + 12,
    width: 55,
    height: 68,
    color: rgb(1, 1, 1),
    borderColor: LINE,
    borderWidth: 1,
  });
  text(page, 'PHOTO', MARGIN + 39, y - boxH + 42, {
    font: doc.font,
    size: 7,
    color: MUTED,
    align: 'center',
  });

  // Student Particulars
  const col1X = MARGIN + 80;
  const col2X = MARGIN + 280;
  let py = y - 22;

  text(page, safe(data.student.fullName), col1X, py, {
    font: doc.bold,
    size: 13,
    color: NAVY,
  });
  py -= 15;

  text(page, `Admission No: ${safe(data.student.admissionNo)}`, col1X, py, { font: doc.font, size: 8.5 });
  text(page, `Class & Section: ${safe(data.student.className)} - ${safe(data.student.sectionName)}`, col2X, py, { font: doc.font, size: 8.5 });
  py -= 12;

  text(page, `Date of Birth: ${safe(data.student.dob)} (${safe(data.student.gender)})`, col1X, py, { font: doc.font, size: 8.5 });
  text(page, `Blood Group: ${safe(data.student.bloodGroup || 'N/A')} | House: ${safe(data.student.houseName || 'N/A')}`, col2X, py, { font: doc.font, size: 8.5 });
  py -= 12;

  text(page, `Primary Guardian: ${safe(data.student.primaryGuardianName)}`, col1X, py, { font: doc.font, size: 8.5 });
  text(page, `Emergency Phone: ${safe(data.student.emergencyPhone)}`, col2X, py, { font: doc.bold, size: 8.5, color: NAVY });
  py -= 12;

  text(page, `Enrolled Since: ${safe(data.student.admissionDate)}`, col1X, py, { font: doc.font, size: 8.5, color: MUTED });

  y -= boxH + 20;

  // Key Longitudinal Indicators Card Grid
  const cardW = (w - MARGIN * 2 - 30) / 4;
  const cards = [
    { label: 'ATTENDANCE RATE', value: `${data.metrics.overallAttendanceRate}%`, color: data.metrics.overallAttendanceRate >= 75 ? rgb(0.18, 0.42, 0.31) : rgb(0.55, 0.18, 0.22) },
    { label: 'CUMULATIVE CGPA', value: `${data.metrics.cumulativeCgpa}`, color: NAVY },
    { label: 'CONDUCT POINTS', value: `+${data.metrics.totalConductPoints}`, color: rgb(0.18, 0.42, 0.31) },
    { label: 'HONOURS / AWARDS', value: `${data.metrics.totalAchievements}`, color: rgb(0.66, 0.47, 0.12) },
  ];

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) continue;
    const cx = MARGIN + i * (cardW + 10);
    page.drawRectangle({
      x: cx,
      y: y - 36,
      width: cardW,
      height: 36,
      color: rgb(0.97, 0.97, 0.98),
      borderColor: LINE,
      borderWidth: 0.5,
    });
    text(page, card.label, cx + cardW / 2, y - 14, { font: doc.font, size: 6.5, color: MUTED, align: 'center' });
    text(page, card.value, cx + cardW / 2, y - 28, { font: doc.bold, size: 11, color: card.color, align: 'center' });
  }

  y -= 54;

  // Section 1: Academic Progression History
  text(page, 'ACADEMIC PROGRESSION RECORD', MARGIN, y, { font: doc.bold, size: 9.5, color: NAVY });
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: w - MARGIN, y }, color: LINE, thickness: 1 });
  y -= 14;

  // Table header
  page.drawRectangle({ x: MARGIN, y: y - 16, width: w - MARGIN * 2, height: 16, color: rgb(0.93, 0.92, 0.89) });
  text(page, 'ACADEMIC SESSION', MARGIN + 8, y - 11, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'EXAMINATION', MARGIN + 120, y - 11, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'MARKS OBTAINED', MARGIN + 260, y - 11, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'PERCENTAGE', MARGIN + 350, y - 11, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'GRADE', MARGIN + 430, y - 11, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, 'STATUS', MARGIN + 480, y - 11, { font: doc.bold, size: 7.5, color: NAVY });

  y -= 18;

  if (data.academics.length === 0) {
    text(page, 'No official examination records available.', MARGIN + 10, y - 12, { font: doc.font, size: 8, color: MUTED });
    y -= 20;
  } else {
    for (const ac of data.academics) {
      page.drawLine({ start: { x: MARGIN, y: y - 14 }, end: { x: w - MARGIN, y: y - 14 }, color: rgb(0.92, 0.92, 0.92), thickness: 0.5 });
      text(page, safe(ac.academicYear), MARGIN + 8, y - 10, { font: doc.font, size: 7.5 });
      text(page, safe(ac.examName), MARGIN + 120, y - 10, { font: doc.font, size: 7.5 });
      text(page, `${ac.obtainedMarks} / ${ac.totalMarks}`, MARGIN + 260, y - 10, { font: doc.bold, size: 7.5 });
      text(page, `${ac.percentage}%`, MARGIN + 350, y - 10, { font: doc.bold, size: 7.5 });
      text(page, safe(ac.grade), MARGIN + 430, y - 10, { font: doc.bold, size: 7.5 });
      text(page, safe(ac.status.toUpperCase()), MARGIN + 480, y - 10, {
        font: doc.bold,
        size: 7.5,
        color: ac.status.toLowerCase() === 'pass' ? rgb(0.18, 0.42, 0.31) : rgb(0.55, 0.18, 0.22),
      });
      y -= 16;
    }
  }

  y -= 14;

  // Section 2: Health Profile & Co-Curricular Honours
  text(page, 'HEALTH & CO-CURRICULAR PROFILE', MARGIN, y, { font: doc.bold, size: 9.5, color: NAVY });
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: w - MARGIN, y }, color: LINE, thickness: 1 });
  y -= 14;

  const halfW = (w - MARGIN * 2 - 20) / 2;

  // Health Summary Box (Left)
  page.drawRectangle({ x: MARGIN, y: y - 70, width: halfW, height: 70, color: rgb(0.99, 0.99, 0.99), borderColor: LINE, borderWidth: 0.5 });
  text(page, 'HEALTH & INFIRMARY RECORD', MARGIN + 10, y - 12, { font: doc.bold, size: 7.5, color: NAVY });
  text(page, `Known Allergies: ${safe(data.health.allergies || 'None recorded')}`, MARGIN + 10, y - 25, { font: doc.font, size: 7 });
  text(page, `Medical Conditions: ${safe(data.health.knownConditions || 'Normal')}`, MARGIN + 10, y - 37, { font: doc.font, size: 7 });
  text(page, `Infirmary Visits (Year to date): ${data.health.infirmaryVisitsCount}`, MARGIN + 10, y - 49, { font: doc.font, size: 7 });
  text(page, `Latest Screening: ${safe(data.health.lastScreeningDate || 'Annual checkup up-to-date')}`, MARGIN + 10, y - 61, { font: doc.font, size: 7, color: MUTED });

  // Co-curricular Box (Right)
  const rightX = MARGIN + halfW + 20;
  page.drawRectangle({ x: rightX, y: y - 70, width: halfW, height: 70, color: rgb(0.99, 0.99, 0.99), borderColor: LINE, borderWidth: 0.5 });
  text(page, 'CO-CURRICULAR ACHIEVEMENTS', rightX + 10, y - 12, { font: doc.bold, size: 7.5, color: NAVY });

  if (data.achievements.length === 0) {
    text(page, 'Participating in ongoing house and sports events.', rightX + 10, y - 28, { font: doc.font, size: 7, color: MUTED });
  } else {
    let achY = y - 25;
    for (const ach of data.achievements.slice(0, 3)) {
      text(page, `• [${safe(ach.date)}] ${safe(ach.title)} (${safe(ach.position)})`, rightX + 10, achY, { font: doc.font, size: 7, maxWidth: halfW - 20 });
      achY -= 12;
    }
  }

  y -= 90;

  // Principal Signature Block
  const sigY = 65;
  page.drawLine({ start: { x: w - MARGIN - 140, y: sigY + 15 }, end: { x: w - MARGIN, y: sigY + 15 }, color: NAVY, thickness: 0.75 });
  text(page, 'PRINCIPAL / HEAD OF SCHOOL', w - MARGIN - 70, sigY + 4, { font: doc.bold, size: 7.5, color: NAVY, align: 'center' });
  text(page, 'Official Institutional Seal', w - MARGIN - 70, sigY - 6, { font: doc.font, size: 6.5, color: MUTED, align: 'center' });

  text(page, `Generated: ${new Date().toISOString().substring(0, 10)}  •  EduGex School Management Platform`, MARGIN, sigY - 6, {
    font: doc.font,
    size: 6.5,
    color: MUTED,
  });

  footer(doc, page);
  return doc.pdf.save();
}
