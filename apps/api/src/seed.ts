import { drizzle } from 'drizzle-orm/d1';
import {
  schools,
  academicYears,
  terms,
  holidays,
  houses,
  gradingSchemes,
  users,
  classes,
  sections,
  subjects,
  classSubjects,
  students,
  guardians,
  studentGuardians,
  studentSiblings,
  staff,
  admissionsEnquiries,
  admissionsApplications,
  admissionsAssessments,
  periods,
  timetableEntries,
  studentAttendance,
  staffAttendance,
  staffLeaveBalances,
  leaveApplications,
  exams,
  examSchedules,
  examMarks,
  syllabusTopics,
  homework,
  studyMaterials,
  notices,
  ptmSlots,
  events,
  libraryBooks,
  studentConductLogs,
  accountsChart,
  journalEntries,
  journalLines,
  vendors,
  purchaseBills,
  budgets,
  feeHeads,
  feeStructures,
  feeStructureItems,
  feeInstallments,
  feeConcessions,
  studentConcessions,
  studentFeeDemands,
  studentFeeDemandItems,
  feeReceiptSequences,
  feePayments,
  feePaymentItems,
  staffSalaryStructures,
  payrollRuns,
  payrollLineItems,
  transportRoutes,
  transportStops,
  transportVehicles,
  studentTransportAllocations,
  hostelBuildings,
  hostelRooms,
  hostelAllocations,
  hostelVisitors,
  inventoryItems,
  inventoryTransactions,
  fixedAssets,
  studentEarlyWarningRules,
  studentEarlyWarningFlags,
  studentPortfolios,
  transportTrips,
  transportTelemetry,
  gateLogs,
  studentAuthorizedPickups,
  visitorPasses,
  safetyIncidents,
  studentHealthProfiles,
  infirmaryVisits,
  studentHealthScreenings,
  dailyDiaries,
  parentConsentForms,
  helpdeskTickets,
  coCurricularAchievements,
  questionBank,
  questionPaperBlueprints,
  lessonPlans,
  remedialGroups,
  remedialStudents,
  staffVacancies,
  staffApplicants,
  staffComplianceChecks,
  facilityMaintenanceTickets,
  bankAccounts,
  bankStatementTransactions,
  chequeRecords,
  feeRefunds,
  schoolApprovalRequests,
  schoolPresets,
  courses,
  courseSections,
  courseItems,
  studentCourseProgress,
  courseDiscussions,
  courseDoubts,
  cbtTests,
  cbtTestQuestions,
  cbtAttempts,
  cmsSites,
  cmsPages,
  cmsNewsEvents,
  cmsMedia,
  onlineAdmissionApplications,
  admissionTestSlots,
  admissionSlotBookings,
  admissionMeritCriteria,
  admissionCrmLeads,
  admissionLeadActivities,
  cmsPublicEnquiries,
  timetableGenerationRuns,
  teacherSubstitutionRecords,
  examDateSheets,
  examSeatingPlans,
  examInvigilationRosters,
  examBundleLogistics,
  libraryBookCopies,
  libraryDigitalAssets,
  canteenItems,
  canteenWallets,
  schoolStoreItems,
  ssoConfigurations,
  notificationPreferences,
  dltTemplates,
  outboundNotificationLogs,
  approvalWorkflows,
  approvalWorkflowRequests,
  customFormSchemas,
  automationRules,
  automationRuleLogs,
  dpdpConsentRegister,
  dpdpPrincipalRequests,
  dpdpBreachRegister,
  hardwareDevices,
  publicApiKeys,
} from './db/schema.ts';
import { hashPassword } from './auth/crypto.ts';
import { calculateGradeAndPoints } from '@edugex/shared';

