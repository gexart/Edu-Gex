import { Hono } from 'hono';
import { eq, and, like, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { students, staff, guardians, classes, sections } from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';

import type { AppEnv } from '../types.ts';

export const searchRouter = new Hono<AppEnv>();

searchRouter.use('*', requireAuth());

/**
 * GET /api/search?q=...
 * Global instant search for Cmd/Ctrl+K command palette
 */
searchRouter.get('/', async (c) => {
  const schoolId = c.get('schoolId');
  const q = c.req.query('q')?.trim() ?? '';

  if (!q || q.length < 2) {
    return c.json({
      students: [],
      staff: [],
      guardians: [],
      navigation: [
        { title: 'Student Directory', path: '/students', category: 'Navigation' },
        { title: 'Admissions Pipeline', path: '/admissions', category: 'Navigation' },
        { title: 'Staff Master', path: '/staff', category: 'Navigation' },
        { title: 'Academic Structure', path: '/academics', category: 'Navigation' },
        { title: 'Promotion & Transfers', path: '/promotions', category: 'Navigation' },
        { title: 'Audit Trail', path: '/audit-logs', category: 'Navigation' },
        { title: 'School Settings', path: '/settings', category: 'Navigation' },
        { title: 'Design System & Tokens', path: '/design', category: 'Navigation' },
      ],
    });
  }

  const pattern = `%${q}%`;
  const db = drizzle(c.env.DB);

  // Search students
  const foundStudents = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .where(
      and(
        eq(students.schoolId, schoolId),
        or(
          like(students.firstName, pattern),
          like(students.lastName, pattern),
          like(students.admissionNo, pattern),
          like(students.rollNo, pattern)
        )!
      )
    )
    .limit(6);

  // Search staff
  const foundStaff = await db
    .select({
      id: staff.id,
      empCode: staff.empCode,
      firstName: staff.firstName,
      lastName: staff.lastName,
      designation: staff.designation,
      department: staff.department,
    })
    .from(staff)
    .where(
      and(
        eq(staff.schoolId, schoolId),
        or(
          like(staff.firstName, pattern),
          like(staff.lastName, pattern),
          like(staff.empCode, pattern),
          like(staff.designation, pattern)
        )!
      )
    )
    .limit(6);

  // Search guardians
  const foundGuardians = await db
    .select({
      id: guardians.id,
      name: guardians.name,
      relation: guardians.relation,
      phone: guardians.phone,
    })
    .from(guardians)
    .where(
      and(
        eq(guardians.schoolId, schoolId),
        or(like(guardians.name, pattern), like(guardians.phone, pattern))!
      )
    )
    .limit(6);

  // Filter navigation
  const navOptions = [
    { title: 'Student Directory', path: '/students', category: 'Navigation' },
    { title: 'Admissions Pipeline', path: '/admissions', category: 'Navigation' },
    { title: 'Staff Master', path: '/staff', category: 'Navigation' },
    { title: 'Academic Structure', path: '/academics', category: 'Navigation' },
    { title: 'Promotion & Transfers', path: '/promotions', category: 'Navigation' },
    { title: 'Audit Trail', path: '/audit-logs', category: 'Navigation' },
    { title: 'School Settings', path: '/settings', category: 'Navigation' },
    { title: 'Design System', path: '/design', category: 'Navigation' },
  ].filter((n) => n.title.toLowerCase().includes(q.toLowerCase()));

  return c.json({
    students: foundStudents.map((s) => ({
      id: s.id,
      title: `${s.firstName} ${s.lastName}`,
      subtitle: `${s.className ?? ''} ${s.sectionName ?? ''} | Adm: ${s.admissionNo}`,
      path: `/students/${s.id}`,
    })),
    staff: foundStaff.map((s) => ({
      id: s.id,
      title: `${s.firstName} ${s.lastName}`,
      subtitle: `${s.designation} (${s.department}) | Code: ${s.empCode}`,
      path: `/staff/${s.id}`,
    })),
    guardians: foundGuardians.map((g) => ({
      id: g.id,
      title: g.name,
      subtitle: `${g.relation} | Phone: ${g.phone}`,
      path: `/guardians/${g.id}`,
    })),
    navigation: navOptions,
  });
});