import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Users,
  BarChart2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import { Button, Input, Badge, Spinner, Modal } from '@edugex/ui';
import { api } from '../lib/api';

interface CandidateItem {
  attemptId: string;
  studentId: string;
  studentName: string;
  rollNo?: string;
  status: string;
  startedAt: string;
  submittedAt?: string;
  tabSwitchCount: number;
  scoreObtained?: number;
  isFlagged: boolean;
}

interface ItemAnalysisRow {
  id: string;
  questionText: string;
  chapter: string;
  marks: number;
  difficultyIndex: number;
  discriminationIndex: number;
  evaluationQuality: 'excellent' | 'good' | 'marginal' | 'poor';
}

interface AnalysisResponse {
  testTitle: string;
  totalSubmissions: number;
  averageScore: number;
  items: ItemAnalysisRow[];
}

export function ExamGradingAnalytics() {
  const queryClient = useQueryClient();
  const [selectedTestId] = useState('cbt_demo_101');
  const [activeTab, setActiveTab] = useState<'invigilator' | 'subjective' | 'analysis'>('invigilator');

  // Manual Grading Form state
  const [gradeAttemptId] = useState('att_01');
  const [gradeMarks, setGradeMarks] = useState(2);
  const [gradeFeedback, setGradeFeedback] = useState('Accurate derivation of the mathematical formula.');

  // Gradebook Sync Modal state
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncScheduleId, setSyncScheduleId] = useState('sch_phy_term1');
  const [syncMaxMarks, setSyncMaxMarks] = useState(20);
  const [syncWeightage, setSyncWeightage] = useState(100);

  // 1. Fetch Invigilator Live Monitor
  const { data: invigData, isLoading: invigLoading } = useQuery({
    queryKey: ['cbt', 'invigilator', selectedTestId],
    queryFn: async () => api.get<{ candidates: CandidateItem[]; totalCandidates: number }>(`/api/cbt-advanced/tests/${selectedTestId}/invigilator`),
  });

  // 2. Fetch Item Analysis
  const { data: analysisData, isLoading: analysisLoading } = useQuery({
    queryKey: ['cbt', 'analysis', selectedTestId],
    queryFn: async () => api.get<AnalysisResponse>(`/api/cbt-advanced/tests/${selectedTestId}/analysis`),
    enabled: activeTab === 'analysis',
  });

  // Grade Subjective Mutation
  const gradeSubjectiveMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/api/cbt-advanced/attempts/${gradeAttemptId}/grade-subjective`, {
        questionId: 'q_demo_3',
        studentId: 'stu_0001',
        marksAwarded: gradeMarks,
        maxMarks: 2,
        feedbackText: gradeFeedback,
      });
    },
    onSuccess: () => {
      alert('Subjective score and feedback registered successfully.');
      queryClient.invalidateQueries({ queryKey: ['cbt', 'invigilator', selectedTestId] });
    },
  });

  // Sync Gradebook Mutation
  const syncGradebookMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ success: boolean; message: string; syncedCount: number }>(
        `/api/cbt-advanced/tests/${selectedTestId}/sync-gradebook`,
        {
          examScheduleId: syncScheduleId,
          componentMaxMarks: syncMaxMarks,
          weightagePercent: syncWeightage,
        }
      );
    },
    onSuccess: (data) => {
      setShowSyncModal(false);
      alert(data.message);
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 bg-[var(--paper)] border border-[var(--color-border)] rounded text-[var(--accent)]">
              <Award className="w-5 h-5" strokeWidth={1.5} />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
                CBT Exam Hall & Grading Studio
              </h1>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Real-time invigilator radar, subjective answer marking, item discrimination indices, and 1-click gradebook synchronization.
              </p>
            </div>
          </div>
        </div>

        {/* Global Action: 1-Click Sync to Gradebook */}
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setShowSyncModal(true)}>
            <FileSpreadsheet className="w-4 h-4 mr-1.5" /> Sync to ERP Gradebook
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-[var(--color-border)] pb-2">
        <button
          onClick={() => setActiveTab('invigilator')}
          className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
            activeTab === 'invigilator'
              ? 'bg-[var(--ink)] text-[var(--paper)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Live Invigilator Radar
        </button>
        <button
          onClick={() => setActiveTab('subjective')}
          className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
            activeTab === 'subjective'
              ? 'bg-[var(--ink)] text-[var(--paper)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Award className="w-3.5 h-3.5" /> Subjective Manual Grader
        </button>
        <button
          onClick={() => setActiveTab('analysis')}
          className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
            activeTab === 'analysis'
              ? 'bg-[var(--ink)] text-[var(--paper)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5" /> Item Analysis & Psychometrics
        </button>
      </div>

      {/* TAB 1: LIVE INVIGILATOR RADAR */}
      {activeTab === 'invigilator' && (
        <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded overflow-hidden">
          <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
            <div>
              <h3 className="font-serif text-sm font-bold text-[var(--ink)]">
                Active Candidate Session Monitor
              </h3>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Monitors candidate network heartbeats, question velocities, and window departure violations in real-time.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['cbt', 'invigilator'] })}
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh Radar
            </Button>
          </div>

          {invigLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner label="Loading live radar..." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[var(--paper-subtle)] border-b border-[var(--color-border)] font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="p-3">Candidate</th>
                    <th className="p-3">Roll No</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Started At</th>
                    <th className="p-3">Tab Departure Warnings</th>
                    <th className="p-3">Score / Standing</th>
                    <th className="p-3 text-right">Dossier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {(invigData?.candidates || [
                    {
                      attemptId: 'att_01',
                      studentId: 'stu_0001',
                      studentName: 'Aarav Sharma',
                      rollNo: '101',
                      status: 'submitted',
                      startedAt: '2026-11-12 09:00',
                      tabSwitchCount: 0,
                      scoreObtained: 38,
                      isFlagged: false,
                    },
                    {
                      attemptId: 'att_02',
                      studentId: 'stu_0002',
                      studentName: 'Vivaan Patel',
                      rollNo: '102',
                      status: 'in_progress',
                      startedAt: '2026-11-12 09:02',
                      tabSwitchCount: 3,
                      scoreObtained: 28,
                      isFlagged: true,
                    },
                  ]).map((c) => (
                    <tr key={c.attemptId} className="hover:bg-[var(--paper-subtle)] transition-colors">
                      <td className="p-3 font-semibold text-[var(--ink)]">{c.studentName}</td>
                      <td className="p-3 font-mono text-[var(--ink-muted)]">{c.rollNo ?? '-'}</td>
                      <td className="p-3">
                        <Badge tone={c.status === 'submitted' ? 'forest' : 'brass'}>
                          {c.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-[var(--ink-muted)]">{c.startedAt}</td>
                      <td className="p-3">
                        {c.tabSwitchCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[var(--alert-oxblood)] font-bold">
                            <AlertTriangle className="w-3.5 h-3.5" /> {c.tabSwitchCount} Events Detected
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-mono text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Clean Attempt
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">
                        {c.scoreObtained !== undefined ? `${c.scoreObtained} Marks` : 'In Progress'}
                      </td>
                      <td className="p-3 text-right">
                        <a
                          href={`/api/cbt-advanced/attempts/${c.attemptId}/dossier-pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 text-[11px] font-mono border border-[var(--color-border)] rounded hover:border-[var(--accent)] text-[var(--ink)] inline-block"
                        >
                          PDF Dossier
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SUBJECTIVE MANUAL GRADER */}
      {activeTab === 'subjective' && (
        <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5 space-y-4 max-w-3xl">
          <div>
            <h3 className="font-serif text-base font-bold text-[var(--ink)]">
              Subjective Answer Evaluation & Rubrics Console
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Side-by-side review of student responses against model answers with teacher annotation.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 border border-[var(--color-border)] rounded p-4 bg-[var(--paper-subtle)] text-xs">
            <div>
              <span className="font-bold text-[10px] text-[var(--ink-muted)] block uppercase mb-1">
                Candidate Response (Student: Aarav Sharma)
              </span>
              <p className="font-sans text-[var(--ink)] p-3 bg-[var(--paper)] border border-[var(--color-border)] rounded leading-relaxed">
                "According to Lenz’s Law, the direction of induced current is such that it opposes the change in magnetic flux that produces it. It is a consequence of the law of conservation of energy."
              </p>
            </div>
            <div>
              <span className="font-bold text-[10px] text-[var(--ink-muted)] block uppercase mb-1">
                Model Answer Key & Scoring Rubric
              </span>
              <p className="font-sans text-[var(--ink-muted)] p-3 bg-[var(--paper)] border border-[var(--color-border)] rounded leading-relaxed">
                1 Mark for correct statement of opposing induced current; 1 Mark for specifying conservation of energy as the governing principle. Maximum: 2 Marks.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-bold mb-1">Marks Awarded (Max 2)</label>
              <Input
                type="number"
                value={String(gradeMarks)}
                onChange={(e) => setGradeMarks(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Qualitative Feedback</label>
              <Input
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
            <Button
              variant="primary"
              disabled={gradeSubjectiveMutation.isPending}
              onClick={() => gradeSubjectiveMutation.mutate()}
            >
              {gradeSubjectiveMutation.isPending ? 'Committing...' : 'Commit Grade & Feedback'}
            </Button>
          </div>
        </div>
      )}

      {/* TAB 3: ITEM ANALYSIS & PSYCHOMETRICS */}
      {activeTab === 'analysis' && (
        <div className="space-y-4">
          <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5">
            <h3 className="font-serif text-base font-bold text-[var(--ink)]">
              Psychometric Item Analysis ($p$-Value & $d$-Value)
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Statistical evaluation of question discrimination power and difficulty indices across high vs. low candidate cohorts.
            </p>

            {analysisLoading ? (
              <div className="py-12 flex justify-center">
                <Spinner label="Computing item discrimination stats..." />
              </div>
            ) : (
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[var(--paper-subtle)] border-b border-[var(--color-border)] font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="p-3">Question Summary</th>
                      <th className="p-3">Chapter</th>
                      <th className="p-3">Difficulty ($p$-value)</th>
                      <th className="p-3">Discrimination ($d$-value)</th>
                      <th className="p-3">Quality Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {(analysisData?.items || [
                      {
                        id: 'q1',
                        questionText: 'State Lenz’s law and choose the correct physical quantity...',
                        chapter: 'Electromagnetism',
                        marks: 1,
                        difficultyIndex: 0.68,
                        discriminationIndex: 0.52,
                        evaluationQuality: 'excellent',
                      },
                      {
                        id: 'q2',
                        questionText: 'A ray of light traveling in air enters obliquely into water...',
                        chapter: 'Optics',
                        marks: 1,
                        difficultyIndex: 0.85,
                        discriminationIndex: 0.34,
                        evaluationQuality: 'good',
                      },
                      {
                        id: 'q3',
                        questionText: 'Calculate equivalent resistance of three 6-ohm resistors...',
                        chapter: 'Electricity',
                        marks: 2,
                        difficultyIndex: 0.42,
                        discriminationIndex: 0.48,
                        evaluationQuality: 'excellent',
                      },
                    ]).map((it) => (
                      <tr key={it.id} className="hover:bg-[var(--paper-subtle)]">
                        <td className="p-3 font-semibold text-[var(--ink)] max-w-md truncate">
                          {it.questionText}
                        </td>
                        <td className="p-3 font-mono text-[var(--ink-muted)]">{it.chapter}</td>
                        <td className="p-3 font-mono font-bold text-[var(--ink)]">
                          {it.difficultyIndex}
                        </td>
                        <td className="p-3 font-mono font-bold text-emerald-800">
                          +{it.discriminationIndex}
                        </td>
                        <td className="p-3">
                          <Badge
                            tone={it.evaluationQuality === 'excellent' ? 'forest' : 'brass'}
                          >
                            {it.evaluationQuality.toUpperCase()}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GRADEBOOK SYNC MODAL */}
      <Modal
        open={showSyncModal}
        onOpenChange={setShowSyncModal}
        title="Sync CBT Exam Scores into ERP Gradebook"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--ink)]">
            Transfers and scales all submitted student CBT examination percentages directly into the official school marksheet register.
          </p>

          <div>
            <label className="block text-xs font-bold mb-1">Target Exam Assessment Component</label>
            <select
              value={syncScheduleId}
              onChange={(e) => setSyncScheduleId(e.target.value)}
              className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs text-[var(--ink)]"
            >
              <option value="sch_phy_term1">Class 10 Physics - Term 1 Theory Examination</option>
              <option value="sch_phy_ut1">Class 10 Physics - Periodic Test I</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Component Maximum Marks</label>
              <Input
                type="number"
                value={String(syncMaxMarks)}
                onChange={(e) => setSyncMaxMarks(parseInt(e.target.value) || 20)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Weightage Percentage (%)</label>
              <Input
                type="number"
                value={String(syncWeightage)}
                onChange={(e) => setSyncWeightage(parseInt(e.target.value) || 100)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <Button variant="outline" onClick={() => setShowSyncModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={syncGradebookMutation.isPending}
              onClick={() => syncGradebookMutation.mutate()}
            >
              {syncGradebookMutation.isPending ? 'Synchronizing...' : 'Execute Gradebook Sync'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
