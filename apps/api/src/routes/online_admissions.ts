import { Hono } from 'hono';
import { eq, and, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  onlineAdmissionApplications,
  admissionTestSlots,
  admissionSlotBookings,
  admissionMeritCriteria,
  classes,
  students,
  academicYears,
  schools,
} from '../db/schema.ts';
import {
  generateMeritList,
  type ApplicantEvaluation,
  type MeritCriteria,
} from '@edugex/shared';
import {
  generateAdmissionApplicationSummaryPdf,
  generateAdmissionAdmitCardPdf,
  generateAdmissionOfferLetterPdf,
} from '@edugex/pdf';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const onlineAdmissionsRouter = new Hono<AppEnv>();

// ============================================================================
// 1. PUBLIC APPLICANT WORKFLOW
// ============================================================================

onlineAdmissionsRouter.post('/submit', async (c) => {
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  // Find school
  const firstSchool = await db.select().from(schools).limit(1).get();
  const schoolId = body.schoolId || firstSchool?.id;
  if (!schoolId) {
    return c.json({ error: 'School not configured' }, 400);
  }

  // Active academic year
  const activeYear = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.isCurrent, true)))
    .get();

  const academicYearId = body.academicYearId || activeYear?.id || 'ay_current';

  // Basic required fields
  if (
    !body.seekingClassId ||
    !body.applicantFirstName ||
    !body.applicantLastName ||
    !body.dob ||
    !body.fatherName ||
    !body.fatherPhone ||
    !body.motherName ||
    !body.eSignatureName
  ) {
    return c.json({ error: 'Please fill all mandatory application fields and provide an e-signature.' }, 400);
  }

  // Generate sequence-based application number
  const countRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(onlineAdmissionApplications)
    .where(eq(onlineAdmissionApplications.schoolId, schoolId))
    .get();

  const seq = (countRow?.count || 0) + 1;
  const yearSuffix = new Date().getFullYear();
  const applicationNumber = `APP-${yearSuffix}-${String(seq).padStart(4, '0')}`;
  const appId = `app_${generateRandomHex(8)}`;

  const distanceKm = Number(body.distanceKm) || 2.0;

  await db.insert(onlineAdmissionApplications).values({
    id: appId,
    schoolId,
    applicationNumber,
    academicYearId,
    seekingClassId: body.seekingClassId,
    applicantFirstName: body.applicantFirstName.trim(),
    applicantLastName: body.applicantLastName.trim(),
    dob: body.dob,
    gender: body.gender || 'male',
    category: body.category || 'general',
    fatherName: body.fatherName.trim(),
    fatherPhone: body.fatherPhone.trim(),
    fatherEmail: body.fatherEmail?.trim(),
    fatherOccupation: body.fatherOccupation?.trim(),
    motherName: body.motherName.trim(),
    motherPhone: body.motherPhone?.trim(),
    guardianRelationship: body.guardianRelationship || 'parent',
    residentialAddressJson: JSON.stringify(body.residentialAddress || { line1: body.address || 'Local' }),
    distanceKm,
    siblingStudentId: body.siblingStudentId || null,
    isStaffWard: Boolean(body.isStaffWard),
    previousSchoolName: body.previousSchoolName?.trim(),
    previousClassPassed: body.previousClassPassed?.trim(),
    previousMarksPercentage: body.previousMarksPercentage ? Number(body.previousMarksPercentage) : null,
    uploadedDocumentsJson: JSON.stringify(body.uploadedDocuments || [
      { name: 'Birth Certificate', status: 'pending' },
      { name: 'Previous Marksheet', status: 'pending' },
      { name: 'Aadhaar Card', status: 'pending' },
    ]),
    eSignatureName: body.eSignatureName.trim(),
    dpdpConsentVersion: 'v1.0',
    dpdpConsentAgreedAt: now,
    applicationFeePaise: 50000, // Rs 500
    applicationFeeStatus: 'paid', // Mark as paid for demo submission
    paymentReference: `PAY-APP-${generateRandomHex(6).toUpperCase()}`,
    status: 'submitted',
    verificationStatus: 'pending',
    createdAt: now,
    updatedAt: now,
  });

  return c.json({
    success: true,
    applicationId: appId,
    applicationNumber,
    message: 'Application submitted successfully! Please retain your application number for tracking.',
  });
});

