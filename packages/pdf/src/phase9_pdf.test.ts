import { describe, it, expect } from 'vitest';
import {
  generateAdmissionApplicationSummaryPdf,
  generateAdmissionAdmitCardPdf,
  generateAdmissionOfferLetterPdf,
} from './index.ts';

describe('Phase 9 PDF Generators', () => {
  const school = {
    name: 'Delhi Public Academy',
    address: 'Sector 14, Rohini, New Delhi 110085',
    contact: '+91 11 2786 5432 | admissions@dparohini.edu.in',
    board: 'CBSE Affiliation No. 2730198',
  };

  it('generates a valid admission application summary PDF with receipt tear-off', async () => {
    const pdfBytes = await generateAdmissionApplicationSummaryPdf({
      school,
      applicationNumber: 'APP-2026-0042',
      seekingClass: 'Class 6 - Middle Wing',
      academicSession: '2026-2027',
      applicantFirstName: 'Aarav',
      applicantLastName: 'Sharma',
      dob: '2014-07-22',
      gender: 'Male',
      category: 'General',
      fatherName: 'Rajesh Sharma',
      fatherPhone: '9876543210',
      fatherEmail: 'rajesh.sharma@example.com',
      fatherOccupation: 'Civil Engineer',
      motherName: 'Sunita Sharma',
      motherPhone: '9876543211',
      residentialAddress: 'Flat 402, Royal Palms, Rohini Sector 14, Delhi',
      previousSchool: 'St. Mary Convent School',
      previousPercentage: 88.5,
      hasSibling: true,
      isStaffWard: false,
      uploadedDocuments: [
        { name: 'Birth Certificate', status: 'Verified' },
        { name: 'Previous Marksheet', status: 'Verified' },
        { name: 'Aadhaar Card', status: 'Verified' },
      ],
      eSignatureName: 'Rajesh Sharma',
      submissionDate: '2026-01-15',
      applicationFeePaid: true,
      feeReceiptNumber: 'RCP-APP-2026-0042',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });

  it('generates a valid entrance assessment admit card PDF', async () => {
    const pdfBytes = await generateAdmissionAdmitCardPdf({
      school,
      admitCardNumber: 'ADM-AC-2026-010',
      applicationNumber: 'APP-2026-0042',
      candidateName: 'Aarav Sharma',
      seekingClass: 'Class 6',
      testDate: '2026-02-15',
      timeSlot: '10:00 AM - 12:00 PM',
      venue: 'Room 204, Examination Hall, Academic Block A',
      reportingTime: '09:30 AM',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });

  it('generates a formal admission offer letter PDF with seat lock timer', async () => {
    const pdfBytes = await generateAdmissionOfferLetterPdf({
      school,
      offerNumber: 'OFF-2026-0089',
      applicationNumber: 'APP-2026-0042',
      date: '2026-02-25',
      candidateName: 'Aarav Sharma',
      parentName: 'Mr. Rajesh Sharma',
      offeredClass: 'Class 6 - Section A',
      academicSession: '2026-2027',
      admissionFeeRupees: 35000,
      paymentDeadline: '2026-03-10',
      signatoryName: 'Dr. Meenakshi Sundaram',
      signatoryRole: 'Director of Admissions & Principal',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });
});

