import { describe, it, expect } from 'vitest';
import { generateStudentIdCardPdf, generateBulkIdCardsPdf } from './id-card';
import { generateStudentDossierPdf } from './student-dossier';
import { generateVisitorBadgePdf } from './visitor-badge';

describe('Phase 4 Pure-JS PDF Generators', () => {
  const sampleSchool = {
    name: 'St. Xavier International School',
    address: '12 Heritage Boulevard, New Delhi',
    board: 'CBSE Affiliation No. 2130045',
  };

  it('generates a valid CR80 student ID card vector PDF', async () => {
    const bytes = await generateStudentIdCardPdf({
      school: sampleSchool,
      student: {
        admissionNo: 'ADM-2026-0042',
        fullName: 'Aarav Sharma',
        className: '10',
        sectionName: 'A',
        dob: '2010-05-14',
        bloodGroup: 'O+',
        emergencyPhone: '+91 98765 43210',
        validThrough: 'MAR 2027',
      },
    });

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    // PDF Magic Header %PDF-
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('generates bulk 8-up ID cards A4 sheet', async () => {
    const students = Array.from({ length: 4 }).map((_, i) => ({
      admissionNo: `ADM-2026-00${i + 1}`,
      fullName: `Student ${i + 1}`,
      className: '10',
      sectionName: 'B',
      dob: '2010-01-01',
      emergencyPhone: '+91 98111 22233',
      validThrough: 'MAR 2027',
    }));

    const bytes = await generateBulkIdCardsPdf(sampleSchool, students);
    expect(bytes.length).toBeGreaterThan(2000);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('generates multi-year cumulative student dossier PDF', async () => {
    const bytes = await generateStudentDossierPdf({
      school: sampleSchool,
      student: {
        admissionNo: 'ADM-2024-0019',
        fullName: 'Priya Patel',
        className: '12',
        sectionName: 'Science',
        dob: '2008-09-22',
        gender: 'Female',
        bloodGroup: 'B+',
        houseName: 'Tagore House',
        admissionDate: '2024-04-01',
        primaryGuardianName: 'Rajesh Patel',
        emergencyPhone: '+91 94220 11223',
      },
      metrics: {
        overallAttendanceRate: 94.5,
        cumulativeCgpa: 9.2,
        totalConductPoints: 24,
        totalAchievements: 5,
      },
      academics: [
        {
          academicYear: '2025-2026',
          examName: 'Mid-Term Board Exam',
          totalMarks: 500,
          obtainedMarks: 462,
          percentage: 92.4,
          grade: 'A1',
          status: 'pass',
        },
      ],
      health: {
        allergies: 'Peanuts',
        infirmaryVisitsCount: 1,
      },
      achievements: [
        {
          date: '2025-10-14',
          activityType: 'sports',
          title: 'Inter-School Badminton Tournament',
          position: 'Gold Medal',
        },
      ],
    });

    expect(bytes.length).toBeGreaterThan(3000);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('generates visitor security pass badge PDF', async () => {
    const bytes = await generateVisitorBadgePdf({
      school: sampleSchool,
      pass: {
        passNumber: 'VIS-2026-089',
        visitorName: 'Vikram Sengupta',
        phone: '+91 98200 44556',
        purpose: 'Vendor Maintenance Review',
        hostName: 'Mr. R. Sen (Estate Manager)',
        checkInTime: '2026-11-14T09:30:00Z',
        validUntil: '12:30 PM',
      },
    });

    expect(bytes.length).toBeGreaterThan(1000);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
  });
});

