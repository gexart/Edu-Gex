import {
  A4,
  MARGIN,
  newDoc,
  header,
  footer,
  table,
  text,
  LINE,
  MUTED,
  NAVY,
  type SchoolHeader,
} from './base.ts';

export interface FeeReceiptItemRow {
  headName: string;
  period?: string;
  demandAmount: string; // formatted INR e.g. "₹15,000.00"
  concessionAmount?: string;
  paidAmount: string; // formatted INR e.g. "₹15,000.00"
}

export interface FeeReceiptData {
  school: SchoolHeader;
  receiptNumber: string; // e.g. "REC-2026-00042"
  paymentDate: string;
  paymentMode: string; // e.g. "UPI", "Cash", "Online"
  referenceNumber?: string;
  student: {
    name: string;
    admissionNo: string;
    className: string;
    sectionName?: string;
    rollNo?: string;
    fatherName?: string;
  };
  items: FeeReceiptItemRow[];
  totalAmountPaid: string; // e.g. "₹24,500.00"
  amountInWords?: string;
  cashierName?: string;
  notes?: string;
}

export async function generateFeeReceiptPdf(data: FeeReceiptData): Promise<Uint8Array> {
  const doc = await newDoc(`Fee Receipt - ${data.receiptNumber}`);
  const page = doc.pdf.addPage(A4);
  const w = page.getWidth();

  let y = await header(doc, page, data.school, 'FEE PAYMENT RECEIPT');

  // Receipt & Student Details Box
  const boxHeight = 85;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight,
    width: w - MARGIN * 2,
    height: boxHeight,
    borderWidth: 1,
    borderColor: LINE,
  });

  const col1X = MARGIN + 12;
  const col2X = MARGIN + 280;

  // Left column: Student Details
  text(page, 'Student Name:', col1X, y - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.name, col1X + 85, y - 18, { font: doc.bold, size: 9.5, color: NAVY });

  text(page, 'Admission No:', col1X, y - 34, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.student.admissionNo, col1X + 85, y - 34, { font: doc.font, size: 9 });

  const classSec = data.student.sectionName
    ? `${data.student.className} - ${data.student.sectionName}`
    : data.student.className;
  text(page, 'Class & Sec:', col1X, y - 50, { font: doc.bold, size: 9, color: MUTED });
  text(page, classSec, col1X + 85, y - 50, { font: doc.font, size: 9 });

  if (data.student.fatherName) {
    text(page, 'Father Name:', col1X, y - 66, { font: doc.bold, size: 9, color: MUTED });
    text(page, data.student.fatherName, col1X + 85, y - 66, { font: doc.font, size: 9 });
  }

  // Right column: Receipt Details
  text(page, 'Receipt No:', col2X, y - 18, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.receiptNumber, col2X + 80, y - 18, { font: doc.bold, size: 9.5, color: NAVY });

  text(page, 'Date:', col2X, y - 34, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.paymentDate, col2X + 80, y - 34, { font: doc.font, size: 9 });

  text(page, 'Payment Mode:', col2X, y - 50, { font: doc.bold, size: 9, color: MUTED });
  text(page, data.paymentMode.toUpperCase(), col2X + 80, y - 50, { font: doc.font, size: 9 });

  if (data.referenceNumber) {
    text(page, 'Ref / Txn ID:', col2X, y - 66, { font: doc.bold, size: 9, color: MUTED });
    text(page, data.referenceNumber, col2X + 80, y - 66, {
      font: doc.font,
      size: 8.5,
      maxWidth: 150,
    });
  }

  y -= boxHeight + 20;

  // Fee Particulars Table
  const cols = [
    { header: '#', width: 30, align: 'center' as const },
    { header: 'Fee Head / Description', width: 200, align: 'left' as const },
    { header: 'Period / Term', width: 95, align: 'left' as const },
    { header: 'Demand', width: 90, align: 'right' as const },
    { header: 'Paid Amount', width: 100, align: 'right' as const },
  ];

  const rows = data.items.map((item, idx) => [
    idx + 1,
    item.headName,
    item.period ?? 'Current',
    item.demandAmount,
    item.paidAmount,
  ]);

  const afterTableY = table(doc, page, MARGIN, y, cols, rows, { rowHeight: 22, size: 9 });

  // Total Summary Row
  const totalRowY = afterTableY - 10;
  const tableTotalWidth = cols.reduce((a, b) => a + b.width, 0);

  page.drawRectangle({
    x: MARGIN,
    y: totalRowY - 22,
    width: tableTotalWidth,
    height: 24,
    borderWidth: 1,
    borderColor: LINE,
  });

  text(page, 'Total Amount Paid:', MARGIN + 220, totalRowY - 14, {
    font: doc.bold,
    size: 10,
    color: NAVY,
  });
  text(page, data.totalAmountPaid, MARGIN + tableTotalWidth - 8, totalRowY - 14, {
    font: doc.bold,
    size: 11,
    color: NAVY,
    align: 'right',
  });

  let bottomY = totalRowY - 45;

  if (data.amountInWords) {
    text(page, `Amount in words: ${data.amountInWords}`, MARGIN, bottomY, {
      font: doc.bold,
      size: 8.5,
      color: MUTED,
    });
    bottomY -= 18;
  }

  // Signatory & Notes Box
  text(
    page,
    'Note: This is a system-generated official fee receipt issued by EduGex.',
    MARGIN,
    bottomY - 10,
    { font: doc.font, size: 8, color: MUTED }
  );

  const sigX = w - MARGIN - 130;
  page.drawLine({
    start: { x: sigX, y: bottomY - 30 },
    end: { x: sigX + 120, y: bottomY - 30 },
    thickness: 0.8,
    color: LINE,
  });
  text(page, 'Authorized Cashier / Officer', sigX + 60, bottomY - 42, {
    font: doc.font,
    size: 8,
    color: MUTED,
    align: 'center',
  });

  footer(doc, page, 'Receipt retains validity subject to realization of funds.');
  return doc.pdf.save();
}
