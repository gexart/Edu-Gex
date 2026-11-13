import { describe, it, expect } from 'vitest';
import {
  generateDpdpDataDossierPdf,
  generateDigiLockerCertificatePdf,
} from '../src/index.ts';

describe('Phase 6: Pure-JS Vector PDF Generators', () => {
  const schoolHeader = {
    name: 'The Heritage Academy',
    address: 'Vasant Kunj Educational Area, New Delhi 110070',
    contact: '+91 11 2618 4500 | academic@heritage.edu.in',
    board: 'CBSE Affiliated Senior Secondary School',
  };

  it('generates statutory DPDP Data Principal Access Request (DSAR) export dossier PDF', async () => {
    const pdfBytes = await generateDpdpDataDossierPdf({
      school: schoolHeader,
      requestId: 'DSAR-2026-0042',
      requestDate: '2026-08-01',
      completionDate: '2026-08-10',
      student: {
        name: 'Aarav Sharma',
        admissionNumber: 'THA-2026-0901',
        classGrade: 'Class 9 - Section A',
        dob: '2011-04-12',
        fatherName: 'Dr. Amit Sharma',
        motherName: 'Mrs. Neha Sharma',
        registeredPhone: '+91 9811223344',
        residentialAddress: 'C-4/12, Vasant Kunj, New Delhi',
      },
      consentedPurposes: ['academic_records', 'health_infirmary', 'live_gps_tracking'],
      attendanceSummary: {
        totalWorkingDays: 120,
        daysPresent: 114,
        attendancePercent: 95.0,
      },
      examRecords: [
        { term: 'Term 1 Mid-Term Assessments', percentage: 91.5, grade: 'A1' },
      ],
      feeHistory: {
        totalBilledRupees: 65000,
        totalPaidRupees: 65000,
        duesRupees: 0,
      },
      grievanceOfficer: 'Ms. Sunita Rao, Advocate & Grievance Officer',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);
    expect(pdfBytes.slice(0, 5)).toEqual(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])); // %PDF-
  });

  it('generates DigiLocker verifiable certificate PDF with security border and QR payload', async () => {
    const pdfBytes = await generateDigiLockerCertificatePdf({
      school: schoolHeader,
      certificateType: 'TRANSFER CERTIFICATE',
      certificateNumber: 'TC-2026-0189',
      issueDate: '2026-05-31',
      studentName: 'Aarav Sharma',
      admissionNumber: 'THA-2026-0901',
      parentName: 'Dr. Amit Sharma',
      academicYear: '2025-2026',
      classCompleted: 'Class 9',
      generalConduct: 'Exemplary',
      verificationUrl: 'https://edugex.com/verify/TC-2026-0189',
      digiLockerHash: 'DL-SHA256-A83B4F19',
      principalName: 'Dr. Vandana Sethi',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);
    expect(pdfBytes.slice(0, 5)).toEqual(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])); // %PDF-
  });
});