onlineAdmissionsRouter.get('/track', async (c) => {
  const db = drizzle(c.env.DB);
  const applicationNumber = c.req.query('applicationNumber');
  const dob = c.req.query('dob');
  const phone = c.req.query('phone');

  if (!applicationNumber) {
    return c.json({ error: 'Application number is required' }, 400);
  }

  const app = await db
    .select()
    .from(onlineAdmissionApplications)
    .where(eq(onlineAdmissionApplications.applicationNumber, applicationNumber))
    .get();

  if (!app) {
    return c.json({ error: 'No application found with this reference number' }, 404);
  }

  // DOB or phone validation if provided
  if (dob && app.dob !== dob) {
    return c.json({ error: 'Date of birth does not match application records' }, 401);
  }
  if (phone && !app.fatherPhone.includes(phone) && (!app.motherPhone || !app.motherPhone.includes(phone))) {
    return c.json({ error: 'Registered mobile number does not match application records' }, 401);
  }

  // Check assessment slot booking if any
  const booking = await db
    .select()
    .from(admissionSlotBookings)
    .where(eq(admissionSlotBookings.applicationId, app.id))
    .get();

  let slotDetails = null;
  if (booking) {
    const slot = await db
      .select()
      .from(admissionTestSlots)
      .where(eq(admissionTestSlots.id, booking.slotId))
      .get();

    slotDetails = {
      admitCardNumber: booking.admitCardNumber,
      testDate: slot?.testDate,
      startTime: slot?.startTime,
      endTime: slot?.endTime,
      venue: slot?.venue,
      attendanceStatus: booking.attendanceStatus,
    };
  }

  const seekingClass = await db.select().from(classes).where(eq(classes.id, app.seekingClassId)).get();

  return c.json({
    application: {
      id: app.id,
      applicationNumber: app.applicationNumber,
      candidateName: `${app.applicantFirstName} ${app.applicantLastName}`,
      dob: app.dob,
      seekingClassName: seekingClass?.name || 'Class',
      status: app.status,
      verificationStatus: app.verificationStatus,
      verificationNotes: app.verificationNotes,
      applicationFeeStatus: app.applicationFeeStatus,
      paymentReference: app.paymentReference,
      compositeScore: app.compositeScore,
      meritRank: app.meritRank,
      seatLockExpiresAt: app.seatLockExpiresAt,
      admissionFeeStatus: app.admissionFeeStatus,
      createdAt: app.createdAt,
    },
    assessment: slotDetails,
  });
});

// Book entrance assessment slot
onlineAdmissionsRouter.post('/book-slot', async (c) => {
  const db = drizzle(c.env.DB);
  const { applicationId, slotId } = await c.req.json();
  const now = new Date().toISOString();

  const app = await db.select().from(onlineAdmissionApplications).where(eq(onlineAdmissionApplications.id, applicationId)).get();
  if (!app) return c.json({ error: 'Application not found' }, 404);

  const slot = await db.select().from(admissionTestSlots).where(eq(admissionTestSlots.id, slotId)).get();
  if (!slot) return c.json({ error: 'Assessment slot not found' }, 404);

  if (slot.bookedCount >= slot.maxCapacity) {
    return c.json({ error: 'This time slot is fully booked. Please select another slot.' }, 400);
  }

  const admitCardNumber = `AC-${new Date().getFullYear()}-${generateRandomHex(4).toUpperCase()}`;

  await db.insert(admissionSlotBookings).values({
    id: `book_${generateRandomHex(8)}`,
    schoolId: app.schoolId,
    applicationId: app.id,
    slotId,
    admitCardNumber,
    attendanceStatus: 'scheduled',
    createdAt: now,
  });

  // Increment slot count
  await db
    .update(admissionTestSlots)
    .set({ bookedCount: slot.bookedCount + 1 })
    .where(eq(admissionTestSlots.id, slotId));

  // Update application status
  await db
    .update(onlineAdmissionApplications)
    .set({ status: 'slot_booked', updatedAt: now })
    .where(eq(onlineAdmissionApplications.id, app.id));

  return c.json({
    success: true,
    admitCardNumber,
    message: 'Assessment slot successfully booked! Download your Admit Card below.',
  });
});

// ============================================================================
// 2. VECTOR PDF DOWNLOADS
// ============================================================================

