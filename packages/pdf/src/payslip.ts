import {
  A4,
  MARGIN,
  newDoc,
  header,
  footer,
  text,
  LINE,
  MUTED,
  NAVY,
  type SchoolHeader,
} from './base.ts';

export interface PayslipItem {
  name: string;
  amount: string; // formatted INR e.g. "₹45,000.00"
}

export interface PayslipData {
  school: SchoolHeader;
  payslipMonthYear: string; // e.g. "October 2026"
  payslipNumber: string; // e.g. "PS-2026-10-042"
  disbursementDate?: string;
  staff: {
    name: string;
    employeeCode: string;
    designation: string;
    department?: string;
    bankName?: string;
    bankAccountNumber?: string;
    pan?: string;
    pfUan?: string;
  };
  attendance: {
    totalWorkingDays: number;
    daysWorked: number;
    unpaidLeaveDays: number;
  };
  earnings: PayslipItem[];
  deductions: PayslipItem[];
  grossEarnings: string;
  totalDeductions: string;
  netPay: string;
  netPayInWords?: string;
}

export async function generatePayslipPdf(data: PayslipData): Promise<Uint8Array> {
  const doc = await newDoc(`Salary Slip - ${data.staff.name} - ${data.payslipMonthYear}`);
  const page = doc.pdf.addPage(A4);
  const w = page.getWidth();

  let y = await header(doc, page, data.school, `PAYSLIP FOR ${data.payslipMonthYear.toUpperCase()}`);

  // Employee details card
  const cardHeight = 90;
  page.drawRectangle({
    x: MARGIN,
    y: y - cardHeight,
    width: w - MARGIN * 2,
    height: cardHeight,
    borderWidth: 1,
    borderColor: LINE,
  });

  const c1 = MARGIN + 12;
  const c2 = MARGIN + 180;
  const c3 = MARGIN + 350;

  // Col 1
  text(page, 'Employee Name:', c1, y - 18, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.name, c1 + 80, y - 18, { font: doc.bold, size: 9, color: NAVY });

  text(page, 'Employee ID:', c1, y - 34, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.employeeCode, c1 + 80, y - 34, { font: doc.font, size: 8.5 });

  text(page, 'Designation:', c1, y - 50, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.designation, c1 + 80, y - 50, { font: doc.font, size: 8.5 });

  text(page, 'Department:', c1, y - 66, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.department ?? 'Academics', c1 + 80, y - 66, { font: doc.font, size: 8.5 });

  // Col 2
  text(page, 'Bank Name:', c2, y - 18, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.bankName ?? 'HDFC Bank', c2 + 70, y - 18, { font: doc.font, size: 8.5 });

  text(page, 'Bank A/C:', c2, y - 34, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.bankAccountNumber ?? 'Not Configured', c2 + 70, y - 34, {
    font: doc.font,
    size: 8.5,
  });

  text(page, 'PAN / UAN:', c2, y - 50, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.staff.pan ?? 'Not Provided', c2 + 70, y - 50, { font: doc.font, size: 8.5 });

  // Col 3: Attendance & Slip details
  text(page, 'Slip Number:', c3, y - 18, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, data.payslipNumber, c3 + 65, y - 18, { font: doc.font, size: 8.5 });

  text(page, 'Working Days:', c3, y - 34, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, String(data.attendance.totalWorkingDays), c3 + 65, y - 34, { font: doc.font, size: 8.5 });

  text(page, 'Days Worked:', c3, y - 50, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, String(data.attendance.daysWorked), c3 + 65, y - 50, { font: doc.font, size: 8.5 });

  text(page, 'Unpaid Leave:', c3, y - 66, { font: doc.bold, size: 8.5, color: MUTED });
  text(page, String(data.attendance.unpaidLeaveDays), c3 + 65, y - 66, { font: doc.font, size: 8.5 });

  y -= cardHeight + 20;

  // Earnings & Deductions Two-Column Grid
  const halfWidth = (w - MARGIN * 2 - 10) / 2;
  const leftX = MARGIN;
  const rightX = MARGIN + halfWidth + 10;

  // Column Headers
  page.drawRectangle({
    x: leftX,
    y: y - 18,
    width: halfWidth,
    height: 18,
    borderWidth: 1,
    borderColor: LINE,
  });
  text(page, 'EARNINGS', leftX + 8, y - 13, { font: doc.bold, size: 9, color: NAVY });
  text(page, 'AMOUNT', leftX + halfWidth - 8, y - 13, {
    font: doc.bold,
    size: 9,
    color: NAVY,
    align: 'right',
  });

  page.drawRectangle({
    x: rightX,
    y: y - 18,
    width: halfWidth,
    height: 18,
    borderWidth: 1,
    borderColor: LINE,
  });
  text(page, 'DEDUCTIONS', rightX + 8, y - 13, { font: doc.bold, size: 9, color: NAVY });
  text(page, 'AMOUNT', rightX + halfWidth - 8, y - 13, {
    font: doc.bold,
    size: 9,
    color: NAVY,
    align: 'right',
  });

  y -= 24;

  const maxRows = Math.max(data.earnings.length, data.deductions.length, 4);
  const rowHeight = 20;

  for (let i = 0; i < maxRows; i++) {
    const earning = data.earnings[i];
    const deduction = data.deductions[i];

    if (earning) {
      text(page, earning.name, leftX + 8, y - 13, { font: doc.font, size: 8.5 });
      text(page, earning.amount, leftX + halfWidth - 8, y - 13, {
        font: doc.font,
        size: 8.5,
        align: 'right',
      });
    }

    if (deduction) {
      text(page, deduction.name, rightX + 8, y - 13, { font: doc.font, size: 8.5 });
      text(page, deduction.amount, rightX + halfWidth - 8, y - 13, {
        font: doc.font,
        size: 8.5,
        align: 'right',
      });
    }

    page.drawLine({
      start: { x: leftX, y: y - 18 },
      end: { x: leftX + halfWidth, y: y - 18 },
      thickness: 0.4,
      color: LINE,
    });
    page.drawLine({
      start: { x: rightX, y: y - 18 },
      end: { x: rightX + halfWidth, y: y - 18 },
      thickness: 0.4,
      color: LINE,
    });

    y -= rowHeight;
  }

  // Totals Row
  page.drawRectangle({
    x: leftX,
    y: y - 20,
    width: halfWidth,
    height: 20,
    borderWidth: 1,
    borderColor: LINE,
  });
  text(page, 'Gross Earnings:', leftX + 8, y - 14, { font: doc.bold, size: 9, color: NAVY });
  text(page, data.grossEarnings, leftX + halfWidth - 8, y - 14, {
    font: doc.bold,
    size: 9.5,
    color: NAVY,
    align: 'right',
  });

  page.drawRectangle({
    x: rightX,
    y: y - 20,
    width: halfWidth,
    height: 20,
    borderWidth: 1,
    borderColor: LINE,
  });
  text(page, 'Total Deductions:', rightX + 8, y - 14, { font: doc.bold, size: 9, color: NAVY });
  text(page, data.totalDeductions, rightX + halfWidth - 8, y - 14, {
    font: doc.bold,
    size: 9.5,
    color: NAVY,
    align: 'right',
  });

  y -= 36;

  // Net Pay Highlight Box
  page.drawRectangle({
    x: MARGIN,
    y: y - 36,
    width: w - MARGIN * 2,
    height: 36,
    borderWidth: 1.5,
    borderColor: NAVY,
  });

  text(page, 'NET SALARY PAYABLE:', MARGIN + 16, y - 22, {
    font: doc.bold,
    size: 11,
    color: NAVY,
  });
  text(page, data.netPay, w - MARGIN - 16, y - 24, {
    font: doc.bold,
    size: 14,
    color: NAVY,
    align: 'right',
  });

  y -= 54;

  if (data.netPayInWords) {
    text(page, `In Words: ${data.netPayInWords}`, MARGIN, y, {
      font: doc.bold,
      size: 8.5,
      color: MUTED,
    });
    y -= 25;
  }

  // Signatures
  const sigW = 140;
  const sig1X = MARGIN + 40;
  const sig2X = w - MARGIN - sigW - 40;

  page.drawLine({
    start: { x: sig1X, y: y - 40 },
    end: { x: sig1X + sigW, y: y - 40 },
    thickness: 0.8,
    color: LINE,
  });
  text(page, 'Employee Signature', sig1X + sigW / 2, y - 52, {
    font: doc.font,
    size: 8,
    color: MUTED,
    align: 'center',
  });

  page.drawLine({
    start: { x: sig2X, y: y - 40 },
    end: { x: sig2X + sigW, y: y - 40 },
    thickness: 0.8,
    color: LINE,
  });
  text(page, 'Authorized Signatory / Principal', sig2X + sigW / 2, y - 52, {
    font: doc.font,
    size: 8,
    color: MUTED,
    align: 'center',
  });

  footer(doc, page, 'Confidential - For recipient eyes only.');
  return doc.pdf.save();
}
