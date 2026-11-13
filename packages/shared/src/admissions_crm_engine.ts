/**
 * Phase 9: Admissions & CRM Mathematical and Rule Engines
 * NEP age eligibility, weighted merit-list ranking with quotas and tie-breaking,
 * automated waitlist promotion, and lead conversion probability scoring.
 */

export interface ClassAgeRule {
  gradeLevel: number; // 0 = Nursery, 1 = LKG, 2 = UKG, 3 = Class 1, etc.
  className: string;
  minAgeYears: number;
  maxAgeYears: number;
}

export const NEP_AGE_GUIDELINES: ClassAgeRule[] = [
  { gradeLevel: 0, className: 'Nursery', minAgeYears: 3, maxAgeYears: 4.5 },
  { gradeLevel: 1, className: 'LKG', minAgeYears: 4, maxAgeYears: 5.5 },
  { gradeLevel: 2, className: 'UKG', minAgeYears: 5, maxAgeYears: 6.5 },
  { gradeLevel: 3, className: 'Class 1', minAgeYears: 6, maxAgeYears: 7.5 },
  { gradeLevel: 4, className: 'Class 2', minAgeYears: 7, maxAgeYears: 8.5 },
  { gradeLevel: 5, className: 'Class 3', minAgeYears: 8, maxAgeYears: 9.5 },
  { gradeLevel: 6, className: 'Class 4', minAgeYears: 9, maxAgeYears: 10.5 },
  { gradeLevel: 7, className: 'Class 5', minAgeYears: 10, maxAgeYears: 11.5 },
  { gradeLevel: 8, className: 'Class 6', minAgeYears: 11, maxAgeYears: 12.5 },
  { gradeLevel: 9, className: 'Class 7', minAgeYears: 12, maxAgeYears: 13.5 },
  { gradeLevel: 10, className: 'Class 8', minAgeYears: 13, maxAgeYears: 14.5 },
  { gradeLevel: 11, className: 'Class 9', minAgeYears: 14, maxAgeYears: 15.5 },
  { gradeLevel: 12, className: 'Class 10', minAgeYears: 15, maxAgeYears: 16.5 },
  { gradeLevel: 13, className: 'Class 11', minAgeYears: 16, maxAgeYears: 17.5 },
  { gradeLevel: 14, className: 'Class 12', minAgeYears: 17, maxAgeYears: 18.5 },
];

export interface AgeEligibilityResult {
  eligible: boolean;
  ageYears: number;
  ageMonths: number;
  requiredMinYears: number;
  requiredMaxYears: number;
  message?: string;
}

/**
 * Validates candidate date of birth against grade-level age requirements as of cut-off date (default March 31).
 */
export function validateClassAgeEligibility(
  dobString: string,
  gradeLevel: number,
  asOfDateString: string = `${new Date().getFullYear()}-03-31`
): AgeEligibilityResult {
  const dob = new Date(dobString);
  const cutoff = new Date(asOfDateString);

  if (isNaN(dob.getTime())) {
    return {
      eligible: false,
      ageYears: 0,
      ageMonths: 0,
      requiredMinYears: 0,
      requiredMaxYears: 0,
      message: 'Invalid date of birth provided',
    };
  }

  const diffMs = cutoff.getTime() - dob.getTime();
  const totalMonths = diffMs / (1000 * 60 * 60 * 24 * 30.4375);
  const ageYears = Math.floor(totalMonths / 12);
  const ageMonths = Math.floor(totalMonths % 12);
  const decimalAge = totalMonths / 12;

  const rule = NEP_AGE_GUIDELINES.find((r) => r.gradeLevel === gradeLevel) || {
    gradeLevel,
    className: `Grade ${gradeLevel}`,
    minAgeYears: 3 + gradeLevel,
    maxAgeYears: 4.5 + gradeLevel,
  };

  const eligible = decimalAge >= rule.minAgeYears && decimalAge <= rule.maxAgeYears;

  let message: string | undefined;
  if (!eligible) {
    if (decimalAge < rule.minAgeYears) {
      message = `Candidate is underage for ${rule.className}. Minimum age required is ${rule.minAgeYears} years as of ${asOfDateString}.`;
    } else {
      message = `Candidate is overage for ${rule.className}. Maximum age allowed is ${rule.maxAgeYears} years as of ${asOfDateString}.`;
    }
  }

  return {
    eligible,
    ageYears,
    ageMonths,
    requiredMinYears: rule.minAgeYears,
    requiredMaxYears: rule.maxAgeYears,
    message,
  };
}

