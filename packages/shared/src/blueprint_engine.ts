/**
 * Blueprint & Question Paper Generation Engine
 * Supports CBSE/ICSE difficulty weighting, Bloom's taxonomy, sets generation, and CBT evaluation.
 */

export interface QuestionBankItem {
  id: string;
  chapter: string;
  topic?: string | null;
  questionText: string;
  questionType: 'mcq' | 'short' | 'long' | 'fill_in' | 'true_false' | 'match' | 'case_based';
  optionsJson?: string | null; // e.g. '["Option A", "Option B", "Option C", "Option D"]'
  correctAnswer: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  bloomLevel: 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
  explanation?: string | null;
}

export interface BlueprintSection {
  sectionName: string; // 'Section A', 'Section B'
  sectionInstructions?: string;
  questionType: 'mcq' | 'short' | 'long' | 'fill_in' | 'true_false';
  questionCount: number;
  marksPerQuestion: number;
  chapterFilter?: string[];
  difficultyTarget?: {
    easy?: number; // count
    medium?: number;
    hard?: number;
  };
}

export interface PaperBlueprintStructure {
  totalMarks: number;
  durationMinutes: number;
  sections: BlueprintSection[];
}

export interface GeneratedPaperQuestion extends QuestionBankItem {
  questionNumber: number;
  sectionName: string;
  parsedOptions?: string[];
}

export interface GeneratedQuestionPaper {
  setCode: string; // 'Set A', 'Set B', 'Set C'
  totalMarks: number;
  durationMinutes: number;
  sections: {
    sectionName: string;
    sectionInstructions?: string;
    questions: GeneratedPaperQuestion[];
  }[];
}

/**
 * Validates blueprint sections total marks against declared total marks
 */
export function validateBlueprintStructure(blueprint: PaperBlueprintStructure): {
  isValid: boolean;
  calculatedMarks: number;
  expectedMarks: number;
  errors: string[];
} {
  const errors: string[] = [];
  let calculatedMarks = 0;

  for (const sec of blueprint.sections) {
    if (sec.questionCount <= 0) {
      errors.push(`Section "${sec.sectionName}" must have questionCount > 0.`);
    }
    if (sec.marksPerQuestion <= 0) {
      errors.push(`Section "${sec.sectionName}" must have marksPerQuestion > 0.`);
    }
    calculatedMarks += sec.questionCount * sec.marksPerQuestion;
  }

  if (calculatedMarks !== blueprint.totalMarks) {
    errors.push(
      `Blueprint total marks mismatch: sections sum to ${calculatedMarks}, but blueprint specifies ${blueprint.totalMarks}.`
    );
  }

  return {
    isValid: errors.length === 0,
    calculatedMarks,
    expectedMarks: blueprint.totalMarks,
    errors,
  };
}

/**
 * Selects questions from question bank matching blueprint criteria
 */
export function selectQuestionsForBlueprint(
  blueprint: PaperBlueprintStructure,
  availableQuestions: QuestionBankItem[]
): GeneratedPaperQuestion[] {
  const selected: GeneratedPaperQuestion[] = [];
  const usedIds = new Set<string>();
  let qNumber = 1;

  for (const sec of blueprint.sections) {
    // Filter matching questions for this section
    const candidates = availableQuestions.filter(
      (q) => !usedIds.has(q.id) && q.questionType === sec.questionType
    );

    // Pick required number of questions
    const picked: QuestionBankItem[] = [];

    // Check difficulty target if specified
    if (sec.difficultyTarget) {
      const { easy = 0, medium = 0, hard = 0 } = sec.difficultyTarget;
      const easyPool = candidates.filter((q) => q.difficulty === 'easy');
      const medPool = candidates.filter((q) => q.difficulty === 'medium');
      const hardPool = candidates.filter((q) => q.difficulty === 'hard');

      picked.push(...easyPool.slice(0, easy));
      picked.push(...medPool.slice(0, medium));
      picked.push(...hardPool.slice(0, hard));
    }

    // Fill remaining if needed
    for (const c of candidates) {
      if (picked.length >= sec.questionCount) break;
      if (!picked.some((p) => p.id === c.id)) {
        picked.push(c);
      }
    }

    for (const p of picked) {
      usedIds.add(p.id);
      let parsedOptions: string[] | undefined;
      if (p.optionsJson) {
        try {
          parsedOptions = JSON.parse(p.optionsJson) as string[];
        } catch {
          parsedOptions = undefined;
        }
      }

      selected.push({
        ...p,
        questionNumber: qNumber++,
        sectionName: sec.sectionName,
        marks: sec.marksPerQuestion,
        parsedOptions,
      });
    }
  }

  return selected;
}

