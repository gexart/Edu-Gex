import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
} from 'lucide-react';
import { Button, Badge, Spinner, Modal } from '@edugex/ui';
import { api } from '../lib/api';

interface ExamQuestionItem {
  id: string;
  sequenceOrder: number;
  marks: number;
  chapter: string;
  questionText: string;
  questionType: string;
  options: string[];
  difficulty: string;
}

interface ExamSessionData {
  test: {
    id: string;
    title: string;
    durationMinutes: number;
    totalMarks: number;
    timeRemainingSeconds: number;
  };
  attempt: {
    id: string;
    status: string;
    startedAt: string;
    tabSwitchCount: number;
    savedAnswers: Record<string, string | string[]>;
  };
  questions: ExamQuestionItem[];
}

export function OnlineExamArena() {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [markedForReview, setMarkedForReview] = useState<Set<number>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState<number>(3600);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [tabSwitches, setTabSwitches] = useState(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitReceipt, setSubmitReceipt] = useState<{
    attemptId: string;
    submittedAt: string;
    scoreObtained: number;
    totalMarks: number;
    percentage: number;
    integrityScore: number;
  } | null>(null);

  // Fetch Session data
  const { data: sessionData, isLoading } = useQuery({
    queryKey: ['cbt', 'session', 'cbt_demo_101'],
    queryFn: async () => api.get<ExamSessionData>('/api/cbt-advanced/tests/cbt_demo_101/session?studentId=stu_0001'),
  });

  // Sync initial state once session loads
  useEffect(() => {
    if (sessionData) {
      setTimeRemaining(sessionData.test.timeRemainingSeconds);
      setTabSwitches(sessionData.attempt.tabSwitchCount);
      if (sessionData.attempt.savedAnswers) {
        const rawAnswers: Record<string, string> = {};
        for (const [k, v] of Object.entries(sessionData.attempt.savedAnswers)) {
          rawAnswers[k] = Array.isArray(v) ? v.join(', ') : String(v);
        }
        setAnswers(rawAnswers);
      }
    }
  }, [sessionData]);

  // Server-authoritative timer countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Autosave Mutation
  const autosaveMutation = useMutation({
    mutationFn: async (updatedAnswers: Record<string, string>) => {
      setSaveStatus('saving');
      return api.post(`/api/cbt-advanced/attempts/${sessionData?.attempt.id || 'att_01'}/autosave`, {
        answers: updatedAnswers,
      });
    },
    onSuccess: () => {
      setSaveStatus('saved');
    },
    onError: () => {
      setSaveStatus('offline');
    },
  });

  // Proctor Incident Mutation
  const proctorMutation = useMutation({
    mutationFn: async (eventType: string) => {
      return api.post(`/api/cbt-advanced/attempts/${sessionData?.attempt.id || 'att_01'}/proctor`, {
        cbtTestId: sessionData?.test.id || 'cbt_demo_101',
        studentId: 'stu_0001',
        eventType,
      });
    },
  });

  // Tab switch listener
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !submitReceipt) {
        setTabSwitches((prev) => {
          const next = prev + 1;
          proctorMutation.mutate('tab_switch');
          return next;
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [submitReceipt, proctorMutation]);

  // Submit Exam Mutation
  const submitMutation = useMutation({
    mutationFn: async () => {
      return api.post<{
        success: boolean;
        receipt: {
          attemptId: string;
          submittedAt: string;
          scoreObtained: number;
          totalMarks: number;
          percentage: number;
          integrityScore: number;
        };
      }>(`/api/cbt-advanced/attempts/${sessionData?.attempt.id || 'att_01'}/submit`, {
        answers,
      });
    },
    onSuccess: (data) => {
      setShowSubmitModal(false);
      setSubmitReceipt(data.receipt);
    },
  });

  const questions: ExamQuestionItem[] = sessionData?.questions || [
    {
      id: 'q_demo_1',
      sequenceOrder: 1,
      marks: 1,
      chapter: 'Electromagnetism',
      questionText: 'State Lenz’s law and choose the correct physical quantity whose conservation it represents.',
      questionType: 'mcq',
      options: ['Conservation of Electric Charge', 'Conservation of Energy', 'Conservation of Momentum', 'Conservation of Magnetic Flux'],
      difficulty: 'medium',
    },
    {
      id: 'q_demo_2',
      sequenceOrder: 2,
      marks: 1,
      chapter: 'Light & Optics',
      questionText: 'A ray of light traveling in air enters obliquely into water. Does the light ray bend towards or away from the normal?',
      questionType: 'mcq',
      options: ['Bends towards the normal', 'Bends away from the normal', 'Travels undeviated', 'Undergoes total internal reflection'],
      difficulty: 'easy',
    },
    {
      id: 'q_demo_3',
      sequenceOrder: 3,
      marks: 2,
      chapter: 'Electricity',
      questionText: 'Calculate the equivalent resistance of three 6-ohm resistors connected in parallel.',
      questionType: 'numerical',
      options: [],
      difficulty: 'medium',
    },
  ];

  const currentQ = questions[currentIdx] || questions[0];
  const currentAnswer = currentQ ? answers[currentQ.id] || '' : '';

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const answeredCount = Object.keys(answers).filter((k) => answers[k] && answers[k]!.trim() !== '').length;
  const totalCount = questions.length;

  const handleSelectOption = (opt: string) => {
    if (!currentQ) return;
    const nextAnswers = { ...answers, [currentQ.id]: opt };
    setAnswers(nextAnswers);
    autosaveMutation.mutate(nextAnswers);
  };

  const toggleReview = () => {
    setMarkedForReview((prev) => {
      const next = new Set(prev);
      if (next.has(currentIdx)) next.delete(currentIdx);
      else next.add(currentIdx);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="py-24 flex justify-center items-center">
        <Spinner label="Preparing secure exam session..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      {/* 1. CALM TOP BAR */}
      <header className="border-b border-[var(--color-border)] bg-[var(--paper)] px-4 py-2.5 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Badge tone="outline" className="font-mono text-xs text-[var(--ink)]">
            CBT ARENA
          </Badge>
          <div>
            <h1 className="font-serif text-sm font-bold text-[var(--ink)] truncate max-w-md">
              {sessionData?.test.title || 'Class 10 Physics: Mid-Term Examination'}
            </h1>
            <span className="text-[10px] text-[var(--ink-muted)] font-mono">
              Candidate: Aarav Sharma (Roll 101)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Autosave Status Pill */}
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--ink-muted)]">
            <span
              className={`w-2 h-2 rounded-full ${
                saveStatus === 'saved'
                  ? 'bg-emerald-600'
                  : saveStatus === 'saving'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-rose-600'
              }`}
            />
            <span className="capitalize">{saveStatus}</span>
          </div>

          {/* Authoritative Countdown Clock */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded border font-mono text-sm font-bold tracking-wider ${
              timeRemaining < 300
                ? 'border-[var(--alert-oxblood)] text-[var(--alert-oxblood)] bg-rose-50 animate-pulse'
                : 'border-[var(--color-border)] bg-[var(--paper-subtle)] text-[var(--ink)]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatTimer(timeRemaining)}</span>
          </div>

          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowSubmitModal(true)}
            className="font-semibold"
          >
            Finish Exam
          </Button>
        </div>
      </header>

      {/* 2. PROCTORING VIOLATION NOTICE */}
      {tabSwitches > 0 && !submitReceipt && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-1.5 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <span>
              <strong>Integrity Alert:</strong> Window focus departure detected ({tabSwitches} / 3).
              Reaching 3 events records a disciplinary flag on your exam audit trail.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold text-amber-800">Monitored Attempt</span>
        </div>
      )}

      {/* 3. EXAM BODY: QUESTION PANE + PALETTE SIDEBAR */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* LEFT / CENTER: QUESTION ARENA (3 Columns) */}
        <div className="lg:col-span-3 flex flex-col justify-between border border-[var(--color-border)] bg-[var(--paper)] rounded p-6">
          {submitReceipt ? (
            /* SUBMISSION RECEIPT */
            <div className="py-8 text-center space-y-4">
              <span className="inline-flex p-3 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <FileCheck2 className="w-8 h-8" />
              </span>
              <h2 className="font-serif text-2xl font-bold text-[var(--ink)]">
                Examination Successfully Submitted
              </h2>
              <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
                Your responses have been securely sealed in the institutional examination vault with a cryptographic timestamp.
              </p>

              <div className="max-w-md mx-auto border border-[var(--color-border)] bg-[var(--paper-subtle)] rounded p-4 text-left font-mono text-xs space-y-2">
                <div className="flex justify-between border-b border-[var(--color-border)] pb-1.5">
                  <span className="text-[var(--ink-muted)]">Attempt Reference:</span>
                  <span className="font-bold text-[var(--ink)]">{submitReceipt.attemptId}</span>
                </div>
                <div className="flex justify-between border-b border-[var(--color-border)] pb-1.5">
                  <span className="text-[var(--ink-muted)]">Submitted At:</span>
                  <span>{submitReceipt.submittedAt}</span>
                </div>
                <div className="flex justify-between border-b border-[var(--color-border)] pb-1.5">
                  <span className="text-[var(--ink-muted)]">Objective Score:</span>
                  <span className="font-bold text-emerald-800">
                    {submitReceipt.scoreObtained} / {submitReceipt.totalMarks} ({submitReceipt.percentage}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">Integrity Index:</span>
                  <span className="font-bold text-[var(--ink)]">{submitReceipt.integrityScore} / 100</span>
                </div>
              </div>

              <div className="pt-4 flex justify-center gap-3">
                <a
                  href={`/api/cbt-advanced/attempts/${submitReceipt.attemptId}/dossier-pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 bg-[var(--ink)] text-[var(--paper)] text-xs font-semibold rounded hover:bg-[var(--accent)] transition-colors"
                >
                  Download Performance Dossier PDF
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* Question Header */}
              <div>
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-lg font-bold text-[var(--ink)]">
                      Question {currentIdx + 1}
                    </span>
                    <span className="text-xs font-mono text-[var(--ink-muted)]">of {totalCount}</span>
                    <Badge tone="outline" className="text-[10px] uppercase font-mono ml-2">
                      {currentQ?.chapter}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="brass" className="text-[10px] font-mono">
                      {currentQ?.marks} Marks
                    </Badge>
                    <button
                      onClick={toggleReview}
                      className={`text-xs px-2.5 py-1 rounded border transition-colors flex items-center gap-1 ${
                        markedForReview.has(currentIdx)
                          ? 'border-[var(--accent)] bg-amber-50 text-[var(--accent)] font-bold'
                          : 'border-[var(--color-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{markedForReview.has(currentIdx) ? 'Flagged for Review' : 'Mark for Review'}</span>
                    </button>
                  </div>
                </div>

                {/* Question Text */}
                <div className="py-2 text-sm leading-relaxed font-sans text-[var(--ink)]">
                  {currentQ?.questionText}
                </div>

                {/* Options / Input Area */}
                <div className="mt-6 space-y-3">
                  {currentQ?.questionType === 'mcq' &&
                    currentQ.options.map((opt, optIdx) => {
                      const optLetter = String.fromCharCode(65 + optIdx);
                      const isSelected = currentAnswer === opt || currentAnswer === optLetter;
                      return (
                        <div
                          key={optIdx}
                          onClick={() => handleSelectOption(opt)}
                          className={`flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[var(--ink)] bg-[var(--paper-subtle)] shadow-sm'
                              : 'border-[var(--color-border)] hover:border-[var(--ink-muted)]'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                              isSelected
                                ? 'bg-[var(--ink)] text-[var(--paper)]'
                                : 'border border-[var(--color-border)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {optLetter}
                          </span>
                          <span className="text-xs text-[var(--ink)] pt-0.5">{opt}</span>
                        </div>
                      );
                    })}

                  {currentQ?.questionType === 'numerical' && (
                    <div className="max-w-xs space-y-2">
                      <label className="text-xs font-mono text-[var(--ink-muted)]">
                        Enter numerical value:
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 2.0"
                        value={currentAnswer}
                        onChange={(e) => handleSelectOption(e.target.value)}
                        className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-3 py-2 font-mono text-sm text-[var(--ink)] focus:outline-none"
                      />
                    </div>
                  )}

                  {currentQ?.questionType === 'short' && (
                    <div className="space-y-2">
                      <label className="text-xs font-mono text-[var(--ink-muted)]">
                        Subjective Answer Response:
                      </label>
                      <textarea
                        rows={4}
                        placeholder="Type your explanation here..."
                        value={currentAnswer}
                        onChange={(e) => handleSelectOption(e.target.value)}
                        className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-3 text-xs font-sans text-[var(--ink)] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Nav Controls */}
              <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4 mt-8">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Previous
                </Button>

                <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {currentAnswer ? (
                    <span className="text-emerald-700 flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Response Recorded
                    </span>
                  ) : (
                    <span>Not Answered</span>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentIdx >= totalCount - 1}
                  onClick={() => setCurrentIdx((prev) => Math.min(totalCount - 1, prev + 1))}
                >
                  Next <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </>
          )}
        </div>

        {/* RIGHT: QUESTION PALETTE SIDEBAR (1 Column) */}
        <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-4 space-y-4">
          <div className="border-b border-[var(--color-border)] pb-2">
            <h3 className="font-serif text-xs font-bold text-[var(--ink)] uppercase tracking-wider">
              Question Palette
            </h3>
            <div className="flex justify-between items-center text-[10px] font-mono text-[var(--ink-muted)] mt-1">
              <span>Answered: {answeredCount}</span>
              <span>Remaining: {totalCount - answeredCount}</span>
            </div>
          </div>

          {/* Palette Legend */}
          <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono text-[var(--ink-muted)] border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" />
              <span>Flagged</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-border)]" />
              <span>Not Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink)]" />
              <span>Current</span>
            </div>
          </div>

          {/* Palette Grid Buttons */}
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isAns = answers[q.id] && answers[q.id]!.trim() !== '';
              const isRev = markedForReview.has(idx);
              const isCur = currentIdx === idx;

              let btnStyle = 'border-[var(--color-border)] bg-[var(--paper-subtle)] text-[var(--ink)]';
              if (isCur) {
                btnStyle = 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)] font-bold';
              } else if (isRev) {
                btnStyle = 'border-[var(--accent)] bg-amber-100 text-[var(--accent)] font-bold';
              } else if (isAns) {
                btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold';
              }

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-8 rounded text-xs font-mono transition-all flex items-center justify-center border ${btnStyle}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[var(--color-border)]">
            <Button
              variant="primary"
              className="w-full text-xs"
              onClick={() => setShowSubmitModal(true)}
            >
              Submit Test
            </Button>
          </div>
        </div>
      </div>

      {/* SUBMISSION CONFIRMATION MODAL */}
      <Modal
        open={showSubmitModal}
        onOpenChange={setShowSubmitModal}
        title="Confirm Exam Submission"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--ink)]">
            Are you certain you wish to conclude your test? Once confirmed, your answers are sealed and cannot be modified.
          </p>

          <div className="border border-[var(--color-border)] bg-[var(--paper-subtle)] rounded p-3 text-xs font-mono space-y-1.5">
            <div className="flex justify-between">
              <span>Total Questions:</span>
              <span className="font-bold">{totalCount}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Attempted / Answered:</span>
              <span className="font-bold">{answeredCount}</span>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>Unattempted Questions:</span>
              <span className="font-bold">{totalCount - answeredCount}</span>
            </div>
            <div className="flex justify-between text-[var(--accent)]">
              <span>Flagged for Review:</span>
              <span className="font-bold">{markedForReview.size}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowSubmitModal(false)}>
              Resume Test
            </Button>
            <Button
              variant="primary"
              disabled={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              {submitMutation.isPending ? 'Sealing Responses...' : 'Confirm & Submit'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
