/**
 * @edugex/shared - Exam Grading & Analytics Engine
 * Precise evaluation for multi-modal question types, proctoring integrity, item analysis, and gradebook mapping.
 */

export type QuestionGradingType =
  | 'mcq_single'
  | 'mcq_multi'
  | 'true_false'
  | 'fill_in'
  | 'numerical'
  | 'short_answer'
  | 'long_answer';

export interface QuestionGradingRule {
  questionId: string;
  type: QuestionGradingType;
  maxMarks: number;
  negativeMarks?: number; // e.g. 0.25 or 1.0
  correctAnswer: string; // JSON or raw string
  acceptedAliases?: string[]; // For fill-in-the-blank synonyms
  caseSensitive?: boolean;
  numericalToleranceDelta?: number; // e.g. ±0.05
  numericalTolerancePercent?: number; // e.g. ±1%
}

export interface QuestionGradingResult {
  questionId: string;
  marksAwarded: number;
  maxMarks: number;
  isCorrect: boolean;
  isPartial: boolean;
  feedback?: string;
}

export function gradeSingleQuestion(
  rule: QuestionGradingRule,
  studentAnswer: string | string[] | number | null | undefined
): QuestionGradingResult {
  if (studentAnswer === null || studentAnswer === undefined || studentAnswer === '') {
    return {
      questionId: rule.questionId,
      marksAwarded: 0,
      maxMarks: rule.maxMarks,
      isCorrect: false,
      isPartial: false,
      feedback: 'Unattempted',
    };
  }

  // 1. Single Choice MCQ / True False
  if (rule.type === 'mcq_single' || rule.type === 'true_false') {
    const studentChoice = String(studentAnswer).trim().toLowerCase();
    const correctChoice = rule.correctAnswer.trim().toLowerCase();
    const isCorrect = studentChoice === correctChoice;

    if (isCorrect) {
      return {
        questionId: rule.questionId,
        marksAwarded: rule.maxMarks,
        maxMarks: rule.maxMarks,
        isCorrect: true,
        isPartial: false,
      };
    } else {
      const penalty = rule.negativeMarks && rule.negativeMarks > 0 ? -rule.negativeMarks : 0;
      return {
        questionId: rule.questionId,
        marksAwarded: penalty,
        maxMarks: rule.maxMarks,
        isCorrect: false,
        isPartial: false,
        feedback: 'Incorrect option chosen',
      };
    }
  }

  // 2. Multi-Select MCQ with partial credit & penalty for wrong choices
  if (rule.type === 'mcq_multi') {
    let studentPicks: string[] = [];
    if (Array.isArray(studentAnswer)) {
      studentPicks = studentAnswer.map((s) => String(s).trim().toLowerCase());
    } else if (typeof studentAnswer === 'string') {
      try {
        const parsed = JSON.parse(studentAnswer);
        if (Array.isArray(parsed)) {
          studentPicks = parsed.map((s) => String(s).trim().toLowerCase());
        } else {
          studentPicks = [studentAnswer.trim().toLowerCase()];
        }
      } catch {
        studentPicks = studentAnswer.split(',').map((s) => s.trim().toLowerCase());
      }
    }

    let correctPicks: string[] = [];
    try {
      const parsed = JSON.parse(rule.correctAnswer);
      if (Array.isArray(parsed)) {
        correctPicks = parsed.map((s) => String(s).trim().toLowerCase());
      } else {
        correctPicks = [rule.correctAnswer.trim().toLowerCase()];
      }
    } catch {
      correctPicks = rule.correctAnswer.split(',').map((s) => s.trim().toLowerCase());
    }

    if (correctPicks.length === 0) {
      return {
        questionId: rule.questionId,
        marksAwarded: 0,
        maxMarks: rule.maxMarks,
        isCorrect: false,
        isPartial: false,
      };
    }

    const correctSet = new Set(correctPicks);
    const marksPerCorrect = rule.maxMarks / correctPicks.length;
    let awarded = 0;
    let wrongPicksCount = 0;

    for (const p of studentPicks) {
      if (correctSet.has(p)) {
        awarded += marksPerCorrect;
      } else {
        wrongPicksCount++;
      }
    }

    // Penalty for wrong selections
    const penaltyUnit = rule.negativeMarks ? rule.negativeMarks : marksPerCorrect * 0.5;
    awarded -= wrongPicksCount * penaltyUnit;
    awarded = Math.max(0, Math.round(awarded * 100) / 100);

    const isFullyCorrect = awarded === rule.maxMarks && studentPicks.length === correctPicks.length;
    const isPartial = awarded > 0 && !isFullyCorrect;

    return {
      questionId: rule.questionId,
      marksAwarded: awarded,
      maxMarks: rule.maxMarks,
      isCorrect: isFullyCorrect,
      isPartial,
    };
  }

  // 3. Fill in the blank (with aliases/synonyms & optional case sensitivity)
  if (rule.type === 'fill_in') {
    const rawStudent = String(studentAnswer).trim();
    const normalize = (s: string) => (rule.caseSensitive ? s.trim() : s.trim().toLowerCase());

    const studentVal = normalize(rawStudent);
    const primaryCorrect = normalize(rule.correctAnswer);
    const aliases = (rule.acceptedAliases || []).map(normalize);

    const isMatch = studentVal === primaryCorrect || aliases.includes(studentVal);

    if (isMatch) {
      return {
        questionId: rule.questionId,
        marksAwarded: rule.maxMarks,
        maxMarks: rule.maxMarks,
        isCorrect: true,
        isPartial: false,
      };
    } else {
      const penalty = rule.negativeMarks && rule.negativeMarks > 0 ? -rule.negativeMarks : 0;
      return {
        questionId: rule.questionId,
        marksAwarded: penalty,
        maxMarks: rule.maxMarks,
        isCorrect: false,
        isPartial: false,
      };
    }
  }

  // 4. Numerical question (with absolute delta or relative percent tolerance)
  if (rule.type === 'numerical') {
    const studentNum = parseFloat(String(studentAnswer).trim());
    const targetNum = parseFloat(rule.correctAnswer.trim());

    if (isNaN(studentNum) || isNaN(targetNum)) {
      return {
        questionId: rule.questionId,
        marksAwarded: 0,
        maxMarks: rule.maxMarks,
        isCorrect: false,
        isPartial: false,
        feedback: 'Invalid number format',
      };
    }

    let isWithinTolerance = false;
    if (rule.numericalToleranceDelta !== undefined) {
      isWithinTolerance = Math.abs(studentNum - targetNum) <= rule.numericalToleranceDelta + 1e-9;
    } else if (rule.numericalTolerancePercent !== undefined) {
      const allowedDelta = Math.abs(targetNum * (rule.numericalTolerancePercent / 100));
      isWithinTolerance = Math.abs(studentNum - targetNum) <= allowedDelta + 1e-9;
    } else {
      isWithinTolerance = Math.abs(studentNum - targetNum) < 1e-5;
    }

    if (isWithinTolerance) {
      return {
        questionId: rule.questionId,
        marksAwarded: rule.maxMarks,
        maxMarks: rule.maxMarks,
        isCorrect: true,
        isPartial: false,
      };
    } else {
      const penalty = rule.negativeMarks && rule.negativeMarks > 0 ? -rule.negativeMarks : 0;
      return {
        questionId: rule.questionId,
        marksAwarded: penalty,
        maxMarks: rule.maxMarks,
        isCorrect: false,
        isPartial: false,
      };
    }
  }

  // Subjective types default to 0 marks for manual evaluation
  return {
    questionId: rule.questionId,
    marksAwarded: 0,
    maxMarks: rule.maxMarks,
    isCorrect: false,
    isPartial: false,
    feedback: 'Pending manual evaluation',
  };
}

