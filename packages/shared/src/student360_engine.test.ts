import { describe, it, expect } from 'vitest';
import {
  evaluateEarlyWarnings,
  calculateStudentGrowth,
  processTimelineEvents,
  type EarlyWarningRule,
  type TimelineEvent,
} from './student360_engine';

describe('Student 360 & Early Warning Rules Engine', () => {
  const sampleRules: EarlyWarningRule[] = [
    {
      id: 'r_att',
      ruleName: 'Low Attendance Alert',
      ruleType: 'attendance_below',
      threshold: 75.0,
      severity: 'high',
      isActive: true,
    },
    {
      id: 'r_drop',
      ruleName: 'Marks Significant Drop',
      ruleType: 'marks_drop',
      threshold: 15.0,
      severity: 'critical',
      isActive: true,
    },
    {
      id: 'r_late',
      ruleName: 'Habitual Tardy',
      ruleType: 'repeated_late',
      threshold: 3,
      severity: 'medium',
      isActive: true,
    },
    {
      id: 'r_dues',
      ruleName: 'Fee Overdue Alert',
      ruleType: 'unpaid_dues',
      threshold: 30,
      severity: 'medium',
      isActive: true,
    },
    {
      id: 'r_hw',
      ruleName: 'Missing Homework Streak',
      ruleType: 'homework_streak',
      threshold: 3,
      severity: 'high',
      isActive: true,
    },
  ];

  it('triggers attendance_below when attendance falls below 75%', () => {
    const evals = evaluateEarlyWarnings(sampleRules, {
      attendanceRate: 71.2,
      currentPercentage: 78.5,
      consecutiveLateCount: 1,
      unpaidDuesDays: 10,
      homeworkMissingStreak: 0,
    });

    const attEval = evals.find((e) => e.ruleId === 'r_att');
    expect(attEval).toBeDefined();
    expect(attEval?.triggered).toBe(true);
    expect(attEval?.currentValue).toBe(71.2);
    expect(attEval?.severity).toBe('high');
    expect(attEval?.triggerReason).toContain('Attendance rate of 71.2% is below threshold of 75%');
  });

  it('triggers marks_drop when percentage drops by >= threshold between exams', () => {
    const evals = evaluateEarlyWarnings(sampleRules, {
      attendanceRate: 85.0,
      currentPercentage: 62.0,
      previousPercentage: 80.0, // Drop is 18.0 >= 15.0
      consecutiveLateCount: 0,
      unpaidDuesDays: 0,
      homeworkMissingStreak: 0,
    });

    const dropEval = evals.find((e) => e.ruleId === 'r_drop');
    expect(dropEval?.triggered).toBe(true);
    expect(dropEval?.triggerReason).toContain('dropped by 18.0%');
  });

  it('does not trigger marks_drop when student improved', () => {
    const evals = evaluateEarlyWarnings(sampleRules, {
      attendanceRate: 90.0,
      currentPercentage: 88.0,
      previousPercentage: 82.0, // Improved!
      consecutiveLateCount: 0,
      unpaidDuesDays: 0,
      homeworkMissingStreak: 0,
    });

    const dropEval = evals.find((e) => e.ruleId === 'r_drop');
    expect(dropEval?.triggered).toBe(false);
  });

  it('triggers repeated_late and homework_streak accurately', () => {
    const evals = evaluateEarlyWarnings(sampleRules, {
      attendanceRate: 80.0,
      currentPercentage: 75.0,
      consecutiveLateCount: 4, // >= 3
      unpaidDuesDays: 15,
      homeworkMissingStreak: 3, // >= 3
    });

    const lateEval = evals.find((e) => e.ruleId === 'r_late');
    const hwEval = evals.find((e) => e.ruleId === 'r_hw');
    expect(lateEval?.triggered).toBe(true);
    expect(hwEval?.triggered).toBe(true);
  });

  it('calculates growth trend and ratings properly', () => {
    const growth = calculateStudentGrowth(85.4, 79.1, 92.0, 15);
    expect(growth.trendDirection).toBe('up');
    expect(growth.percentageChange).toBe(6.3);
    expect(growth.academicRating).toBe('Commendable');
  });

  it('filters out restricted counselling events for non-counsellor/principal roles', () => {
    const events: TimelineEvent[] = [
      {
        id: 'ev_1',
        category: 'attendance',
        title: 'Present',
        timestamp: '2026-11-10T08:00:00Z',
      },
      {
        id: 'ev_2',
        category: 'counselling',
        title: 'Restricted Counselling Session',
        timestamp: '2026-11-11T10:00:00Z',
        isRestricted: true,
      },
    ];

    // As a teacher or parent
    const teacherView = processTimelineEvents(events, 'all', 'teacher');
    expect(teacherView.length).toBe(1);
    expect(teacherView[0]!.category).toBe('attendance');

    // As a counsellor or principal
    const counsellorView = processTimelineEvents(events, 'all', 'counsellor');
    expect(counsellorView.length).toBe(2);
  });
});
