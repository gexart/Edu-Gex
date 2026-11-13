import { describe, it, expect } from 'vitest';
import { generateTabulationBroadsheetPdf, type BroadsheetData } from './broadsheet.ts';
import { generateTopperCertificatePdf, type TopperCertificateData } from './topper-certificate.ts';

describe('Phase 8: Tabulation Broadsheet and Certificate PDFs', () => {
  it('generates a valid A4 Landscape Tabulation Broadsheet PDF', async () => {
    const data: BroadsheetData = {
      school: {
        name: 'Heritage Public School',
        address: 'Knowledge Park, New Delhi',
      },
      examTitle: 'Annual Examination 2025-26',
      academicYear: '2025-2026',
      className: '10',
      sectionName: 'A',
      subjectNames: ['English', 'Mathematics', 'Science', 'Social Science', 'Hindi'],
      students: [
        {
          rollNo: '101',
          admissionNo: 'THA/2025/001',
          name: 'Aarav Sharma',
          subjects: [
            { subjectName: 'English', marksObtained: 92, grade: 'A1', isPassed: true },
            { subjectName: 'Mathematics', marksObtained: 98, grade: 'A1', isPassed: true },
            { subjectName: 'Science', marksObtained: 95, grade: 'A1', isPassed: true },
            { subjectName: 'Social Science', marksObtained: 89, grade: 'A2', isPassed: true },
            { subjectName: 'Hindi', marksObtained: 91, grade: 'A1', isPassed: true },
          ],
          totalMarks: 465,
          maxMarks: 500,
          percentage: 93.0,
          cgpa: 9.6,
          rank: 1,
          resultStatus: 'pass',
          division: 'Distinction',
        },
        {
          rollNo: '102',
          admissionNo: 'THA/2025/002',
          name: 'Priya Verma',
          subjects: [
            { subjectName: 'English', marksObtained: 85, grade: 'A2', isPassed: true },
            { subjectName: 'Mathematics', marksObtained: 88, grade: 'A2', isPassed: true },
            { subjectName: 'Science', marksObtained: 82, grade: 'A2', isPassed: true },
            { subjectName: 'Social Science', marksObtained: 84, grade: 'A2', isPassed: true },
            { subjectName: 'Hindi', marksObtained: 86, grade: 'A2', isPassed: true },
          ],
          totalMarks: 425,
          maxMarks: 500,
          percentage: 85.0,
          cgpa: 8.8,
          rank: 2,
          resultStatus: 'pass',
          division: 'Distinction',
        },
      ],
      summary: {
        totalStudents: 2,
        passedStudents: 2,
        failedStudents: 0,
        compartmentStudents: 0,
        passPercentage: 100,
        classAverage: 89.0,
        classHighest: 93.0,
      },
      isDraft: false,
    };

    const bytes = await generateTabulationBroadsheetPdf(data);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    // PDF Magic Header check "%PDF"
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('%PDF');
  });

  it('generates a valid Academic Excellence Topper Certificate PDF', async () => {
    const data: TopperCertificateData = {
      school: {
        name: 'Heritage Public School',
        address: 'Knowledge Park, New Delhi',
      },
      student: {
        name: 'Aarav Sharma',
        admissionNo: 'THA/2025/001',
        className: '10',
        sectionName: 'A',
      },
      examTitle: 'Annual Examination 2025-26',
      academicYear: '2025-2026',
      rank: 1,
      percentage: 93.0,
      issueDate: '2026-03-31',
    };

    const bytes = await generateTopperCertificatePdf(data);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('%PDF');
  });
});

