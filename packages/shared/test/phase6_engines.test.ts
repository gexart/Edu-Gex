import { describe, it, expect } from 'vitest';
import {
  validatePurposeConsent,
  calculateDpdpSlaDeadline,
  generateConsentAuditProof,
  filterStudentRecordByConsent,
  evaluateWorkflowStep,
  evaluateAutomationTrigger,
  formatDltMessage,
  generatePublicCertificateQrPayload,
  mapSsoClaimsToRole,
} from '../src/index.ts';

describe('Phase 6: DPDP Act 2023 Consent & Compliance Engine', () => {
  it('validates active parental consent for specified purpose', () => {
    const consent = {
      studentId: 'st_001',
      parentId: 'pr_001',
      purposes: ['academic_records', 'health_infirmary'],
      status: 'granted' as const,
      signedAt: '2026-08-01',
      policyVersion: 'v1.0-2026',
    };

    expect(validatePurposeConsent(consent, 'academic_records').allowed).toBe(true);
    expect(validatePurposeConsent(consent, 'health_infirmary').allowed).toBe(true);
    expect(validatePurposeConsent(consent, 'live_gps_tracking').allowed).toBe(false);
  });

  it('rejects withdrawn consent or missing consent profile', () => {
    const withdrawnConsent = {
      studentId: 'st_002',
      parentId: 'pr_002',
      purposes: ['academic_records'],
      status: 'withdrawn' as const,
      signedAt: '2026-08-01',
      policyVersion: 'v1.0-2026',
    };

    expect(validatePurposeConsent(withdrawnConsent, 'academic_records').allowed).toBe(false);
    expect(validatePurposeConsent(null, 'academic_records').allowed).toBe(false);
  });

  it('calculates 30-day statutory SLA deadline for data principal requests', () => {
    const reqDate = new Date().toISOString();
    const sla = calculateDpdpSlaDeadline(reqDate);

    expect(sla.daysRemaining).toBeGreaterThanOrEqual(29);
    expect(sla.daysRemaining).toBeLessThanOrEqual(30);
    expect(sla.isOverdue).toBe(false);
  });

  it('generates deterministic consent audit proof string', () => {
    const proof1 = generateConsentAuditProof('sch_01', 'st_01', 'pr_01', '2026-08-15T10:00:00Z', 'v1.0-2026');
    const proof2 = generateConsentAuditProof('sch_01', 'st_01', 'pr_01', '2026-08-15T10:00:00Z', 'v1.0-2026');

    expect(proof1).toBe(proof2);
    expect(proof1).toContain('DPDP-VERIF-');
  });

  it('filters sensitive student PII when parental consent is not granted for specific purpose', () => {
    const rawStudent = {
      id: 'st_001',
      name: 'Aarav Sharma',
      bloodGroup: 'B+',
      allergies: ['Peanuts'],
      busRouteId: 'route_42',
      photoUrl: 'https://r2.edugex.com/photos/aarav.jpg',
    };

    const sanitized = filterStudentRecordByConsent(rawStudent, ['academic_records']);
    expect(sanitized.name).toBe('Aarav Sharma');
    expect(sanitized.bloodGroup).toBeUndefined();
    expect(sanitized.allergies).toBeUndefined();
    expect(sanitized.busRouteId).toBeUndefined();
    expect(sanitized.photoUrl).toBeUndefined();
  });
});