export interface MeritCriteria {
  testScoreWeight: number; // e.g. 0.50
  interviewScoreWeight: number; // e.g. 0.30
  siblingPoints: number; // e.g. 10
  staffWardPoints: number; // e.g. 10
  distanceMaxPoints: number; // e.g. 10
  rteQuotaPercent: number; // e.g. 25.0
  availableSeats: number;
  minimumCutoffScore?: number; // e.g. 40
}

export interface ApplicantEvaluation {
  id: string;
  applicationNumber: string;
  applicantName: string;
  dob: string;
  category: 'general' | 'obc' | 'sc' | 'st' | 'rte_ews';
  writtenScore: number; // 0 to 100
  interviewScore: number; // 0 to 100
  distanceKm: number;
  hasSibling: boolean;
  isStaffWard: boolean;
  registeredAt: string;
}

export interface MeritListRankedEntry {
  rank: number;
  applicantId: string;
  applicationNumber: string;
  applicantName: string;
  category: 'general' | 'obc' | 'sc' | 'st' | 'rte_ews';
  compositeScore: number;
  scoreBreakdown: {
    written: number;
    interview: number;
    sibling: number;
    staffWard: number;
    distance: number;
  };
  seatType: 'rte_ews_quota' | 'open_merit' | 'waitlist' | 'rejected';
  waitlistPosition?: number;
  status: 'selected' | 'waitlisted' | 'rejected';
}

/**
 * Calculates candidate composite admission score based on academic and proximity criteria.
 */
export function calculateAdmissionScore(
  applicant: ApplicantEvaluation,
  criteria: MeritCriteria
): {
  totalScore: number;
  breakdown: { written: number; interview: number; sibling: number; staffWard: number; distance: number };
} {
  const writtenComponent = (applicant.writtenScore || 0) * criteria.testScoreWeight;
  const interviewComponent = (applicant.interviewScore || 0) * criteria.interviewScoreWeight;
  const siblingComponent = applicant.hasSibling ? criteria.siblingPoints : 0;
  const staffWardComponent = applicant.isStaffWard ? criteria.staffWardPoints : 0;

  // Proximity scoring: Full points within 3km, linear decay up to 15km, 0 points beyond 15km
  let distanceComponent = 0;
  if (applicant.distanceKm <= 3) {
    distanceComponent = criteria.distanceMaxPoints;
  } else if (applicant.distanceKm <= 15) {
    const fraction = (15 - applicant.distanceKm) / 12;
    distanceComponent = Math.round(fraction * criteria.distanceMaxPoints * 10) / 10;
  }

  const rawTotal =
    writtenComponent + interviewComponent + siblingComponent + staffWardComponent + distanceComponent;
  const totalScore = Math.round(rawTotal * 100) / 100;

  return {
    totalScore,
    breakdown: {
      written: Math.round(writtenComponent * 100) / 100,
      interview: Math.round(interviewComponent * 100) / 100,
      sibling: siblingComponent,
      staffWard: staffWardComponent,
      distance: distanceComponent,
    },
  };
}

/**
 * Generates official merit list allocating RTE 25% seats first, then Open Merit seats,
 * handling strict tie-breaking (Composite Score > Written Score > Interview Score > Older DOB).
 */
