/**
 * @edugex/shared - LMS Engine
 * Course progression, prerequisites, and milestone badge evaluation.
 */

export interface CoursePrerequisiteCheck {
  isUnlocked: boolean;
  missingItemIds: string[];
}

export function evaluateCoursePrerequisites(
  completedItemIds: string[],
  requiredItemIds?: string[] | null
): CoursePrerequisiteCheck {
  if (!requiredItemIds || requiredItemIds.length === 0) {
    return { isUnlocked: true, missingItemIds: [] };
  }
  const completedSet = new Set(completedItemIds);
  const missing = requiredItemIds.filter((id) => !completedSet.has(id));
  return {
    isUnlocked: missing.length === 0,
    missingItemIds: missing,
  };
}

export function calculateCourseProgress(
  totalItems: number,
  completedItemsCount: number
): { progressPercent: number; isCompleted: boolean } {
  if (totalItems <= 0) {
    return { progressPercent: 100, isCompleted: true };
  }
  const raw = (completedItemsCount / totalItems) * 100;
  const clamped = Math.min(100, Math.max(0, Math.round(raw * 10) / 10));
  return {
    progressPercent: clamped,
    isCompleted: clamped >= 100,
  };
}

export interface StudentMilestoneStats {
  coursesCompleted: number;
  quizzesPassed: number;
  averageScorePercent: number;
  loginStreakDays: number;
}

export interface BadgeCriterion {
  badgeId: string;
  name: string;
  minCoursesCompleted?: number;
  minQuizzesPassed?: number;
  minAverageScore?: number;
  minStreakDays?: number;
}

export function evaluateMilestoneBadges(
  stats: StudentMilestoneStats,
  availableBadges: BadgeCriterion[],
  existingBadgeIds: string[]
): string[] {
  const earnedSet = new Set(existingBadgeIds);
  const newlyAwarded: string[] = [];

  for (const b of availableBadges) {
    if (earnedSet.has(b.badgeId)) continue;

    const meetsCourses = b.minCoursesCompleted === undefined || stats.coursesCompleted >= b.minCoursesCompleted;
    const meetsQuizzes = b.minQuizzesPassed === undefined || stats.quizzesPassed >= b.minQuizzesPassed;
    const meetsScore = b.minAverageScore === undefined || stats.averageScorePercent >= b.minAverageScore;
    const meetsStreak = b.minStreakDays === undefined || stats.loginStreakDays >= b.minStreakDays;

    if (meetsCourses && meetsQuizzes && meetsScore && meetsStreak) {
      newlyAwarded.push(b.badgeId);
    }
  }

  return newlyAwarded;
}
