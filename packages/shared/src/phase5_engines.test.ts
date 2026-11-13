import { describe, it, expect } from 'vitest';
import {
  validateBlueprintStructure,
  selectQuestionsForBlueprint,
  generateQuestionPaperSets,
  evaluateCbtAnswers,
  type PaperBlueprintStructure,
  type QuestionBankItem,
} from './blueprint_engine.ts';
import {
  matchBankTransactions,
  type BankTransactionRow,
  type ExpectedLedgerEntry,
} from './bank_reconciliation_engine.ts';
import {
  calculateStatutoryDeductions,
  generateTallyXmlVouchers,
} from './tax_engine.ts';
import { getSchoolTypePreset } from './school_presets_engine.ts';

describe('Phase 5 Blueprint & CBT Engine', () => {
  const dummyBlueprint: PaperBlueprintStructure = {
    totalMarks: 40,
    durationMinutes: 90,
    sections: [
      {
        sectionName: 'Section A - Objective',
        questionType: 'mcq',
        questionCount: 10,
        marksPerQuestion: 1,
      },
      {
        sectionName: 'Section B - Short Answer',
        questionType: 'short',
        questionCount: 5,
        marksPerQuestion: 2,
      },
      {
        sectionName: 'Section C - Long Answer',
        questionType: 'long',
        questionCount: 4,
        marksPerQuestion: 5,
      },
    ],
  };

  it('validates correct blueprint structure', () => {
    const val = validateBlueprintStructure(dummyBlueprint);
    expect(val.isValid).toBe(true);
    expect(val.calculatedMarks).toBe(40);
  });

  it('detects total marks mismatch', () => {
    const invalidBlueprint = { ...dummyBlueprint, totalMarks: 50 };
    const val = validateBlueprintStructure(invalidBlueprint);
    expect(val.isValid).toBe(false);
    expect(val.errors.length).toBeGreaterThan(0);
  });

  it('selects questions matching blueprint and generates sets', () => {
    const questionsPool: QuestionBankItem[] = [];
    for (let i = 1; i <= 15; i++) {
      questionsPool.push({
        id: `q_mcq_${i}`,
        chapter: 'Optics',
        questionText: `What is refraction property ${i}?`,
        questionType: 'mcq',
        optionsJson: '["A", "B", "C", "D"]',
        correctAnswer: 'A',
        marks: 1,
        difficulty: 'medium',
        bloomLevel: 'remember',
      });
    }
    for (let i = 1; i <= 8; i++) {
      questionsPool.push({
        id: `q_short_${i}`,
        chapter: 'Optics',
        questionText: `Explain total internal reflection ${i}.`,
        questionType: 'short',
        correctAnswer: 'Condition met',
        marks: 2,
        difficulty: 'medium',
        bloomLevel: 'understand',
      });
    }
    for (let i = 1; i <= 6; i++) {
      questionsPool.push({
        id: `q_long_${i}`,
        chapter: 'Thermodynamics',
        questionText: `Derive Carnot engine efficiency ${i}.`,
        questionType: 'long',
        correctAnswer: 'eta = 1 - T2/T1',
        marks: 5,
        difficulty: 'hard',
        bloomLevel: 'analyze',
      });
    }

    const selected = selectQuestionsForBlueprint(dummyBlueprint, questionsPool);
    expect(selected.length).toBe(19);

    const sets = generateQuestionPaperSets(dummyBlueprint, selected, ['Set A', 'Set B']);
    expect(sets.length).toBe(2);
    expect(sets[0]!.setCode).toBe('Set A');
    expect(sets[1]!.setCode).toBe('Set B');
  });

  it('evaluates CBT test answers accurately', () => {
    const questions = [
      { id: 'q1', correctAnswer: 'A', marks: 1 },
      { id: 'q2', correctAnswer: 'C', marks: 1 },
      { id: 'q3', correctAnswer: 'True', marks: 2 },
    ];
    const submissions = [
      { questionId: 'q1', studentAnswer: 'A' },
      { questionId: 'q2', studentAnswer: 'B' }, // wrong
      { questionId: 'q3', studentAnswer: 'true' }, // case-insensitive correct
    ];

    const result = evaluateCbtAnswers(questions, submissions, 2);
    expect(result.totalQuestions).toBe(3);
    expect(result.correctCount).toBe(2);
    expect(result.scoreObtained).toBe(3); // 1 + 0 + 2
    expect(result.totalMarks).toBe(4);
    expect(result.percentage).toBe(75);
    expect(result.passed).toBe(true);
  });
});