onlineAdmissionsRouter.get('/application-pdf/:id', async (c) => {
  const db = drizzle(c.env.DB);
  const id = c.req.param('id');

  const app = await db
    .select()
    .from(onlineAdmissionApplications)
    .where(sql`${onlineAdmissionApplications.id} = ${id} OR ${onlineAdmissionApplications.applicationNumber} = ${id}`)
    .get();

  if (!app) return c.text('Application not found', 404);

  const school = await db.select().from(schools).where(eq(schools.id, app.schoolId)).get();
  const cls = await db.select().from(classes).where(eq(classes.id, app.seekingClassId)).get();

  const pdfBytes = await generateAdmissionApplicationSummaryPdf({
    school: {
      name: school?.name || 'Edugex Public School',
      address: 'Main Campus, Sector 14, Rohini, New Delhi 110085',
      contact: '+91 11 2786 5432 | admissions@edugex.edu.in',
      board: 'CBSE Affiliated',
    },
    applicationNumber: app.applicationNumber,
    seekingClass: cls?.name || 'Class',
    academicSession: '2026-2027',
    applicantFirstName: app.applicantFirstName,
    applicantLastName: app.applicantLastName,
    dob: app.dob,
    gender: app.gender,
    category: app.category,
    fatherName: app.fatherName,
    fatherPhone: app.fatherPhone,
    fatherEmail: app.fatherEmail || undefined,
    fatherOccupation: app.fatherOccupation || undefined,
    motherName: app.motherName,
    motherPhone: app.motherPhone || undefined,
    residentialAddress: 'Main Campus Enclave, City',
    previousSchool: app.previousSchoolName || undefined,
    previousPercentage: app.previousMarksPercentage || undefined,
    hasSibling: Boolean(app.siblingStudentId),
    isStaffWard: Boolean(app.isStaffWard),
    uploadedDocuments: JSON.parse(app.uploadedDocumentsJson || '[]'),
    eSignatureName: app.eSignatureName,
    submissionDate: app.createdAt.slice(0, 10),
    applicationFeePaid: app.applicationFeeStatus === 'paid',
    feeReceiptNumber: app.paymentReference || 'RCP-APP-OK',
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Application_${app.applicationNumber}.pdf"`,
    },
  });
});

onlineAdmissionsRouter.get('/admit-card-pdf/:id', async (c) => {
  const db = drizzle(c.env.DB);
  const id = c.req.param('id');

  const app = await db
    .select()
    .from(onlineAdmissionApplications)
    .where(sql`${onlineAdmissionApplications.id} = ${id} OR ${onlineAdmissionApplications.applicationNumber} = ${id}`)
    .get();

  if (!app) return c.text('Application not found', 404);

  const booking = await db
    .select()
    .from(admissionSlotBookings)
    .where(eq(admissionSlotBookings.applicationId, app.id))
    .get();

  if (!booking) {
    return c.text('No assessment slot booked for this candidate yet.', 400);
  }

  const slot = await db.select().from(admissionTestSlots).where(eq(admissionTestSlots.id, booking.slotId)).get();
  const school = await db.select().from(schools).where(eq(schools.id, app.schoolId)).get();
  const cls = await db.select().from(classes).where(eq(classes.id, app.seekingClassId)).get();

  const pdfBytes = await generateAdmissionAdmitCardPdf({
    school: {
      name: school?.name || 'Edugex Public School',
      address: 'Main Campus, Sector 14, Rohini, New Delhi 110085',
      contact: '+91 11 2786 5432 | admissions@edugex.edu.in',
      board: 'CBSE Affiliated',
    },
    admitCardNumber: booking.admitCardNumber,
    applicationNumber: app.applicationNumber,
    candidateName: `${app.applicantFirstName} ${app.applicantLastName}`,
    seekingClass: cls?.name || 'Class',
    testDate: slot?.testDate || '2026-02-20',
    timeSlot: `${slot?.startTime || '10:00 AM'} - ${slot?.endTime || '12:00 PM'}`,
    venue: slot?.venue || 'Admissions Assessment Hall A',
    reportingTime: '09:30 AM',
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="AdmitCard_${booking.admitCardNumber}.pdf"`,
    },
  });
});

onlineAdmissionsRouter.get('/offer-letter-pdf/:id', async (c) => {
  const db = drizzle(c.env.DB);
  const id = c.req.param('id');

  const app = await db
    .select()
    .from(onlineAdmissionApplications)
    .where(sql`${onlineAdmissionApplications.id} = ${id} OR ${onlineAdmissionApplications.applicationNumber} = ${id}`)
    .get();

  if (!app) return c.text('Application not found', 404);

  const school = await db.select().from(schools).where(eq(schools.id, app.schoolId)).get();
  const cls = await db.select().from(classes).where(eq(classes.id, app.seekingClassId)).get();

  const pdfBytes = await generateAdmissionOfferLetterPdf({
    school: {
      name: school?.name || 'Edugex Public School',
      address: 'Main Campus, Sector 14, Rohini, New Delhi 110085',
      contact: '+91 11 2786 5432 | admissions@edugex.edu.in',
      board: 'CBSE Affiliated',
    },
    offerNumber: `OFF-${new Date().getFullYear()}-${app.applicationNumber.slice(-4)}`,
    applicationNumber: app.applicationNumber,
    date: new Date().toISOString().slice(0, 10),
    candidateName: `${app.applicantFirstName} ${app.applicantLastName}`,
    parentName: app.fatherName || app.motherName,
    offeredClass: `${cls?.name || 'Class'} - Section A`,
    academicSession: '2026-2027',
    admissionFeeRupees: 35000,
    paymentDeadline: app.seatLockExpiresAt?.slice(0, 10) || '2026-03-15',
    signatoryName: 'Dr. Meenakshi Sundaram',
    signatoryRole: 'Director of Admissions & Principal',
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="OfferLetter_${app.applicationNumber}.pdf"`,
    },
  });
});

