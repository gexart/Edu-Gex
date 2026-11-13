import { rgb } from 'pdf-lib';
import { newDoc, text, safe, type SchoolHeader, NAVY, MUTED, LINE } from './base';

export interface VisitorBadgeData {
  school: SchoolHeader;
  pass: {
    passNumber: string;
    visitorName: string;
    phone: string;
    purpose: string;
    hostName: string;
    studentName?: string | null;
    checkInTime: string;
    validUntil: string;
  };
}

/**
 * Standard Visitor Badge Dimensions (90mm x 60mm = 255pt x 170pt)
 */
export const VISITOR_BADGE_WIDTH = 255.0;
export const VISITOR_BADGE_HEIGHT = 170.0;

export async function generateVisitorBadgePdf(data: VisitorBadgeData): Promise<Uint8Array> {
  const doc = await newDoc(`Visitor Pass - ${data.pass.passNumber}`);
  const page = doc.pdf.addPage([VISITOR_BADGE_WIDTH, VISITOR_BADGE_HEIGHT]);

  const [w, h] = [VISITOR_BADGE_WIDTH, VISITOR_BADGE_HEIGHT];
  const redAlert = rgb(0.55, 0.18, 0.22); // Oxblood banner

  // Header band
  page.drawRectangle({
    x: 0,
    y: h - 34,
    width: w,
    height: 34,
    color: redAlert,
  });

  text(page, data.school.name.toUpperCase(), w / 2, h - 16, {
    font: doc.bold,
    size: 8.5,
    color: rgb(1, 1, 1),
    align: 'center',
    maxWidth: w - 20,
  });

  text(page, 'VISITOR SECURITY PASS', w / 2, h - 27, {
    font: doc.font,
    size: 6.5,
    color: rgb(0.95, 0.95, 0.95),
    align: 'center',
  });

  // Pass Number Pill
  page.drawRectangle({
    x: 14,
    y: h - 60,
    width: 80,
    height: 18,
    color: rgb(0.95, 0.95, 0.96),
    borderColor: LINE,
    borderWidth: 0.5,
  });

  text(page, safe(data.pass.passNumber), 54, h - 53, {
    font: doc.bold,
    size: 8,
    color: NAVY,
    align: 'center',
  });

  text(page, `Date: ${safe(data.pass.checkInTime.substring(0, 10))}`, w - 14, h - 53, {
    font: doc.font,
    size: 7.5,
    color: MUTED,
    align: 'right',
  });

  // Visitor Particulars
  let y = h - 76;
  text(page, safe(data.pass.visitorName), 14, y, {
    font: doc.bold,
    size: 11,
    color: NAVY,
    maxWidth: w - 28,
  });

  y -= 14;
  text(page, `Phone: ${safe(data.pass.phone)}`, 14, y, { font: doc.font, size: 7.5, color: NAVY });

  y -= 12;
  text(page, `Host / Visiting: ${safe(data.pass.hostName)}${data.pass.studentName ? ` (Ward: ${safe(data.pass.studentName)})` : ''}`, 14, y, {
    font: doc.bold,
    size: 7.5,
    color: NAVY,
  });

  y -= 12;
  text(page, `Purpose: ${safe(data.pass.purpose)}`, 14, y, { font: doc.font, size: 7.5, color: MUTED });

  y -= 12;
  text(page, `Check-in: ${safe(data.pass.checkInTime.substring(11, 16) || 'Entry')}  •  Valid Until: ${safe(data.pass.validUntil)}`, 14, y, {
    font: doc.font,
    size: 7,
    color: redAlert,
  });

  // Footer bar
  page.drawRectangle({
    x: 0,
    y: 0,
    width: w,
    height: 14,
    color: rgb(0.94, 0.93, 0.91),
  });

  text(page, 'MUST BE DISPLAYED PROMINENTLY • RETURN AT EXIT GATE', w / 2, 4, {
    font: doc.bold,
    size: 5.5,
    color: NAVY,
    align: 'center',
  });

  return doc.pdf.save();
}