/**
 * Deterministically shuffles questions to generate distinct sets (Set A, Set B, Set C)
 */
export function generateQuestionPaperSets(
  blueprint: PaperBlueprintStructure,
  baseSelectedQuestions: GeneratedPaperQuestion[],
  setCodes: string[] = ['Set A', 'Set B', 'Set C']
): GeneratedQuestionPaper[] {
  const papers: GeneratedQuestionPaper[] = [];

  for (let sIdx = 0; sIdx < setCodes.length; sIdx++) {
    const setCode = setCodes[sIdx] || `Set ${String.fromCharCode(65 + sIdx)}`;
    const sections: GeneratedQuestionPaper['sections'] = [];

    for (const sec of blueprint.sections) {
      const secQuestions = baseSelectedQuestions.filter((q) => q.sectionName === sec.sectionName);

      // Simple rotation / deterministic shuffle for Set B and C
      let orderedQuestions = [...secQuestions];
      if (sIdx > 0 && orderedQuestions.length > 1) {
        const offset = sIdx % orderedQuestions.length;
        orderedQuestions = [...orderedQuestions.slice(offset), ...orderedQuestions.slice(0, offset)];
      }

      // Re-number questions consecutively
      const renumbered = orderedQuestions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
      }));

      sections.push({
        sectionName: sec.sectionName,
        sectionInstructions: sec.sectionInstructions,
        questions: renumbered,
      });
    }

    papers.push({
      setCode,
      totalMarks: blueprint.totalMarks,
      durationMinutes: blueprint.durationMinutes,
      sections,
    });
  }

  return papers;
}

/**
 * Evaluates student answers for a CBT (Computer-Based Test)
 */
export interface CbtAnswerSubmission {
  questionId: string;
  studentAnswer: string;
}

export interface CbtEvaluationResult {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  scoreObtained: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  questionResults: {
    questionId: string;
    isCorrect: boolean;
    studentAnswer: string;
    correctAnswer: string;
    marksAwarded: number;
    maxMarks: number;
  }[];
}

export function evaluateCbtAnswers(
  questions: Array<{ id: string; correctAnswer: string; marks: number }>,
  submissions: CbtAnswerSubmission[],
  passMarks: number
): CbtEvaluationResult {
  let scoreObtained = 0;
  let totalMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;

  const subMap = new Map<string, string>();
  for (const s of submissions) {
    subMap.set(s.questionId, s.studentAnswer.trim().toLowerCase());
  }

  const questionResults = questions.map((q) => {
    totalMarks += q.marks;
    const ans = subMap.get(q.id) || '';
    const isCorrect = ans === q.correctAnswer.trim().toLowerCase();

    const marksAwarded = isCorrect ? q.marks : 0;
    scoreObtained += marksAwarded;

    if (isCorrect) {
      correctCount++;
    } else {
      incorrectCount++;
    }

    return {
      questionId: q.id,
      isCorrect,
      studentAnswer: subMap.get(q.id) || '',
      correctAnswer: q.correctAnswer,
      marksAwarded,
      maxMarks: q.marks,
    };
  });

  const percentage = totalMarks > 0 ? (scoreObtained / totalMarks) * 100 : 0;

  return {
    totalQuestions: questions.length,
    correctCount,
    incorrectCount,
    scoreObtained,
    totalMarks,
    percentage: Math.round(percentage * 10) / 10,
    passed: scoreObtained >= passMarks,
    questionResults,
  };
}

