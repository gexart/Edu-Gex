import { describe, it, expect } from 'vitest';
import { generateQuestionPaperPdf } from './question-paper.ts';
import { generateStaffOfferLetterPdf } from './staff-offer-letter.ts';

describe('Phase 5 Pure-JS PDF Generators', () => {
  const dummySchool = {
    name: 'The Heritage Academy',
    address: 'Vasant Kunj, New Delhi 110070',
    contact: 'contact@heritage.edu.in',
    board: 'CBSE Affiliation No. 2130842',
  };

  it('generates a valid Question Paper PDF bytes buffer', async () => {
    const bytes = await generateQuestionPaperPdf({
      school: dummySchool,
      paperTitle: 'Annual Term Examination - 2026',
      className: '10',
      subjectName: 'Mathematics',
      setCode: 'Set A',
      totalMarks: 40,
      durationMinutes: 120,
      sections: [
        {
          sectionName: 'Section A (Multiple Choice Questions)',
          sectionInstructions: 'Each question carries 1 mark',
          questions: [
            {
              questionNumber: 1,
              questionText: 'What is the sum of roots of 2x^2 - 8x + 6 = 0?',
              questionType: 'mcq',
              options: ['4', '-4', '3', '8'],
              marks: 1,
            },
            {
              questionNumber: 2,
              questionText: 'Which of the following is an irrational number?',
              questionType: 'mcq',
              options: ['22/7', '3.14', 'sqrt(2)', '0'],
              marks: 1,
            },
          ],
        },
        {
          sectionName: 'Section B (Short Answer Questions)',
          sectionInstructions: 'Each question carries 2 marks',
          questions: [
            {
              questionNumber: 3,
              questionText: 'Find the 10th term of an arithmetic progression 2, 7, 12, ...',
              questionType: 'short',
              marks: 2,
            },
          ],
        },
      ],
    });

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    // Valid PDF starts with %PDF-
    const headerStr = String.fromCharCode(...bytes.slice(0, 5));
    expect(headerStr).toBe('%PDF-');
  });

  it('generates a valid Staff Offer Letter PDF bytes buffer', async () => {
    const bytes = await generateStaffOfferLetterPdf({
      school: dummySchool,
      referenceNumber: 'THA/HR/2026/088',
      date: '2026-11-15',
      candidateName: 'Dr. Anand Kumar Mishra',
      designation: 'Post Graduate Teacher (PGT) Physics',
      department: 'Senior Science Faculty',
      reportingDate: '2026-12-01',
      basicSalaryMonthlyRupees: 45000,
      grossSalaryMonthlyRupees: 72000,
      probationMonths: 6,
      signatoryName: 'Dr. S. K. Roy',
      signatoryTitle: 'Principal & Director',
    });

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    const headerStr = String.fromCharCode(...bytes.slice(0, 5));
    expect(headerStr).toBe('%PDF-');
  });
});

