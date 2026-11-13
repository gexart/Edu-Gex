import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

/**
 * Shared PDF building blocks (pdf-lib, runs in Workers; ADR: no headless browser for bulk PDFs).
 * Every document carries the school header and the "EduGex by Gexart" footer.
 *
 * Fonts: the built-in Helvetica covers Latin text only. Bengali/Hindi names need an embedded
 * Noto font (embedFont with fontkit); see docs/DECISIONS.md if that is required.
 */
export const A4: [number, number] = [595.28, 841.89];
export const MARGIN = 40;
export const NAVY = rgb(0.078, 0.129, 0.239);
export const ORANGE = rgb(0.957, 0.482, 0.125);
export const MUTED = rgb(0.36, 0.39, 0.47);
export const LINE = rgb(0.86, 0.88, 0.92);

export interface SchoolHeader {
  name: string;
  address?: string;
  contact?: string;
  board?: string;
  /** Optional per-school accent as #RRGGBB. */
  accent?: string;
  logo?: Uint8Array | null;
}

export interface Doc {
  pdf: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
}

export async function newDoc(title: string): Promise<Doc> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setProducer('EduGex by Gexart');
  pdf.setCreator('EduGex');
  return {
    pdf,
    font: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
}

export function hexColor(hex: string | undefined, fallback = ORANGE) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Replace characters the standard font cannot encode, so rendering never throws. */
export const safe = (s: unknown) =>
  String(s ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\x20-\x7e]/g, '?');

export function text(
  page: PDFPage,
  s: unknown,
  x: number,
  y: number,
  o: {
    font: PDFFont;
    size?: number;
    color?: ReturnType<typeof rgb>;
    maxWidth?: number;
    align?: 'left' | 'right' | 'center';
  },
) {
  const size = o.size ?? 10;
  let str = safe(s);
  if (o.maxWidth)
    while (str.length > 1 && o.font.widthOfTextAtSize(str, size) > o.maxWidth)
      str = `${str.slice(0, -2)}…`.replace('…', '.');
  const w = o.font.widthOfTextAtSize(str, size);
  const dx = o.align === 'right' ? -w : o.align === 'center' ? -w / 2 : 0;
  page.drawText(str, { x: x + dx, y, size, font: o.font, color: o.color ?? NAVY });
}

/** Header band with school name/address; returns the y below it. */
export async function header(
  doc: Doc,
  page: PDFPage,
  school: SchoolHeader,
  title: string,
): Promise<number> {
  const [w, h] = [page.getWidth(), page.getHeight()];
  const accent = hexColor(school.accent);
  page.drawRectangle({ x: 0, y: h - 6, width: w, height: 6, color: accent });
  let x = MARGIN;
  if (school.logo) {
    try {
      const img = await doc.pdf.embedPng(school.logo).catch(() => doc.pdf.embedJpg(school.logo!));
      page.drawImage(img, { x, y: h - 70, width: 48, height: 48 });
      x += 58;
    } catch {
      /* unreadable logo: skip */
    }
  }
  text(page, school.name, x, h - 40, { font: doc.bold, size: 16 });
  if (school.address)
    text(page, school.address, x, h - 55, {
      font: doc.font,
      size: 9,
      color: MUTED,
      maxWidth: w - x - MARGIN,
    });
  if (school.contact)
    text(page, school.contact, x, h - 67, { font: doc.font, size: 9, color: MUTED });
  text(page, title.toUpperCase(), w - MARGIN, h - 40, {
    font: doc.bold,
    size: 11,
    color: accent,
    align: 'right',
  });
  page.drawLine({
    start: { x: MARGIN, y: h - 80 },
    end: { x: w - MARGIN, y: h - 80 },
    thickness: 1,
    color: LINE,
  });
  return h - 98;
}

export function footer(doc: Doc, page: PDFPage, note?: string) {
  const w = page.getWidth();
  page.drawLine({
    start: { x: MARGIN, y: 34 },
    end: { x: w - MARGIN, y: 34 },
    thickness: 0.5,
    color: LINE,
  });
  if (note)
    text(page, note, MARGIN, 22, { font: doc.font, size: 8, color: MUTED, maxWidth: w - 200 });
  text(page, 'EduGex by Gexart', w - MARGIN, 22, {
    font: doc.bold,
    size: 8,
    color: MUTED,
    align: 'right',
  });
}

export interface Col {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

/** Simple grid table; returns the y after the last row. Caller handles page breaks for long tables. */
export function table(
  doc: Doc,
  page: PDFPage,
  x: number,
  y: number,
  cols: Col[],
  rows: unknown[][],
  o: { rowHeight?: number; size?: number } = {},
) {
  const rh = o.rowHeight ?? 18;
  const size = o.size ?? 9;
  const total = cols.reduce((a, c) => a + c.width, 0);
  page.drawRectangle({ x, y: y - rh + 4, width: total, height: rh, color: rgb(0.95, 0.96, 0.98) });
  let cx = x;
  for (const c of cols) {
    const tx =
      c.align === 'right' ? cx + c.width - 4 : c.align === 'center' ? cx + c.width / 2 : cx + 4;
    text(page, c.header, tx, y - rh + 9, {
      font: doc.bold,
      size,
      align: c.align,
      maxWidth: c.width - 8,
    });
    cx += c.width;
  }
  let cy = y - rh;
  for (const r of rows) {
    cx = x;
    cols.forEach((c, i) => {
      const tx =
        c.align === 'right' ? cx + c.width - 4 : c.align === 'center' ? cx + c.width / 2 : cx + 4;
      text(page, r[i], tx, cy - rh + 9, {
        font: doc.font,
        size,
        align: c.align,
        maxWidth: c.width - 8,
      });
      cx += c.width;
    });
    page.drawLine({
      start: { x, y: cy - rh + 4 },
      end: { x: x + total, y: cy - rh + 4 },
      thickness: 0.4,
      color: LINE,
    });
    cy -= rh;
  }
  return cy;
}

/** Indian number formatting for paise amounts, e.g. 1234567 → "12,345.67". */
export const rupees = (paise: number) =>
  (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Amount in words (Indian system), for receipts and payslips. */
export function amountInWords(paise: number): string {
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];
  const two = (n: number) =>
    n < 20 ? ones[n]! : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`;
  const three = (n: number) =>
    n >= 100 ? `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${two(n % 100)}` : ''}` : two(n);
  const words = (n: number): string => {
    if (n === 0) return 'Zero';
    const parts: string[] = [];
    const crore = Math.floor(n / 1e7);
    const lakh = Math.floor((n % 1e7) / 1e5);
    const thousand = Math.floor((n % 1e5) / 1e3);
    const rest = n % 1e3;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (rest) parts.push(three(rest));
    return parts.join(' ');
  };
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${words(r)}${p ? ` and ${two(p)} Paise` : ''} Only`;
}

export async function mergePdfDocuments(documents: Uint8Array[]): Promise<Uint8Array> {
  const mergedPdf = await PDFDocument.create();
  for (const docBytes of documents) {
    const pdf = await PDFDocument.load(docBytes);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }
  return mergedPdf.save();
}