// ============================================================================
// 3. STAFF ADMISSIONS CONSOLE (RBAC PROTECTED)
// ============================================================================

onlineAdmissionsRouter.get('/applications', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const classId = c.req.query('classId');
  const status = c.req.query('status');

  const conditions = [eq(onlineAdmissionApplications.schoolId, schoolId)];
  if (classId && classId !== 'all') conditions.push(eq(onlineAdmissionApplications.seekingClassId, classId));
  if (status && status !== 'all') conditions.push(eq(onlineAdmissionApplications.status, status));

  const items = await db
    .select({
      app: onlineAdmissionApplications,
      className: classes.name,
    })
    .from(onlineAdmissionApplications)
    .leftJoin(classes, eq(onlineAdmissionApplications.seekingClassId, classes.id))
    .where(and(...conditions))
    .orderBy(desc(onlineAdmissionApplications.createdAt));

  return c.json({ items });
});

onlineAdmissionsRouter.put('/applications/:id/verify', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const { verificationStatus, verificationNotes, updatedDocuments } = await c.req.json();
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(onlineAdmissionApplications)
    .set({
      verificationStatus,
      verificationNotes,
      verifiedByStaffId: userId,
      uploadedDocumentsJson: updatedDocuments ? JSON.stringify(updatedDocuments) : undefined,
      status: verificationStatus === 'verified' ? 'under_review' : 'submitted',
      updatedAt: now,
    })
    .where(and(eq(onlineAdmissionApplications.schoolId, schoolId), eq(onlineAdmissionApplications.id, id)));

  return c.json({ message: 'Document verification updated' });
});

onlineAdmissionsRouter.get('/slots', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const slots = await db
    .select()
    .from(admissionTestSlots)
    .where(eq(admissionTestSlots.schoolId, schoolId))
    .orderBy(desc(admissionTestSlots.testDate));

  return c.json({ slots });
});

onlineAdmissionsRouter.post('/slots', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const slotId = `slot_${generateRandomHex(8)}`;
  await db.insert(admissionTestSlots).values({
    id: slotId,
    schoolId,
    academicYearId: body.academicYearId || 'ay_current',
    slotName: body.slotName,
    testDate: body.testDate,
    startTime: body.startTime,
    endTime: body.endTime,
    venue: body.venue || 'Admissions Hall',
    maxCapacity: Number(body.maxCapacity) || 40,
    bookedCount: 0,
    instructions: body.instructions,
    createdAt: now,
  });

  return c.json({ message: 'Assessment slot created', slotId });
});

onlineAdmissionsRouter.post('/scores', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { applicationId, writtenScore, interviewScore, remarks } = await c.req.json();
  const now = new Date().toISOString();

  // Update or insert slot booking scores
  const booking = await db
    .select()
    .from(admissionSlotBookings)
    .where(eq(admissionSlotBookings.applicationId, applicationId))
    .get();

  if (booking) {
    await db
      .update(admissionSlotBookings)
      .set({
        writtenScore: Number(writtenScore),
        interviewScore: Number(interviewScore),
        interviewerRemarks: remarks,
        attendanceStatus: 'present',
      })
      .where(eq(admissionSlotBookings.id, booking.id));
  }

  // Update application status
  await db
    .update(onlineAdmissionApplications)
    .set({
      status: 'assessment_completed',
      updatedAt: now,
    })
    .where(and(eq(onlineAdmissionApplications.schoolId, schoolId), eq(onlineAdmissionApplications.id, applicationId)));

  return c.json({ message: 'Assessment scores saved successfully' });
});