describe('Phase 5 Bank Reconciliation Engine', () => {
  it('matches exact amount and UTR reference with 1.0 confidence', () => {
    const txs: BankTransactionRow[] = [
      {
        id: 'tx_1',
        transactionDate: '2026-11-10',
        narration: 'NEFT UTR AXIS00192837 HERITAGE FEE',
        referenceUtr: 'AXIS00192837',
        debitPaise: 0,
        creditPaise: 4500000,
      },
    ];

    const expected: ExpectedLedgerEntry[] = [
      {
        id: 'rec_1',
        type: 'fee_receipt',
        date: '2026-11-10',
        amountPaise: 4500000,
        reference: 'AXIS00192837',
        entityName: 'Rahul Sharma',
      },
    ];

    const matches = matchBankTransactions(txs, expected);
    expect(matches.length).toBe(1);
    expect(matches[0]!.status).toBe('matched_exact');
    expect(matches[0]!.confidence).toBe(1.0);
    expect(matches[0]!.matchedEntryId).toBe('rec_1');
  });

  it('marks unmatched transactions when amount does not exist in ledger', () => {
    const txs: BankTransactionRow[] = [
      {
        id: 'tx_2',
        transactionDate: '2026-11-12',
        narration: 'UNKNOWN CASH DEPOSIT',
        debitPaise: 0,
        creditPaise: 9999900,
      },
    ];
    const matches = matchBankTransactions(txs, []);
    expect(matches.length).toBe(1);
    expect(matches[0]!.status).toBe('unmatched');
  });
});

describe('Phase 5 Tax & Statutory Deductions Engine', () => {
  it('calculates PF capped at ₹15,000 basic ceiling', () => {
    // Basic ₹25,000 (exceeds ₹15,000 statutory limit) -> PF 12% of 15,000 = ₹1,800
    const deductions = calculateStatutoryDeductions(2500000, 4500000);
    expect(deductions.pfEmployeePaise).toBe(180000); // 1,800.00
    expect(deductions.pfEmployerPaise).toBe(180000);
  });

  it('calculates ESI when gross <= ₹21,000', () => {
    // Gross ₹18,000 -> ESI employee 0.75% = ₹135, employer 3.25% = ₹585
    const deductions = calculateStatutoryDeductions(1000000, 1800000);
    expect(deductions.esiEmployeePaise).toBe(13500);
    expect(deductions.esiEmployerPaise).toBe(58500);
  });

  it('generates valid Tally XML structure', () => {
    const xml = generateTallyXmlVouchers('The Heritage Academy', [
      {
        voucherNumber: 'REC-2026-001',
        date: '2026-11-10',
        voucherType: 'Receipt',
        narration: 'Term 1 Tuition Fee Received',
        debitLedger: 'HDFC Bank Operational A/c',
        creditLedger: 'Student Tuition Fee Income',
        amountPaise: 2500000,
      },
    ]);
    expect(xml).toContain('<TALLYREQUEST>Import Data</TALLYREQUEST>');
    expect(xml).toContain('<SVCURRENTCOMPANY>The Heritage Academy</SVCURRENTCOMPANY>');
    expect(xml).toContain('<VOUCHERNUMBER>REC-2026-001</VOUCHERNUMBER>');
    expect(xml).toContain('25000.00');
  });
});

describe('Phase 5 School Presets Engine', () => {
  it('returns appropriate presets and modules for school types', () => {
    const k12 = getSchoolTypePreset('k12');
    expect(k12.features.hasCbtTests).toBe(true);
    expect(k12.terminology.classLabel).toBe('Class');

    const playschool = getSchoolTypePreset('playschool');
    expect(playschool.terminology.studentLabel).toBe('Child');
    expect(playschool.features.hasCbtTests).toBe(false);

    const coaching = getSchoolTypePreset('coaching');
    expect(coaching.terminology.studentLabel).toBe('Aspirant');
    expect(coaching.terminology.classLabel).toBe('Batch');

    const residential = getSchoolTypePreset('residential');
    expect(residential.features.hasHostel).toBe(true);
    expect(residential.terminology.studentLabel).toBe('Boarder');
  });
});

