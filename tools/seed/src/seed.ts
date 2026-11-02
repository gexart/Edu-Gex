import { ROLE_KEYS, type RoleKey } from '@edugex/core';
import {
  addMember,
  authDrizzle,
  newId,
  provisionSchool,
  schema,
  upsertUser,
  withPlatform,
  type DbHandle,
  type Tx,
} from '@edugex/db';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';

/**
 * Deterministic demo data for one school. Scales from a few hundred to 50,000 students.
 * Demo data only: never point this at a production school.
 */
export interface SeedOptions {
  slug?: string;
  name?: string;
  students?: number;
  /** Students per section (sections are created to fit). */
  perSection?: number;
  today?: Date;
  /** Password for the 20 demo role accounts. */
  password?: string;
  log?: (msg: string) => void;
  /** Extra steps contributed by modules (attendance, marks, fees…), run after the core seed. */
  steps?: SeedStep[];
}

export interface SeedContext {
  db: DbHandle;
  schoolId: string;
  branchId: string;
  academicYearId: string;
  fiscalYear: string;
  roleIds: Record<RoleKey, string>;
  sectionIds: string[];
  enrolments: { id: string; studentId: string; sectionId: string; classId: string }[];
  staffIds: string[];
  rand: () => number;
  log: (m: string) => void;
}
export type SeedStep = { name: string; run: (ctx: SeedContext) => Promise<void> };

export const DEMO_PASSWORD = 'Demo@EduGex2026';

/** Mulberry32: small seeded PRNG so every run produces the same school. */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_F = [
  'Ananya',
  'Aditi',
  'Riya',
  'Ishita',
  'Sneha',
  'Priya',
  'Tanisha',
  'Moumita',
  'Sohini',
  'Debolina',
  'Aishwarya',
  'Kavya',
  'Sanjana',
  'Rupsha',
  'Ankita',
  'Pooja',
  'Shreya',
  'Trisha',
  'Meghna',
  'Payel',
];
const FIRST_M = [
  'Arjun',
  'Aarav',
  'Rohan',
  'Sourav',
  'Arnab',
  'Rahul',
  'Vivek',
  'Aniket',
  'Subham',
  'Rishi',
  'Kunal',
  'Debayan',
  'Ayan',
  'Pratik',
  'Sayan',
  'Abhishek',
  'Siddharth',
  'Ritam',
  'Arko',
  'Dev',
];
const LAST = [
  'Sen',
  'Das',
  'Ghosh',
  'Bose',
  'Chatterjee',
  'Banerjee',
  'Mukherjee',
  'Roy',
  'Dutta',
  'Paul',
  'Saha',
  'Mondal',
  'Sharma',
  'Gupta',
  'Singh',
  'Agarwal',
  'Chakraborty',
  'Bhattacharya',
  'Sarkar',
  'Halder',
];
const GRADES: [string, number][] = [
  ['Nursery', -2],
  ['LKG', -1],
  ['UKG', 0],
  ...Array.from({ length: 12 }, (_, i) => [`Class ${i + 1}`, i + 1] as [string, number]),
];
const SUBJECTS: [string, string, string][] = [
  ['ENG', 'English', 'scholastic'],
  ['BEN', 'Bengali', 'scholastic'],
  ['HIN', 'Hindi', 'scholastic'],
  ['MATH', 'Mathematics', 'scholastic'],
  ['SCI', 'Science', 'scholastic'],
  ['SST', 'Social Science', 'scholastic'],
  ['COMP', 'Computer Science', 'scholastic'],
  ['PHY', 'Physics', 'scholastic'],
  ['CHEM', 'Chemistry', 'scholastic'],
  ['BIO', 'Biology', 'scholastic'],
  ['ACC', 'Accountancy', 'scholastic'],
  ['ART', 'Art Education', 'co_scholastic'],
  ['PE', 'Health & Physical Education', 'co_scholastic'],
  ['WORK', 'Work Education', 'co_scholastic'],
];

const pick = <T>(rand: () => number, a: readonly T[]) => a[Math.floor(rand() * a.length)]!;
const pad = (n: number, w: number) => String(n).padStart(w, '0');

async function insertBatched<T>(
  tx: Tx,
  table: Parameters<Tx['insert']>[0],
  rows: T[],
  size = 1000,
) {
  for (let i = 0; i < rows.length; i += size)
    await tx.insert(table).values(rows.slice(i, i + size) as never);
}

