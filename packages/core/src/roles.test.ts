import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, can, mergeGrants } from './permissions';
import { ROLE_DEFS, ROLE_KEYS, permissionsForRoles, roleGrants } from './roles';

describe('role catalogue', () => {
  it('defines exactly the 20 roles from the plan', () => {
    expect(ROLE_KEYS).toHaveLength(20);
    expect(Object.keys(ROLE_DEFS).sort()).toEqual([...ROLE_KEYS].sort());
  });

  it('every grant resolves to a known permission', () => {
    for (const r of ROLE_KEYS)
      for (const g of roleGrants(r)) expect(ALL_PERMISSIONS).toContain(g.perm);
  });

  it('only super admin has platform scope', () => {
    for (const r of ROLE_KEYS) {
      const platform = roleGrants(r).filter((g) => g.scope === 'platform');
      if (r === 'super_admin') expect(platform.length).toBeGreaterThan(0);
      else expect(platform).toEqual([]);
    }
  });

  it('enforces key separations from the permission matrix', () => {
    const p = (r: Parameters<typeof permissionsForRoles>[0]) => permissionsForRoles(r);
    expect(can(p(['teacher']), 'fees.collect')).toBe(false);
    expect(can(p(['teacher']), 'attendance.mark', 'section')).toBe(true);
    expect(can(p(['teacher']), 'attendance.mark', 'school')).toBe(false);
    expect(can(p(['parent']), 'fees.pay', 'children')).toBe(true);
    expect(can(p(['parent']), 'students.view', 'school')).toBe(false);
    expect(can(p(['school_admin']), 'health.view')).toBe(false); // DPDP purpose limitation
    expect(can(p(['school_admin']), 'health.break_glass', 'school')).toBe(true);
    expect(can(p(['counselor']), 'health.counseling', 'school')).toBe(true);
    expect(can(p(['accountant']), 'fees.refund', 'school')).toBe(true);
    expect(can(p(['gate_staff']), 'students.view')).toBe(false);
    expect(can(p(['super_admin']), 'fees.collect')).toBe(false);
    expect(can(p(['exam_controller']), 'results.publish', 'school')).toBe(true);
    expect(can(p(['principal']), 'results.publish', 'school')).toBe(true);
    expect(can(p(['teacher']), 'results.publish')).toBe(false);
  });

  it('widest scope wins and denies remove', () => {
    const set = mergeGrants(
      [
        { perm: 'students.view', scope: 'section' },
        { perm: 'students.view', scope: 'school' },
        { perm: 'fees.view', scope: 'school' },
      ],
      ['fees.view'],
    );
    expect(set['students.view']).toBe('school');
    expect(set['fees.view']).toBeUndefined();
  });

  it('class teacher is a superset of teacher', () => {
    const t = permissionsForRoles(['teacher']);
    const ct = permissionsForRoles(['class_teacher']);
    for (const k of Object.keys(t)) expect(ct).toHaveProperty(k);
  });
});