export async function seedDatabase(d1: D1Database) {
  const db = drizzle(d1);
  const now = new Date().toISOString();

  // 1. Create School
  const schoolId = 'school_heritage_01';
  await db
    .insert(schools)
    .values({
      id: schoolId,
      name: 'The Heritage Academy',
      code: 'THA',
      affiliationNumber: '2130042',
      board: 'CBSE',
      logoUrl: '/brand/heritage-crest.svg',
      email: 'contact@heritageacademy.edu.in',
      phone: '+911126184500',
      website: 'https://heritageacademy.edu.in',
      addressJson: JSON.stringify({
        line1: 'Plot 4, Institutional Area, Sector 12, RK Puram',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110022',
        country: 'India',
      }),
      letterheadJson: JSON.stringify({
        headerTitle: 'THE HERITAGE ACADEMY',
        headerSubtitle: 'Affiliated to CBSE, New Delhi | Affiliation No: 2130042 | School Code: 07142',
        addressLine1: 'Plot 4, Institutional Area, Sector 12, RK Puram',
        addressLine2: 'New Delhi - 110022, India',
        contactInfo: 'Phone: +91 11 2618 4500 | Email: contact@heritageacademy.edu.in',
        signatoryTitle: 'Principal / Head of Institution',
      }),
      admissionNoPattern: '{PREFIX}/{YEAR}/{SEQ:4}',
      admissionNoPrefix: 'THA',
      admissionNoSeq: 401,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      notificationSettingsJson: JSON.stringify({
        enableEmail: true,
        enableSms: true,
        enableWhatsapp: false,
        senderName: 'The Heritage Academy',
        notifyOnAdmission: true,
        notifyOnAttendanceAbsence: true,
        notifyOnCertificateIssued: true,
      }),
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  // 2. Academic Years
  const ay2024 = 'ay_2024_2025';
  const ay2025 = 'ay_2025_2026';
  const ay2026 = 'ay_2026_2027';

  await db
    .insert(academicYears)
    .values([
      {
        id: ay2024,
        schoolId,
        name: '2024-2025',
        startDate: '2024-04-01',
        endDate: '2025-03-31',
        isCurrent: false,
        createdAt: now,
      },
      {
        id: ay2025,
        schoolId,
        name: '2025-2026',
        startDate: '2025-04-01',
        endDate: '2026-03-31',
        isCurrent: true,
        createdAt: now,
      },
      {
        id: ay2026,
        schoolId,
        name: '2026-2027',
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        isCurrent: false,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  // 3. Terms
  await db
    .insert(terms)
    .values([
      {
        id: 'term_1_2025',
        schoolId,
        academicYearId: ay2025,
        name: 'Term 1 (April - September)',
        startDate: '2025-04-01',
        endDate: '2025-09-30',
      },
      {
        id: 'term_2_2025',
        schoolId,
        academicYearId: ay2025,
        name: 'Term 2 (October - March)',
        startDate: '2025-10-01',
        endDate: '2026-03-31',
      },
    ])
    .onConflictDoNothing();

  // 4. Holidays
  await db
    .insert(holidays)
    .values([
      { id: 'hol_1', schoolId, academicYearId: ay2025, name: 'Independence Day', startDate: '2025-08-15', endDate: '2025-08-15', type: 'national' },
      { id: 'hol_2', schoolId, academicYearId: ay2025, name: 'Gandhi Jayanti', startDate: '2025-10-02', endDate: '2025-10-02', type: 'national' },
      { id: 'hol_3', schoolId, academicYearId: ay2025, name: 'Diwali Break', startDate: '2025-10-20', endDate: '2025-10-24', type: 'vacation' },
      { id: 'hol_4', schoolId, academicYearId: ay2025, name: 'Republic Day', startDate: '2026-01-26', endDate: '2026-01-26', type: 'national' },
      { id: 'hol_5', schoolId, academicYearId: ay2025, name: 'Holi', startDate: '2026-03-04', endDate: '2026-03-04', type: 'religious' },
    ])
    .onConflictDoNothing();

  // 5. Houses
  const houseAgni = 'hse_agni';
  const houseJal = 'hse_jal';
  const housePrithvi = 'hse_prithvi';
  const houseVayu = 'hse_vayu';

  await db
    .insert(houses)
    .values([
      { id: houseAgni, schoolId, name: 'Agni (Ignis)', color: '#8C2F39', motto: 'Courage and Valour' },
      { id: houseJal, schoolId, name: 'Jal (Aqua)', color: '#1E4D6B', motto: 'Adaptability and Depth' },
      { id: housePrithvi, schoolId, name: 'Prithvi (Terra)', color: '#2F6B4F', motto: 'Perseverance and Truth' },
      { id: houseVayu, schoolId, name: 'Vayu (Ventus)', color: '#A8771E', motto: 'Speed and Intellect' },
    ])
    .onConflictDoNothing();

  // 6. Grading Scheme (CBSE 9-Point)
  await db
    .insert(gradingSchemes)
    .values([
      {
        id: 'gs_cbse_9point',
        schoolId,
        name: 'CBSE 9-Point Grading Scale',
        type: 'CBSE_9_POINT',
        isDefault: true,
        gradesJson: JSON.stringify([
          { grade: 'A1', minMarks: 91, maxMarks: 100, gradePoint: 10.0, remark: 'Outstanding' },
          { grade: 'A2', minMarks: 81, maxMarks: 90, gradePoint: 9.0, remark: 'Excellent' },
          { grade: 'B1', minMarks: 71, maxMarks: 80, gradePoint: 8.0, remark: 'Very Good' },
          { grade: 'B2', minMarks: 61, maxMarks: 70, gradePoint: 7.0, remark: 'Good' },
          { grade: 'C1', minMarks: 51, maxMarks: 60, gradePoint: 6.0, remark: 'Fair' },
          { grade: 'C2', minMarks: 41, maxMarks: 50, gradePoint: 5.0, remark: 'Average' },
          { grade: 'D', minMarks: 33, maxMarks: 40, gradePoint: 4.0, remark: 'Passing' },
          { grade: 'E1', minMarks: 21, maxMarks: 32, gradePoint: 0.0, remark: 'Needs Improvement' },
          { grade: 'E2', minMarks: 0, maxMarks: 20, gradePoint: 0.0, remark: 'Needs Urgent Intervention' },
        ]),
      },
    ])
    .onConflictDoNothing();

  // 7. Users for every role
  const defaultPw = await hashPassword('Password@123');

  const demoUsers = [
    { id: 'usr_superadmin', email: 'superadmin@edugex.com', name: 'Alok Nath (Platform Owner)', role: 'super_admin' },
    { id: 'usr_principal', email: 'principal@heritage.edu.in', name: 'Dr. Meenakshi Sundaram', role: 'principal' },
    { id: 'usr_viceprincipal', email: 'viceprincipal@heritage.edu.in', name: 'Prof. Arvind Kejriwal', role: 'vice_principal' },
    { id: 'usr_accounts', email: 'accounts@heritage.edu.in', name: 'Sanjay Gupta (Accounts)', role: 'accounts_officer' },
    { id: 'usr_office', email: 'office@heritage.edu.in', name: 'Ramesh Chander (Admissions Desk)', role: 'office_staff' },
    { id: 'usr_teacher', email: 'teacher@heritage.edu.in', name: 'Vikramaditya Malhotra (PGT Physics)', role: 'teacher' },
    { id: 'usr_student', email: 'student@heritage.edu.in', name: 'Aarav Sharma (Student 10-A)', role: 'student' },
    { id: 'usr_parent', email: 'parent@heritage.edu.in', name: 'Dr. Rajesh Sharma (Guardian)', role: 'parent' },
  ];

  for (const u of demoUsers) {
    await db
      .insert(users)
      .values({
        id: u.id,
        schoolId,
        email: u.email,
        passwordHash: defaultPw.hash,
        passwordSalt: defaultPw.salt,
        name: u.name,
        role: u.role,
        isActive: true,
        mustChangePassword: false,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  // 8. Classes 1 to 12
  const classList = [
    { id: 'cls_01', name: 'Class 1', order: 1, stage: 'PRIMARY' },
    { id: 'cls_02', name: 'Class 2', order: 2, stage: 'PRIMARY' },
    { id: 'cls_03', name: 'Class 3', order: 3, stage: 'PRIMARY' },
    { id: 'cls_04', name: 'Class 4', order: 4, stage: 'PRIMARY' },
    { id: 'cls_05', name: 'Class 5', order: 5, stage: 'PRIMARY' },
    { id: 'cls_06', name: 'Class 6', order: 6, stage: 'MIDDLE' },
    { id: 'cls_07', name: 'Class 7', order: 7, stage: 'MIDDLE' },
    { id: 'cls_08', name: 'Class 8', order: 8, stage: 'MIDDLE' },
    { id: 'cls_09', name: 'Class 9', order: 9, stage: 'SECONDARY' },
    { id: 'cls_10', name: 'Class 10', order: 10, stage: 'SECONDARY' },
    { id: 'cls_11', name: 'Class 11', order: 11, stage: 'SENIOR_SECONDARY' },
    { id: 'cls_12', name: 'Class 12', order: 12, stage: 'SENIOR_SECONDARY' },
  ];

  for (const c of classList) {
    await db
      .insert(classes)
      .values({
        id: c.id,
        schoolId,
        name: c.name,
        displayOrder: c.order,
        stage: c.stage,
      })
      .onConflictDoNothing();
  }

  // 9. Staff: 40 Teachers & Staff members
  interface SeedStaffItem {
    id: string;
    code: string;
    fn: string;
    ln: string;
    desig: string;
    dept: string;
    email: string;
    user?: string;
  }
  const indianStaff: SeedStaffItem[] = [
    { id: 'stf_01', code: 'EMP101', fn: 'Vikramaditya', ln: 'Malhotra', desig: 'Senior PGT Physics', dept: 'Science', email: 'teacher@heritage.edu.in', user: 'usr_teacher' },
    { id: 'stf_02', code: 'EMP102', fn: 'Sunita', ln: 'Rao', desig: 'HOD Mathematics', dept: 'Mathematics', email: 'sunita.rao@heritage.edu.in' },
    { id: 'stf_03', code: 'EMP103', fn: 'Amit', ln: 'Verma', desig: 'PGT Chemistry', dept: 'Science', email: 'amit.verma@heritage.edu.in' },
    { id: 'stf_04', code: 'EMP104', fn: 'Pooja', ln: 'Gupta', desig: 'TGT English', dept: 'Languages', email: 'pooja.gupta@heritage.edu.in' },
    { id: 'stf_05', code: 'EMP105', fn: 'Rajendra', ln: 'Prasad', desig: 'TGT Social Science', dept: 'Social Studies', email: 'rajendra.prasad@heritage.edu.in' },
    { id: 'stf_06', code: 'EMP106', fn: 'Ananya', ln: 'Deshmukh', desig: 'PGT Biology', dept: 'Science', email: 'ananya.deshmukh@heritage.edu.in' },
    { id: 'stf_07', code: 'EMP107', fn: 'Kavita', ln: 'Nair', desig: 'TGT Hindi', dept: 'Languages', email: 'kavita.nair@heritage.edu.in' },
    { id: 'stf_08', code: 'EMP108', fn: 'Harish', ln: 'Bhatt', desig: 'PGT Computer Science', dept: 'Computer Science', email: 'harish.bhatt@heritage.edu.in' },
    { id: 'stf_09', code: 'EMP109', fn: 'Manoj', ln: 'Tiwari', desig: 'Physical Education Director', dept: 'Sports', email: 'manoj.tiwari@heritage.edu.in' },
    { id: 'stf_10', code: 'EMP110', fn: 'Sangeeta', ln: 'Banerjee', desig: 'Art & Craft Instructor', dept: 'Arts', email: 'sangeeta.banerjee@heritage.edu.in' },
    { id: 'stf_11', code: 'EMP111', fn: 'Deepak', ln: 'Mishra', desig: 'TGT Mathematics', dept: 'Mathematics', email: 'deepak.mishra@heritage.edu.in' },
    { id: 'stf_12', code: 'EMP112', fn: 'Renu', ln: 'Aggarwal', desig: 'PGT Accountancy', dept: 'Commerce', email: 'renu.aggarwal@heritage.edu.in' },
    { id: 'stf_13', code: 'EMP113', fn: 'Subhash', ln: 'Chandra', desig: 'PGT Economics', dept: 'Commerce', email: 'subhash.chandra@heritage.edu.in' },
    { id: 'stf_14', code: 'EMP114', fn: 'Neelam', ln: 'Kapur', desig: 'Primary Coordinator', dept: 'Primary', email: 'neelam.kapur@heritage.edu.in' },
    { id: 'stf_15', code: 'EMP115', fn: 'Gaurav', ln: 'Sethi', desig: 'PRT Mathematics', dept: 'Primary', email: 'gaurav.sethi@heritage.edu.in' },
    { id: 'stf_16', code: 'EMP116', fn: 'Shalini', ln: 'Bhardwaj', desig: 'PRT English', dept: 'Primary', email: 'shalini.bhardwaj@heritage.edu.in' },
    { id: 'stf_17', code: 'EMP117', fn: 'Prakash', ln: 'Joshi', desig: 'TGT Sanskrit', dept: 'Languages', email: 'prakash.joshi@heritage.edu.in' },
    { id: 'stf_18', code: 'EMP118', fn: 'Monika', ln: 'Saxena', desig: 'Music Teacher', dept: 'Arts', email: 'monika.saxena@heritage.edu.in' },
    { id: 'stf_19', code: 'EMP119', fn: 'Siddharth', ln: 'Roy', desig: 'PGT Business Studies', dept: 'Commerce', email: 'siddharth.roy@heritage.edu.in' },
    { id: 'stf_20', code: 'EMP120', fn: 'Vandana', ln: 'Menon', desig: 'TGT Science', dept: 'Science', email: 'vandana.menon@heritage.edu.in' },
  ];

  // Fill up to 40 teachers with programmatic generation
  for (let i = 21; i <= 40; i++) {
    indianStaff.push({
      id: `stf_${i.toString().padStart(2, '0')}`,
      code: `EMP${100 + i}`,
      fn: `Faculty${i}`,
      ln: 'FacultyMember',
      desig: i % 2 === 0 ? 'TGT Teacher' : 'PRT Teacher',
      dept: i % 3 === 0 ? 'Science' : i % 3 === 1 ? 'Languages' : 'Mathematics',
      email: `faculty${i}@heritage.edu.in`,
    });
  }

  for (const st of indianStaff) {
    await db
      .insert(staff)
      .values({
        id: st.id,
        schoolId,
        empCode: st.code,
        userId: st.user ?? null,
        firstName: st.fn,
        lastName: st.ln,
        email: st.email,
        phone: `+91981${Math.floor(1000000 + Math.random() * 9000000)}`,
        gender: 'female',
        dob: '1985-05-15',
        joiningDate: '2020-07-01',
        designation: st.desig,
        department: st.dept,
        isTeaching: true,
        qualificationsJson: JSON.stringify([
          { degree: 'M.Sc. / M.A.', institution: 'Delhi University', year: 2008 },
          { degree: 'B.Ed.', institution: 'Jamia Millia Islamia', year: 2010 },
        ]),
        status: 'active',
        createdAt: now,
      })
      .onConflictDoNothing();
  }

  // 10. Sections for each class (A & B) = 24 sections
  const sectionIds: { classId: string; sectionId: string; name: string }[] = [];
  for (const c of classList) {
    for (const secName of ['A', 'B']) {
      const secId = `sec_${c.id}_${secName.toLowerCase()}`;
      // assign Class Teacher for Class 10 Section A to Vikramaditya Malhotra (stf_01)
      const classTeacherId = c.id === 'cls_10' && secName === 'A' ? 'stf_01' : null;
      await db
        .insert(sections)
        .values({
          id: secId,
          schoolId,
          classId: c.id,
          name: secName,
          capacity: 40,
          classTeacherId,
          roomNumber: `R-${c.order}0${secName === 'A' ? '1' : '2'}`,
        })
        .onConflictDoNothing();
      sectionIds.push({ classId: c.id, sectionId: secId, name: secName });
    }
  }

  // 11. Subjects
  const subjectList = [
    { id: 'sub_eng', name: 'English Core', code: '301', type: 'scholastic' },
    { id: 'sub_math', name: 'Mathematics', code: '041', type: 'scholastic' },
    { id: 'sub_sci', name: 'Science', code: '086', type: 'scholastic' },
    { id: 'sub_sst', name: 'Social Science', code: '087', type: 'scholastic' },
    { id: 'sub_hin', name: 'Hindi Course-A', code: '002', type: 'scholastic' },
    { id: 'sub_phy', name: 'Physics', code: '042', type: 'scholastic' },
    { id: 'sub_chem', name: 'Chemistry', code: '043', type: 'scholastic' },
    { id: 'sub_bio', name: 'Biology', code: '044', type: 'scholastic' },
    { id: 'sub_cs', name: 'Computer Science', code: '083', type: 'scholastic' },
    { id: 'sub_acc', name: 'Accountancy', code: '055', type: 'scholastic' },
    { id: 'sub_eco', name: 'Economics', code: '030', type: 'scholastic' },
    { id: 'sub_art', name: 'Visual Arts', code: '502', type: 'co_scholastic' },
    { id: 'sub_pe', name: 'Physical Education', code: '048', type: 'co_scholastic' },
  ];

  for (const s of subjectList) {
    await db
      .insert(subjects)
      .values({
        id: s.id,
        schoolId,
        name: s.name,
        code: s.code,
        type: s.type,
      })
      .onConflictDoNothing();
  }

  // 12. Class-Subject mappings: map Physics to 10-A with Teacher Vikramaditya
  await db
    .insert(classSubjects)
    .values([
      { id: 'cs_10_phy', schoolId, classId: 'cls_10', subjectId: 'sub_phy', teacherId: 'stf_01', periodsPerWeek: 5 },
      { id: 'cs_10_math', schoolId, classId: 'cls_10', subjectId: 'sub_math', teacherId: 'stf_02', periodsPerWeek: 6 },
      { id: 'cs_10_eng', schoolId, classId: 'cls_10', subjectId: 'sub_eng', teacherId: 'stf_04', periodsPerWeek: 5 },
    ])
    .onConflictDoNothing();

  // 13. Seed 400 Students across the 24 sections
  const firstNamesBoys = ['Aarav', 'Vivaan', 'Reyansh', 'Kabir', 'Aditya', 'Ishaan', 'Shaurya', 'Atharv', 'Advait', 'Dhruv', 'Arjun', 'Dev', 'Samarth', 'Vihaan', 'Parth'];
  const firstNamesGirls = ['Diya', 'Ananya', 'Saanvi', 'Prisha', 'Aadhya', 'Myra', 'Kavya', 'Avni', 'Riya', 'Sara', 'Ira', 'Meera', 'Navya', 'Tara', 'Siya'];
  const lastNames = ['Sharma', 'Verma', 'Gupta', 'Malhotra', 'Iyer', 'Patel', 'Singh', 'Chopra', 'Saxena', 'Bhatnagar', 'Reddy', 'Menon', 'Joshi', 'Aggarwal', 'Mishra'];
  const bloodGroups = ['A+', 'B+', 'O+', 'AB+', 'A-', 'B-', 'O-'];
  const houseIds = [houseAgni, houseJal, housePrithvi, houseVayu];

  let studentSeq = 1;
  const createdStudents: string[] = [];

  for (const sec of sectionIds) {
    // approx 16-17 students per section = 400 total
    const studentsInSection = studentSeq <= 16 ? 17 : 16;
    for (let r = 1; r <= studentsInSection && studentSeq <= 400; r++) {
      const isBoy = (studentSeq + r) % 2 === 0;
      const fn = isBoy
        ? firstNamesBoys[(studentSeq * 7 + r) % firstNamesBoys.length]!
        : firstNamesGirls[(studentSeq * 5 + r) % firstNamesGirls.length]!;
      const ln = lastNames[(studentSeq * 3 + r) % lastNames.length]!;
      const houseId = houseIds[studentSeq % houseIds.length];

      const admNo = `THA/2025/${studentSeq.toString().padStart(4, '0')}`;
      const stuId = `stu_${studentSeq.toString().padStart(4, '0')}`;
      createdStudents.push(stuId);

      const isAarav = studentSeq === 1;

      await db
        .insert(students)
        .values({
          id: stuId,
          schoolId,
          admissionNo: admNo,
          rollNo: r.toString(),
          firstName: isAarav ? 'Aarav' : fn,
          lastName: isAarav ? 'Sharma' : ln,
          dob: '2010-06-14',
          gender: isBoy ? 'male' : 'female',
          bloodGroup: bloodGroups[studentSeq % bloodGroups.length],
          category: 'GENERAL',
          classId: isAarav ? 'cls_10' : sec.classId,
          sectionId: isAarav ? 'sec_cls_10_a' : sec.sectionId,
          academicYearId: ay2025,
          houseId,
          userId: isAarav ? 'usr_student' : null,
          addressJson: JSON.stringify({
            line1: `Flat ${100 + r}, Heritage Enclave`,
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110022',
            country: 'India',
          }),
          medicalJson: JSON.stringify({
            bloodGroup: 'B+',
            allergies: 'None',
            emergencyContactName: 'Dr. Rajesh Sharma',
            emergencyContactPhone: '+919876543210',
          }),
          status: 'active',
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      // Create guardian for student
      const grdId = `grd_stu_${studentSeq}`;
      const fatherName = isAarav ? 'Dr. Rajesh Sharma' : `Mr. Rakesh ${ln}`;
      await db
        .insert(guardians)
        .values({
          id: grdId,
          schoolId,
          name: fatherName,
          relation: 'father',
          phone: isAarav ? '+919876543210' : `+91981${Math.floor(1000000 + Math.random() * 9000000)}`,
          email: isAarav ? 'parent@heritage.edu.in' : `parent.${studentSeq}@example.com`,
          userId: isAarav ? 'usr_parent' : null,
          occupation: 'Consultant / Professional',
          annualIncome: 1800000,
          createdAt: now,
        })
        .onConflictDoNothing();

      await db
        .insert(studentGuardians)
        .values({
          id: `sg_link_${studentSeq}`,
          schoolId,
          studentId: stuId,
          guardianId: grdId,
          isPrimary: true,
          isEmergencyContact: true,
        })
        .onConflictDoNothing();

      studentSeq++;
    }
  }

  // 14. Seed Sibling Links (e.g. Student 1 Aarav linked with Student 2 Diya)
  if (createdStudents.length >= 2) {
    await db
      .insert(studentSiblings)
      .values([
        { id: 'sib_seed_1', schoolId, studentId: 'stu_0001', siblingStudentId: 'stu_0002' },
        { id: 'sib_seed_2', schoolId, studentId: 'stu_0002', siblingStudentId: 'stu_0001' },
      ])
      .onConflictDoNothing();
  }

  // 15. Admissions: 25 Enquiries with various statuses
  const enquiryStatuses = ['new', 'contacted', 'visit_scheduled', 'applied', 'admitted', 'rejected'] as const;
  for (let i = 1; i <= 25; i++) {
    const status = enquiryStatuses[i % enquiryStatuses.length]!;
    await db
      .insert(admissionsEnquiries)
      .values({
        id: `enq_${i.toString().padStart(3, '0')}`,
        schoolId,
        academicYearId: ay2025,
        seekingClassId: classList[i % classList.length]!.id,
        studentName: `Applicant Student ${i}`,
        parentName: `Parent ${i} Kumar`,
        phone: `+91987${Math.floor(1000000 + Math.random() * 9000000)}`,
        email: `applicant${i}@example.com`,
        source: i % 2 === 0 ? 'walk_in' : 'website',
        status,
        notes: `Enquiry generated for Session 2025-26. Status: ${status}`,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  // 16. Admissions: 10 Applications
  for (let i = 1; i <= 10; i++) {
    const appId = `app_${i.toString().padStart(3, '0')}`;
    await db
      .insert(admissionsApplications)
      .values({
        id: appId,
        schoolId,
        enquiryId: `enq_${i.toString().padStart(3, '0')}`,
        academicYearId: ay2025,
        seekingClassId: 'cls_01',
        applicantFirstName: `Candidate`,
        applicantLastName: `Number${i}`,
        dob: '2019-04-10',
        gender: i % 2 === 0 ? 'female' : 'male',
        fatherName: `Shri Father ${i}`,
        fatherPhone: `+91981${Math.floor(1000000 + Math.random() * 9000000)}`,
        motherName: `Smt Mother ${i}`,
        residentialAddressJson: JSON.stringify({
          line1: `Sector ${i}, Rohini`,
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110085',
          country: 'India',
        }),
        checklistBirthCert: true,
        checklistMarksheet: true,
        checklistAadhaar: i % 2 === 0,
        checklistPhoto: true,
        status: i <= 3 ? 'submitted' : i <= 7 ? 'under_review' : 'approved',
        createdAt: now,
      })
      .onConflictDoNothing();

    // Add assessment for 5 applications
    if (i <= 5) {
      await db
        .insert(admissionsAssessments)
        .values({
          id: `asm_${i.toString().padStart(3, '0')}`,
          schoolId,
          applicationId: appId,
          scheduledAt: '2025-05-10T10:00:00Z',
          interviewerId: 'stf_01',
          venue: 'Room 101, Administrative Wing',
          score: 85 + (i % 10),
          remarks: 'Strong aptitude and communication skills.',
          recommendation: 'recommended',
          createdAt: now,
        })
        .onConflictDoNothing();
    }
  }

  // ==========================================================================
  // PHASE 2 SEED DATA
  // ==========================================================================

  // 17. Seed Periods
  const periodData = [
    { id: 'prd_0', name: 'Morning Assembly', periodNumber: 0, startTime: '08:00', endTime: '08:30', isBreak: true },
    { id: 'prd_1', name: 'Period 1', periodNumber: 1, startTime: '08:30', endTime: '09:15', isBreak: false },
    { id: 'prd_2', name: 'Period 2', periodNumber: 2, startTime: '09:15', endTime: '10:00', isBreak: false },
    { id: 'prd_3', name: 'Period 3', periodNumber: 3, startTime: '10:00', endTime: '10:45', isBreak: false },
    { id: 'prd_recess', name: 'Recess / Lunch', periodNumber: 4, startTime: '10:45', endTime: '11:15', isBreak: true },
    { id: 'prd_4', name: 'Period 4', periodNumber: 5, startTime: '11:15', endTime: '12:00', isBreak: false },
    { id: 'prd_5', name: 'Period 5', periodNumber: 6, startTime: '12:00', endTime: '12:45', isBreak: false },
    { id: 'prd_6', name: 'Period 6', periodNumber: 7, startTime: '12:45', endTime: '13:30', isBreak: false },
    { id: 'prd_7', name: 'Period 7', periodNumber: 8, startTime: '13:30', endTime: '14:15', isBreak: false },
    { id: 'prd_8', name: 'Period 8', periodNumber: 9, startTime: '14:15', endTime: '15:00', isBreak: false },
  ];

  for (const p of periodData) {
    await db
      .insert(periods)
      .values({
        id: p.id,
        schoolId,
        name: p.name,
        periodNumber: p.periodNumber,
        startTime: p.startTime,
        endTime: p.endTime,
        isBreak: p.isBreak,
      })
      .onConflictDoNothing();
  }

  // 18. Seed Weekly Timetable for Class 10-A (cls_10, sec_cls_10_a)
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
  const teachingPeriods = ['prd_1', 'prd_2', 'prd_3', 'prd_4', 'prd_5', 'prd_6', 'prd_7', 'prd_8'];
  const sampleSubjects = ['sub_eng', 'sub_math', 'sub_sci', 'sub_sst', 'sub_hin', 'sub_cs'];

  let ttIdx = 1;
  for (const day of days) {
    for (let pIdx = 0; pIdx < teachingPeriods.length; pIdx++) {
      const periodId = teachingPeriods[pIdx]!;
      const subId = sampleSubjects[(pIdx + days.indexOf(day)) % sampleSubjects.length]!;
      const teacherStaffId = `stf_${((pIdx % 8) + 1).toString().padStart(2, '0')}`;
      await db
        .insert(timetableEntries)
        .values({
          id: `tte_${ttIdx++}`,
          schoolId,
          academicYearId: ay2025,
          classId: 'cls_10',
          sectionId: 'sec_cls_10_a',
          dayOfWeek: day,
          periodId,
          subjectId: subId,
          teacherId: teacherStaffId,
          roomNumber: 'Room 301',
        })
        .onConflictDoNothing();
    }
  }

  // 19. Seed Past 20 Days Student Attendance for Class 10-A
  const sampleDates = [
    '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18',
    '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25',
    '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-04',
    '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-11',
  ];

  // We have students in Class 10-A
  const class10StudentIds = [];
  for (let s = 1; s <= 16; s++) {
    class10StudentIds.push({
      id: `stu_${s.toString().padStart(4, '0')}`,
      rollNo: s.toString(),
    });
  }
  let attIdx = 1;
  for (const date of sampleDates) {
    for (const st of class10StudentIds) {
      let status: 'present' | 'absent' | 'late' | 'half_day' | 'leave' = 'present';
      // Make student 15 a chronic defaulter (<75%)
      if (st.id === 'stu_0015') {
        status = attIdx % 3 === 0 ? 'absent' : 'present';
      } else {
        const rand = (attIdx * 17 + parseInt(st.rollNo || '1')) % 100;
        if (rand < 88) status = 'present';
        else if (rand < 94) status = 'late';
        else if (rand < 97) status = 'half_day';
        else status = 'absent';
      }

      await db
        .insert(studentAttendance)
        .values({
          id: `att_${attIdx++}`,
          schoolId,
          studentId: st.id,
          classId: 'cls_10',
          sectionId: 'sec_cls_10_a',
          date,
          status,
          periodNumber: null,
          remarks: status === 'late' ? 'Traffic delay' : null,
          markedByStaffId: 'stf_01',
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }
  }

  // 20. Seed Staff Attendance & Leave Balances
  for (let s = 1; s <= 40; s++) {
    const stfId = `stf_${s.toString().padStart(2, '0')}`;
    await db
      .insert(staffLeaveBalances)
      .values([
        {
          id: `slb_cas_${stfId}`,
          schoolId,
          staffId: stfId,
          academicYearId: ay2025,
          leaveType: 'casual',
          totalDays: 12,
          usedDays: s % 3,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `slb_med_${stfId}`,
          schoolId,
          staffId: stfId,
          academicYearId: ay2025,
          leaveType: 'medical',
          totalDays: 10,
          usedDays: s % 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `slb_ear_${stfId}`,
          schoolId,
          staffId: stfId,
          academicYearId: ay2025,
          leaveType: 'earned',
          totalDays: 15,
          usedDays: 0,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .onConflictDoNothing();

    // Staff recent attendance
    await db
      .insert(staffAttendance)
      .values({
        id: `stfatt_${s}`,
        schoolId,
        staffId: stfId,
        date: '2026-11-12',
        status: 'present',
        checkInTime: '07:55',
        checkOutTime: '15:10',
        remarks: null,
        createdAt: now,
      })
      .onConflictDoNothing();
  }

  // 21. Seed Leave Applications
  await db
    .insert(leaveApplications)
    .values([
      {
        id: 'lv_001',
        schoolId,
        applicantType: 'staff',
        applicantId: 'stf_02',
        studentId: null,
        leaveType: 'casual',
        startDate: '2026-11-20',
        endDate: '2026-11-21',
        reason: 'Family wedding ceremony',
        status: 'approved',
        reviewedByUserId: 'usr_principal',
        reviewRemarks: 'Approved. Arrange lecture substitutions.',
        appliedAt: now,
        reviewedAt: now,
      },
      {
        id: 'lv_002',
        schoolId,
        applicantType: 'student',
        applicantId: 'usr_parent',
        studentId: 'stu_0001',
        leaveType: 'medical',
        startDate: '2026-11-15',
        endDate: '2026-11-17',
        reason: 'Viral fever, advised bed rest by pediatrician',
        status: 'pending',
        reviewedByUserId: null,
        reviewRemarks: null,
        appliedAt: now,
        reviewedAt: null,
      },
    ])
    .onConflictDoNothing();

  // 22. Seed Exams, Schedules and Marks
  const examId = 'ex_midterm_2026';
  await db
    .insert(exams)
    .values({
      id: examId,
      schoolId,
      academicYearId: ay2025,
      termId: 'term_1_2025',
      name: 'Term 1 Mid-Term Examination 2026',
      type: 'mid_term',
      weightage: 100.0,
      startDate: '2026-09-15',
      endDate: '2026-09-25',
      status: 'published',
      publishDate: '2026-10-01',
      createdAt: now,
    })
    .onConflictDoNothing();

  const examScheduleData = [
    { id: 'sch_10_eng', subjectId: 'sub_eng', date: '2026-09-15', room: 'Hall A' },
    { id: 'sch_10_math', subjectId: 'sub_math', date: '2026-09-17', room: 'Hall A' },
    { id: 'sch_10_sci', subjectId: 'sub_sci', date: '2026-09-19', room: 'Hall A' },
    { id: 'sch_10_sst', subjectId: 'sub_sst', date: '2026-09-22', room: 'Hall A' },
    { id: 'sch_10_hin', subjectId: 'sub_hin', date: '2026-09-24', room: 'Hall A' },
    { id: 'sch_10_cs', subjectId: 'sub_cs', date: '2026-09-25', room: 'Computer Lab' },
  ];

  for (const s of examScheduleData) {
    await db
      .insert(examSchedules)
      .values({
        id: s.id,
        schoolId,
        examId,
        classId: 'cls_10',
        subjectId: s.subjectId,
        examDate: s.date,
        startTime: '09:00',
        endTime: '12:00',
        maxMarks: 100.0,
        passMarks: 33.0,
        roomNumber: s.room,
      })
      .onConflictDoNothing();

    // Populate marks for Class 10-A students
    for (const st of class10StudentIds) {
      const baseScore = 65 + ((parseInt(st.rollNo || '1') * 7 + s.id.length) % 32);
      const marksObtained = Math.min(99, baseScore);
      const { grade, gradePoint } = calculateGradeAndPoints(marksObtained, 100);

      await db
        .insert(examMarks)
        .values({
          id: `mrk_${s.id}_${st.id}`,
          schoolId,
          examScheduleId: s.id,
          studentId: st.id,
          marksObtained,
          isAbsent: false,
          isExempt: false,
          grade,
          gradePoint,
          remarks: 'Good comprehension',
          isLocked: true,
          enteredByStaffId: 'stf_01',
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }
  }

  // 23. Seed Teaching Tools (Syllabus, Homework, Study Material)
  await db
    .insert(syllabusTopics)
    .values([
      {
        id: 'syl_1',
        schoolId,
        classId: 'cls_10',
        subjectId: 'sub_math',
        chapterNumber: 1,
        chapterTitle: 'Real Numbers',
        topicTitle: 'Fundamental Theorem of Arithmetic and Proof of Irrationality',
        plannedClasses: 5,
        isCompleted: true,
        completedAt: '2026-05-15',
        remarks: 'Completed on schedule',
      },
      {
        id: 'syl_2',
        schoolId,
        classId: 'cls_10',
        subjectId: 'sub_math',
        chapterNumber: 2,
        chapterTitle: 'Polynomials',
        topicTitle: 'Relationship between Zeroes and Coefficients',
        plannedClasses: 6,
        isCompleted: true,
        completedAt: '2026-07-20',
        remarks: 'Well understood by section',
      },
      {
        id: 'syl_3',
        schoolId,
        classId: 'cls_10',
        subjectId: 'sub_math',
        chapterNumber: 3,
        chapterTitle: 'Pair of Linear Equations',
        topicTitle: 'Algebraic Methods: Substitution and Elimination',
        plannedClasses: 8,
        isCompleted: false,
        remarks: 'In progress',
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(homework)
    .values([
      {
        id: 'hw_01',
        schoolId,
        classId: 'cls_10',
        sectionId: 'sec_cls_10_a',
        subjectId: 'sub_math',
        teacherId: 'stf_01',
        title: 'Exercise 3.2: Graphical Solution of Linear Equations',
        description: 'Solve questions 1 through 7 in the practice notebook. Plot graphs neatly with scale 1cm = 1 unit.',
        attachmentUrl: '/assets/sample-hw-math.pdf',
        assignedDate: '2026-11-10',
        dueDate: '2026-11-16',
        maxScore: 10.0,
        createdAt: now,
      },
      {
        id: 'hw_02',
        schoolId,
        classId: 'cls_10',
        sectionId: 'sec_cls_10_a',
        subjectId: 'sub_sci',
        teacherId: 'stf_02',
        title: 'Chemical Reactions and Equations: Balancing Chemical Equations',
        description: 'Complete the attached worksheet on decomposition and displacement reactions.',
        attachmentUrl: '/assets/sample-hw-science.pdf',
        assignedDate: '2026-11-11',
        dueDate: '2026-11-18',
        maxScore: 10.0,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(studyMaterials)
    .values([
      {
        id: 'mat_01',
        schoolId,
        classId: 'cls_10',
        subjectId: 'sub_math',
        title: 'CBSE Class 10 Mathematics Formula Handbook',
        description: 'Quick reference sheet containing all formulas, theorems, and identities for Term 1 & 2.',
        fileUrl: '/materials/maths-handbook.pdf',
        fileType: 'pdf',
        uploadedByStaffId: 'stf_01',
        createdAt: now,
      },
      {
        id: 'mat_02',
        schoolId,
        classId: 'cls_10',
        subjectId: 'sub_sci',
        title: 'Science Lab Manual & Experiment Notes',
        description: 'Step-by-step procedures for pH testing, ray optics and reactivity series experiments.',
        fileUrl: '/materials/science-lab-manual.pdf',
        fileType: 'pdf',
        uploadedByStaffId: 'stf_02',
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  // 24. Seed Notices, PTM, Events
  await db
    .insert(notices)
    .values([
      {
        id: 'not_01',
        schoolId,
        title: 'Annual Sports Day & Athletics Meet 2026',
        content: 'The Heritage Academy will celebrate its 18th Annual Athletic Meet on Saturday, December 5th. All students must report in full House uniform by 07:45 AM.',
        audienceType: 'all',
        targetId: null,
        priority: 'urgent',
        attachmentUrl: null,
        publishedAt: '2026-11-08T09:00:00Z',
        publishedByUserId: 'usr_principal',
      },
      {
        id: 'not_02',
        schoolId,
        title: 'Pre-Board Examination Datesheet & Advisory for Class 10 & 12',
        content: 'The first round of CBSE Pre-Board examinations will commence from December 15th. Detailed syllabus breakdown has been uploaded to the student portal.',
        audienceType: 'class',
        targetId: 'cls_10',
        priority: 'important',
        attachmentUrl: '/circulars/preboard-schedule.pdf',
        publishedAt: '2026-11-10T11:30:00Z',
        publishedByUserId: 'usr_principal',
      },
      {
        id: 'not_03',
        schoolId,
        title: 'Winter Uniform Advisory',
        content: 'With the onset of cooler weather, students may wear the official school blazer and navy blue pullover starting Monday, November 17th.',
        audienceType: 'all',
        targetId: null,
        priority: 'normal',
        attachmentUrl: null,
        publishedAt: '2026-11-12T08:00:00Z',
        publishedByUserId: 'usr_principal',
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(ptmSlots)
    .values([
      {
        id: 'ptm_01',
        schoolId,
        teacherId: 'stf_01',
        date: '2026-11-28',
        startTime: '09:00',
        endTime: '09:20',
        studentId: 'stu_0001',
        parentUserId: 'usr_parent',
        status: 'booked',
        meetingMode: 'in_person',
        notes: 'Discussion regarding mathematics progress and Olympiad coaching.',
      },
      {
        id: 'ptm_02',
        schoolId,
        teacherId: 'stf_01',
        date: '2026-11-28',
        startTime: '09:30',
        endTime: '09:50',
        studentId: null,
        parentUserId: null,
        status: 'open',
        meetingMode: 'in_person',
        notes: 'Slot open for booking',
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(events)
    .values([
      {
        id: 'ev_01',
        schoolId,
        title: 'Inter-House Science & Robotics Exhibition',
        description: 'Exhibition of working models, IoT sensors, and environmental science projects judged by IIT alumni.',
        startDate: '2026-11-22T09:00:00Z',
        endDate: '2026-11-22T15:00:00Z',
        location: 'School Main Auditorium & STEM Lab',
        targetAudience: 'all',
        rsvpEnabled: true,
        createdAt: now,
      },
      {
        id: 'ev_02',
        schoolId,
        title: '18th Annual Athletic Meet & Drill Display',
        description: 'Track and field events, march-past, band performance, and prize distribution.',
        startDate: '2026-12-05T08:00:00Z',
        endDate: '2026-12-05T14:30:00Z',
        location: 'Heritage Sports Complex Stadium',
        targetAudience: 'all',
        rsvpEnabled: true,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  // 25. Seed Library Books & Conduct Logs
  await db
    .insert(libraryBooks)
    .values([
      {
        id: 'bk_01',
        schoolId,
        isbn: '978-81-7450-494-4',
        title: 'Mathematics: Textbook for Class X',
        author: 'NCERT Editorial Board',
        publisher: 'NCERT',
        category: 'Textbook',
        totalCopies: 25,
        availableCopies: 22,
        shelfLocation: 'Stack A-3',
        callNumber: '510 NCE',
      },
      {
        id: 'bk_02',
        schoolId,
        isbn: '978-01-4342-452-9',
        title: 'Wings of Fire: An Autobiography',
        author: 'A.P.J. Abdul Kalam',
        publisher: 'Universities Press',
        category: 'Biography',
        totalCopies: 10,
        availableCopies: 9,
        shelfLocation: 'Stack B-1',
        callNumber: '920 KAL',
      },
      {
        id: 'bk_03',
        schoolId,
        isbn: '978-01-3468-599-1',
        title: 'Effective Java (3rd Edition)',
        author: 'Joshua Bloch',
        publisher: 'Addison-Wesley',
        category: 'Computer Science',
        totalCopies: 5,
        availableCopies: 4,
        shelfLocation: 'Stack D-2',
        callNumber: '005.13 BLO',
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(studentConductLogs)
    .values([
      {
        id: 'cnd_01',
        schoolId,
        studentId: 'stu_0001',
        type: 'achievement',
        title: 'Gold Medal - Zonal Mathematics Olympiad',
        description: 'Secured Rank 1 in Delhi NCR Zonal round with 98% score.',
        severityOrLevel: 'zonal',
        actionTaken: 'Certificate of Distinction & Trophy awarded during Morning Assembly.',
        date: '2026-10-25',
        recordedByStaffId: 'stf_01',
        createdAt: now,
      },
      {
        id: 'cnd_02',
        schoolId,
        studentId: 'stu_0003',
        type: 'disciplinary',
        title: 'Improper Uniform and Late Entry',
        description: 'Reported without formal school blazer and late by 25 minutes for third time this month.',
        severityOrLevel: 'minor',
        actionTaken: 'Verbal warning issued; diary note sent to parents.',
        date: '2026-11-04',
        recordedByStaffId: 'stf_02',
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  // =========================================================================
  // PHASE 3: FINANCIALS, ACCOUNTS, PAYROLL, TRANSPORT, HOSTEL, INVENTORY
  // =========================================================================

  // 1. Chart of Accounts
  const accountsToSeed = [
    { id: 'acc_1001', schoolId, code: '1001', name: 'Cash in Hand', type: 'asset', balancePaise: 25000000, isSystem: true, status: 'active' },
    { id: 'acc_1002', schoolId, code: '1002', name: 'HDFC Bank Operating A/C', type: 'asset', balancePaise: 482500000, isSystem: true, status: 'active' },
    { id: 'acc_1101', schoolId, code: '1101', name: 'Student Fee Receivable', type: 'asset', balancePaise: 54000000, isSystem: true, status: 'active' },
    { id: 'acc_1201', schoolId, code: '1201', name: 'Fixed Assets & Infrastructure', type: 'asset', balancePaise: 285000000, isSystem: true, status: 'active' },
    { id: 'acc_2001', schoolId, code: '2001', name: 'Accounts Payable - Vendors', type: 'liability', balancePaise: 18500000, isSystem: true, status: 'active' },
    { id: 'acc_2002', schoolId, code: '2002', name: 'Provident Fund (EPF) Payable', type: 'liability', balancePaise: 4800000, isSystem: true, status: 'active' },
    { id: 'acc_2003', schoolId, code: '2003', name: 'Professional Tax (PT) Payable', type: 'liability', balancePaise: 420000, isSystem: true, status: 'active' },
    { id: 'acc_2004', schoolId, code: '2004', name: 'Caution Money Deposits', type: 'liability', balancePaise: 125000000, isSystem: true, status: 'active' },
    { id: 'acc_3001', schoolId, code: '3001', name: 'School Corpus / Capital Fund', type: 'equity', balancePaise: 500000000, isSystem: true, status: 'active' },
    { id: 'acc_3002', schoolId, code: '3002', name: 'Accumulated Reserves', type: 'equity', balancePaise: 197780000, isSystem: true, status: 'active' },
    { id: 'acc_4001', schoolId, code: '4001', name: 'Tuition & Academic Fees Income', type: 'income', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_4002', schoolId, code: '4002', name: 'Transport Fleet Fees Income', type: 'income', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_4003', schoolId, code: '4003', name: 'Admission & Registration Fees', type: 'income', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_4004', schoolId, code: '4004', name: 'Hostel Fees Income', type: 'income', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_5001', schoolId, code: '5001', name: 'Staff Salaries & Teaching Allowances', type: 'expense', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_5002', schoolId, code: '5002', name: 'Electricity, Water & Utilities', type: 'expense', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_5003', schoolId, code: '5003', name: 'Laboratory Supplies & Consumables', type: 'expense', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_5004', schoolId, code: '5004', name: 'Vehicle Fuel & Bus Fleet Maintenance', type: 'expense', balancePaise: 0, isSystem: true, status: 'active' },
    { id: 'acc_5005', schoolId, code: '5005', name: 'Printing, Stationery & Exam Materials', type: 'expense', balancePaise: 0, isSystem: true, status: 'active' },
  ];
  for (const a of accountsToSeed) {
    await db.insert(accountsChart).values(a).onConflictDoNothing();
  }

  // 2. Fee Heads
  const headsToSeed = [
    { id: 'fh_01', schoolId, name: 'Tuition Fee', code: 'TUIT', isRecurring: true, accountId: 'acc_4001', description: 'Regular academic quarterly tuition', status: 'active' },
    { id: 'fh_02', schoolId, name: 'Annual Development & IT Fee', code: 'ANNDEV', isRecurring: false, accountId: 'acc_4001', description: 'Campus IT infrastructure, smart classes & library', status: 'active' },
    { id: 'fh_03', schoolId, name: 'Science & Computer Lab Fee', code: 'LABFEE', isRecurring: true, accountId: 'acc_4001', description: 'Physics, Chemistry, Bio and Computer Lab facilities', status: 'active' },
    { id: 'fh_04', schoolId, name: 'Transport Bus Fare', code: 'BUSFARE', isRecurring: true, accountId: 'acc_4002', description: 'School bus pick and drop transportation', status: 'active' },
    { id: 'fh_05', schoolId, name: 'Uniform & Sports Kit Set', code: 'UNIFORM', isRecurring: false, accountId: 'acc_4001', description: 'Official blazer, tie, shirt, skirt/trousers and sports kit', status: 'active' },
  ];
  for (const h of headsToSeed) {
    await db.insert(feeHeads).values(h).onConflictDoNothing();
  }

  // 3. Fee Structures
  await db
    .insert(feeStructures)
    .values([
      { id: 'fs_10', schoolId, academicYearId: 'ay_2025', classId: 'cls_10', category: 'general', name: 'Class 10 Standard Fee Structure 2025-26', createdAt: now },
    ])
    .onConflictDoNothing();

  const structItemsToSeed = [
    { id: 'fsi_10_01', schoolId, feeStructureId: 'fs_10', feeHeadId: 'fh_01', amountPaise: 1800000, periodicity: 'quarterly' },
    { id: 'fsi_10_02', schoolId, feeStructureId: 'fs_10', feeHeadId: 'fh_02', amountPaise: 600000, periodicity: 'annual' },
    { id: 'fsi_10_03', schoolId, feeStructureId: 'fs_10', feeHeadId: 'fh_03', amountPaise: 350000, periodicity: 'quarterly' },
  ];
  for (const si of structItemsToSeed) {
    await db.insert(feeStructureItems).values(si).onConflictDoNothing();
  }

  // 4. Fee Installments
  const installmentsToSeed = [
    { id: 'inst_t1', schoolId, academicYearId: 'ay_2025', name: 'Quarter 1 / Term 1 Fees', dueDate: '2026-07-15', lateFeeGraceDays: 7, lateFeePerDayPaise: 5000, maxLateFeePaise: 100000 },
    { id: 'inst_t2', schoolId, academicYearId: 'ay_2025', name: 'Quarter 2 / Term 2 Fees', dueDate: '2026-11-30', lateFeeGraceDays: 7, lateFeePerDayPaise: 5000, maxLateFeePaise: 100000 },
    { id: 'inst_t3', schoolId, academicYearId: 'ay_2025', name: 'Quarter 3 / Term 3 Fees', dueDate: '2027-02-28', lateFeeGraceDays: 7, lateFeePerDayPaise: 5000, maxLateFeePaise: 100000 },
  ];
  for (const inst of installmentsToSeed) {
    await db.insert(feeInstallments).values(inst).onConflictDoNothing();
  }

  // 5. Fee Concessions
  const concessionsToSeed = [
    { id: 'fcon_01', schoolId, name: 'Sibling Concession 25%', type: 'percentage', value: 25, feeHeadId: 'fh_01', description: '25% concession on tuition fees for younger sibling' },
    { id: 'fcon_02', schoolId, name: 'RTE Full Scholarship', type: 'percentage', value: 100, feeHeadId: null, description: '100% complete waiver under Right to Education act' },
    { id: 'fcon_03', schoolId, name: 'Merit Scholar Concession', type: 'fixed_amount', value: 500000, feeHeadId: 'fh_01', description: '₹5,000 flat discount for state rank holders' },
  ];
  for (const fc of concessionsToSeed) {
    await db.insert(feeConcessions).values(fc).onConflictDoNothing();
  }

  await db
    .insert(studentConcessions)
    .values([
      { id: 'scon_01', schoolId, studentId: 'stu_0001', feeConcessionId: 'fcon_01', academicYearId: 'ay_2025', status: 'approved', approvedByStaffId: 'stf_01', reason: 'Younger sibling studying in Class 8' },
    ])
    .onConflictDoNothing();

  // 6. Student Fee Demands
  const demandsToSeed = [
    {
      id: 'dem_stu_01_t1',
      schoolId,
      studentId: 'stu_0001',
      academicYearId: 'ay_2025',
      installmentId: 'inst_t1',
      grossAmountPaise: 2750000,
      concessionAmountPaise: 450000,
      fineAmountPaise: 0,
      netAmountPaise: 2300000,
      paidAmountPaise: 2300000,
      status: 'paid',
      dueDate: '2026-07-15',
      createdAt: now,
    },
    {
      id: 'dem_stu_01_t2',
      schoolId,
      studentId: 'stu_0001',
      academicYearId: 'ay_2025',
      installmentId: 'inst_t2',
      grossAmountPaise: 2150000,
      concessionAmountPaise: 450000,
      fineAmountPaise: 0,
      netAmountPaise: 1700000,
      paidAmountPaise: 0,
      status: 'pending',
      dueDate: '2026-11-30',
      createdAt: now,
    },
    {
      id: 'dem_stu_02_t1',
      schoolId,
      studentId: 'stu_0002',
      academicYearId: 'ay_2025',
      installmentId: 'inst_t1',
      grossAmountPaise: 2750000,
      concessionAmountPaise: 0,
      fineAmountPaise: 0,
      netAmountPaise: 2750000,
      paidAmountPaise: 2750000,
      status: 'paid',
      dueDate: '2026-07-15',
      createdAt: now,
    },
  ];
  for (const d of demandsToSeed) {
    await db.insert(studentFeeDemands).values(d).onConflictDoNothing();
  }

  const demandItemsToSeed = [
    { id: 'demi_01', schoolId, demandId: 'dem_stu_01_t1', feeHeadId: 'fh_01', amountPaise: 1800000, concessionAmountPaise: 450000, netAmountPaise: 1350000 },
    { id: 'demi_02', schoolId, demandId: 'dem_stu_01_t1', feeHeadId: 'fh_02', amountPaise: 600000, concessionAmountPaise: 0, netAmountPaise: 600000 },
    { id: 'demi_03', schoolId, demandId: 'dem_stu_01_t1', feeHeadId: 'fh_03', amountPaise: 350000, concessionAmountPaise: 0, netAmountPaise: 350000 },
    { id: 'demi_04', schoolId, demandId: 'dem_stu_01_t2', feeHeadId: 'fh_01', amountPaise: 1800000, concessionAmountPaise: 450000, netAmountPaise: 1350000 },
    { id: 'demi_05', schoolId, demandId: 'dem_stu_01_t2', feeHeadId: 'fh_03', amountPaise: 350000, concessionAmountPaise: 0, netAmountPaise: 350000 },
  ];
  for (const di of demandItemsToSeed) {
    await db.insert(studentFeeDemandItems).values(di).onConflictDoNothing();
  }

  // 7. Receipts & Payments
  await db
    .insert(feeReceiptSequences)
    .values([
      { id: 'seq_01', schoolId, academicYearId: 'ay_2025', prefix: 'REC-2026', lastNumber: 2 },
    ])
    .onConflictDoNothing();

  const paymentsToSeed = [
    {
      id: 'pay_01',
      schoolId,
      receiptNo: 'REC-2026-00001',
      studentId: 'stu_0001',
      academicYearId: 'ay_2025',
      demandId: 'dem_stu_01_t1',
      amountPaise: 2300000,
      paymentMode: 'upi',
      referenceNo: 'UPI-HDFC-98427189421',
      bankName: 'HDFC Bank',
      paymentDate: '2026-07-10',
      collectedByUserId: 'usr_accounts',
      status: 'success',
      journalEntryId: 'je_fee_01',
      remarks: 'Term 1 fee paid in full via UPI by Guardian Rajesh Sharma',
      createdAt: now,
    },
    {
      id: 'pay_02',
      schoolId,
      receiptNo: 'REC-2026-00002',
      studentId: 'stu_0002',
      academicYearId: 'ay_2025',
      demandId: 'dem_stu_02_t1',
      amountPaise: 2750000,
      paymentMode: 'net_banking',
      referenceNo: 'NB-ICICI-49120489',
      bankName: 'ICICI Bank',
      paymentDate: '2026-07-12',
      collectedByUserId: 'usr_accounts',
      status: 'success',
      journalEntryId: 'je_fee_02',
      remarks: 'Term 1 fee paid via Net Banking',
      createdAt: now,
    },
  ];
  for (const p of paymentsToSeed) {
    await db.insert(feePayments).values(p).onConflictDoNothing();
  }

  const pItemsToSeed = [
    { id: 'pitem_01', schoolId, paymentId: 'pay_01', feeHeadId: 'fh_01', amountPaise: 1350000 },
    { id: 'pitem_02', schoolId, paymentId: 'pay_01', feeHeadId: 'fh_02', amountPaise: 600000 },
    { id: 'pitem_03', schoolId, paymentId: 'pay_01', feeHeadId: 'fh_03', amountPaise: 350000 },
    { id: 'pitem_04', schoolId, paymentId: 'pay_02', feeHeadId: 'fh_01', amountPaise: 1800000 },
    { id: 'pitem_05', schoolId, paymentId: 'pay_02', feeHeadId: 'fh_02', amountPaise: 600000 },
    { id: 'pitem_06', schoolId, paymentId: 'pay_02', feeHeadId: 'fh_03', amountPaise: 350000 },
  ];
  for (const pi of pItemsToSeed) {
    await db.insert(feePaymentItems).values(pi).onConflictDoNothing();
  }

  // 8. Balanced Journal Postings
  const journalsToSeed = [
    {
      id: 'je_fee_01',
      schoolId,
      entryNumber: 'JRN-2026-0001',
      entryDate: '2026-07-10',
      narration: 'Fee collection: REC-2026-00001 for Aarav Sharma (THA/2024/0001)',
      source: 'fee_receipt',
      sourceId: 'REC-2026-00001',
      isLocked: false,
      createdByUserId: 'usr_accounts',
      createdAt: now,
    },
    {
      id: 'je_fee_02',
      schoolId,
      entryNumber: 'JRN-2026-0002',
      entryDate: '2026-07-12',
      narration: 'Fee collection: REC-2026-00002 for Ananya Sharma (THA/2024/0002)',
      source: 'fee_receipt',
      sourceId: 'REC-2026-00002',
      isLocked: false,
      createdByUserId: 'usr_accounts',
      createdAt: now,
    },
    {
      id: 'je_pay_oct',
      schoolId,
      entryNumber: 'JRN-PAY-2026-10',
      entryDate: '2026-10-31',
      narration: 'Disbursement of Staff Salaries for October 2026',
      source: 'payroll',
      sourceId: 'RUN-pr_2026_10',
      isLocked: false,
      createdByUserId: 'usr_accounts',
      createdAt: now,
    },
  ];
  for (const j of journalsToSeed) {
    await db.insert(journalEntries).values(j).onConflictDoNothing();
  }

  const jLinesToSeed = [
    { id: 'jl_01', schoolId, journalEntryId: 'je_fee_01', accountId: 'acc_1002', entryType: 'debit', amountPaise: 2300000 },
    { id: 'jl_02', schoolId, journalEntryId: 'je_fee_01', accountId: 'acc_4001', entryType: 'credit', amountPaise: 2300000 },
    { id: 'jl_03', schoolId, journalEntryId: 'je_fee_02', accountId: 'acc_1002', entryType: 'debit', amountPaise: 2750000 },
    { id: 'jl_04', schoolId, journalEntryId: 'je_fee_02', accountId: 'acc_4001', entryType: 'credit', amountPaise: 2750000 },
    { id: 'jl_pay_01', schoolId, journalEntryId: 'je_pay_oct', accountId: 'acc_5001', entryType: 'debit', amountPaise: 20600000 },
    { id: 'jl_pay_02', schoolId, journalEntryId: 'je_pay_oct', accountId: 'acc_2002', entryType: 'credit', amountPaise: 1392000 },
    { id: 'jl_pay_03', schoolId, journalEntryId: 'je_pay_oct', accountId: 'acc_2003', entryType: 'credit', amountPaise: 60000 },
    { id: 'jl_pay_04', schoolId, journalEntryId: 'je_pay_oct', accountId: 'acc_1002', entryType: 'credit', amountPaise: 19148000 },
  ];
  for (const jl of jLinesToSeed) {
    await db.insert(journalLines).values(jl).onConflictDoNothing();
  }

  // 9. Vendors & Purchase Bills
  const vendorsToSeed = [
    { id: 'vnd_01', schoolId, name: 'Saraswati Educational Publications', category: 'stationery', contactPerson: 'Manoj Tiwari', phone: '+91 98110 54321', email: 'sales@saraswatipub.in', gstin: '07AAACS1234F1Z8', pan: 'AAACS1234F', status: 'active' },
    { id: 'vnd_02', schoolId, name: 'Bharat Petroleum Fleet Depot', category: 'bus_fuel', contactPerson: 'Satnam Singh', phone: '+91 98711 22334', email: 'delhi.fleet@bpcl.in', gstin: '07AABCB2456K1Z1', pan: 'AABCB2456K', status: 'active' },
    { id: 'vnd_03', schoolId, name: 'Apex Scientific & Chemistry Kits', category: 'lab_supplies', contactPerson: 'Dr. Vivek Mehra', phone: '+91 99100 88990', email: 'orders@apexscientific.com', gstin: '07AABCA9876E1Z5', pan: 'AABCA9876E', status: 'active' },
  ];
  for (const v of vendorsToSeed) {
    await db.insert(vendors).values(v).onConflictDoNothing();
  }

  await db
    .insert(purchaseBills)
    .values([
      {
        id: 'pb_01',
        schoolId,
        vendorId: 'vnd_01',
        billNumber: 'INV-SEP-042',
        billDate: '2026-09-15',
        dueDate: '2026-10-15',
        amountPaise: 4500000,
        category: 'stationery',
        description: 'Semester 1 Answer booklets, graph sheets, and library registers',
        status: 'submitted',
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  // 10. Budgets
  const budgetsToSeed = [
    { id: 'bdg_01', schoolId, academicYearId: 'ay_2025', accountId: 'acc_5003', allocatedPaise: 15000000, spentPaise: 4500000, createdAt: now },
    { id: 'bdg_02', schoolId, academicYearId: 'ay_2025', accountId: 'acc_5004', allocatedPaise: 35000000, spentPaise: 12400000, createdAt: now },
    { id: 'bdg_03', schoolId, academicYearId: 'ay_2025', accountId: 'acc_5005', allocatedPaise: 20000000, spentPaise: 8500000, createdAt: now },
  ];
  for (const b of budgetsToSeed) {
    await db.insert(budgets).values(b).onConflictDoNothing();
  }

  // 11. Staff Salary Structures & Payroll Run
  const salaryStructuresToSeed = [
    { id: 'sss_01', schoolId, staffId: 'stf_01', basicPaise: 4200000, daPaise: 1200000, hraPaise: 1400000, allowancesPaise: 600000, pfApplicable: true, esiApplicable: false, ptApplicable: true, tdsMonthlyPaise: 250000, effectiveDate: '2025-04-01' },
    { id: 'sss_02', schoolId, staffId: 'stf_02', basicPaise: 3800000, daPaise: 1000000, hraPaise: 1200000, allowancesPaise: 500000, pfApplicable: true, esiApplicable: false, ptApplicable: true, tdsMonthlyPaise: 150000, effectiveDate: '2025-04-01' },
    { id: 'sss_03', schoolId, staffId: 'stf_03', basicPaise: 3600000, daPaise: 1000000, hraPaise: 1100000, allowancesPaise: 500000, pfApplicable: true, esiApplicable: false, ptApplicable: true, tdsMonthlyPaise: 120000, effectiveDate: '2025-04-01' },
  ];
  for (const ss of salaryStructuresToSeed) {
    await db.insert(staffSalaryStructures).values(ss).onConflictDoNothing();
  }

  await db
    .insert(payrollRuns)
    .values([
      {
        id: 'pr_2026_10',
        schoolId,
        month: 10,
        year: 2026,
        workingDays: 30,
        totalGrossPaise: 20600000,
        totalDeductionsPaise: 2176000,
        totalNetPaise: 18424000,
        status: 'disbursed',
        processedByUserId: 'usr_accounts',
        disbursedAt: '2026-10-31',
        journalEntryId: 'je_pay_oct',
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  const payrollLinesToSeed = [
    {
      id: 'prl_01',
      schoolId,
      payrollRunId: 'pr_2026_10',
      staffId: 'stf_01',
      daysWorked: 30,
      daysAbsentUnpaid: 0,
      grossPayPaise: 7400000,
      pfDeductionPaise: 504000,
      esiDeductionPaise: 0,
      ptDeductionPaise: 20000,
      tdsDeductionPaise: 250000,
      loanDeductionPaise: 0,
      netPayPaise: 6626000,
      payslipNumber: 'PS-2026-10-0001',
      status: 'disbursed',
    },
    {
      id: 'prl_02',
      schoolId,
      payrollRunId: 'pr_2026_10',
      staffId: 'stf_02',
      daysWorked: 30,
      daysAbsentUnpaid: 0,
      grossPayPaise: 6500000,
      pfDeductionPaise: 456000,
      esiDeductionPaise: 0,
      ptDeductionPaise: 20000,
      tdsDeductionPaise: 150000,
      loanDeductionPaise: 0,
      netPayPaise: 5874000,
      payslipNumber: 'PS-2026-10-0002',
      status: 'disbursed',
    },
    {
      id: 'prl_03',
      schoolId,
      payrollRunId: 'pr_2026_10',
      staffId: 'stf_03',
      daysWorked: 30,
      daysAbsentUnpaid: 0,
      grossPayPaise: 6700000,
      pfDeductionPaise: 432000,
      esiDeductionPaise: 0,
      ptDeductionPaise: 20000,
      tdsDeductionPaise: 120000,
      loanDeductionPaise: 0,
      netPayPaise: 6128000,
      payslipNumber: 'PS-2026-10-0003',
      status: 'disbursed',
    },
  ];
  for (const pl of payrollLinesToSeed) {
    await db.insert(payrollLineItems).values(pl).onConflictDoNothing();
  }

  // 12. Transport Fleet & Routes
  const transportRoutesToSeed = [
    { id: 'tr_01', schoolId, routeName: 'North Delhi Express', routeCode: 'ND-01', startLocation: 'Rohini Sector 14', endLocation: 'Heritage Campus RK Puram', monthlyFarePaise: 320000 },
    { id: 'tr_02', schoolId, routeName: 'South Delhi Shuttle', routeCode: 'SD-02', startLocation: 'Saket Metro Station', endLocation: 'Heritage Campus RK Puram', monthlyFarePaise: 350000 },
  ];
  for (const tr of transportRoutesToSeed) {
    await db.insert(transportRoutes).values(tr).onConflictDoNothing();
  }

  const transportStopsToSeed = [
    { id: 'ts_01', schoolId, routeId: 'tr_01', stopName: 'Rohini Sector 14 Gate 2', stopOrder: 1, pickupTime: '06:50', dropTime: '15:10', farePaise: 320000 },
    { id: 'ts_02', schoolId, routeId: 'tr_01', stopName: 'Pitampura TV Tower', stopOrder: 2, pickupTime: '07:05', dropTime: '14:55', farePaise: 320000 },
    { id: 'ts_03', schoolId, routeId: 'tr_01', stopName: 'Model Town Metro Pillar 42', stopOrder: 3, pickupTime: '07:20', dropTime: '14:40', farePaise: 320000 },
    { id: 'ts_04', schoolId, routeId: 'tr_01', stopName: 'Heritage Academy Campus', stopOrder: 4, pickupTime: '07:45', dropTime: '14:15', farePaise: 0 },
  ];
  for (const ts of transportStopsToSeed) {
    await db.insert(transportStops).values(ts).onConflictDoNothing();
  }

  const transportVehiclesToSeed = [
    {
      id: 'tv_01',
      schoolId,
      vehicleNumber: 'DL-1PA-8842',
      routeId: 'tr_01',
      capacity: 42,
      driverName: 'Surinder Singh',
      driverPhone: '+91 98765 43210',
      driverLicense: 'DL-04201800921',
      insuranceExpiry: '2027-04-30',
      fitnessExpiry: '2027-03-31',
      pollutionExpiry: '2027-01-31',
      gpsDeviceId: 'GPS-TRK-8842',
    },
    {
      id: 'tv_02',
      schoolId,
      vehicleNumber: 'DL-1PA-9104',
      routeId: 'tr_02',
      capacity: 32,
      driverName: 'Harpreet Singh',
      driverPhone: '+91 98112 34567',
      driverLicense: 'DL-04201600812',
      insuranceExpiry: '2027-06-30',
      fitnessExpiry: '2026-12-05',
      pollutionExpiry: '2026-12-15',
      gpsDeviceId: 'GPS-TRK-9104',
    },
  ];
  for (const tv of transportVehiclesToSeed) {
    await db.insert(transportVehicles).values(tv).onConflictDoNothing();
  }

  await db
    .insert(studentTransportAllocations)
    .values([
      { id: 'ta_01', schoolId, studentId: 'stu_0001', routeId: 'tr_01', stopId: 'ts_01', academicYearId: 'ay_2025', status: 'active' },
    ])
    .onConflictDoNothing();

  // 13. Hostel Buildings & Allocations
  const hostelBuildingsToSeed = [
    { id: 'hb_01', schoolId, name: 'Ganga Boys Residence', gender: 'boys', wardenName: 'Col. Rajesh Bakshi', wardenPhone: '+91 94120 12345', totalCapacity: 40 },
    { id: 'hb_02', schoolId, name: 'Yamuna Girls Residence', gender: 'girls', wardenName: 'Dr. Sunita Mehra', wardenPhone: '+91 94120 54321', totalCapacity: 40 },
  ];
  for (const hb of hostelBuildingsToSeed) {
    await db.insert(hostelBuildings).values(hb).onConflictDoNothing();
  }

  const hostelRoomsToSeed = [
    { id: 'hr_101', schoolId, buildingId: 'hb_01', roomNumber: '101', capacity: 4, annualFeePaise: 8500000 },
    { id: 'hr_102', schoolId, buildingId: 'hb_01', roomNumber: '102', capacity: 4, annualFeePaise: 8500000 },
    { id: 'hr_201', schoolId, buildingId: 'hb_02', roomNumber: '201', capacity: 4, annualFeePaise: 8500000 },
  ];
  for (const hr of hostelRoomsToSeed) {
    await db.insert(hostelRooms).values(hr).onConflictDoNothing();
  }

  await db
    .insert(hostelAllocations)
    .values([
      { id: 'ha_01', schoolId, studentId: 'stu_0003', roomId: 'hr_101', bedNumber: 'Bed 101-A', academicYearId: 'ay_2025', status: 'active' },
    ])
    .onConflictDoNothing();

  await db
    .insert(hostelVisitors)
    .values([
      {
        id: 'hv_01',
        schoolId,
        studentId: 'stu_0003',
        visitorName: 'Sanjay Verma',
        relation: 'Father',
        phone: '+91 98102 33445',
        visitDate: '2026-11-01',
        checkInTime: '16:00',
        checkOutTime: '17:30',
        purpose: 'Weekend guardian meeting and delivering winter clothing',
      },
    ])
    .onConflictDoNothing();

  // 14. Inventory Items & Fixed Assets
  const inventoryItemsToSeed = [
    { id: 'item_01', schoolId, name: 'Official Navy Blue Blazer (Size 36)', category: 'uniform', sku: 'BLZ-NAVY-36', quantityOnHand: 45, unitPricePaise: 180000, salePricePaise: 240000, reorderLevel: 20 },
    { id: 'item_02', schoolId, name: 'Grade 10 Science Lab Consumable Kit', category: 'lab_consumable', sku: 'LAB-G10-KIT', quantityOnHand: 8, unitPricePaise: 85000, salePricePaise: 120000, reorderLevel: 15 },
    { id: 'item_03', schoolId, name: 'Oxford Mathematical Geometry Instruments Box', category: 'stationery', sku: 'GEO-BOX-OX', quantityOnHand: 65, unitPricePaise: 25000, salePricePaise: 35000, reorderLevel: 20 },
  ];
  for (const itm of inventoryItemsToSeed) {
    await db.insert(inventoryItems).values(itm).onConflictDoNothing();
  }

  await db
    .insert(inventoryTransactions)
    .values([
      {
        id: 'itx_01',
        schoolId,
        itemId: 'item_01',
        type: 'sale_to_student',
        quantity: 1,
        recipientStudentId: 'stu_0001',
        recipientStaffId: null,
        unitPricePaise: 240000,
        totalAmountPaise: 240000,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  const fixedAssetsToSeed = [
    {
      id: 'fa_01',
      schoolId,
      assetName: 'Epson Pro 4K Laser Projector',
      assetCode: 'AST-PRJ-01',
      location: 'Central Multipurpose Auditorium',
      purchaseDate: '2025-05-10',
      purchaseCostPaise: 12500000,
      depreciationRatePercent: 10.0,
      currentValuePaise: 10625000,
      status: 'active',
    },
    {
      id: 'fa_02',
      schoolId,
      assetName: 'Olympus Binocular Compound Microscope Set x10',
      assetCode: 'AST-MIC-10',
      location: 'Senior Biology Lab 1',
      purchaseDate: '2025-06-20',
      purchaseCostPaise: 25000000,
      depreciationRatePercent: 10.0,
      currentValuePaise: 21875000,
      status: 'active',
    },
    {
      id: 'fa_03',
      schoolId,
      assetName: '45kVA Silent Green Diesel Generator',
      assetCode: 'AST-GEN-45',
      location: 'Campus Utility & Power Yard',
      purchaseDate: '2024-04-15',
      purchaseCostPaise: 48000000,
      depreciationRatePercent: 15.0,
      currentValuePaise: 33600000,
      status: 'active',
    },
  ];
  for (const fa of fixedAssetsToSeed) {
    await db.insert(fixedAssets).values(fa).onConflictDoNothing();
  }

  // 36. Phase 4 Demo Data (Student 360, Transport Live, Gate Safety, Health & Parent Engagement)
  const earlyWarningRulesToSeed = [
    {
      id: 'ewr_01',
      schoolId,
      ruleName: 'Low Attendance Alert',
      ruleType: 'attendance_below',
      threshold: 75.0,
      severity: 'high',
      isActive: true,
      createdAt: now,
    },
    {
      id: 'ewr_02',
      schoolId,
      ruleName: 'Critical Score Drop Alert',
      ruleType: 'marks_drop',
      threshold: 40.0,
      severity: 'critical',
      isActive: true,
      createdAt: now,
    },
  ];
  for (const rule of earlyWarningRulesToSeed) {
    await db.insert(studentEarlyWarningRules).values(rule).onConflictDoNothing();
  }

  const earlyWarningFlagsToSeed = [
    {
      id: 'ewf_01',
      schoolId,
      studentId: 'stu_0001',
      ruleId: 'ewr_01',
      triggerReason: 'Attendance dropped below institutional threshold of 75%',
      currentValue: 71.4,
      thresholdValue: 75.0,
      severity: 'high',
      status: 'active',
      createdAt: now,
    },
  ];
  for (const flag of earlyWarningFlagsToSeed) {
    await db.insert(studentEarlyWarningFlags).values(flag).onConflictDoNothing();
  }

  const portfoliosToSeed = [
    {
      id: 'pf_01',
      schoolId,
      studentId: 'stu_0001',
      title: 'Smart Hydroponics Automated Irrigation Model',
      category: 'project',
      description: 'Arduino and IoT sensor-driven micro-irrigation system developed for CBSE State Science Fair 2025',
      fileUrl: 'https://docs.heritage.edu.in/portfolios/stu_0001_hydroponics.pdf',
      teacherEndorsement: 'Exemplary engineering rigor and hardware integration. Recommended for National Children Science Congress.',
      endorsedByStaffId: 'stf_01',
      endorsedAt: now,
      createdAt: now,
    },
    {
      id: 'pf_02',
      schoolId,
      studentId: 'stu_0001',
      title: 'Symphony of the Gangetic Plains',
      category: 'writing',
      description: 'Award-winning creative non-fiction essay published in the Annual Heritage Chronicle.',
      fileUrl: 'https://docs.heritage.edu.in/portfolios/stu_0001_essay.pdf',
      teacherEndorsement: 'Superb prose and historical imagery.',
      endorsedByStaffId: 'stf_02',
      endorsedAt: now,
      createdAt: now,
    },
  ];
  for (const pf of portfoliosToSeed) {
    await db.insert(studentPortfolios).values(pf).onConflictDoNothing();
  }

  const tripsToSeed = [
    {
      id: 'trip_demo_01',
      schoolId,
      vehicleId: 'tv_01',
      routeId: 'tr_01',
      driverStaffId: 'stf_01',
      tripType: 'morning_pickup',
      tripDate: '2026-11-14',
      status: 'in_progress',
      startTime: '07:15',
      currentLat: 28.5355,
      currentLng: 77.251,
      currentSpeedKmh: 36.5,
      batteryLevel: 92.0,
      lastPingAt: now,
      createdAt: now,
    },
  ];
  for (const tr of tripsToSeed) {
    await db.insert(transportTrips).values(tr).onConflictDoNothing();
  }

  const telemetryToSeed = [
    {
      id: 'telemetry_01',
      schoolId,
      tripId: 'trip_demo_01',
      vehicleId: 'tv_01',
      latitude: 28.5355,
      longitude: 77.251,
      speedKmh: 36.5,
      heading: 90,
      recordedAt: now,
    },
  ];
  for (const te of telemetryToSeed) {
    await db.insert(transportTelemetry).values(te).onConflictDoNothing();
  }

  const gateLogsToSeed = [
    {
      id: 'gate_01',
      schoolId,
      personType: 'student',
      personId: 'stu_0001',
      scanType: 'entry',
      timestamp: `${now.substring(0, 10)}T07:42:00Z`,
      gateNumber: 'Main Gate 1',
      isLate: false,
      isEarlyExit: false,
      scanMethod: 'qr_card',
    },
    {
      id: 'gate_02',
      schoolId,
      personType: 'staff',
      personId: 'stf_01',
      scanType: 'entry',
      timestamp: `${now.substring(0, 10)}T07:25:00Z`,
      gateNumber: 'Staff Barrier Gate',
      isLate: false,
      isEarlyExit: false,
      scanMethod: 'rfid',
    },
  ];
  for (const gl of gateLogsToSeed) {
    await db.insert(gateLogs).values(gl).onConflictDoNothing();
  }

  const authorizedPickupsToSeed = [
    {
      id: 'sap_01',
      schoolId,
      studentId: 'stu_0001',
      personName: 'Sunita Sharma',
      relation: 'Mother',
      phone: '+919876543210',
      photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      isBlocked: false,
      createdAt: now,
    },
    {
      id: 'sap_02',
      schoolId,
      studentId: 'stu_0001',
      personName: 'Vikram Sharma',
      relation: 'Uncle',
      phone: '+919876543211',
      photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      isBlocked: false,
      createdAt: now,
    },
  ];
  for (const ap of authorizedPickupsToSeed) {
    await db.insert(studentAuthorizedPickups).values(ap).onConflictDoNothing();
  }

  const visitorPassesToSeed = [
    {
      id: 'vp_01',
      schoolId,
      passNumber: 'VIS-2026-0042',
      visitorName: 'Rameshwar Dayal',
      phone: '+919812345678',
      purpose: 'Admissions Inquiry for Grade 6',
      hostStaffId: 'stf_01',
      checkInTime: `${now.substring(0, 10)}T09:15:00Z`,
      badgePrinted: true,
      isOverstay: false,
      isBlacklisted: false,
      createdAt: now,
    },
  ];
  for (const vp of visitorPassesToSeed) {
    await db.insert(visitorPasses).values(vp).onConflictDoNothing();
  }

  const safetyIncidentsToSeed = [
    {
      id: 'inc_01',
      schoolId,
      incidentNumber: 'INC-2026-003',
      category: 'injury',
      severity: 'low',
      title: 'Skinned knee during football training',
      description: 'Student scraped knee on wet artificial turf during morning sports session.',
      location: 'Senior Football Ground B',
      studentId: 'stu_0001',
      reportedByUserId: 'usr_teacher',
      assignedStaffId: 'stf_01',
      status: 'resolved',
      resolutionNotes: 'Antiseptic applied and dressed with sterile bandage at infirmary. Cleared to resume classes.',
      parentNotified: true,
      createdAt: now,
    },
  ];
  for (const inc of safetyIncidentsToSeed) {
    await db.insert(safetyIncidents).values(inc).onConflictDoNothing();
  }

  const healthProfilesToSeed = [
    {
      id: 'shp_01',
      schoolId,
      studentId: 'stu_0001',
      bloodGroup: 'O+',
      allergies: 'Peanuts, Pollen',
      knownConditions: 'Mild Seasonal Asthma',
      currentMedications: 'Salbutamol Inhaler (SOS)',
      emergencyContactName: 'Rajesh Sharma (Father)',
      emergencyContactPhone: '+919876543210',
      familyDoctorName: 'Dr. A. K. Gupta',
      familyDoctorPhone: '+919811223344',
      dietaryPreferences: 'Vegetarian',
      updatedAt: now,
    },
  ];
  for (const hp of healthProfilesToSeed) {
    await db.insert(studentHealthProfiles).values(hp).onConflictDoNothing();
  }

  const infirmaryVisitsToSeed = [
    {
      id: 'inf_01',
      schoolId,
      studentId: 'stu_0001',
      visitDate: now.substring(0, 10),
      symptoms: 'Mild headache and eye strain after computer lab session',
      temperature: 98.4,
      bloodPressure: '115/75',
      treatmentGiven: 'Cold compress, hydration, and 20-minute rest in infirmary cot',
      restDurationMinutes: 20,
      parentNotified: false,
      sentHome: false,
      attendedByStaffId: 'stf_01',
      remarks: 'Symptoms resolved promptly after rest.',
    },
  ];
  for (const iv of infirmaryVisitsToSeed) {
    await db.insert(infirmaryVisits).values(iv).onConflictDoNothing();
  }

  const healthScreeningsToSeed = [
    {
      id: 'scr_01',
      schoolId,
      studentId: 'stu_0001',
      screeningType: 'annual_checkup',
      screeningDate: '2026-08-20',
      heightCm: 162.0,
      weightKg: 52.5,
      bmi: 20.0,
      visionLeft: '6/6',
      visionRight: '6/6',
      findings: 'Healthy pediatric growth percentiles. Good posture and normal vision.',
      followUpRequired: false,
      conductedByStaffId: 'stf_01',
      createdAt: now,
    },
  ];
  for (const hs of healthScreeningsToSeed) {
    await db.insert(studentHealthScreenings).values(hs).onConflictDoNothing();
  }

  const dailyDiariesToSeed = [
    {
      id: 'diary_01',
      schoolId,
      classId: 'cls_10',
      sectionId: 'sec_cls_10_a',
      subjectId: 'sub_math',
      teacherStaffId: 'stf_01',
      entryDate: now.substring(0, 10),
      note: 'Completed Quadratic Equations Chapter 4. Homework: Solve Exercise 4.3 questions 1 to 6 in homework notebook. Weekly quiz on Friday.',
      createdAt: now,
    },
  ];
  for (const dd of dailyDiariesToSeed) {
    await db.insert(dailyDiaries).values(dd).onConflictDoNothing();
  }

  const consentFormsToSeed = [
    {
      id: 'pcf_01',
      schoolId,
      formType: 'trip',
      title: 'National Science Centre & Planetarium Educational Excursion',
      description: 'Field trip for Class 10 students covering interactive physics exhibits and astrophysics immersion.',
      contentHtml: '<p>The school is organizing a day trip to the National Science Centre on Friday, 28th November 2026. AC coach transport and guided tours provided.</p>',
      dueDate: '2026-11-25',
      isActive: true,
      createdAt: now,
    },
  ];
  for (const cf of consentFormsToSeed) {
    await db.insert(parentConsentForms).values(cf).onConflictDoNothing();
  }

  const helpdeskTicketsToSeed = [
    {
      id: 'hdt_01',
      schoolId,
      ticketNumber: 'TKT-2026-0104',
      requesterUserId: 'usr_parent',
      studentId: 'stu_0001',
      category: 'transport',
      priority: 'medium',
      subject: 'Stop arrival notification SMS query',
      description: 'Requesting confirmation whether the SMS broadcast triggers 10 minutes prior to stop arrival.',
      status: 'resolved',
      assignedStaffId: 'stf_01',
      resolutionSummary: 'Explained live tracking PWA feature and geofence automated alerts.',
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const ht of helpdeskTicketsToSeed) {
    await db.insert(helpdeskTickets).values(ht).onConflictDoNothing();
  }

  const coCurricularAchievementsToSeed = [
    {
      id: 'cca_01',
      schoolId,
      studentId: 'stu_0001',
      activityType: 'competition',
      title: 'CBSE Regional Science & Innovation Olympiad',
      achievement: 'first_place',
      eventDate: '2026-09-18',
      certificateNo: 'CBSE-SCI-2026-891',
      verificationCode: 'V7X9-K2M1-44',
      awardedByStaffId: 'stf_01',
      createdAt: now,
    },
  ];
  for (const cca of coCurricularAchievementsToSeed) {
    await db.insert(coCurricularAchievements).values(cca).onConflictDoNothing();
  }

  // ============================================================================
  // PHASE 5 DEMO SEEDING: TEACHER WORKSPACE, HR, TREASURY, COMPLIANCE & PRESETS
  // ============================================================================

  // 1. Question Bank Items
  const questionBankToSeed = [
    {
      id: 'qb_01',
      schoolId,
      classId: 'cls_10',
      subjectId: 'sub_math',
      chapter: 'Quadratic Equations',
      topic: 'Discriminant and Nature of Roots',
      questionText: 'If the discriminant D = b^2 - 4ac > 0 and is a perfect square, what is the nature of the roots of the quadratic equation?',
      questionType: 'mcq',
      optionsJson: JSON.stringify([
        { text: 'Real, rational, and unequal', isCorrect: true },
        { text: 'Real, irrational, and unequal', isCorrect: false },
        { text: 'Real and equal', isCorrect: false },
        { text: 'Imaginary / complex', isCorrect: false },
      ]),
      correctAnswer: 'Real, rational, and unequal',
      marks: 1,
      difficulty: 'medium',
      bloomLevel: 'understand',
      explanation: 'When D > 0 and a perfect square, sqrt(D) is rational, yielding two distinct rational roots.',
      createdByStaffId: 'stf_02',
      createdAt: now,
    },
    {
      id: 'qb_02',
      schoolId,
      classId: 'cls_10',
      subjectId: 'sub_math',
      chapter: 'Trigonometry',
      topic: 'Trigonometric Identities',
      questionText: 'Prove that (sin A / (1 + cos A)) + ((1 + cos A) / sin A) = 2 cosec A.',
      questionType: 'short',
      optionsJson: null,
      correctAnswer: 'Take LCM: (sin^2 A + (1 + cos A)^2) / (sin A (1 + cos A)) = (sin^2 A + 1 + 2cos A + cos^2 A) / ... = 2(1 + cos A) / (sin A (1 + cos A)) = 2 / sin A = 2 cosec A',
      marks: 3,
      difficulty: 'hard',
      bloomLevel: 'apply',
      explanation: 'Standard trigonometric identity manipulation using sin^2 A + cos^2 A = 1.',
      createdByStaffId: 'stf_02',
      createdAt: now,
    },
    {
      id: 'qb_03',
      schoolId,
      classId: 'cls_10',
      subjectId: 'sub_phy',
      chapter: 'Electricity',
      topic: 'Ohm’s Law and Resistivity',
      questionText: 'State Ohm’s law and express it mathematically with unit definitions for potential difference, current, and resistance.',
      questionType: 'short',
      optionsJson: null,
      correctAnswer: 'V = IR at constant temperature. V in Volts (V), I in Amperes (A), R in Ohms (Ω).',
      marks: 3,
      difficulty: 'medium',
      bloomLevel: 'understand',
      explanation: 'Potential difference across a conductor is directly proportional to electric current flowing through it provided temperature remains constant.',
      createdByStaffId: 'stf_01',
      createdAt: now,
    },
    {
      id: 'qb_04',
      schoolId,
      classId: 'cls_10',
      subjectId: 'sub_phy',
      chapter: 'Light - Reflection and Refraction',
      topic: 'Mirror Formula and Magnification',
      questionText: 'A concave mirror produces a real inverted image three times enlarged of an object placed at 10 cm in front of it. Where is the image located?',
      questionType: 'mcq',
      optionsJson: JSON.stringify([
        { text: '-30 cm', isCorrect: true },
        { text: '+30 cm', isCorrect: false },
        { text: '-20 cm', isCorrect: false },
        { text: '+15 cm', isCorrect: false },
      ]),
      correctAnswer: '-30 cm',
      marks: 2,
      difficulty: 'medium',
      bloomLevel: 'apply',
      explanation: 'm = -v/u => -3 = -v / (-10) => v = -30 cm (30 cm in front of mirror).',
      createdByStaffId: 'stf_01',
      createdAt: now,
    },
  ];
  for (const q of questionBankToSeed) {
    await db.insert(questionBank).values(q).onConflictDoNothing();
  }

  // 2. Question Paper Blueprint
  const blueprintToSeed = {
    id: 'bp_math_term1',
    schoolId,
    title: 'Class 10 Mathematics Term 1 Standard Blueprint',
    classId: 'cls_10',
    subjectId: 'sub_math',
    totalMarks: 80,
    durationMinutes: 180,
    generalInstructions: '1. All questions are compulsory.\n2. Section A comprises 20 MCQs of 1 mark each.\n3. Section B comprises 5 Short Answer questions of 2 marks each.\n4. Section C comprises 6 Short Answer questions of 3 marks each.\n5. Section D comprises 4 Long Answer questions of 5 marks each.\n6. Section E comprises 3 Case-Based questions of 4 marks each.',
    structureJson: JSON.stringify({
      sections: [
        { name: 'Section A (MCQs)', questionCount: 20, marksPerQuestion: 1, difficultyBreakdown: { easy: 10, medium: 8, hard: 2 } },
        { name: 'Section B (Short Answer I)', questionCount: 5, marksPerQuestion: 2, difficultyBreakdown: { easy: 2, medium: 2, hard: 1 } },
        { name: 'Section C (Short Answer II)', questionCount: 6, marksPerQuestion: 3, difficultyBreakdown: { easy: 1, medium: 3, hard: 2 } },
        { name: 'Section D (Long Answer)', questionCount: 4, marksPerQuestion: 5, difficultyBreakdown: { easy: 0, medium: 2, hard: 2 } },
        { name: 'Section E (Case-Based)', questionCount: 3, marksPerQuestion: 4, difficultyBreakdown: { easy: 1, medium: 1, hard: 1 } },
      ],
    }),
    createdByStaffId: 'stf_02',
    createdAt: now,
  };
  await db.insert(questionPaperBlueprints).values(blueprintToSeed).onConflictDoNothing();

  // 3. Lesson Plans
  const lessonPlansToSeed = [
    {
      id: 'lp_01',
      schoolId,
      teacherStaffId: 'stf_02',
      classId: 'cls_10',
      subjectId: 'sub_math',
      planType: 'daily',
      chapterTitle: 'Quadratic Equations: Derivation of the Quadratic Formula',
      learningOutcomes: 'Students will understand the method of completing the square and derive x = (-b ± √(b² - 4ac)) / (2a).',
      pedagogyMethods: 'Interactive chalkboard demonstration followed by guided peer pair problem-solving.',
      resourcesNeeded: 'NCERT Class 10 Textbook, Graph sheets, Geogebra demonstration of parabolic roots.',
      assessmentStrategy: 'Exit slip with two quick discriminant calculations.',
      plannedDate: '2026-11-20',
      completionStatus: 'planned',
      hodFeedback: 'Excellent pedagogical scaffolding. Ensure common sign mistakes under the radical are highlighted.',
      reviewedByStaffId: 'stf_01',
      reviewedAt: now,
      createdAt: now,
    },
  ];
  for (const lp of lessonPlansToSeed) {
    await db.insert(lessonPlans).values(lp).onConflictDoNothing();
  }

  // 4. Remedial Cohort & Student
  const remedialGroupToSeed = {
    id: 'rem_grp_01',
    schoolId,
    title: 'Class 10 Algebra & Trigonometry Foundation Circle',
    subjectId: 'sub_math',
    classId: 'cls_10',
    teacherStaffId: 'stf_02',
    scoreThresholdPercent: 40.0,
    description: 'Targeted zero-period intervention targeting fundamental equation solving and trigonometric transformations.',
    status: 'active',
    createdAt: now,
  };
  await db.insert(remedialGroups).values(remedialGroupToSeed).onConflictDoNothing();

  await db.insert(remedialStudents).values({
    id: 'rem_stu_01',
    schoolId,
    groupId: 'rem_grp_01',
    studentId: 'stu_0001',
    initialScorePercent: 32.5,
    currentScorePercent: 44.0,
    notes: 'Significant improvement observed in factorisation and sign rules after 3 guided sessions.',
    status: 'progressing',
    addedAt: now,
  }).onConflictDoNothing();

  // 5. Staff Vacancies & Applicants
  const vacancyToSeed = {
    id: 'vac_01',
    schoolId,
    jobTitle: 'PGT Computer Science & Artificial Intelligence',
    department: 'Computer Science',
    openingsCount: 1,
    experienceRequiredYears: 3,
    qualificationRequired: 'M.Tech / M.Sc Computer Science / MCA with B.Ed.',
    jobDescription: 'Teach Python, SQL, Computer Networks, and AI curriculum to Senior Secondary classes 11 and 12.',
    status: 'open',
    createdAt: now,
  };
  await db.insert(staffVacancies).values(vacancyToSeed).onConflictDoNothing();

  await db.insert(staffApplicants).values({
    id: 'app_01',
    schoolId,
    vacancyId: 'vac_01',
    applicantName: 'Rohan Mehra',
    email: 'rohan.mehra@example.com',
    phone: '+919876543210',
    resumeUrl: '/documents/resumes/rohan_mehra_pgt.pdf',
    yearsExperience: 4,
    currentStage: 'interview_scheduled',
    interviewDate: '2026-11-25',
    interviewScore: 84.5,
    notes: 'Strong Python and cloud fundamentals; excellent mock lesson delivery.',
    createdAt: now,
  }).onConflictDoNothing();

  // 6. Staff Compliance Checks
  const complianceChecksToSeed = [
    {
      id: 'comp_01',
      schoolId,
      staffId: 'stf_01',
      checkType: 'pocso_declaration',
      status: 'verified',
      verificationDate: '2026-06-15',
      validUntil: '2027-06-14',
      referenceNumber: 'POCSO-2026-STF01',
      certificateUrl: '/compliance/pocso_stf01.pdf',
      verifiedByStaffId: 'stf_01',
      createdAt: now,
    },
    {
      id: 'comp_02',
      schoolId,
      staffId: 'stf_01',
      checkType: 'police_verification',
      status: 'verified',
      verificationDate: '2026-06-10',
      validUntil: '2029-06-09',
      referenceNumber: 'DL-POL-VER-882194',
      certificateUrl: '/compliance/police_ver_stf01.pdf',
      verifiedByStaffId: 'stf_01',
      createdAt: now,
    },
  ];
  for (const cc of complianceChecksToSeed) {
    await db.insert(staffComplianceChecks).values(cc).onConflictDoNothing();
  }

  // 7. Facility Maintenance Tickets
  await db.insert(facilityMaintenanceTickets).values({
    id: 'fmt_01',
    schoolId,
    ticketNumber: 'MAINT-2026-0042',
    category: 'electrical',
    priority: 'high',
    location: 'Senior Physics Laboratory, Room 204',
    title: 'Ceiling projector lamp flicker & HDMI cable replacement',
    description: 'Ceiling-mounted interactive projector lamp flickers intermittently and HDMI signal drops during lectures.',
    reportedByUserId: 'usr_teacher',
    assignedStaffId: 'stf_01',
    status: 'in_progress',
    photoUrl: '/maintenance/proj_lamp_204.jpg',
    slaDueAt: '2026-11-18',
    createdAt: now,
  }).onConflictDoNothing();

  // 8. Bank Account & Statement Transactions
  const bankAccountToSeed = {
    id: 'bank_hdfc_01',
    schoolId,
    bankName: 'HDFC Bank',
    accountNumber: '50200049182391',
    ifscCode: 'HDFC0000240',
    branchName: 'RK Puram Sector 12, New Delhi',
    accountType: 'current',
    openingBalancePaise: 125000000,
    currentBalancePaise: 128500000,
    isPrimary: true,
    createdAt: now,
  };
  await db.insert(bankAccounts).values(bankAccountToSeed).onConflictDoNothing();

  const transactionsToSeed = [
    {
      id: 'bst_01',
      schoolId,
      bankAccountId: 'bank_hdfc_01',
      transactionDate: '2026-11-05',
      valueDate: '2026-11-05',
      narration: 'NEFT CR-HDFC0001-AARAV SHARMA TUITION FEE Q3',
      referenceUtr: 'CMS2026110599182',
      debitPaise: 0,
      creditPaise: 3500000,
      runningBalancePaise: 128500000,
      reconciliationStatus: 'unmatched',
      createdAt: now,
    },
    {
      id: 'bst_02',
      schoolId,
      bankAccountId: 'bank_hdfc_01',
      transactionDate: '2026-11-02',
      valueDate: '2026-11-02',
      narration: 'ACH DR-TATA POWER DELHI DISTRIBUTION LAB ELEC',
      referenceUtr: 'TPDDL2026110291',
      debitPaise: 4250000,
      creditPaise: 0,
      runningBalancePaise: 125000000,
      reconciliationStatus: 'matched',
      matchedEntityId: 'bill_elec_nov',
      matchedAt: now,
      createdAt: now,
    },
  ];
  for (const tx of transactionsToSeed) {
    await db.insert(bankStatementTransactions).values(tx).onConflictDoNothing();
  }

  // 9. Cheque Record
  await db.insert(chequeRecords).values({
    id: 'chq_01',
    schoolId,
    chequeNumber: '004918',
    bankName: 'State Bank of India',
    amountPaise: 3500000,
    drawerName: 'Rajesh Sharma',
    studentId: 'stu_0001',
    status: 'received',
    receivedDate: '2026-11-10',
    depositDate: '2026-11-12',
    bounceChargePaise: 50000,
    createdAt: now,
  }).onConflictDoNothing();

  // 10. Fee Refund
  await db.insert(feeRefunds).values({
    id: 'ref_01',
    schoolId,
    studentId: 'stu_0001',
    refundType: 'caution_deposit',
    amountPaise: 1000000,
    reason: 'Caution money refund upon completion of academic tenure clearance.',
    status: 'requested',
    requestedByUserId: 'usr_parent',
    createdAt: now,
  }).onConflictDoNothing();

  // 11. School Approval Requests
  const approvalRequestsToSeed = [
    {
      id: 'appr_01',
      schoolId,
      requestType: 'fee_refund',
      referenceId: 'ref_01',
      title: 'Caution deposit refund authorisation (₹10,000) for Student stu_0001',
      requesterUserId: 'usr_parent',
      approverRole: 'principal',
      status: 'pending',
      createdAt: now,
    },
    {
      id: 'appr_02',
      schoolId,
      requestType: 'question_paper',
      referenceId: 'bp_math_term1',
      title: 'Class 10 Mathematics Term 1 Examination Question Paper Approval',
      requesterUserId: 'usr_teacher',
      approverRole: 'principal',
      status: 'pending',
      createdAt: now,
    },
  ];
  for (const ar of approvalRequestsToSeed) {
    await db.insert(schoolApprovalRequests).values(ar).onConflictDoNothing();
  }

  // 12. School Preset
  await db.insert(schoolPresets).values({
    id: 'preset_tha_01',
    schoolId,
    schoolType: 'k12',
    activeModulesJson: JSON.stringify({
      academics: true,
      cbt: true,
      transport: true,
      hostel: true,
      library: true,
      infirmary: true,
      alumni: true,
      feeManagement: true,
    }),
    terminologyJson: JSON.stringify({
      classLabel: 'Grade',
      sectionLabel: 'Section',
      rollNoLabel: 'Roll Number',
      termLabel: 'Term',
      teacherLabel: 'Teacher',
    }),
    settingsJson: JSON.stringify({
      showHostel: true,
      showTransport: true,
      multiStream: true,
    }),
    updatedAt: now,
  }).onConflictDoNothing();

  // ============================================================================
  // PHASE 7 DEMO SEEDING: LMS COURSES, CONTENT STUDIO, FORUMS, CBT ARENA
  // ============================================================================

  // 1. Course Space
  await db.insert(courses).values({
    id: 'crs_demo_phy10',
    schoolId,
    title: 'Class 10 Physics: Advanced Electromagnetism & Modern Optics',
    code: 'PHY-102-ADV',
    classId: 'cls_10',
    subjectId: 'sub_phy',
    teacherStaffId: 'stf_01',
    description: 'Comprehensive coverage of electromagnetic induction, Lenz’s law, magnetic flux, ray diagrams, and electrical power generation.',
    isPublished: true,
    createdAt: now,
    updatedAt: now,
  }).onConflictDoNothing();

  // 2. Course Sections
  const sec1 = {
    id: 'sec_phy_m1',
    schoolId,
    courseId: 'crs_demo_phy10',
    title: 'Module 1: Faraday’s Laws & Electromagnetic Induction',
    orderIndex: 1,
    releaseDate: '2026-11-01',
    isHidden: false,
    createdAt: now,
  };
  const sec2 = {
    id: 'sec_phy_m2',
    schoolId,
    courseId: 'crs_demo_phy10',
    title: 'Module 2: Lenz’s Law, Eddy Currents & AC Generators',
    orderIndex: 2,
    releaseDate: '2026-11-15',
    isHidden: false,
    prerequisitesJson: JSON.stringify(['itm_phy_01']),
    createdAt: now,
  };
  await db.insert(courseSections).values(sec1).onConflictDoNothing();
  await db.insert(courseSections).values(sec2).onConflictDoNothing();

  // 3. Course Items
  const itemsToSeed = [
    {
      id: 'itm_phy_01',
      schoolId,
      sectionId: 'sec_phy_m1',
      courseId: 'crs_demo_phy10',
      title: 'Faraday’s Landmark Experiments & Flux Formulations',
      itemType: 'rich_note',
      contentJson: JSON.stringify({
        markdown: 'Whenever there is a relative motion between a conductor and a magnetic field, an electromotive force (EMF) is induced.',
      }),
      durationMinutes: 20,
      orderIndex: 1,
      createdAt: now,
    },
    {
      id: 'itm_phy_02',
      schoolId,
      sectionId: 'sec_phy_m1',
      courseId: 'crs_demo_phy10',
      title: 'Laboratory Simulation: Visualizing Magnetic Flux Densities',
      itemType: 'video',
      videoUrl: 'https://stream.edugex.com/physics/induction-sim.mp4',
      durationMinutes: 25,
      orderIndex: 2,
      createdAt: now,
    },
    {
      id: 'itm_phy_03',
      schoolId,
      sectionId: 'sec_phy_m1',
      courseId: 'crs_demo_phy10',
      title: 'Self-Check Quiz: Magnetic Induction Fundamentals',
      itemType: 'quiz',
      durationMinutes: 15,
      orderIndex: 3,
      createdAt: now,
    },
    {
      id: 'itm_phy_04',
      schoolId,
      sectionId: 'sec_phy_m2',
      courseId: 'crs_demo_phy10',
      title: 'Derivation of Motional EMF & Conservation of Energy',
      itemType: 'rich_note',
      durationMinutes: 30,
      orderIndex: 1,
      createdAt: now,
    },
  ];
  for (const it of itemsToSeed) {
    await db.insert(courseItems).values(it).onConflictDoNothing();
  }

  // 4. Student Course Progress
  await db.insert(studentCourseProgress).values({
    id: 'prog_stu01_itm01',
    schoolId,
    studentId: 'stu_0001',
    courseId: 'crs_demo_phy10',
    itemId: 'itm_phy_01',
    status: 'completed',
    progressPercent: 100,
    timeSpentSeconds: 1200,
    completedAt: now,
    lastAccessedAt: now,
  }).onConflictDoNothing();

  // 5. Course Discussion
  await db.insert(courseDiscussions).values({
    id: 'disc_phy_01',
    schoolId,
    courseId: 'crs_demo_phy10',
    itemId: 'itm_phy_01',
    authorUserId: 'usr_teacher',
    authorRole: 'teacher',
    title: 'Recommended Reference Reading: Feynman Lectures on Physics Vol II',
    content: 'Please review Section 17-2 before our Wednesday seminar on magnetic flux continuity.',
    isPinned: true,
    isResolved: false,
    createdAt: now,
  }).onConflictDoNothing();

  // 6. Course Doubt
  await db.insert(courseDoubts).values({
    id: 'dbt_phy_01',
    schoolId,
    courseId: 'crs_demo_phy10',
    itemId: 'itm_phy_01',
    studentId: 'stu_0001',
    teacherStaffId: 'stf_01',
    doubtText: 'Why does the negative sign appear in Faraday-Lenz equation ε = -dΦ/dt?',
    status: 'resolved',
    answerText: 'The negative sign directly represents Lenz’s Law, indicating that the induced electromotive force creates a current whose magnetic field opposes the original change in flux.',
    answeredAt: now,
    isFaq: true,
    createdAt: now,
  }).onConflictDoNothing();

  // 7. CBT Online Examination
  await db.insert(cbtTests).values({
    id: 'cbt_demo_101',
    schoolId,
    title: 'Class 10 Physics: Mid-Term Examination (CBT)',
    classId: 'cls_10',
    subjectId: 'sub_phy',
    durationMinutes: 60,
    totalMarks: 40,
    passMarks: 14,
    startWindow: '2026-11-10 08:00',
    endWindow: '2026-11-25 18:00',
    shuffleQuestions: true,
    shuffleOptions: true,
    status: 'active',
    createdByStaffId: 'stf_01',
    createdAt: now,
  }).onConflictDoNothing();

  // 8. CBT Test Questions
  await db.insert(cbtTestQuestions).values([
    { id: 'ctq_01', schoolId, cbtTestId: 'cbt_demo_101', questionId: 'qb_03', sequenceOrder: 1, marks: 3 },
    { id: 'ctq_02', schoolId, cbtTestId: 'cbt_demo_101', questionId: 'qb_04', sequenceOrder: 2, marks: 2 },
  ]).onConflictDoNothing();

  // 9. CBT Attempt
  await db.insert(cbtAttempts).values({
    id: 'att_01',
    schoolId,
    cbtTestId: 'cbt_demo_101',
    studentId: 'stu_0001',
    startedAt: '2026-11-12 09:00:00',
    submittedAt: '2026-11-12 09:48:22',
    tabSwitchCount: 0,
    scoreObtained: 38,
    isEvaluated: true,
    answersJson: JSON.stringify({ qb_03: 'V = IR', qb_04: '-30 cm' }),
    status: 'submitted',
  }).onConflictDoNothing();

  // ============================================================================
  // PHASE 9 DEMO SEEDING: CMS WEBSITE, ONLINE ADMISSIONS & ENQUIRY CRM
  // ============================================================================

  // 1. CMS Public Website Configuration
  await db.insert(cmsSites).values({
    id: 'site_heritage',
    schoolId,
    subdomain: 'heritage-academy',
    customDomain: 'www.heritageacademy.edu.in',
    siteTitle: 'The Heritage Academy',
    tagline: 'Tradition of Scholarship, Integrity, and Excellence',
    accentColor: '#A8771E',
    logoUrl: '/brand/heritage-crest.svg',
    contactEmail: 'admissions@heritageacademy.edu.in',
    contactPhone: '+91 11 2618 4500',
    address: 'Vasant Kunj Educational Area, Sector B, New Delhi 110070',
    socialLinksJson: JSON.stringify({
      facebook: 'https://facebook.com/heritageacademy',
      twitter: 'https://twitter.com/heritage_delhi',
      youtube: 'https://youtube.com/heritageacademydelhi',
      linkedin: 'https://linkedin.com/school/heritageacademy',
    }),
    enabledBlocksJson: JSON.stringify([
      'hero',
      'about',
      'principal_message',
      'vision_mission',
      'academics',
      'facilities',
      'faculty_directory',
      'fee_structure',
      'news_circulars',
      'achievements_toppers',
      'mandatory_disclosure',
      'contact_map',
    ]),
    seoTitle: 'The Heritage Academy | Premier CBSE Senior Secondary Institution',
    seoDescription: 'Accredited CBSE institution dedicated to deep academic inquiry, values-based pedagogy, and holistic student growth.',
    isPublished: true,
    createdAt: now,
    updatedAt: now,
  }).onConflictDoNothing();

  // 2. CMS Public Pages
  const cmsPagesList = [
    {
      id: 'page_home',
      schoolId,
      slug: 'home',
      title: 'Home | Welcome to The Heritage Academy',
      blocksJson: JSON.stringify([
        {
          type: 'hero',
          headline: 'Shaping Intellectual Rigour & Ethical Character Since 1984',
          subheadline: 'A sanctuary of learning combining timeless scholarship with forward-looking scientific inquiry.',
          ctaText: 'Apply for Online Admission (2026-27)',
          ctaLink: '/admissions-portal',
        },
        {
          type: 'stats',
          items: [
            { label: 'Academic Excellence', value: '100% CBSE Pass' },
            { label: 'Student-Teacher Ratio', value: '1 : 18' },
            { label: 'Campus Acreage', value: '16 Acres Lush Green' },
            { label: 'STEM & Robotics Labs', value: '6 Research Bays' },
          ],
        },
        {
          type: 'principal_message',
          principalName: 'Dr. Meenakshi Sundaram',
          qualifications: 'M.Sc., M.Ed., Ph.D. (Oxon)',
          message:
            'At Heritage, education transcends textbooks. We nurture independent thinkers who approach complex global dilemmas with intellectual discipline, moral clarity, and boundless empathy.',
        },
      ]),
      status: 'published',
      currentVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_mandatory_disclosure',
      schoolId,
      slug: 'mandatory-disclosure',
      title: 'CBSE Mandatory Public Disclosure (Appendix IX)',
      blocksJson: JSON.stringify([
        {
          type: 'disclosure_summary',
          affiliationNumber: '2130042',
          schoolCode: '14092',
          headOfSchool: 'Dr. Meenakshi Sundaram',
          affiliationStatus: 'Senior Secondary (Provisional valid upto 2028)',
        },
      ]),
      status: 'published',
      currentVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const page of cmsPagesList) {
    await db.insert(cmsPages).values(page).onConflictDoNothing();
  }

  // 3. News, Events & Circulars
  const newsList = [
    {
      id: 'post_cbse_results',
      schoolId,
      category: 'achievement',
      title: 'Exemplary CBSE Board Examination Results 2025-26',
      slug: 'cbse-board-examination-results-2026',
      excerpt: '100% pass rate recorded across Class 10 and Class 12, with 38 scholars securing national distinctions.',
      contentMarkdown:
        'The Heritage Academy fraternity rejoices in the remarkable achievements of our graduating batch. In Class 12 Science stream, Aarav Malhotra secured 99.2%, while in Humanities, Ananya Sen topped with 99.4%. Heartiest congratulations to students and educators.',
      isPublic: true,
      parentConsentVerified: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'post_science_conclave',
      schoolId,
      category: 'event',
      title: 'Annual Inter-School STEM & Robotics Conclave 2026',
      slug: 'annual-inter-school-stem-conclave-2026',
      excerpt: 'Over 40 participating academies gathered for 3 days of algorithmic challenges and automated hardware exhibitions.',
      contentMarkdown:
        'The annual Innovation Colloquium showcased autonomous rovers, renewable energy harvesters, and KaTeX-driven mathematical modelling simulations prepared by student engineering guilds.',
      isPublic: true,
      parentConsentVerified: true,
      eventDate: '2026-12-05',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'post_admissions_open',
      schoolId,
      category: 'circular',
      title: 'Admissions Open for Academic Session 2026-2027',
      slug: 'admissions-open-academic-session-2026-2027',
      excerpt: 'Online applications are invited for Nursery, Grade 1, Grade 6, and Grade 11 streams.',
      contentMarkdown:
        'The admissions portal is now active for prospective candidates. Parents may fill the multi-step online form, reserve entrance assessment slots, and track verification status online.',
      isPublic: true,
      parentConsentVerified: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const n of newsList) {
    await db.insert(cmsNewsEvents).values(n).onConflictDoNothing();
  }

  // 4. Media Assets
  const mediaItems = [
    {
      id: 'med_campus_main',
      schoolId,
      albumName: 'Campus & Infrastructure',
      fileKey: 'media/campus_quadrangle.jpg',
      fileName: 'campus_quadrangle.jpg',
      fileSize: 450200,
      mimeType: 'image/jpeg',
      altText: 'The Heritage Academy stone quadrangle and academic quad with lush green foliage',
      caption: 'Main Academic Quadrangle',
      hasChildPhotoConsent: true,
      createdAt: now,
    },
    {
      id: 'med_robotics_lab',
      schoolId,
      albumName: 'Academic Facilities',
      fileKey: 'media/robotics_innovation_bay.jpg',
      fileName: 'robotics_innovation_bay.jpg',
      fileSize: 380100,
      mimeType: 'image/jpeg',
      altText: 'Students collaborating on electronic microcontrollers and robotics test tracks',
      caption: 'Advanced Robotics and Prototyping Laboratory',
      hasChildPhotoConsent: true,
      createdAt: now,
    },
  ];
  for (const m of mediaItems) {
    await db.insert(cmsMedia).values(m).onConflictDoNothing();
  }

  // 5. Admission Merit Criteria for Class 1 and Class 6
  await db.insert(admissionMeritCriteria).values([
    {
      id: 'crit_cls01',
      schoolId,
      academicYearId: ay2026,
      classId: 'cls_01',
      testScoreWeight: 0.40,
      interviewScoreWeight: 0.40,
      siblingPoints: 10,
      staffWardPoints: 10,
      distanceMaxPoints: 10,
      rteQuotaPercent: 25.0,
      availableSeats: 40,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'crit_cls06',
      schoolId,
      academicYearId: ay2026,
      classId: 'cls_06',
      testScoreWeight: 0.50,
      interviewScoreWeight: 0.30,
      siblingPoints: 10,
      staffWardPoints: 10,
      distanceMaxPoints: 10,
      rteQuotaPercent: 25.0,
      availableSeats: 40,
      createdAt: now,
      updatedAt: now,
    },
  ]).onConflictDoNothing();

  // 6. Assessment Test Slots
  await db.insert(admissionTestSlots).values([
    {
      id: 'slot_cls06_b1',
      schoolId,
      academicYearId: ay2026,
      slotName: 'Class 6 Entrance Assessment - Batch Morning',
      testDate: '2026-02-20',
      startTime: '09:30 AM',
      endTime: '11:30 AM',
      venue: 'Examination Hall 1, Senior Academic Block',
      maxCapacity: 40,
      bookedCount: 2,
      instructions: 'Reporting time 09:00 AM. Bring blue/black pen and printed Admit Card.',
      createdAt: now,
    },
    {
      id: 'slot_cls06_b2',
      schoolId,
      academicYearId: ay2026,
      slotName: 'Class 6 Entrance Assessment - Batch Afternoon',
      testDate: '2026-02-20',
      startTime: '01:30 PM',
      endTime: '03:30 PM',
      venue: 'Examination Hall 1, Senior Academic Block',
      maxCapacity: 40,
      bookedCount: 0,
      instructions: 'Reporting time 01:00 PM. Bring printed Admit Card.',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 7. Realistic Online Applications
  const onlineApps = [
    {
      id: 'onapp_001',
      schoolId,
      applicationNumber: 'APP-2026-0001',
      academicYearId: ay2026,
      seekingClassId: 'cls_06',
      applicantFirstName: 'Aarav',
      applicantLastName: 'Sharma',
      dob: '2014-07-22',
      gender: 'male',
      category: 'general',
      fatherName: 'Rajesh Sharma',
      fatherPhone: '9876543210',
      fatherEmail: 'rajesh.sharma@example.com',
      fatherOccupation: 'Civil Engineer',
      motherName: 'Sunita Sharma',
      motherPhone: '9876543211',
      residentialAddressJson: JSON.stringify({ line1: 'Flat 402, Royal Palms, Vasant Kunj Sector B' }),
      distanceKm: 2.2,
      siblingStudentId: 'stu_0001',
      isStaffWard: false,
      previousSchoolName: 'St. Mary Convent School',
      previousClassPassed: 'Class 5',
      previousMarksPercentage: 91.5,
      uploadedDocumentsJson: JSON.stringify([
        { name: 'Birth Certificate', status: 'verified' },
        { name: 'Previous Marksheet', status: 'verified' },
        { name: 'Aadhaar Card', status: 'verified' },
      ]),
      eSignatureName: 'Rajesh Sharma',
      dpdpConsentVersion: 'v1.0',
      dpdpConsentAgreedAt: now,
      applicationFeePaise: 50000,
      applicationFeeStatus: 'paid',
      paymentReference: 'PAY-APP-984321',
      status: 'offered',
      verificationStatus: 'verified',
      compositeScore: 92.5,
      meritRank: 1,
      seatLockExpiresAt: '2026-03-25T17:00:00Z',
      admissionFeePaise: 3500000,
      admissionFeeStatus: 'unpaid',
      createdAt: '2026-01-10T09:30:00Z',
      updatedAt: now,
    },
    {
      id: 'onapp_002',
      schoolId,
      applicationNumber: 'APP-2026-0002',
      academicYearId: ay2026,
      seekingClassId: 'cls_06',
      applicantFirstName: 'Diya',
      applicantLastName: 'Verma',
      dob: '2014-09-15',
      gender: 'female',
      category: 'rte_ews',
      fatherName: 'Manoj Verma',
      fatherPhone: '9812345678',
      motherName: 'Kiran Verma',
      residentialAddressJson: JSON.stringify({ line1: 'House 14, Pocket 2, Vasant Kunj' }),
      distanceKm: 1.5,
      isStaffWard: false,
      previousSchoolName: 'Govt Primary Vidyalaya',
      previousClassPassed: 'Class 5',
      previousMarksPercentage: 86.0,
      uploadedDocumentsJson: JSON.stringify([
        { name: 'Birth Certificate', status: 'verified' },
        { name: 'EWS Income Certificate', status: 'verified' },
      ]),
      eSignatureName: 'Manoj Verma',
      dpdpConsentVersion: 'v1.0',
      dpdpConsentAgreedAt: now,
      applicationFeePaise: 0,
      applicationFeeStatus: 'exempted',
      status: 'offered',
      verificationStatus: 'verified',
      compositeScore: 88.0,
      meritRank: 2,
      seatLockExpiresAt: '2026-03-25T17:00:00Z',
      createdAt: '2026-01-12T11:00:00Z',
      updatedAt: now,
    },
    {
      id: 'onapp_003',
      schoolId,
      applicationNumber: 'APP-2026-0003',
      academicYearId: ay2026,
      seekingClassId: 'cls_06',
      applicantFirstName: 'Kabir',
      applicantLastName: 'Gupta',
      dob: '2014-11-04',
      gender: 'male',
      category: 'general',
      fatherName: 'Vikas Gupta',
      fatherPhone: '9899001122',
      motherName: 'Neha Gupta',
      residentialAddressJson: JSON.stringify({ line1: 'D-56, Shanti Niketan, New Delhi' }),
      distanceKm: 4.8,
      isStaffWard: true,
      previousSchoolName: 'Modern School',
      previousClassPassed: 'Class 5',
      previousMarksPercentage: 84.0,
      uploadedDocumentsJson: JSON.stringify([
        { name: 'Birth Certificate', status: 'verified' },
        { name: 'Previous Marksheet', status: 'verified' },
      ]),
      eSignatureName: 'Vikas Gupta',
      dpdpConsentVersion: 'v1.0',
      dpdpConsentAgreedAt: now,
      applicationFeePaise: 50000,
      applicationFeeStatus: 'paid',
      status: 'slot_booked',
      verificationStatus: 'verified',
      createdAt: '2026-01-15T14:20:00Z',
      updatedAt: now,
    },
    {
      id: 'onapp_004',
      schoolId,
      applicationNumber: 'APP-2026-0004',
      academicYearId: ay2026,
      seekingClassId: 'cls_01',
      applicantFirstName: 'Meera',
      applicantLastName: 'Nair',
      dob: '2020-02-18',
      gender: 'female',
      category: 'general',
      fatherName: 'Suresh Nair',
      fatherPhone: '9877112233',
      motherName: 'Lekha Nair',
      residentialAddressJson: JSON.stringify({ line1: 'B-12, Green Park Extension' }),
      distanceKm: 3.0,
      isStaffWard: false,
      uploadedDocumentsJson: JSON.stringify([
        { name: 'Birth Certificate', status: 'pending' },
      ]),
      eSignatureName: 'Suresh Nair',
      dpdpConsentVersion: 'v1.0',
      dpdpConsentAgreedAt: now,
      applicationFeePaise: 50000,
      applicationFeeStatus: 'paid',
      status: 'submitted',
      verificationStatus: 'pending',
      createdAt: '2026-01-18T16:45:00Z',
      updatedAt: now,
    },
  ];

  for (const app of onlineApps) {
    await db.insert(onlineAdmissionApplications).values(app).onConflictDoNothing();
  }

  // 8. Slot Bookings
  await db.insert(admissionSlotBookings).values([
    {
      id: 'bk_001',
      schoolId,
      applicationId: 'onapp_001',
      slotId: 'slot_cls06_b1',
      admitCardNumber: 'AC-2026-0001',
      writtenScore: 88,
      interviewScore: 92,
      interviewerRemarks: 'Exceptional analytical reasoning and articulate spoken English.',
      attendanceStatus: 'present',
      createdAt: now,
    },
    {
      id: 'bk_003',
      schoolId,
      applicationId: 'onapp_003',
      slotId: 'slot_cls06_b1',
      admitCardNumber: 'AC-2026-0003',
      attendanceStatus: 'scheduled',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 9. Enquiry CRM Leads
  const crmLeads = [
    {
      id: 'crm_lead_01',
      schoolId,
      leadNumber: 'LED-2026-0001',
      studentName: 'Rohan Mehra',
      parentName: 'Alok Mehra',
      phone: '9811223344',
      email: 'alok.mehra@gmail.com',
      seekingClassId: 'cls_06',
      source: 'referral',
      referralType: 'parent',
      referrerName: 'Rajesh Sharma',
      stage: 'campus_tour_booked',
      assignedStaffId: 'stf_01',
      conversionProbability: 0.85,
      campusTourDate: '2026-02-18 11:00 AM',
      notes: 'Parent is highly interested in boarding facilities and STEM labs.',
      lastContactedAt: now,
      nextFollowUpDate: '2026-02-18',
      createdAt: '2026-01-08T10:00:00Z',
      updatedAt: now,
    },
    {
      id: 'crm_lead_02',
      schoolId,
      leadNumber: 'LED-2026-0002',
      studentName: 'Sanya Mukherjee',
      parentName: 'Debabrata Mukherjee',
      phone: '9822334455',
      email: 'deba.mukherjee@yahoo.com',
      seekingClassId: 'cls_11',
      source: 'website',
      stage: 'contacted',
      assignedStaffId: 'stf_01',
      conversionProbability: 0.55,
      notes: 'Inquiring regarding CBSE Science stream with integrated competitive test prep.',
      lastContactedAt: now,
      nextFollowUpDate: '2026-02-22',
      createdAt: '2026-01-14T15:30:00Z',
      updatedAt: now,
    },
    {
      id: 'crm_lead_03',
      schoolId,
      leadNumber: 'LED-2026-0003',
      studentName: 'Arjun Kapoor',
      parentName: 'Siddharth Kapoor',
      phone: '9833445566',
      seekingClassId: 'cls_01',
      source: 'qr_poster',
      stage: 'new',
      conversionProbability: 0.35,
      notes: 'Captured via Vasant Kunj metro station awareness banner QR code.',
      lastContactedAt: now,
      nextFollowUpDate: '2026-02-16',
      createdAt: '2026-01-20T12:00:00Z',
      updatedAt: now,
    },
  ];

  for (const l of crmLeads) {
    await db.insert(admissionCrmLeads).values(l).onConflictDoNothing();
  }

  // 9b. Lead Activities
  await db.insert(admissionLeadActivities).values([
    {
      id: 'act_demo_01',
      schoolId,
      leadId: 'crm_lead_01',
      staffId: 'stf_01',
      activityType: 'campus_tour',
      details: 'Guided campus walk-through completed. Showcased robotics lab and boarding house.',
      outcome: 'Parent scheduled entrance assessment.',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 10. Public Contact Enquiries
  await db.insert(cmsPublicEnquiries).values([
    {
      id: 'pub_enq_01',
      schoolId,
      name: 'Priyanka Sen',
      email: 'priyanka.sen@outlook.com',
      phone: '+91 9844556677',
      subject: 'Inquiry regarding bus routes in South Delhi',
      message: 'Kindly advise if air-conditioned GPS transport serves Hauz Khas and Sarvodaya Enclave for Class 2 students.',
      isSpamFiltered: false,
      status: 'unread',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // ============================================================================
  // PHASE 10: AUTO TIMETABLE, EXAM LOGISTICS, LIBRARY & CANTEEN DEPTH
  // ============================================================================

  // 1. Timetable Generation Run
  await db
    .insert(timetableGenerationRuns)
    .values({
      id: 'tt_run_01',
      schoolId,
      academicYearId: 'ay_2026_27',
      runName: 'Academic Term 1 Master Schedule (Deterministic)',
      status: 'published',
      solverStatsJson: JSON.stringify({
        slotsFilled: 30,
        totalSlots: 30,
        executionTimeMs: 38,
        hardConstraintViolations: 0,
        softPenaltyScore: 8,
      }),
      unsatisfiedConstraintsJson: '[]',
      effectiveFromDate: '2026-07-01',
      publishedAt: now,
      createdByStaffId: 'stf_01',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  // 2. Teacher Substitution Record
  await db
    .insert(teacherSubstitutionRecords)
    .values({
      id: 'sub_rec_01',
      schoolId,
      date: '2026-08-10',
      absentTeacherId: 'stf_01',
      substituteTeacherId: 'stf_02',
      timetableEntryId: 'tt_slot_demo',
      periodNumber: 2,
      subjectId: 'sub_math',
      classId: 'cls_10',
      sectionId: 'sec_10a',
      status: 'conducted',
      compensationType: 'honorarium',
      honorariumPaise: 35000,
      createdAt: now,
    })
    .onConflictDoNothing();

  // 3. Exam Date-Sheets (4 papers: Math, Science, Physics, Chemistry for Class 9 and 11)
  const sampleDateSheets = [
    {
      id: 'ds_01',
      schoolId,
      examId: 'ex_midterm_2026',
      classId: 'cls_09',
      subjectId: 'sub_math',
      examDate: '2026-09-15',
      startTime: '09:30 AM',
      endTime: '12:30 PM',
      durationMinutes: 180,
      maxMarks: 80,
      isGapDayBefore: false,
      createdAt: now,
    },
    {
      id: 'ds_02',
      schoolId,
      examId: 'ex_midterm_2026',
      classId: 'cls_09',
      subjectId: 'sub_sci',
      examDate: '2026-09-18',
      startTime: '09:30 AM',
      endTime: '12:30 PM',
      durationMinutes: 180,
      maxMarks: 80,
      isGapDayBefore: true,
      createdAt: now,
    },
    {
      id: 'ds_03',
      schoolId,
      examId: 'ex_midterm_2026',
      classId: 'cls_11',
      subjectId: 'sub_phy',
      examDate: '2026-09-15',
      startTime: '09:30 AM',
      endTime: '12:30 PM',
      durationMinutes: 180,
      maxMarks: 70,
      isGapDayBefore: false,
      createdAt: now,
    },
    {
      id: 'ds_04',
      schoolId,
      examId: 'ex_midterm_2026',
      classId: 'cls_11',
      subjectId: 'sub_chem',
      examDate: '2026-09-18',
      startTime: '09:30 AM',
      endTime: '12:30 PM',
      durationMinutes: 180,
      maxMarks: 70,
      isGapDayBefore: true,
      createdAt: now,
    },
  ];

  for (const ds of sampleDateSheets) {
    await db.insert(examDateSheets).values(ds).onConflictDoNothing();
  }

  // 4. Seating Plans (Mixed-Class alternating benches in Room 201)
  const sampleSeating = [
    { id: 'seat_demo_01', schoolId, examId: 'ex_midterm_2026', roomNumber: 'Room 201', deskNumber: '1', studentId: 'stu_0001', seatLabel: 'Room 201-B01-L' },
    { id: 'seat_demo_02', schoolId, examId: 'ex_midterm_2026', roomNumber: 'Room 201', deskNumber: '1', studentId: 'stu_0051', seatLabel: 'Room 201-B01-R' },
    { id: 'seat_demo_03', schoolId, examId: 'ex_midterm_2026', roomNumber: 'Room 201', deskNumber: '2', studentId: 'stu_0002', seatLabel: 'Room 201-B02-L' },
    { id: 'seat_demo_04', schoolId, examId: 'ex_midterm_2026', roomNumber: 'Room 201', deskNumber: '2', studentId: 'stu_0052', seatLabel: 'Room 201-B02-R' },
  ];
  for (const sp of sampleSeating) {
    await db.insert(examSeatingPlans).values(sp).onConflictDoNothing();
  }

  // 5. Invigilation Rosters
  await db.insert(examInvigilationRosters).values([
    {
      id: 'inv_01',
      schoolId,
      examId: 'ex_midterm_2026',
      examDate: '2026-09-15',
      session: 'morning',
      roomNumber: 'Room 201',
      teacherId: 'stf_03',
      role: 'chief_invigilator',
      honorariumPaise: 50000,
      attendanceStatus: 'scheduled',
      createdAt: now,
    },
    {
      id: 'inv_02',
      schoolId,
      examId: 'ex_midterm_2026',
      examDate: '2026-09-15',
      session: 'morning',
      roomNumber: 'Room 201',
      teacherId: 'stf_04',
      role: 'assistant_invigilator',
      honorariumPaise: 35000,
      attendanceStatus: 'scheduled',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 6. Question Paper & Answer Sheet Bundles
  await db.insert(examBundleLogistics).values([
    {
      id: 'bnd_01',
      schoolId,
      examId: 'ex_midterm_2026',
      dateSheetId: 'ds_01',
      roomNumber: 'Room 201',
      bundleCode: 'BND-2026-T1-201',
      questionPapersCount: 40,
      answerSheetsReceived: 40,
      absentStudentsCount: 0,
      invigilatorHandoverStaffId: 'stf_03',
      status: 'returned_to_strongroom',
      createdAt: now,
    },
    {
      id: 'bnd_02',
      schoolId,
      examId: 'ex_midterm_2026',
      dateSheetId: 'ds_02',
      roomNumber: 'Room 202',
      bundleCode: 'BND-2026-T1-202',
      questionPapersCount: 35,
      answerSheetsReceived: 0,
      absentStudentsCount: 0,
      invigilatorHandoverStaffId: 'stf_04',
      status: 'sealed_vault',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 7. Library Book Copies (Accessioned copies with Barcodes)
  const accessionCopies = [
    { id: 'lbc_01', schoolId, bookId: 'bk_1', accessionNumber: 'ACC-2026-0001', barcode: '89010010001', condition: 'good', status: 'available', createdAt: now },
    { id: 'lbc_02', schoolId, bookId: 'bk_1', accessionNumber: 'ACC-2026-0002', barcode: '89010010002', condition: 'good', status: 'issued', createdAt: now },
    { id: 'lbc_03', schoolId, bookId: 'bk_2', accessionNumber: 'ACC-2026-0003', barcode: '89010010003', condition: 'new', status: 'available', createdAt: now },
    { id: 'lbc_04', schoolId, bookId: 'bk_2', accessionNumber: 'ACC-2026-0004', barcode: '89010010004', condition: 'good', status: 'available', createdAt: now },
    { id: 'lbc_05', schoolId, bookId: 'bk_3', accessionNumber: 'ACC-2026-0005', barcode: '89010010005', condition: 'new', status: 'available', createdAt: now },
    { id: 'lbc_06', schoolId, bookId: 'bk_4', accessionNumber: 'ACC-2026-0006', barcode: '89010010006', condition: 'good', status: 'available', createdAt: now },
    { id: 'lbc_07', schoolId, bookId: 'bk_5', accessionNumber: 'ACC-2026-0007', barcode: '89010010007', condition: 'good', status: 'issued', createdAt: now },
    { id: 'lbc_08', schoolId, bookId: 'bk_6', accessionNumber: 'ACC-2026-0008', barcode: '89010010008', condition: 'new', status: 'available', createdAt: now },
    { id: 'lbc_09', schoolId, bookId: 'bk_7', accessionNumber: 'ACC-2026-0009', barcode: '89010010009', condition: 'good', status: 'available', createdAt: now },
    { id: 'lbc_10', schoolId, bookId: 'bk_8', accessionNumber: 'ACC-2026-0010', barcode: '89010010010', condition: 'new', status: 'available', createdAt: now },
  ];
  for (const c of accessionCopies) {
    await db.insert(libraryBookCopies).values(c).onConflictDoNothing();
  }

  // 8. Digital Library Assets
  await db.insert(libraryDigitalAssets).values([
    {
      id: 'lda_01',
      schoolId,
      title: 'NCERT Exemplar Problems - Mathematics Class 10',
      author: 'National Council of Educational Research and Training',
      category: 'Curriculum Exemplar',
      allowedClassesJson: JSON.stringify(['cls_09', 'cls_10']),
      fileKey: 'digital_books/ncert_math_10.pdf',
      fileSize: 4850000,
      readingChallengeTag: 'STEM Olympiad Track',
      readCount: 142,
      createdAt: now,
    },
    {
      id: 'lda_02',
      schoolId,
      title: 'Wings of Fire: An Autobiography',
      author: 'Dr. A.P.J. Abdul Kalam & Arun Tiwari',
      category: 'Inspirational Autobiography',
      allowedClassesJson: JSON.stringify(['cls_06', 'cls_07', 'cls_08', 'cls_09', 'cls_10', 'cls_11', 'cls_12']),
      fileKey: 'digital_books/wings_of_fire.pdf',
      fileSize: 3200000,
      readingChallengeTag: 'National Reading Month 2026',
      readCount: 389,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 9. Canteen POS Menu Items (with Indian allergens)
  const canteenMenuItems = [
    { id: 'cant_01', schoolId, name: 'Steamed Idli Sambar (2 pcs)', category: 'breakfast', pricePaise: 4000, allergensJson: JSON.stringify([]), nutritionalCalories: 180, isAvailable: true, createdAt: now },
    { id: 'cant_02', schoolId, name: 'Paneer Vegetable Roll', category: 'snacks', pricePaise: 6500, allergensJson: JSON.stringify(['Dairy', 'Gluten']), nutritionalCalories: 310, isAvailable: true, createdAt: now },
    { id: 'cant_03', schoolId, name: 'Peanut Butter Whole Wheat Toast', category: 'breakfast', pricePaise: 5000, allergensJson: JSON.stringify(['Peanuts', 'Gluten']), nutritionalCalories: 280, isAvailable: true, createdAt: now },
    { id: 'cant_04', schoolId, name: 'Thali Meals (Dal, Rice, Roti, Subzi)', category: 'lunch', pricePaise: 9000, allergensJson: JSON.stringify(['Gluten']), nutritionalCalories: 520, isAvailable: true, createdAt: now },
    { id: 'cant_05', schoolId, name: 'Fresh Masala Buttermilk (Chaas)', category: 'beverages', pricePaise: 2500, allergensJson: JSON.stringify(['Dairy']), nutritionalCalories: 60, isAvailable: true, createdAt: now },
    { id: 'cant_06', schoolId, name: 'Baked Vegetable Samosa', category: 'snacks', pricePaise: 3000, allergensJson: JSON.stringify(['Gluten']), nutritionalCalories: 190, isAvailable: true, createdAt: now },
    { id: 'cant_07', schoolId, name: 'Cold Pressed Orange Juice', category: 'beverages', pricePaise: 5000, allergensJson: JSON.stringify([]), nutritionalCalories: 110, isAvailable: true, createdAt: now },
    { id: 'cant_08', schoolId, name: 'Fruit Salad Bowl with Honey', category: 'snacks', pricePaise: 4500, allergensJson: JSON.stringify([]), nutritionalCalories: 140, isAvailable: true, createdAt: now },
  ];
  for (const item of canteenMenuItems) {
    await db.insert(canteenItems).values(item).onConflictDoNothing();
  }

  // 10. Student Canteen Prepaid Smart Wallets
  await db.insert(canteenWallets).values([
    {
      id: 'wal_demo_01',
      schoolId,
      studentId: 'stu_0001',
      balancePaise: 50000, // Rs. 500.00
      dailySpendLimitPaise: 15000, // Rs. 150.00 max daily cap
      blockedItemCategoriesJson: JSON.stringify([]),
      isLocked: false,
      updatedAt: now,
    },
    {
      id: 'wal_demo_02',
      schoolId,
      studentId: 'stu_0002',
      balancePaise: 75000, // Rs. 750.00
      dailySpendLimitPaise: 20000, // Rs. 200.00
      blockedItemCategoriesJson: JSON.stringify([]),
      isLocked: false,
      updatedAt: now,
    },
  ]).onConflictDoNothing();

  // 11. School Store Uniform & Book Kit Items
  const schoolStoreGoods = [
    { id: 'store_01', schoolId, name: 'Senior School Blazer (Navy Woolen)', itemType: 'uniform', sku: 'UNIF-BLZ-M', sizeOrVariant: 'Size 38 (M)', pricePaise: 185000, stockQuantity: 45, reorderLevel: 10, supplierName: 'Raymond School Apparel', createdAt: now },
    { id: 'store_02', schoolId, name: 'Boys Formal Trouser (Grey Twill)', itemType: 'uniform', sku: 'UNIF-TRS-32', sizeOrVariant: 'Waist 32', pricePaise: 85000, stockQuantity: 60, reorderLevel: 15, supplierName: 'Raymond School Apparel', createdAt: now },
    { id: 'store_03', schoolId, name: 'White Short-Sleeve Oxford Shirt', itemType: 'uniform', sku: 'UNIF-SHT-36', sizeOrVariant: 'Chest 36', pricePaise: 55000, stockQuantity: 12, reorderLevel: 15, supplierName: 'Raymond School Apparel', createdAt: now },
    { id: 'store_04', schoolId, name: 'Chemistry & Biology Lab Coat', itemType: 'stationery', sku: 'LAB-COT-L', sizeOrVariant: 'Large', pricePaise: 65000, stockQuantity: 30, reorderLevel: 8, supplierName: 'BioLab Instruments Delhi', createdAt: now },
  ];
  for (const good of schoolStoreGoods) {
    await db.insert(schoolStoreItems).values(good).onConflictDoNothing();
  }

  // ============================================================================
  // PHASE 6 DEMO SEEDING: INTEGRATIONS, SSO, WORKFLOWS, DPDP ACT 2023 & DEVICES
  // ============================================================================

  // 12. Enterprise SSO Configurations
  await db.insert(ssoConfigurations).values([
    {
      id: 'sso_01',
      schoolId,
      provider: 'google_workspace',
      clientId: '7192837192-heritage-public.apps.googleusercontent.com',
      clientSecret: 'GOCSPX-demo_sec_heritage',
      discoveryUrl: 'https://accounts.google.com/.well-known/openid-configuration',
      roleMappingJson: JSON.stringify({ admin_group: 'admin', teacher_group: 'teacher', student_group: 'student' }),
      isActive: true,
      createdAt: now,
    },
    {
      id: 'sso_02',
      schoolId,
      provider: 'microsoft_entra',
      clientId: '82b981ca-9b34-4bc1-b2a8-entra98321',
      clientSecret: 'ms_entra_demo_sec',
      discoveryUrl: 'https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration',
      roleMappingJson: JSON.stringify({ Faculty_Entra_Group: 'teacher' }),
      isActive: false,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 13. Notification Preference Profiles
  await db.insert(notificationPreferences).values([
    {
      id: 'notif_pref_01',
      schoolId,
      userId: 'usr_parent',
      channelsJson: JSON.stringify({ in_app: true, push: true, email: true, sms: false, whatsapp: true }),
      quietHoursStart: '21:30',
      quietHoursEnd: '06:30',
      categoriesJson: JSON.stringify({ attendance: true, fees: true, bus: true, academics: true, emergency: true }),
      preferredLanguage: 'en',
      updatedAt: now,
    },
    {
      id: 'notif_pref_02',
      schoolId,
      userId: 'usr_teacher',
      channelsJson: JSON.stringify({ in_app: true, push: true, email: true, sms: false, whatsapp: true }),
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      categoriesJson: JSON.stringify({ attendance: true, fees: true, bus: false, academics: true, emergency: true }),
      preferredLanguage: 'en',
      updatedAt: now,
    },
  ]).onConflictDoNothing();

  // 14. Indian DLT Approved SMS Templates
  await db.insert(dltTemplates).values([
    {
      id: 'dlt_01',
      schoolId,
      entityId: '110123984500001',
      senderId: 'HRTGED',
      templateId: '110716892341001',
      category: 'transactional',
      templateText: 'Dear Parent, {#var1#} has arrived safely at Heritage Public School at {#var2#}. - HPS Delhi',
      variablesJson: JSON.stringify(['Student Name', 'Arrival Time']),
      isActive: true,
      createdAt: now,
    },
    {
      id: 'dlt_02',
      schoolId,
      entityId: '110123984500001',
      senderId: 'HRTGED',
      templateId: '110716892341002',
      category: 'service_implicit',
      templateText: 'Notice: Fee installment of INR {#var1#} for {#var2#} is due on {#var3#}. Please pay on portal. - HPS Delhi',
      variablesJson: JSON.stringify(['Amount', 'Student Name', 'Due Date']),
      isActive: true,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 15. Outbound WhatsApp & DLT Notification Dispatch Logs
  await db.insert(outboundNotificationLogs).values([
    {
      id: 'notif_log_01',
      schoolId,
      channel: 'whatsapp',
      recipient: '+919876543210',
      templateCode: 'dlt_student_arrival',
      contentPreview: 'Dear Parent, Aarav Sharma has arrived safely at Heritage Public School at 07:55 AM.',
      status: 'delivered',
      retryCount: 0,
      costPaise: 42,
      providerReference: 'wamid.HBgLOTE5ODc2NTQzMjEwFQIAEhgWM0VCNTAwMTRCNTMwNUY1NTEwMTgAA=',
      errorMessage: null,
      createdAt: now,
    },
    {
      id: 'notif_log_02',
      schoolId,
      channel: 'sms_dlt',
      recipient: '+919876543210',
      templateCode: 'dlt_fee_due_q3',
      contentPreview: 'Notice: Fee installment of INR 18500 for Aarav Sharma is due on 15 Nov. - HPS Delhi',
      status: 'delivered',
      retryCount: 0,
      costPaise: 15,
      providerReference: 'AIRTEL-DLT-9812401',
      errorMessage: null,
      createdAt: now,
    },
    {
      id: 'notif_log_03',
      schoolId,
      channel: 'whatsapp',
      recipient: '+919812345678',
      templateCode: 'bus_delay_alert',
      contentPreview: 'Route 04 is running 12 mins behind schedule due to Ring Road congestion.',
      status: 'delivered',
      retryCount: 0,
      costPaise: 42,
      providerReference: 'wamid.HBgLOTE5ODEyMzQ1Njc4FQIAEhgWM0VCNTAwMTRCNTMwNUY1NTEwMTkAA=',
      errorMessage: null,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 16. Multi-Level Approval Workflows
  await db.insert(approvalWorkflows).values([
    {
      id: 'wf_01',
      schoolId,
      workflowType: 'purchase',
      name: 'Purchase Requisition Workflow',
      description: 'Multi-stage approval for departmental procurement with auto-escalation to Principal for expenses > Rs 50,000',
      stepsJson: JSON.stringify([
        { step: 1, role: 'hod', name: 'Department Head Review' },
        { step: 2, role: 'accounts', name: 'Accounts Officer Budget Audit' },
        { step: 3, role: 'principal', name: 'Principal Final Authorization' },
      ]),
      thresholdRulesJson: JSON.stringify({ autoEscalateAbovePaise: 5000000 }),
      isActive: true,
      createdAt: now,
    },
    {
      id: 'wf_02',
      schoolId,
      workflowType: 'leave',
      name: 'Staff Casual & Duty Leave Approval',
      description: 'Faculty leave authorization reviewed by Academic Coordinator and Vice Principal',
      stepsJson: JSON.stringify([{ step: 1, role: 'vice_principal', name: 'Vice Principal Sanction' }]),
      thresholdRulesJson: JSON.stringify({}),
      isActive: true,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 17. Approval Workflow Requests
  await db.insert(approvalWorkflowRequests).values([
    {
      id: 'wfr_01',
      schoolId,
      workflowId: 'wf_01',
      requesterId: 'stf_004',
      requesterRole: 'teacher',
      title: 'Procurement of High-Grade Physics Vernier Calipers & Micrometers',
      amountPaise: 1500000,
      currentStep: 1,
      status: 'pending',
      historyJson: JSON.stringify([{ step: 1, status: 'pending', assignedToRole: 'hod', timestamp: now, note: 'Submitted for HOD Physics approval' }]),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'wfr_02',
      schoolId,
      workflowId: 'wf_01',
      requesterId: 'stf_005',
      requesterRole: 'staff',
      title: 'Smart Classroom Ultra-Short-Throw Interactive Projector Units',
      amountPaise: 7500000,
      currentStep: 3,
      status: 'pending',
      historyJson: JSON.stringify([
        { step: 1, action: 'approved', reviewer: 'HOD ICT', timestamp: now },
        { step: 2, action: 'approved', reviewer: 'Accounts Officer', timestamp: now },
        { step: 3, status: 'escalated', note: 'Auto-escalated to Principal (Amount exceeds Rs 50,000 threshold)', timestamp: now },
      ]),
      createdAt: now,
      updatedAt: now,
    },
  ]).onConflictDoNothing();

  // 18. Custom Form Schemas
  await db.insert(customFormSchemas).values([
    {
      id: 'cform_01',
      schoolId,
      formCode: 'SPORTS_UND_2026',
      title: 'Annual Inter-House Sports Day Parent Undertaking & Medical Clearance',
      description: 'Parent consent and emergency health declaration for track & field events',
      targetAudience: 'parent',
      fieldsJson: JSON.stringify([
        { id: 'event_choice', label: 'Participating Event', type: 'select', options: ['100m Sprint', '400m Relay', 'High Jump', 'Football Tournament'], required: true },
        { id: 'fitness_ok', label: 'I certify my ward is medically fit for strenuous sports activity', type: 'checkbox', required: true },
        { id: 'emergency_doctor', label: 'Family Doctor Name & Contact', type: 'text', required: true },
      ]),
      isPublished: true,
      requiresSignature: true,
      createdAt: now,
    },
    {
      id: 'cform_02',
      schoolId,
      formCode: 'TRANS_CHANGE_REQ',
      title: 'School Transport Bus Stop Relocation Request',
      description: 'Formal application to reassign pick-up/drop-off point and route',
      targetAudience: 'parent',
      fieldsJson: JSON.stringify([
        { id: 'current_route', label: 'Current Route Number', type: 'text', required: true },
        { id: 'requested_stop', label: 'Requested Bus Stop & Sector', type: 'text', required: true },
        { id: 'effective_date', label: 'Effective Change Date', type: 'date', required: true },
      ]),
      isPublished: true,
      requiresSignature: false,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 19. Automation Rules & Audit Logs
  await db.insert(automationRules).values([
    {
      id: 'auto_01',
      schoolId,
      ruleName: 'Consecutive Absence Intervention',
      triggerEvent: 'student_absent_3_days',
      conditionsJson: JSON.stringify({ consecutiveDays: 3, alertClassTeacher: true }),
      actionsJson: JSON.stringify([{ action: 'send_whatsapp_to_parent', template: 'attendance_warning' }, { action: 'create_counselor_ticket', priority: 'high' }]),
      runCount: 14,
      lastRunAt: now,
      isActive: true,
      createdAt: now,
    },
    {
      id: 'auto_02',
      schoolId,
      ruleName: 'Term Fee Delinquency Alert',
      triggerEvent: 'fee_overdue_15_days',
      conditionsJson: JSON.stringify({ daysOverdue: 15, minimumBalancePaise: 500000 }),
      actionsJson: JSON.stringify([{ action: 'send_sms_dlt', templateId: '110716892341002' }, { action: 'flag_late_fine', finePaise: 50000 }]),
      runCount: 28,
      lastRunAt: now,
      isActive: true,
      createdAt: now,
    },
    {
      id: 'auto_03',
      schoolId,
      ruleName: 'School Store Inventory Low Stock Alert',
      triggerEvent: 'low_inventory',
      conditionsJson: JSON.stringify({ triggerBelowReorderLevel: true }),
      actionsJson: JSON.stringify([{ action: 'notify_purchase_manager' }, { action: 'draft_purchase_order' }]),
      runCount: 5,
      lastRunAt: now,
      isActive: true,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  await db.insert(automationRuleLogs).values([
    {
      id: 'alog_01',
      schoolId,
      ruleId: 'auto_01',
      triggeredByEntityId: 'stu_0005',
      status: 'success',
      details: 'Automated WhatsApp message dispatched to parent of Kabir Roy (Class 10-A) following 3 consecutive days of unexcused absence.',
      executedAt: now,
    },
    {
      id: 'alog_02',
      schoolId,
      ruleId: 'auto_02',
      triggeredByEntityId: 'stu_0012',
      status: 'success',
      details: 'DLT SMS reminder sent to guardian for Q3 pending fee balance of INR 22,500.',
      executedAt: now,
    },
  ]).onConflictDoNothing();

  // 20. DPDP Act 2023 Statutory Consent Register
  await db.insert(dpdpConsentRegister).values([
    {
      id: 'dpdp_c_01',
      schoolId,
      studentId: 'stu_0001',
      parentId: 'grd_stu_1',
      policyVersion: 'v1.0-2026',
      purposesJson: JSON.stringify(['academic_records', 'health_infirmary', 'live_gps_tracking']),
      consentStatus: 'granted',
      auditFingerprint: 'sha256-d7a8fbb3901a82f1b0a99281a8c0e7629b31d4e0e5a871239bf0192837461901',
      ipAddress: '103.21.244.18',
      signedAt: now,
      withdrawnAt: null,
    },
    {
      id: 'dpdp_c_02',
      schoolId,
      studentId: 'stu_0002',
      parentId: 'grd_stu_2',
      policyVersion: 'v1.0-2026',
      purposesJson: JSON.stringify(['academic_records', 'health_infirmary', 'live_gps_tracking', 'photo_public_display']),
      consentStatus: 'granted',
      auditFingerprint: 'sha256-b4819ca9001bfa82910fae82910ca81729b48f90218ab4810293710293847102',
      ipAddress: '103.21.244.20',
      signedAt: now,
      withdrawnAt: null,
    },
    {
      id: 'dpdp_c_03',
      schoolId,
      studentId: 'stu_0003',
      parentId: 'grd_stu_3',
      policyVersion: 'v1.0-2026',
      purposesJson: JSON.stringify(['academic_records', 'health_infirmary']),
      consentStatus: 'withdrawn',
      auditFingerprint: 'sha256-990a182b81928374619283746102938475619283746192837461928374619283',
      ipAddress: '103.21.244.25',
      signedAt: now,
      withdrawnAt: now,
    },
  ]).onConflictDoNothing();

  // 21. DPDP Act 2023 Data Principal Rights Requests (DSAR Desk)
  await db.insert(dpdpPrincipalRequests).values([
    {
      id: 'dpdp_req_01',
      schoolId,
      studentId: 'stu_0001',
      parentId: 'grd_stu_1',
      requestType: 'access_export',
      details: 'Requesting statutory personal data export dossier under Section 11 of DPDP Act 2023.',
      status: 'under_review',
      slaDeadline: '2026-12-14T00:00:00Z',
      resolutionNotes: 'Dossier generated and pending compliance officer signoff',
      resolvedByStaffId: null,
      completedAt: null,
      createdAt: now,
    },
    {
      id: 'dpdp_req_02',
      schoolId,
      studentId: 'stu_0002',
      parentId: 'grd_stu_2',
      requestType: 'correction',
      details: 'Request correction of mother designation and secondary emergency phone number.',
      status: 'completed',
      slaDeadline: '2026-12-14T00:00:00Z',
      resolutionNotes: 'Updated guardian secondary contact details after phone OTP verification.',
      resolvedByStaffId: 'stf_001',
      completedAt: now,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 22. DPDP Breach Register
  await db.insert(dpdpBreachRegister).values([
    {
      id: 'breach_01',
      schoolId,
      incidentTitle: 'Terminal Screen Timeout Lockout Incident in Reception',
      severity: 'low',
      affectedRecordsCount: 0,
      containmentAction: 'Enforced 3-minute screen inactivity policy across all administrative workstations via GPO.',
      reportedToDpb: false,
      reportedAt: null,
      grievanceOfficerSignoff: 'Adv. M. K. Narayanan (Grievance & Privacy Officer)',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 23. Campus Hardware Devices (Biometrics, Turnstiles, GPS)
  await db.insert(hardwareDevices).values([
    {
      id: 'dev_01',
      schoolId,
      deviceType: 'rfid_turnstile',
      deviceName: 'Pedestrian Turnstile Gate North Entrance',
      serialNumber: 'ZKT-TS2000-88319',
      apiKeyHash: 'hash_dev_rfid_north',
      locationName: 'Campus Main Gate 1',
      lastHeartbeatAt: now,
      status: 'active',
      createdAt: now,
    },
    {
      id: 'dev_02',
      schoolId,
      deviceType: 'biometric_scanner',
      deviceName: 'BioEntry Plus Faculty Clock-in Terminal',
      serialNumber: 'SUP-BEP2-99014',
      apiKeyHash: 'hash_dev_bio_fac',
      locationName: 'Staff Common Room Block B',
      lastHeartbeatAt: now,
      status: 'active',
      createdAt: now,
    },
    {
      id: 'dev_03',
      schoolId,
      deviceType: 'bus_gps_unit',
      deviceName: 'Teltonika FMB920 Fleet Tracker Bus 04',
      serialNumber: 'TEL-FMB920-77182',
      apiKeyHash: 'hash_dev_gps_bus4',
      locationName: 'Vehicle DL-01-AB-1234',
      lastHeartbeatAt: now,
      status: 'active',
      createdAt: now,
    },
  ]).onConflictDoNothing();

  // 24. Scoped Public API Keys
  await db.insert(publicApiKeys).values([
    {
      id: 'key_01',
      schoolId,
      keyName: 'Government SIS UDISE+ Sync Service',
      keyPrefix: 'edx_live_udise',
      keyHash: 'hash_udise_api_key_demo',
      scopesJson: JSON.stringify(['read:students', 'read:attendance']),
      rateLimitPerMinute: 120,
      totalRequests: 1420,
      expiresAt: '2027-03-31T23:59:59Z',
      isActive: true,
      createdAt: now,
    },
    {
      id: 'key_02',
      schoolId,
      keyName: 'Third-Party Library RFID Integrator',
      keyPrefix: 'edx_live_libkiosk',
      keyHash: 'hash_libkiosk_api_key_demo',
      scopesJson: JSON.stringify(['read:students']),
      rateLimitPerMinute: 60,
      totalRequests: 320,
      expiresAt: '2027-03-31T23:59:59Z',
      isActive: true,
      createdAt: now,
    },
  ]).onConflictDoNothing();

  return {
    success: true,
    message: 'Database seeded successfully with 1 school, 3 academic years, 40 staff, 400 students, guardians, admissions, and demo credentials.',
    credentials: {
      superAdmin: 'superadmin@edugex.com / Password@123',
      principal: 'principal@heritage.edu.in / Password@123',
      vicePrincipal: 'viceprincipal@heritage.edu.in / Password@123',
      accountsOfficer: 'accounts@heritage.edu.in / Password@123',
      officeStaff: 'office@heritage.edu.in / Password@123',
      teacher: 'teacher@heritage.edu.in / Password@123',
      student: 'student@heritage.edu.in / Password@123',
      parent: 'parent@heritage.edu.in / Password@123',
    },
  };
}

