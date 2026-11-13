import { describe, it, expect } from 'vitest';
import {
  calculateCourseProgress,
  evaluateCoursePrerequisites,
  evaluateMilestoneBadges,
  type StudentMilestoneStats,
  type BadgeCriterion,
} from './lms_engine.ts';
import {
  gradeSingleQuestion,
  calculateIntegrityScore,
  calculateItemAnalysis,
  mapCbtScoreToGradebook,
  type QuestionGradingRule,
} from './exam_grading_engine.ts';

describe('Phase 7 LMS Engine', () => {
  it('calculates course progression accurately', () => {
    const res1 = calculateCourseProgress(10, 4);
    expect(res1.progressPercent).toBe(40);
    expect(res1.isCompleted).toBe(false);

    const res2 = calculateCourseProgress(8, 8);
    expect(res2.progressPercent).toBe(100);
    expect(res2.isCompleted).toBe(true);

    const resEmpty = calculateCourseProgress(0, 0);
    expect(resEmpty.progressPercent).toBe(100);
    expect(resEmpty.isCompleted).toBe(true);
  });

  it('evaluates prerequisites correctly', () => {
    const completed = ['mod_1', 'mod_2'];
    const check1 = evaluateCoursePrerequisites(completed, ['mod_1']);
    expect(check1.isUnlocked).toBe(true);
    expect(check1.missingItemIds).toHaveLength(0);

    const check2 = evaluateCoursePrerequisites(completed, ['mod_1', 'mod_3', 'mod_4']);
    expect(check2.isUnlocked).toBe(false);
    expect(check2.missingItemIds).toEqual(['mod_3', 'mod_4']);

    const checkNull = evaluateCoursePrerequisites(completed, null);
    expect(checkNull.isUnlocked).toBe(true);
  });

  it('evaluates milestone badges based on student metrics', () => {
    const stats: StudentMilestoneStats = {
      coursesCompleted: 3,
      quizzesPassed: 10,
      averageScorePercent: 88.5,
      loginStreakDays: 14,
    };

    const criteria: BadgeCriterion[] = [
      { badgeId: 'badge_starter', name: 'Fast Learner', minCoursesCompleted: 1 },
      { badgeId: 'badge_scholar', name: 'Distinction Scholar', minAverageScore: 85, minQuizzesPassed: 8 },
      { badgeId: 'badge_streak_30', name: 'Consistency Master', minStreakDays: 30 },
    ];

    const awarded = evaluateMilestoneBadges(stats, criteria, []);
    expect(awarded).toContain('badge_starter');
    expect(awarded).toContain('badge_scholar');
    expect(awarded).not.toContain('badge_streak_30');

    // If already earned, does not re-award
    const secondPass = evaluateMilestoneBadges(stats, criteria, ['badge_starter']);
    expect(secondPass).toEqual(['badge_scholar']);
  });
});

