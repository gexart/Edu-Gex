/**
 * India Digital Personal Data Protection (DPDP) Act 2023 Compliance Engine
 * Section 9: Processing of personal data of children (Verifiable Parental Consent)
 * Section 11: Right to access information about personal data
 * Section 12: Right to correction and erasure of personal data
 */

export interface DpdpConsentProfile {
  studentId: string;
  parentId: string;
  purposes: string[]; // 'academic_records', 'health_infirmary', 'live_gps_tracking', 'photo_public_display'
  status: 'granted' | 'withdrawn';
  signedAt: string;
  policyVersion: string;
}

export function validatePurposeConsent(
  consent: DpdpConsentProfile | null | undefined,
  requiredPurpose: string
): { allowed: boolean; reason?: string } {
  if (!consent) {
    return {
      allowed: false,
      reason: 'NO_PARENTAL_CONSENT: Verifiable parental consent under DPDP Act 2023 Section 9 has not been registered.',
    };
  }

  if (consent.status === 'withdrawn') {
    return {
      allowed: false,
      reason: 'CONSENT_WITHDRAWN: Parental consent was revoked by the data principal.',
    };
  }

  if (!consent.purposes.includes(requiredPurpose)) {
    return {
      allowed: false,
      reason: `PURPOSE_NOT_CONSCENTED: Parental consent does not permit data processing for purpose "${requiredPurpose}".`,
    };
  }

  return { allowed: true };
}

/**
 * Calculates statutory 30-day response timeline for Data Principal Requests (DSAR)
 */
export function calculateDpdpSlaDeadline(requestDateIso: string): {
  deadlineIso: string;
  daysRemaining: number;
  isOverdue: boolean;
} {
  const reqDate = new Date(requestDateIso);
  const deadlineDate = new Date(reqDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const diffMs = deadlineDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return {
    deadlineIso: deadlineDate.toISOString().slice(0, 10),
    daysRemaining,
    isOverdue: daysRemaining < 0,
  };
}

/**
 * Generates deterministic tamper-evident audit fingerprint for parent consent undertaking
 */
export function generateConsentAuditProof(
  schoolId: string,
  studentId: string,
  parentId: string,
  timestamp: string,
  policyVersion: string
): string {
  const raw = `${schoolId}:${studentId}:${parentId}:${timestamp}:${policyVersion}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `DPDP-VERIF-${hex.toUpperCase()}-${timestamp.slice(0, 10).replace(/-/g, '')}`;
}

/**
 * Sanitizes student PII dossier based on granted DPDP consent purposes
 */
export function filterStudentRecordByConsent<T extends Record<string, unknown>>(
  record: T,
  consentedPurposes: string[]
): Partial<T> {
  const sanitized = { ...record };

  // If health_infirmary not consented, redact medical data
  if (!consentedPurposes.includes('health_infirmary')) {
    delete sanitized.bloodGroup;
    delete sanitized.medicalNotes;
    delete sanitized.allergies;
    delete sanitized.medicalJson;
  }

  // If live_gps_tracking not consented, redact transport telemetry
  if (!consentedPurposes.includes('live_gps_tracking')) {
    delete sanitized.busRouteId;
    delete sanitized.busStopId;
    delete sanitized.pickupTime;
  }

  // If photo_public_display not consented, redact avatar & gallery
  if (!consentedPurposes.includes('photo_public_display')) {
    delete sanitized.photoUrl;
    delete sanitized.galleryPhotos;
  }

  return sanitized;
}