export function generateMeritList(
  applicants: ApplicantEvaluation[],
  criteria: MeritCriteria
): {
  selected: MeritListRankedEntry[];
  waitlisted: MeritListRankedEntry[];
  rejected: MeritListRankedEntry[];
  summary: { totalSeats: number; rteSeats: number; openSeats: number; totalApplicants: number };
} {
  const scored = applicants.map((app) => {
    const { totalScore, breakdown } = calculateAdmissionScore(app, criteria);
    return {
      applicant: app,
      compositeScore: totalScore,
      breakdown,
    };
  });

  // Sort comparator with deterministic tie-breaking:
  // 1. Composite Score (desc)
  // 2. Written Score (desc)
  // 3. Interview Score (desc)
  // 4. Older DOB (earlier date asc)
  // 5. Registration timestamp (earlier date asc)
  const comparator = (a: typeof scored[0], b: typeof scored[0]) => {
    if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
    if (b.applicant.writtenScore !== a.applicant.writtenScore) return b.applicant.writtenScore - a.applicant.writtenScore;
    if (b.applicant.interviewScore !== a.applicant.interviewScore) return b.applicant.interviewScore - a.applicant.interviewScore;
    const dobDiff = new Date(a.applicant.dob).getTime() - new Date(b.applicant.dob).getTime();
    if (dobDiff !== 0) return dobDiff;
    return new Date(a.applicant.registeredAt).getTime() - new Date(b.applicant.registeredAt).getTime();
  };

  scored.sort(comparator);

  const totalSeats = criteria.availableSeats;
  const rteSeatsTarget = Math.round((criteria.rteQuotaPercent / 100) * totalSeats);
  const openSeatsTarget = totalSeats - rteSeatsTarget;
  const cutoff = criteria.minimumCutoffScore ?? 35;

  const selected: MeritListRankedEntry[] = [];
  const waitlisted: MeritListRankedEntry[] = [];
  const rejected: MeritListRankedEntry[] = [];

  const assignedApplicantIds = new Set<string>();

  // 1. Allocate RTE/EWS quota applicants first
  const rtePool = scored.filter((s) => s.applicant.category === 'rte_ews');
  let rteAllocated = 0;
  for (const entry of rtePool) {
    if (rteAllocated < rteSeatsTarget && entry.compositeScore >= cutoff) {
      selected.push({
        rank: selected.length + 1,
        applicantId: entry.applicant.id,
        applicationNumber: entry.applicant.applicationNumber,
        applicantName: entry.applicant.applicantName,
        category: entry.applicant.category,
        compositeScore: entry.compositeScore,
        scoreBreakdown: entry.breakdown,
        seatType: 'rte_ews_quota',
        status: 'selected',
      });
      assignedApplicantIds.add(entry.applicant.id);
      rteAllocated++;
    }
  }

  // 2. Allocate Open Merit seats for remaining top applicants
  let openAllocated = 0;
  for (const entry of scored) {
    if (assignedApplicantIds.has(entry.applicant.id)) continue;

    if (entry.compositeScore < cutoff) {
      rejected.push({
        rank: 0,
        applicantId: entry.applicant.id,
        applicationNumber: entry.applicant.applicationNumber,
        applicantName: entry.applicant.applicantName,
        category: entry.applicant.category,
        compositeScore: entry.compositeScore,
        scoreBreakdown: entry.breakdown,
        seatType: 'rejected',
        status: 'rejected',
      });
      continue;
    }

    if (openAllocated < openSeatsTarget) {
      selected.push({
        rank: selected.length + 1,
        applicantId: entry.applicant.id,
        applicationNumber: entry.applicant.applicationNumber,
        applicantName: entry.applicant.applicantName,
        category: entry.applicant.category,
        compositeScore: entry.compositeScore,
        scoreBreakdown: entry.breakdown,
        seatType: 'open_merit',
        status: 'selected',
      });
      assignedApplicantIds.add(entry.applicant.id);
      openAllocated++;
    } else {
      // Goes to Waitlist
      waitlisted.push({
        rank: selected.length + waitlisted.length + 1,
        applicantId: entry.applicant.id,
        applicationNumber: entry.applicant.applicationNumber,
        applicantName: entry.applicant.applicantName,
        category: entry.applicant.category,
        compositeScore: entry.compositeScore,
        scoreBreakdown: entry.breakdown,
        seatType: 'waitlist',
        waitlistPosition: waitlisted.length + 1,
        status: 'waitlisted',
      });
      assignedApplicantIds.add(entry.applicant.id);
    }
  }

  return {
    selected,
    waitlisted,
    rejected,
    summary: {
      totalSeats,
      rteSeats: rteAllocated,
      openSeats: openAllocated,
      totalApplicants: applicants.length,
    },
  };
}

