import { describe, it, expect } from 'vitest';
import { generateCourseCertificatePdf, type CourseCertificateData } from './course-certificate.ts';
import { generateCbtResultDossierPdf, type CbtResultDossierData } from './cbt-result-dossier.ts';

const school = {
  name: 'The Heritage Academy',
  address: 'Sector 12, RK Puram, New Delhi',
  affiliationNumber: '2130042',
  logoUrl: '',
};

describe('Phase 7 PDF Generators', () => {
  it('generates a valid course completion certificate PDF', async () => {
    const certData: CourseCertificateData = {
      school,
      studentName: 'Aarav Sharma',
      admissionNo: 'THA/2026/0401',
      courseTitle: 'Advanced Physics: Electromagnetism & Modern Optics',
      courseCode: 'PHY-102-ADV',
      completionDate: '15 November 2026',
      verificationCode: 'CRT-2026-X9921',
      instructorName: 'Dr. Vikramaditya Malhotra',
      principalName: 'Dr. Sunita Rao',
    };

    const pdfBytes = await generateCourseCertificatePdf(certData);
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });

  it('generates a valid CBT examination performance dossier PDF', async () => {
    const dossierData: CbtResultDossierData = {
      school,
      testTitle: 'Class 10 Physics Mid-Term CBT Examination',
      className: 'Class 10-A',
      subjectName: 'Physics',
      studentName: 'Aarav Sharma',
      rollNo: '101',
      admissionNo: 'THA/2026/0401',
      attemptDate: '2026-11-12',
      scoreObtained: 38,
      totalMarks: 40,
      percentage: 95.0,
      rankInBatch: 2,
      totalStudentsInBatch: 35,
      tabSwitchViolations: 0,
      integrityScore: 100,
      questions: [
        {
          seq: 1,
          questionText: 'State Ohm’s law and express it mathematically.',
          questionType: 'short',
          studentAnswer: 'V = IR at constant temperature.',
          correctAnswer: 'V = IR',
          marksObtained: 2,
          maxMarks: 2,
          isCorrect: true,
        },
        {
          seq: 2,
          questionText: 'Which mirror is used as a rear-view mirror in automobiles?',
          questionType: 'mcq_single',
          studentAnswer: 'Convex mirror',
          correctAnswer: 'Convex mirror',
          marksObtained: 1,
          maxMarks: 1,
          isCorrect: true,
        },
      ],
    };

    const pdfBytes = await generateCbtResultDossierPdf(dossierData);
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });
});
