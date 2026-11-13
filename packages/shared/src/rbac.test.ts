import { describe, it, expect } from 'vitest';
import { hasPermission } from './rbac.ts';

describe('RBAC Permission Matrix', () => {
  it('allows super_admin full access to all resources and actions', () => {
    expect(hasPermission('super_admin', 'schools', 'read')).toBe(true);
    expect(hasPermission('super_admin', 'students', 'delete')).toBe(true);
    expect(hasPermission('super_admin', 'audit_logs', 'export')).toBe(true);
    expect(hasPermission('super_admin', 'users', 'impersonate')).toBe(true);
  });

  it('allows principal administrative permissions', () => {
    expect(hasPermission('principal', 'students', 'read')).toBe(true);
    expect(hasPermission('principal', 'students', 'create')).toBe(true);
    expect(hasPermission('principal', 'staff', 'delete')).toBe(true);
    expect(hasPermission('principal', 'audit_logs', 'read')).toBe(true);
    // Principal should NOT be able to impersonate by default
    expect(hasPermission('principal', 'users', 'impersonate')).toBe(false);
  });

  it('restricts teacher to academic view and reading their students', () => {
    expect(hasPermission('teacher', 'students', 'read')).toBe(true);
    expect(hasPermission('teacher', 'academic_structure', 'read')).toBe(true);
    expect(hasPermission('teacher', 'students', 'delete')).toBe(false);
    expect(hasPermission('teacher', 'audit_logs', 'read')).toBe(false);
    expect(hasPermission('teacher', 'settings', 'update')).toBe(false);
  });

  it('allows class_teacher to update student details', () => {
    expect(hasPermission('class_teacher', 'students', 'read')).toBe(true);
    expect(hasPermission('class_teacher', 'students', 'update')).toBe(true);
    expect(hasPermission('class_teacher', 'students', 'delete')).toBe(false);
  });

  it('restricts parents and students to reading only', () => {
    expect(hasPermission('parent', 'students', 'read')).toBe(true);
    expect(hasPermission('parent', 'students', 'update')).toBe(false);
    expect(hasPermission('parent', 'staff', 'read')).toBe(false);
    expect(hasPermission('student', 'certificates', 'read')).toBe(true);
    expect(hasPermission('student', 'certificates', 'create')).toBe(false);
  });

  it('respects custom role permission overrides', () => {
    const customPermissions = ['students:read', 'students:update', 'certificates:create'];
    expect(hasPermission('exam_coordinator', 'students', 'read', customPermissions)).toBe(true);
    expect(hasPermission('exam_coordinator', 'certificates', 'create', customPermissions)).toBe(true);
    expect(hasPermission('exam_coordinator', 'students', 'delete', customPermissions)).toBe(false);
  });
});