/**
 * Automatically promotes the next highest waitlisted applicant when an offer expires or seat frees up.
 */
export function promoteWaitlistApplicants(
  waitlisted: MeritListRankedEntry[],
  vacantSeats: number
): {
  promoted: MeritListRankedEntry[];
  remainingWaitlist: MeritListRankedEntry[];
} {
  const promoted = waitlisted.slice(0, vacantSeats).map((entry) => ({
    ...entry,
    seatType: 'open_merit' as const,
    status: 'selected' as const,
    waitlistPosition: undefined,
  }));

  const remainingWaitlist = waitlisted.slice(vacantSeats).map((entry, idx) => ({
    ...entry,
    waitlistPosition: idx + 1,
  }));

  return {
    promoted,
    remainingWaitlist,
  };
}

export interface LeadAttributes {
  source: 'website' | 'qr_poster' | 'walk_in' | 'whatsapp' | 'referral' | 'campaign';
  hasCampusTourBooked: boolean;
  activityCount: number;
  daysSinceLastContact: number;
  seekingClassGrade: number;
  isReferral: boolean;
}

/**
 * Evaluates lead conversion probability based on heuristic pipeline behaviors.
 * Yields probability between 0.05 and 0.95.
 */
export function calculateLeadConversionProbability(lead: LeadAttributes): {
  probability: number;
  tier: 'high' | 'medium' | 'low';
  factors: string[];
} {
  let score = 0.20;
  const factors: string[] = [];

  // Source weight
  if (lead.isReferral || lead.source === 'referral') {
    score += 0.35;
    factors.push('Personal referral recommendation (+35%)');
  } else if (lead.source === 'walk_in') {
    score += 0.25;
    factors.push('Direct campus walk-in (+25%)');
  } else if (lead.source === 'whatsapp') {
    score += 0.15;
    factors.push('High-intent direct messaging (+15%)');
  } else if (lead.source === 'website') {
    score += 0.10;
    factors.push('Web portal inbound inquiry (+10%)');
  }

  // Campus tour factor
  if (lead.hasCampusTourBooked) {
    score += 0.25;
    factors.push('Scheduled on-premise campus tour (+25%)');
  }

  // Activity frequency
  if (lead.activityCount >= 4) {
    score += 0.15;
    factors.push('Frequent engagement and discussions (+15%)');
  } else if (lead.activityCount >= 2) {
    score += 0.08;
    factors.push('Active inquiry follow-ups (+8%)');
  }

  // Recency penalty
  if (lead.daysSinceLastContact > 21) {
    score -= 0.25;
    factors.push('Stale contact, > 21 days inactivity (-25%)');
  } else if (lead.daysSinceLastContact > 10) {
    score -= 0.10;
    factors.push('Delayed response, > 10 days inactivity (-10%)');
  }

  // Normalize between 0.05 and 0.95
  const probability = Math.min(0.95, Math.max(0.05, Math.round(score * 100) / 100));

  let tier: 'high' | 'medium' | 'low' = 'low';
  if (probability >= 0.60) {
    tier = 'high';
  } else if (probability >= 0.35) {
    tier = 'medium';
  }

  return {
    probability,
    tier,
    factors,
  };
}

