export interface TimelineEvent {
  id: string;
  category: 'attendance' | 'exam' | 'homework' | 'conduct' | 'health' | 'fee' | 'transport' | 'achievement' | 'counselling';
  title: string;
  description?: string;
  timestamp: string;
  severity?: 'neutral' | 'info' | 'warning' | 'danger' | 'success';
  metadata?: Record<string, unknown>;
  isRestricted?: boolean;
}

export interface EarlyWarningRule {
  id: string;
  ruleName: string;
  ruleType: 'attendance_below' | 'marks_drop' | 'repeated_late' | 'unpaid_dues' | 'homework_streak';
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  isActive: boolean;
}

export interface EarlyWarningEvaluation {
  ruleId: string;
  ruleName: string;
  ruleType: string;
  triggered: boolean;
  currentValue: number;
  thresholdValue: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  triggerReason: string;
}

export interface StudentGrowthMetrics {
  currentPercentage: number;
  previousPercentage?: number;
  trendDirection: 'up' | 'down' | 'stable';
  percentageChange?: number;
  attendanceRate: number;
  totalConductPoints: number;
  academicRating: string;
}

/**
 * Evaluates student metrics against configured early warning rules.
 * Transparent, deterministic, rule-based (no black box).
 */
export function evaluateEarlyWarnings(
  rules: EarlyWarningRule[],
  studentMetrics: {
    attendanceRate: number; // e.g. 71.5 (%)
    currentPercentage: number; // e.g. 68.0 (%)
    previousPercentage?: number; // e.g. 84.0 (%)
    consecutiveLateCount: number; // e.g. 4
    unpaidDuesDays: number; // e.g. 45 (days overdue)
    homeworkMissingStreak: number; // e.g. 4 (consecutive missing homeworks)
  }
): EarlyWarningEvaluation[] {
  const evaluations: EarlyWarningEvaluation[] = [];

  for (const rule of rules) {
    if (!rule.isActive) continue;

    let triggered = false;
    let currentValue = 0;
    let reason = '';

    switch (rule.ruleType) {
      case 'attendance_below': {
        currentValue = studentMetrics.attendanceRate;
        if (currentValue < rule.threshold) {
          triggered = true;
          reason = `Attendance rate of ${currentValue.toFixed(1)}% is below threshold of ${rule.threshold}% (CBSE minimum policy)`;
        }
        break;
      }
      case 'marks_drop': {
        if (studentMetrics.previousPercentage !== undefined) {
          const drop = studentMetrics.previousPercentage - studentMetrics.currentPercentage;
          currentValue = Math.max(0, drop);
          if (drop >= rule.threshold) {
            triggered = true;
            reason = `Academic performance dropped by ${drop.toFixed(1)}% between exams (exceeds alert threshold of ${rule.threshold}%)`;
          }
        }
        break;
      }
      case 'repeated_late': {
        currentValue = studentMetrics.consecutiveLateCount;
        if (currentValue >= rule.threshold) {
          triggered = true;
          reason = `Student recorded ${currentValue} consecutive late arrivals (threshold: ${rule.threshold})`;
        }
        break;
      }
      case 'unpaid_dues': {
        currentValue = studentMetrics.unpaidDuesDays;
        if (currentValue >= rule.threshold) {
          triggered = true;
          reason = `Tuition dues overdue by ${currentValue} days (threshold: ${rule.threshold} days)`;
        }
        break;
      }
      case 'homework_streak': {
        currentValue = studentMetrics.homeworkMissingStreak;
        if (currentValue >= rule.threshold) {
          triggered = true;
          reason = `Student has missed ${currentValue} consecutive homework assignments (threshold: ${rule.threshold})`;
        }
        break;
      }
    }

    evaluations.push({
      ruleId: rule.id,
      ruleName: rule.ruleName,
      ruleType: rule.ruleType,
      triggered,
      currentValue,
      thresholdValue: rule.threshold,
      severity: rule.severity,
      triggerReason: reason,
    });
  }

  return evaluations;
}

/**
 * Calculates academic growth and trend indicators.
 */
export function calculateStudentGrowth(
  currentPercentage: number,
  previousPercentage?: number,
  attendanceRate = 100,
  conductPoints = 0
): StudentGrowthMetrics {
  let trendDirection: 'up' | 'down' | 'stable' = 'stable';
  let percentageChange: number | undefined;

  if (previousPercentage !== undefined) {
    percentageChange = Math.round((currentPercentage - previousPercentage) * 10) / 10;
    if (percentageChange > 1.0) {
      trendDirection = 'up';
    } else if (percentageChange < -1.0) {
      trendDirection = 'down';
    } else {
      trendDirection = 'stable';
    }
  }

  let academicRating = 'Average';
  if (currentPercentage >= 90) academicRating = 'Outstanding';
  else if (currentPercentage >= 80) academicRating = 'Commendable';
  else if (currentPercentage >= 65) academicRating = 'Proficient';
  else if (currentPercentage >= 50) academicRating = 'Developing';
  else if (currentPercentage < 33) academicRating = 'Critical Support Needed';

  return {
    currentPercentage,
    previousPercentage,
    trendDirection,
    percentageChange,
    attendanceRate,
    totalConductPoints: conductPoints,
    academicRating,
  };
}

/**
 * Sorts and filters unified longitudinal timeline events.
 */
export function processTimelineEvents(
  events: TimelineEvent[],
  categoryFilter?: string,
  userRole?: string
): TimelineEvent[] {
  return events
    .filter((e) => {
      // 1. Role-based privacy filters
      if (e.isRestricted && userRole !== 'principal' && userRole !== 'counsellor') {
        return false;
      }
      // 2. Category filter
      if (categoryFilter && categoryFilter !== 'all' && e.category !== categoryFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

