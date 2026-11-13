import { describe, it, expect } from 'vitest';
import {
  validateClassAgeEligibility,
  calculateAdmissionScore,
  generateMeritList,
  promoteWaitlistApplicants,
  calculateLeadConversionProbability,
  type ApplicantEvaluation,
  type MeritCriteria,
  type LeadAttributes,
} from './admissions_crm_engine.ts';

describe('Phase 9 Admissions & CRM Engines', () => {
  describe('validateClassAgeEligibility', () => {
    it('approves candidate of eligible age for Class 1 under NEP guidelines', () => {
      // March 31, 2026 cutoff: born Jan 15, 2020 is ~6.2 years old
      const result = validateClassAgeEligibility('2020-01-15', 3, '2026-03-31');
      expect(result.eligible).toBe(true);
      expect(result.ageYears).toBe(6);
      expect(result.requiredMinYears).toBe(6);
    });

    it('rejects candidate who is underage with informative explanation', () => {
      // March 31, 2026 cutoff: born Oct 10, 2024 is ~1.4 years old for Nursery (min 3)
      const result = validateClassAgeEligibility('2024-10-10', 0, '2026-03-31');
      expect(result.eligible).toBe(false);
      expect(result.message).toContain('underage');
      expect(result.requiredMinYears).toBe(3);
    });

    it('rejects candidate who is overage with informative explanation', () => {
      // March 31, 2026 cutoff: born Jan 1, 2015 is ~11.2 years old for Class 1 (max 7.5)
      const result = validateClassAgeEligibility('2015-01-01', 3, '2026-03-31');
      expect(result.eligible).toBe(false);
      expect(result.message).toContain('overage');
      expect(result.requiredMaxYears).toBe(7.5);
    });
  });

  describe('calculateAdmissionScore', () => {
    const criteria: MeritCriteria = {
      testScoreWeight: 0.5,
      interviewScoreWeight: 0.3,
      siblingPoints: 10,
      staffWardPoints: 10,
      distanceMaxPoints: 10,
      rteQuotaPercent: 25,
      availableSeats: 40,
    };

    it('computes composite score with test, interview, distance and sibling bonus', () => {
      const applicant: ApplicantEvaluation = {
        id: 'app_01',
        applicationNumber: 'APP-2026-0001',
        applicantName: 'Aarav Sharma',
        dob: '2015-05-12',
        category: 'general',
        writtenScore: 80, // 80 * 0.5 = 40
        interviewScore: 90, // 90 * 0.3 = 27
        distanceKm: 2.5, // <= 3km -> 10
        hasSibling: true, // +10
        isStaffWard: false,
        registeredAt: '2026-01-10T10:00:00Z',
      };

      const { totalScore, breakdown } = calculateAdmissionScore(applicant, criteria);
      expect(totalScore).toBe(87);
      expect(breakdown.written).toBe(40);
      expect(breakdown.interview).toBe(27);
      expect(breakdown.distance).toBe(10);
      expect(breakdown.sibling).toBe(10);
      expect(breakdown.staffWard).toBe(0);
    });

    it('scales distance points linearly between 3km and 15km', () => {
      const applicant: ApplicantEvaluation = {
        id: 'app_02',
        applicationNumber: 'APP-2026-0002',
        applicantName: 'Diya Patel',
        dob: '2015-06-20',
        category: 'general',
        writtenScore: 50,
        interviewScore: 50,
        distanceKm: 9.0, // halfway between 3 and 15 -> (15-9)/12 = 6/12 = 0.5 * 10 = 5
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-11T10:00:00Z',
      };

      const { breakdown } = calculateAdmissionScore(applicant, criteria);
      expect(breakdown.distance).toBe(5);
    });
  });

  describe('generateMeritList & Tie-breaking', () => {
    const criteria: MeritCriteria = {
      testScoreWeight: 0.5,
      interviewScoreWeight: 0.3,
      siblingPoints: 10,
      staffWardPoints: 10,
      distanceMaxPoints: 10,
      rteQuotaPercent: 25,
      availableSeats: 4, // 25% RTE = 1 seat, 3 Open seats
      minimumCutoffScore: 40,
    };

    const applicants: ApplicantEvaluation[] = [
      {
        id: 'app_rte_1',
        applicationNumber: 'APP-001',
        applicantName: 'Rohan RTE',
        dob: '2015-08-01',
        category: 'rte_ews',
        writtenScore: 60,
        interviewScore: 60,
        distanceKm: 2,
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-01T10:00:00Z',
      },
      {
        id: 'app_top_1',
        applicationNumber: 'APP-002',
        applicantName: 'Ananya Top',
        dob: '2015-02-15',
        category: 'general',
        writtenScore: 90,
        interviewScore: 90,
        distanceKm: 1,
        hasSibling: true,
        isStaffWard: true,
        registeredAt: '2026-01-02T10:00:00Z',
      },
      {
        id: 'app_top_2',
        applicationNumber: 'APP-003',
        applicantName: 'Kabir High',
        dob: '2015-04-10',
        category: 'obc',
        writtenScore: 85,
        interviewScore: 80,
        distanceKm: 2,
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-03T10:00:00Z',
      },
      {
        id: 'app_tie_a',
        applicationNumber: 'APP-004',
        applicantName: 'Sameer Older',
        dob: '2015-01-10', // Older candidate
        category: 'general',
        writtenScore: 70,
        interviewScore: 70,
        distanceKm: 1,
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-04T10:00:00Z',
      },
      {
        id: 'app_tie_b',
        applicationNumber: 'APP-005',
        applicantName: 'Tanvi Younger',
        dob: '2015-11-20', // Younger candidate
        category: 'general',
        writtenScore: 70,
        interviewScore: 70,
        distanceKm: 1,
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-05T10:00:00Z',
      },
      {
        id: 'app_low',
        applicationNumber: 'APP-006',
        applicantName: 'Vikram Low',
        dob: '2015-09-09',
        category: 'general',
        writtenScore: 20,
        interviewScore: 20,
        distanceKm: 10,
        hasSibling: false,
        isStaffWard: false,
        registeredAt: '2026-01-06T10:00:00Z',
      },
    ];

    it('allocates RTE quota first, then open merit, and waitlists remaining eligible candidates', () => {
      const result = generateMeritList(applicants, criteria);

      expect(result.summary.rteSeats).toBe(1);
      expect(result.summary.openSeats).toBe(3);
      expect(result.selected.length).toBe(4);

      // RTE seat assigned
      const rteSelected = result.selected.find((s) => s.seatType === 'rte_ews_quota');
      expect(rteSelected?.applicantName).toBe('Rohan RTE');

      // Tie breaking between Sameer Older and Tanvi Younger (Both have same score: 70*0.5 + 70*0.3 + 10 = 66)
      // Sameer is older so Sameer gets selected, Tanvi gets waitlisted
      const sameer = result.selected.find((s) => s.applicantName === 'Sameer Older');
      expect(sameer).toBeDefined();

      const tanvi = result.waitlisted.find((w) => w.applicantName === 'Tanvi Younger');
      expect(tanvi).toBeDefined();
      expect(tanvi?.waitlistPosition).toBe(1);

      // Low score below cutoff goes to rejected
      const low = result.rejected.find((r) => r.applicantName === 'Vikram Low');
      expect(low).toBeDefined();
    });

    it('promotes waitlisted applicant when seat is freed up', () => {
      const result = generateMeritList(applicants, criteria);
      expect(result.waitlisted.length).toBeGreaterThan(0);

      const promotion = promoteWaitlistApplicants(result.waitlisted, 1);
      expect(promotion.promoted.length).toBe(1);
      expect(promotion.promoted[0]!.applicantName).toBe('Tanvi Younger');
      expect(promotion.promoted[0]!.status).toBe('selected');
      expect(promotion.remainingWaitlist.length).toBe(result.waitlisted.length - 1);
    });
  });

  describe('calculateLeadConversionProbability', () => {
    it('scores high probability for referred walk-in leads with campus tour', () => {
      const lead: LeadAttributes = {
        source: 'referral',
        hasCampusTourBooked: true,
        activityCount: 4,
        daysSinceLastContact: 2,
        seekingClassGrade: 5,
        isReferral: true,
      };

      const result = calculateLeadConversionProbability(lead);
      expect(result.tier).toBe('high');
      expect(result.probability).toBeGreaterThan(0.7);
      expect(result.factors.length).toBeGreaterThan(2);
    });

    it('penalizes stale leads without recent activity', () => {
      const lead: LeadAttributes = {
        source: 'website',
        hasCampusTourBooked: false,
        activityCount: 1,
        daysSinceLastContact: 25,
        seekingClassGrade: 2,
        isReferral: false,
      };

      const result = calculateLeadConversionProbability(lead);
      expect(result.tier).toBe('low');
      expect(result.probability).toBeLessThan(0.35);
      expect(result.factors.some((f) => f.includes('Stale contact'))).toBe(true);
    });
  });
});