// Run Merit List Generator
onlineAdmissionsRouter.post('/merit-list', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { classId } = await c.req.json();
  const now = new Date().toISOString();

  // Criteria
  const criteriaRow = await db
    .select()
    .from(admissionMeritCriteria)
    .where(and(eq(admissionMeritCriteria.schoolId, schoolId), eq(admissionMeritCriteria.classId, classId)))
    .get();

  const criteria: MeritCriteria = {
    testScoreWeight: criteriaRow?.testScoreWeight ?? 0.5,
    interviewScoreWeight: criteriaRow?.interviewScoreWeight ?? 0.3,
    siblingPoints: criteriaRow?.siblingPoints ?? 10,
    staffWardPoints: criteriaRow?.staffWardPoints ?? 10,
    distanceMaxPoints: criteriaRow?.distanceMaxPoints ?? 10,
    rteQuotaPercent: criteriaRow?.rteQuotaPercent ?? 25.0,
    availableSeats: criteriaRow?.availableSeats ?? 40,
  };

  // Fetch evaluated applicants
  const appRows = await db
    .select({
      app: onlineAdmissionApplications,
      booking: admissionSlotBookings,
    })
    .from(onlineAdmissionApplications)
    .leftJoin(admissionSlotBookings, eq(onlineAdmissionApplications.id, admissionSlotBookings.applicationId))
    .where(
      and(
        eq(onlineAdmissionApplications.schoolId, schoolId),
        eq(onlineAdmissionApplications.seekingClassId, classId)
      )
    )
    .all();

  const applicants: ApplicantEvaluation[] = appRows.map(({ app, booking }) => ({
    id: app.id,
    applicationNumber: app.applicationNumber,
    applicantName: `${app.applicantFirstName} ${app.applicantLastName}`,
    dob: app.dob,
    category: (app.category as ApplicantEvaluation['category']) || 'general',
    writtenScore: booking?.writtenScore ?? 75,
    interviewScore: booking?.interviewScore ?? 75,
    distanceKm: app.distanceKm,
    hasSibling: Boolean(app.siblingStudentId),
    isStaffWard: Boolean(app.isStaffWard),
    registeredAt: app.createdAt,
  }));

  const meritResult = generateMeritList(applicants, criteria);

  // Persist ranks and status
  for (const sel of meritResult.selected) {
    await db
      .update(onlineAdmissionApplications)
      .set({
        compositeScore: sel.compositeScore,
        meritRank: sel.rank,
        status: 'offered',
        seatLockExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: now,
      })
      .where(eq(onlineAdmissionApplications.id, sel.applicantId));
  }

  for (const wl of meritResult.waitlisted) {
    await db
      .update(onlineAdmissionApplications)
      .set({
        compositeScore: wl.compositeScore,
        meritRank: wl.rank,
        status: 'waitlisted',
        updatedAt: now,
      })
      .where(eq(onlineAdmissionApplications.id, wl.applicantId));
  }

  return c.json({
    message: 'Merit list generated successfully',
    meritResult,
  });
});

// 1-Click Convert Admitted Applicant to Student Record
onlineAdmissionsRouter.post('/convert-student', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { applicationId, sectionId } = await c.req.json();
  const now = new Date().toISOString();

  const app = await db
    .select()
    .from(onlineAdmissionApplications)
    .where(and(eq(onlineAdmissionApplications.schoolId, schoolId), eq(onlineAdmissionApplications.id, applicationId)))
    .get();

  if (!app) {
    return c.json({ error: 'Application record not found' }, 404);
  }

  const studentId = `stu_${generateRandomHex(8)}`;
  const admissionNo = `ADM-${new Date().getFullYear()}-${app.applicationNumber.slice(-4)}`;

  // Create student
  await db.insert(students).values({
    id: studentId,
    schoolId,
    admissionNo,
    firstName: app.applicantFirstName,
    lastName: app.applicantLastName,
    dob: app.dob,
    gender: app.gender,
    bloodGroup: 'B+',
    classId: app.seekingClassId,
    sectionId: sectionId || 'sec_default_a',
    academicYearId: app.academicYearId,
    rollNo: app.meritRank ? String(app.meritRank) : '1',
    category: app.category ? app.category.toUpperCase() : 'GENERAL',
    nationality: 'Indian',
    addressJson: app.residentialAddressJson,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  // Update application
  await db
    .update(onlineAdmissionApplications)
    .set({
      status: 'admitted',
      convertedStudentId: studentId,
      admissionFeeStatus: 'paid',
      updatedAt: now,
    })
    .where(eq(onlineAdmissionApplications.id, app.id));

  return c.json({
    success: true,
    message: 'Candidate enrolled into official student roster!',
    studentId,
    admissionNo,
  });
});
