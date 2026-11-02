import { describe, expect, it } from 'vitest';
import { A4, amountInWords, footer, header, newDoc, rupees, table } from './base';

describe('pdf base', () => {
  it('renders a branded A4 page with a table', async () => {
    const doc = await newDoc('Test');
    const page = doc.pdf.addPage(A4);
    const y = await header(
      doc,
      page,
      { name: 'Demo Public School', address: 'Salt Lake, Kolkata' },
      'Receipt',
    );
    table(
      doc,
      page,
      40,
      y,
      [
        { header: 'Head', width: 300 },
        { header: 'Amount', width: 100, align: 'right' },
      ],
      [['Tuition – Term 1', rupees(1250000)]],
    );
    footer(doc, page, 'Computer generated');
    const bytes = await doc.pdf.save();
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('formats Indian amounts and words', () => {
    expect(rupees(12345678)).toBe('1,23,456.78');
    expect(amountInWords(1250050)).toBe('Rupees Twelve Thousand Five Hundred and Fifty Paise Only');
    expect(amountInWords(1_00_00_000_00)).toBe('Rupees One Crore Only');
  });
});