export interface ProctoringIntegrityMetrics {
  tabSwitchCount: number;
  windowBlurCount: number;
  fullscreenExitCount: number;
  speedAnomalyCount: number;
}

export function calculateIntegrityScore(metrics: ProctoringIntegrityMetrics): {
  integrityScore: number;
  flagSeverity: 'clean' | 'low' | 'medium' | 'high';
  flags: string[];
} {
  let score = 100;
  const flags: string[] = [];

  if (metrics.tabSwitchCount > 0) {
    const penalty = Math.min(30, metrics.tabSwitchCount * 10);
    score -= penalty;
    flags.push(`${metrics.tabSwitchCount} tab switch events detected (-${penalty})`);
  }

  if (metrics.windowBlurCount > 0) {
    const penalty = Math.min(20, metrics.windowBlurCount * 5);
    score -= penalty;
    flags.push(`${metrics.windowBlurCount} window blur events detected (-${penalty})`);
  }

  if (metrics.fullscreenExitCount > 0) {
    const penalty = Math.min(25, metrics.fullscreenExitCount * 12.5);
    score -= penalty;
    flags.push(`${metrics.fullscreenExitCount} fullscreen exits (-${penalty})`);
  }

  if (metrics.speedAnomalyCount > 0) {
    score -= 15;
    flags.push('Unusually rapid submission velocity anomaly (-15)');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let flagSeverity: 'clean' | 'low' | 'medium' | 'high' = 'clean';
  if (score < 50) flagSeverity = 'high';
  else if (score < 75) flagSeverity = 'medium';
  else if (score < 90) flagSeverity = 'low';

  return {
    integrityScore: score,
    flagSeverity,
    flags,
  };
}

export interface ItemAnalysisStats {
  questionId: string;
  totalAttempts: number;
  correctAttempts: number;
  difficultyIndex: number; // p-value (0.0 to 1.0)
  discriminationIndex: number; // d-value (-1.0 to +1.0)
  evaluationQuality: 'excellent' | 'good' | 'marginal' | 'poor';
}

export function calculateItemAnalysis(
  questionId: string,
  topGroupCorrect: number,
  topGroupTotal: number,
  bottomGroupCorrect: number,
  bottomGroupTotal: number
): ItemAnalysisStats {
  const totalAttempts = topGroupTotal + bottomGroupTotal;
  const totalCorrect = topGroupCorrect + bottomGroupCorrect;

  const difficultyIndex = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) / 100 : 0;
  const pTop = topGroupTotal > 0 ? topGroupCorrect / topGroupTotal : 0;
  const pBottom = bottomGroupTotal > 0 ? bottomGroupCorrect / bottomGroupTotal : 0;
  const discriminationIndex = Math.round((pTop - pBottom) * 100) / 100;

  let evaluationQuality: 'excellent' | 'good' | 'marginal' | 'poor' = 'good';
  if (discriminationIndex >= 0.4) evaluationQuality = 'excellent';
  else if (discriminationIndex >= 0.3) evaluationQuality = 'good';
  else if (discriminationIndex >= 0.2) evaluationQuality = 'marginal';
  else evaluationQuality = 'poor';

  return {
    questionId,
    totalAttempts,
    correctAttempts: totalCorrect,
    difficultyIndex,
    discriminationIndex,
    evaluationQuality,
  };
}

export function mapCbtScoreToGradebook(
  cbtScoreObtained: number,
  cbtTotalMarks: number,
  componentMaxMarks: number,
  weightagePercent: number = 100
): { scaledMarks: number; percentage: number } {
  if (cbtTotalMarks <= 0) return { scaledMarks: 0, percentage: 0 };

  const rawPercent = (cbtScoreObtained / cbtTotalMarks) * 100;
  const weightedFraction = (rawPercent / 100) * (weightagePercent / 100);
  const scaledMarks = Math.round(weightedFraction * componentMaxMarks * 100) / 100;

  return {
    scaledMarks: Math.min(componentMaxMarks, Math.max(0, scaledMarks)),
    percentage: Math.round(rawPercent * 10) / 10,
  };
}