describe('Phase 7 Exam Grading & Analytics Engine', () => {
  it('grades single-choice MCQ with negative penalty for incorrect answer', () => {
    const rule: QuestionGradingRule = {
      questionId: 'q_mcq_1',
      type: 'mcq_single',
      maxMarks: 4,
      negativeMarks: 1,
      correctAnswer: 'B',
    };

    const correctRes = gradeSingleQuestion(rule, 'B');
    expect(correctRes.isCorrect).toBe(true);
    expect(correctRes.marksAwarded).toBe(4);

    const wrongRes = gradeSingleQuestion(rule, 'A');
    expect(wrongRes.isCorrect).toBe(false);
    expect(wrongRes.marksAwarded).toBe(-1);

    const unattempted = gradeSingleQuestion(rule, '');
    expect(unattempted.marksAwarded).toBe(0);
  });

  it('grades multi-select MCQ with partial credit and negative marking', () => {
    const rule: QuestionGradingRule = {
      questionId: 'q_multi_1',
      type: 'mcq_multi',
      maxMarks: 4,
      correctAnswer: JSON.stringify(['A', 'C']),
    };

    // Both correct picked -> full 4 marks
    const fullRes = gradeSingleQuestion(rule, ['A', 'C']);
    expect(fullRes.isCorrect).toBe(true);
    expect(fullRes.marksAwarded).toBe(4);

    // Only one correct picked -> partial credit (2 marks)
    const partialRes = gradeSingleQuestion(rule, ['A']);
    expect(partialRes.isCorrect).toBe(false);
    expect(partialRes.isPartial).toBe(true);
    expect(partialRes.marksAwarded).toBe(2);

    // One correct picked + one wrong picked -> penalty applied
    const mixedRes = gradeSingleQuestion(rule, ['A', 'D']);
    expect(mixedRes.marksAwarded).toBe(1); // 2 - 1 = 1
  });

  it('grades fill-in-the-blank with synonyms and case insensitivity', () => {
    const rule: QuestionGradingRule = {
      questionId: 'q_fib_1',
      type: 'fill_in',
      maxMarks: 2,
      correctAnswer: 'photosynthesis',
      acceptedAliases: ['chlorophyll synthesis', 'phototrophy'],
      caseSensitive: false,
    };

    expect(gradeSingleQuestion(rule, 'Photosynthesis').isCorrect).toBe(true);
    expect(gradeSingleQuestion(rule, 'chlorophyll synthesis').isCorrect).toBe(true);
    expect(gradeSingleQuestion(rule, 'respiration').isCorrect).toBe(false);
  });

  it('grades numerical questions within tolerance delta and percent', () => {
    const ruleDelta: QuestionGradingRule = {
      questionId: 'q_num_1',
      type: 'numerical',
      maxMarks: 3,
      correctAnswer: '9.8',
      numericalToleranceDelta: 0.05,
    };

    expect(gradeSingleQuestion(ruleDelta, '9.82').isCorrect).toBe(true);
    expect(gradeSingleQuestion(ruleDelta, '9.76').isCorrect).toBe(true);
    expect(gradeSingleQuestion(ruleDelta, '9.90').isCorrect).toBe(false);

    const rulePercent: QuestionGradingRule = {
      questionId: 'q_num_2',
      type: 'numerical',
      maxMarks: 3,
      correctAnswer: '100',
      numericalTolerancePercent: 2, // 98 to 102
    };

    expect(gradeSingleQuestion(rulePercent, '101.5').isCorrect).toBe(true);
    expect(gradeSingleQuestion(rulePercent, '103.5').isCorrect).toBe(false);
  });

  it('calculates proctoring integrity score and flags', () => {
    const cleanMetrics = {
      tabSwitchCount: 0,
      windowBlurCount: 0,
      fullscreenExitCount: 0,
      speedAnomalyCount: 0,
    };
    const cleanScore = calculateIntegrityScore(cleanMetrics);
    expect(cleanScore.integrityScore).toBe(100);
    expect(cleanScore.flagSeverity).toBe('clean');

    const flagMetrics = {
      tabSwitchCount: 3,
      windowBlurCount: 2,
      fullscreenExitCount: 1,
      speedAnomalyCount: 1,
    };
    const flagScore = calculateIntegrityScore(flagMetrics);
    expect(flagScore.integrityScore).toBeLessThan(50);
    expect(flagScore.flagSeverity).toBe('high');
    expect(flagScore.flags.length).toBeGreaterThanOrEqual(3);
  });

  it('computes item analysis difficulty and discrimination indices', () => {
    // 20 students in top group (16 correct), 20 students in bottom group (4 correct)
    const stats = calculateItemAnalysis('q_ana_1', 16, 20, 4, 20);
    expect(stats.difficultyIndex).toBe(0.5); // 20 / 40
    expect(stats.discriminationIndex).toBe(0.6); // 0.8 - 0.2
    expect(stats.evaluationQuality).toBe('excellent');
  });

  it('scales CBT percentage into ERP gradebook assessment component marks', () => {
    // Student scored 75/100 in CBT test, mapping to Term Exam Component of 20 marks with 100% weightage
    const mapped = mapCbtScoreToGradebook(75, 100, 20, 100);
    expect(mapped.percentage).toBe(75);
    expect(mapped.scaledMarks).toBe(15);

    // With 50% weightage
    const mappedHalf = mapCbtScoreToGradebook(80, 100, 30, 50);
    expect(mappedHalf.scaledMarks).toBe(12);
  });
});