export async function seedDemo(db: DbHandle, opts: SeedOptions = {}) {
  const log = opts.log ?? (() => {});
  const students = opts.students ?? 2000;
  const perSection = opts.perSection ?? 40;
  const today = opts.today ?? new Date();
  const rand = prng(20261102);
  const actor = { userId: 'system:seed', reason: 'demo seed' };
  const t0 = Date.now();

  const p = await withPlatform(db, actor, (tx) =>
    provisionSchool(tx, {
      slug: opts.slug ?? 'demo',
      name: opts.name ?? 'EduGex Demo Public School',
      board: 'CBSE',
      today,
    }),
  );
  const { schoolId, branchId, academicYearId, roleIds } = p;
  log(`school ${schoolId} provisioned`);

  // Classes and sections sized to the student count (spread evenly across 15 grades).
  const perGrade = Math.ceil(students / GRADES.length);
  const sectionsPerGrade = Math.max(1, Math.ceil(perGrade / perSection));
  const classRows = GRADES.map(([name, gradeLevel], i) => ({
    id: newId(),
    schoolId,
    branchId,
    name,
    gradeLevel,
    sort: i,
  }));
  const sectionRows = classRows.flatMap((c) =>
    Array.from({ length: sectionsPerGrade }, (_, s) => ({
      id: newId(),
      schoolId,
      branchId,
      classId: c.id,
      academicYearId,
      name: sectionName(s),
      capacity: perSection + 5,
    })),
  );
  const subjectRows = SUBJECTS.map(([code, name, kind]) => ({
    id: newId(),
    schoolId,
    code,
    name,
    kind,
  }));

  // Staff: ~1 teacher per 20 students, plus non-teaching.
  const teachers = Math.max(10, Math.ceil(students / 20));
  const staffRows = Array.from({ length: teachers + Math.ceil(teachers / 4) }, (_, i) => {
    const female = rand() < 0.55;
    return {
      id: newId(),
      schoolId,
      branchId,
      employeeCode: `EMP${pad(i + 1, 5)}`,
      firstName: pick(rand, female ? FIRST_F : FIRST_M),
      lastName: pick(rand, LAST),
      gender: female ? 'F' : 'M',
      designation:
        i < teachers
          ? i % 3 === 0
            ? 'PGT'
            : 'TGT'
          : pick(rand, ['Clerk', 'Lab Assistant', 'Accountant', 'Librarian', 'Driver']),
      department:
        i < teachers
          ? pick(rand, ['Science', 'Mathematics', 'Languages', 'Humanities', 'Primary'])
          : 'Administration',
      staffType: i < teachers ? 'teaching' : 'non_teaching',
      dateOfJoining: `${2010 + Math.floor(rand() * 15)}-0${1 + Math.floor(rand() * 9)}-01`,
    };
  });

  await withPlatform(db, actor, async (tx) => {
    await insertBatched(tx, schema.klass, classRows);
    await insertBatched(tx, schema.section, sectionRows);
    await insertBatched(tx, schema.subject, subjectRows);
    await insertBatched(tx, schema.staff, staffRows);
  });
  log(`${classRows.length} classes, ${sectionRows.length} sections, ${staffRows.length} staff`);

  // Subject–teacher mapping: core subjects per section, round-robin over teachers.
  const teachingIds = staffRows.slice(0, teachers).map((s) => s.id);
  const coreSubjects = subjectRows.filter((s) =>
    ['ENG', 'BEN', 'MATH', 'SCI', 'SST'].includes(s.code),
  );
  let rr = 0;
  const mapping = sectionRows.flatMap((sec) =>
    coreSubjects.map((sub) => ({
      id: newId(),
      schoolId,
      academicYearId,
      sectionId: sec.id,
      subjectId: sub.id,
      staffId: teachingIds[rr++ % teachingIds.length]!,
      periodsPerWeek: 6,
    })),
  );
  // Class teachers are linked to memberships below for demo accounts only.
  await withPlatform(db, actor, (tx) => insertBatched(tx, schema.sectionSubject, mapping));

  // Students, guardians (siblings share a family ~20% of the time), enrolments.
  const studentRows: (typeof schema.student.$inferInsert)[] = [];
  const guardianRows: (typeof schema.guardian.$inferInsert)[] = [];
  const linkRows: (typeof schema.studentGuardian.$inferInsert)[] = [];
  const enrolRows: (typeof schema.enrolment.$inferInsert)[] = [];
  const families: { father: string; mother: string; last: string }[] = [];
  const rollBySection = new Map<string, number>();
  for (let i = 0; i < students; i++) {
    const sec = sectionRows[Math.floor(i / perSection) % sectionRows.length]!;
    const cls = classRows.find((c) => c.id === sec.classId)!;
    let fam = families.length && rand() < 0.2 ? pick(rand, families) : undefined;
    if (!fam) {
      const last = pick(rand, LAST);
      const father = newId();
      const mother = newId();
      const n = families.length;
      guardianRows.push(
        {
          id: father,
          schoolId,
          name: `${pick(rand, FIRST_M)} ${last}`,
          phone: `+9198${pad(n * 2, 8)}`,
          occupation: pick(rand, ['Service', 'Business', 'Doctor', 'Engineer', 'Teacher']),
        },
        {
          id: mother,
          schoolId,
          name: `${pick(rand, FIRST_F)} ${last}`,
          phone: `+9197${pad(n * 2 + 1, 8)}`,
        },
      );
      fam = { father, mother, last };
      families.push(fam);
    }
    const female = rand() < 0.48;
    const age = Math.max(3, cls.gradeLevel + 5);
    const dob = `${today.getUTCFullYear() - age}-${pad(1 + Math.floor(rand() * 12), 2)}-${pad(1 + Math.floor(rand() * 28), 2)}`;
    const id = newId();
    studentRows.push({
      id,
      schoolId,
      branchId,
      admissionNo: `ADM/${pad(i + 1, 6)}`,
      firstName: pick(rand, female ? FIRST_F : FIRST_M),
      lastName: fam.last,
      gender: female ? 'F' : 'M',
      dob,
      admissionDate: `${today.getUTCFullYear() - Math.min(age - 3, 10)}-04-01`,
      category: pick(rand, ['GEN', 'GEN', 'OBC', 'SC', 'ST', 'EWS']),
    });
    linkRows.push(
      { schoolId, studentId: id, guardianId: fam.father, relation: 'father', isPrimary: true },
      { schoolId, studentId: id, guardianId: fam.mother, relation: 'mother' },
    );
    const roll = (rollBySection.get(sec.id) ?? 0) + 1;
    rollBySection.set(sec.id, roll);
    enrolRows.push({
      id: newId(),
      schoolId,
      academicYearId,
      studentId: id,
      classId: cls.id,
      sectionId: sec.id,
      rollNo: roll,
      joinedOn: p.fiscalYear.slice(0, 4) + '-04-01',
    });
  }
  await withPlatform(db, actor, async (tx) => {
    await insertBatched(tx, schema.guardian, guardianRows);
    await insertBatched(tx, schema.student, studentRows);
    await insertBatched(tx, schema.studentGuardian, linkRows);
    await insertBatched(tx, schema.enrolment, enrolRows);
  });
  log(
    `${studentRows.length} students, ${guardianRows.length} guardians, ${enrolRows.length} enrolments`,
  );

  // One demo sign-in per role (staff roles by email + password; parent/student by phone OTP too).
  const hash = await hashPassword(opts.password ?? DEMO_PASSWORD);
  const auth = authDrizzle(db);
  const accounts: { role: RoleKey; email: string; phone?: string }[] = [];
  for (const role of ROLE_KEYS) {
    const email = `${role.replace(/_/g, '.')}@${opts.slug ?? 'demo'}.edugex.test`;
    let phone: string | undefined;
    let staffId: string | null = null;
    let studentId: string | null = null;
    let guardianId: string | null = null;
    if (role === 'parent') {
      guardianId = guardianRows[0]!.id!;
      phone = guardianRows[0]!.phone!;
    } else if (role === 'student') {
      studentId = studentRows[0]!.id!;
      phone = '+919600000001';
    } else if (role !== 'super_admin') {
      staffId =
        role === 'teacher' || role === 'class_teacher'
          ? mapping[role === 'teacher' ? 0 : 5]!.staffId
          : null;
    }
    const userId = await upsertUser(auth, {
      name: role === 'parent' ? guardianRows[0]!.name! : `Demo ${role.replace(/_/g, ' ')}`,
      email,
      phone: phone ?? null,
      passwordHash: hash,
      isPlatformAdmin: role === 'super_admin',
    });
    if (role !== 'super_admin') {
      await withPlatform(db, actor, async (tx) => {
        const membershipId = await addMember(tx, {
          schoolId,
          userId,
          displayName: `Demo ${role.replace(/_/g, ' ')}`,
          roleIds: [roleIds[role]],
          staffId,
          studentId,
          guardianId,
        });
        if (role === 'class_teacher')
          await tx
            .update(schema.section)
            .set({ classTeacherMembershipId: membershipId })
            .where(eq(schema.section.id, sectionRows[0]!.id));
        if (guardianId)
          await tx
            .update(schema.guardian)
            .set({ membershipId })
            .where(eq(schema.guardian.id, guardianId));
      });
    }
    accounts.push({ role, email, phone });
  }
  log(`20 demo role accounts created`);

  const ctx: SeedContext = {
    db,
    schoolId,
    branchId,
    academicYearId,
    fiscalYear: p.fiscalYear,
    roleIds,
    sectionIds: sectionRows.map((s) => s.id),
    enrolments: enrolRows.map((e) => ({
      id: e.id!,
      studentId: e.studentId,
      sectionId: e.sectionId,
      classId: e.classId,
    })),
    staffIds: staffRows.map((s) => s.id),
    rand,
    log,
  };
  for (const step of opts.steps ?? []) {
    const s0 = Date.now();
    await step.run(ctx);
    log(`step ${step.name} done in ${Date.now() - s0} ms`);
  }
  log(`seed finished in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return {
    ...ctx,
    accounts,
    counts: {
      students: studentRows.length,
      guardians: guardianRows.length,
      staff: staffRows.length,
      sections: sectionRows.length,
    },
  };
}

function sectionName(i: number) {
  let s = '';
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}