describe('Phase 6: Multi-Step Approval Workflows & Automation Engine', () => {
  const steps = [
    { stepNumber: 1, role: 'head_of_department', name: 'HOD Approval' },
    { stepNumber: 2, role: 'accounts_officer', name: 'Accounts Verification' },
    { stepNumber: 3, role: 'principal', name: 'Principal Final Authorization' },
  ];

  it('advances workflow through sequential steps until final approval', () => {
    const res1 = evaluateWorkflowStep(1, steps, 'approve', 150000); // Rs. 1,500
    expect(res1.nextStep).toBe(2);
    expect(res1.status).toBe('pending');
    expect(res1.assignedRole).toBe('accounts_officer');

    const res2 = evaluateWorkflowStep(2, steps, 'approve', 150000);
    expect(res2.nextStep).toBe(3);
    expect(res2.assignedRole).toBe('principal');

    const res3 = evaluateWorkflowStep(3, steps, 'approve', 150000);
    expect(res3.nextStep).toBeNull();
    expect(res3.status).toBe('approved');
  });

  it('escalates high-value purchase requisition directly to Principal', () => {
    const highValueRes = evaluateWorkflowStep(1, steps, 'approve', 7500000, 5000000); // Rs. 75,000 > Rs. 50,000
    expect(highValueRes.status).toBe('escalated');
    expect(highValueRes.assignedRole).toBe('principal');
    expect(highValueRes.nextStep).toBe(3);
  });

  it('immediately halts workflow upon rejection', () => {
    const rejectRes = evaluateWorkflowStep(2, steps, 'reject');
    expect(rejectRes.status).toBe('rejected');
    expect(rejectRes.nextStep).toBeNull();
  });

  it('triggers automation rules based on student absence and fee delinquency thresholds', () => {
    const absenceTrigger = evaluateAutomationTrigger('student_absent_3_days', { consecutiveAbsentDays: 4 });
    expect(absenceTrigger.shouldFire).toBe(true);
    expect(absenceTrigger.actionPayload?.alertType).toBe('CRITICAL_ABSENCE');

    const feeTrigger = evaluateAutomationTrigger('fee_overdue_15_days', { feeOverdueDays: 18 });
    expect(feeTrigger.shouldFire).toBe(true);
    expect(feeTrigger.actionPayload?.channel).toBe('whatsapp');

    const noTrigger = evaluateAutomationTrigger('student_absent_3_days', { consecutiveAbsentDays: 1 });
    expect(noTrigger.shouldFire).toBe(false);
  });
});

describe('Phase 6: Integrations, DLT SMS & DigiLocker Engine', () => {
  it('formats Indian DLT SMS templates with variable substitutions and checks missing keys', () => {
    const dltTemplate = 'Dear {#parent_name#}, your ward {#student_name#} has arrived safely at school on {#time#}. - Edugex';
    const result = formatDltMessage(dltTemplate, {
      parent_name: 'Dr. Verma',
      student_name: 'Aarav',
      time: '07:45 AM',
    });

    expect(result.formattedMessage).toBe('Dear Dr. Verma, your ward Aarav has arrived safely at school on 07:45 AM. - Edugex');
    expect(result.missingVariables.length).toBe(0);

    const missingResult = formatDltMessage(dltTemplate, { parent_name: 'Dr. Verma' });
    expect(missingResult.missingVariables).toEqual(['student_name', 'time']);
  });

  it('generates DigiLocker verification QR payload with tamper-proof hash', () => {
    const payload = generatePublicCertificateQrPayload(
      'cert_tc_2026_001',
      'The Heritage Academy',
      'Transfer Certificate',
      'Aarav Sharma',
      '2026-05-31'
    );

    expect(payload.certificateId).toBe('cert_tc_2026_001');
    expect(payload.verificationUrl).toContain('/verify/cert_tc_2026_001?h=');
    expect(payload.tamperProofHash).toMatch(/^DL-SHA256-[0-9A-F]{8}$/);
  });

  it('maps SSO claims to ERP institutional roles', () => {
    const roleMapping = {
      'domain:heritage.edu.in': 'teacher',
      'group:edugex_principals': 'principal',
      'email:cfo@heritage.edu.in': 'accounts_officer',
    };

    expect(mapSsoClaimsToRole({ email: 'cfo@heritage.edu.in' }, roleMapping)).toBe('accounts_officer');
    expect(mapSsoClaimsToRole({ email: 'dr.sharma@heritage.edu.in', groups: ['edugex_principals'] }, roleMapping)).toBe('principal');
    expect(mapSsoClaimsToRole({ email: 'teacher@heritage.edu.in', hd: 'heritage.edu.in' }, roleMapping)).toBe('teacher');
  });
});

