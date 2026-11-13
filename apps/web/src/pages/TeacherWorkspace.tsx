import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Calendar,
  Users,
  Plus,
  Download,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Button, Input, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface QuestionItem {
  id: string;
  chapter: string;
  topic?: string;
  questionText: string;
  questionType: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  bloomLevel: string;
  optionsJson?: string;
  correctAnswer: string;
}

interface BlueprintItem {
  id: string;
  title: string;
  classId: string;
  subjectId: string;
  totalMarks: number;
  durationMinutes: number;
  structureJson: string;
}

interface LessonPlanItem {
  id: string;
  planType: string;
  chapterTitle: string;
  learningOutcomes: string;
  plannedDate: string;
  completionStatus: string;
  hodFeedback?: string;
}

interface RemedialGroupItem {
  id: string;
  title: string;
  scoreThresholdPercent: number;
  status: string;
  students: Array<{
    id: string;
    studentId: string;
    fullName: string;
    admissionNo: string;
    initialScorePercent: number;
    currentScorePercent?: number;
    status: string;
  }>;
}

export function TeacherWorkspace() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'bank' | 'papers' | 'lessons' | 'remedial'>('bank');

  // Filters
  const [chapterFilter, setChapterFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');

  // Add Question Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [qChapter, setQChapter] = useState('');
  const [qText, setQText] = useState('');
  const [qType, setQType] = useState<'mcq' | 'short' | 'long'>('mcq');
  const [qMarks, setQMarks] = useState(1);
  const [qDiff, setQDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qBloom, setQBloom] = useState<'remember' | 'understand' | 'apply' | 'analyze'>('understand');
  const [qAns, setQAns] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');

  // 1. Fetch Question Bank
  const { data: qData, isLoading: qLoading } = useQuery({
    queryKey: ['teacher', 'questions', chapterFilter, difficultyFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (chapterFilter) params.set('chapter', chapterFilter);
      if (difficultyFilter) params.set('difficulty', difficultyFilter);
      return api.get<{ items: QuestionItem[] }>(`/api/teacher/question-bank?${params.toString()}`);
    },
  });

  // 2. Fetch Blueprints
  const { data: bpData } = useQuery({
    queryKey: ['teacher', 'blueprints'],
    queryFn: async () => api.get<{ items: BlueprintItem[] }>('/api/teacher/blueprints'),
  });

  // 3. Fetch Lesson Plans
  const { data: lpData } = useQuery({
    queryKey: ['teacher', 'lesson-plans'],
    queryFn: async () => api.get<{ items: LessonPlanItem[] }>('/api/teacher/lesson-plans'),
  });

  // 4. Fetch Remedial Groups
  const { data: remData } = useQuery({
    queryKey: ['teacher', 'remedials'],
    queryFn: async () => api.get<{ items: RemedialGroupItem[] }>('/api/teacher/remedials'),
  });

  // Add Question Mutation
  const addQuestionMutation = useMutation({
    mutationFn: async () => {
      const options = qType === 'mcq' ? JSON.stringify([qOptA, qOptB, qOptC, qOptD]) : undefined;
      return api.post('/api/teacher/question-bank', {
        classId: 'cls_10',
        subjectId: 'sub_math',
        chapter: qChapter,
        questionText: qText,
        questionType: qType,
        marks: qMarks,
        difficulty: qDiff,
        bloomLevel: qBloom,
        correctAnswer: qAns,
        optionsJson: options,
      });
    },
    onSuccess: () => {
      setShowAddModal(false);
      setQChapter('');
      setQText('');
      setQAns('');
      queryClient.invalidateQueries({ queryKey: ['teacher', 'questions'] });
      alert('Question added to institutional bank successfully.');
    },
  });

  // Generate Sets Mutation
  const generateSetsMutation = useMutation({
    mutationFn: async (blueprintId: string) => {
      return api.post<{ success: boolean; message: string; paperIds: string[] }>(
        '/api/teacher/papers/generate',
        {
          blueprintId,
          paperTitle: 'Annual Secondary Examination - 2026',
        }
      );
    },
    onSuccess: (data) => {
      alert(`${data.message}. Sets A, B, and C created and available for PDF download.`);
      queryClient.invalidateQueries({ queryKey: ['teacher', 'blueprints'] });
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Faculty Academic Workspace
            </h1>
            <Badge tone="brass">CBSE & NEP 2020 Aligned</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Question Bank · Blueprint Paper Builder · Sets A/B/C · Lesson Plans · Remedial Tracking
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'bank' && (
            <Button
              variant="primary"
              size="sm"
              className="font-mono text-xs"
              onClick={() => setShowAddModal(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Add Question to Bank
            </Button>
          )}
        </div>
      </div>

      {/* Institutional Navigation Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 text-xs font-mono">
        <button
          onClick={() => setActiveTab('bank')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'bank'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" /> Question Bank Repository
        </button>
        <button
          onClick={() => setActiveTab('papers')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'papers'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Layers className="w-4 h-4" /> Blueprints & Exam Papers
        </button>
        <button
          onClick={() => setActiveTab('lessons')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'lessons'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" /> Lesson Plans & Syllabus
        </button>
        <button
          onClick={() => setActiveTab('remedial')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'remedial'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" /> Remedial & Enrichment
        </button>
      </div>

      {/* =========================================================================
          TAB 1: QUESTION BANK REPOSITORY
         ========================================================================= */}
      {activeTab === 'bank' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-[var(--color-border)] p-3 rounded-sm flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
            <div className="flex items-center gap-3">
              <span className="text-[var(--muted)]">Filter:</span>
              <Input
                placeholder="Chapter (e.g. Quadratic Equations)"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                className="w-56 text-xs"
              />
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="bg-[var(--paper)] border border-[var(--color-border)] rounded px-2 py-1.5 text-xs text-[var(--ink)]"
              >
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="text-[var(--muted)]">
              Total Questions: <strong className="text-[var(--ink)]">{qData?.items?.length || 0}</strong>
            </div>
          </div>

          {qLoading ? (
            <div className="p-8 text-center"><Spinner label="Loading Question Bank..." /></div>
          ) : (
            <div className="space-y-2">
              {qData?.items?.map((q) => (
                <div
                  key={q.id}
                  className="bg-white border border-[var(--color-border)] p-4 rounded-sm hover:border-[var(--ink)] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge tone={q.difficulty === 'hard' ? 'oxblood' : q.difficulty === 'easy' ? 'forest' : 'brass'}>
                        {q.difficulty.toUpperCase()}
                      </Badge>
                      <Badge tone="neutral">{q.questionType.toUpperCase()}</Badge>
                      <span className="text-xs font-mono text-[var(--muted)]">
                        {q.chapter} · Bloom: {q.bloomLevel}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[var(--ink)]">
                      {q.marks} Mark{q.marks > 1 ? 's' : ''}
                    </span>
                  </div>

                  <p className="text-sm font-sans text-[var(--ink)] font-medium leading-relaxed">
                    {q.questionText}
                  </p>

                  {q.optionsJson && (
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono text-[var(--muted)] bg-[var(--paper)] p-2 rounded">
                      {(JSON.parse(q.optionsJson) as string[]).map((opt, idx) => (
                        <div key={idx}>
                          <strong>({String.fromCharCode(97 + idx)})</strong> {opt}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between text-xs font-mono">
                    <span className="text-[var(--forest)] font-bold">
                      Correct Answer: {q.correctAnswer}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: BLUEPRINTS & QUESTION PAPERS
         ========================================================================= */}
      {activeTab === 'papers' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Exam Blueprints & Automated Multi-Set Assembly
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Generates Sets A, B, and C with deterministic shuffling, difficulty weighting, and print-ready PDF export.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bpData?.items?.map((bp) => {
              const struct = JSON.parse(bp.structureJson);
              return (
                <div
                  key={bp.id}
                  className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs"
                >
                  <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                    <h4 className="font-bold font-sans text-sm text-[var(--ink)]">{bp.title}</h4>
                    <Badge tone="brass">{bp.totalMarks} Marks · {bp.durationMinutes} Mins</Badge>
                  </div>

                  <div className="space-y-1 text-[var(--muted)]">
                    <p>Sections Count: <strong>{struct.sections?.length || 0}</strong></p>
                    <p>Instructions: {bp.structureJson.includes('calculator') ? 'Calculators Prohibited' : 'CBSE Standard'}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
                    <Button
                      variant="primary"
                      size="sm"
                      className="font-mono text-xs"
                      onClick={() => generateSetsMutation.mutate(bp.id)}
                      disabled={generateSetsMutation.isPending}
                    >
                      <Sparkles className="w-3.5 h-3.5 mr-1" /> Generate Sets A/B/C
                    </Button>
                    <a
                      href={`/api/teacher/papers/${bp.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button variant="outline" size="sm" className="font-mono text-xs">
                        <Download className="w-3.5 h-3.5 mr-1" /> Sample PDF
                      </Button>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: LESSON PLANS
         ========================================================================= */}
      {activeTab === 'lessons' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Curricular Lesson Plans & Syllabus Progression
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Tracking yearly, unit, and daily pedagogy with HOD feedback loops.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3 font-sans">Chapter & Learning Outcomes</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 font-sans">HOD Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {lpData?.items?.map((lp) => (
                  <tr key={lp.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-bold">{lp.plannedDate}</td>
                    <td className="py-2 px-3">
                      <Badge tone="neutral">{lp.planType.toUpperCase()}</Badge>
                    </td>
                    <td className="py-2 px-3 font-sans max-w-md">
                      <strong className="block text-[var(--ink)]">{lp.chapterTitle}</strong>
                      <span className="text-[11px] text-[var(--muted)]">{lp.learningOutcomes}</span>
                    </td>
                    <td className="py-2 px-3">
                      <Badge tone={lp.completionStatus === 'completed' ? 'forest' : 'brass'}>
                        {lp.completionStatus.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 font-sans text-xs text-[var(--muted)]">
                      {lp.hodFeedback || 'Approved by HOD Sciences'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: REMEDIAL & ENRICHMENT COHORTS
         ========================================================================= */}
      {activeTab === 'remedial' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Remedial Support & Academic Enrichment Groups
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Rule-based identification of pupils requiring personalized interventions based on formative assessments.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {remData?.items?.map((grp) => (
              <div
                key={grp.id}
                className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                  <h4 className="font-bold font-sans text-sm text-[var(--ink)]">{grp.title}</h4>
                  <Badge tone="oxblood">Threshold &lt; {grp.scoreThresholdPercent}%</Badge>
                </div>

                <div className="space-y-2">
                  <span className="text-[var(--muted)] font-bold">Assigned Students:</span>
                  <div className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] rounded">
                    {grp.students?.map((st) => (
                      <div key={st.id} className="p-2 flex items-center justify-between">
                        <div>
                          <strong className="font-sans block text-[var(--ink)]">{st.fullName}</strong>
                          <span className="text-[10px] text-[var(--muted)]">Adm: {st.admissionNo}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[var(--oxblood)] font-bold">{st.initialScorePercent}%</span>
                          <span className="text-[10px] block text-[var(--forest)]">
                            Current: {st.currentScorePercent ?? st.initialScorePercent}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Question Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[var(--color-border)] rounded-sm p-6 max-w-lg w-full space-y-4 font-mono text-xs shadow-xl">
            <h3 className="font-serif text-base font-bold text-[var(--ink)] font-sans">
              Add Question to Bank
            </h3>

            <div className="space-y-2">
              <label className="block font-bold">Chapter Name</label>
              <Input
                placeholder="e.g. Chemical Reactions and Equations"
                value={qChapter}
                onChange={(e) => setQChapter(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="block font-bold">Question Text</label>
              <textarea
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                rows={3}
                placeholder="State the law of conservation of mass..."
                className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block font-bold mb-1">Type</label>
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as 'mcq' | 'short' | 'long')}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-1.5 text-xs text-[var(--ink)]"
                >
                  <option value="mcq">MCQ</option>
                  <option value="short">Short Answer</option>
                  <option value="long">Long Answer</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Marks</label>
                <Input
                  type="number"
                  value={String(qMarks)}
                  onChange={(e) => setQMarks(parseInt(e.target.value) || 1)}
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Difficulty</label>
                <select
                  value={qDiff}
                  onChange={(e) => setQDiff(e.target.value as 'easy' | 'medium' | 'hard')}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-1.5 text-xs text-[var(--ink)]"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Bloom Level</label>
                <select
                  value={qBloom}
                  onChange={(e) => setQBloom(e.target.value as 'remember' | 'understand' | 'apply' | 'analyze')}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-1.5 text-xs text-[var(--ink)]"
                >
                  <option value="remember">Remember</option>
                  <option value="understand">Understand</option>
                  <option value="apply">Apply</option>
                  <option value="analyze">Analyze</option>
                </select>
              </div>
            </div>

            {qType === 'mcq' && (
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Option A" value={qOptA} onChange={(e) => setQOptA(e.target.value)} />
                <Input placeholder="Option B" value={qOptB} onChange={(e) => setQOptB(e.target.value)} />
                <Input placeholder="Option C" value={qOptC} onChange={(e) => setQOptC(e.target.value)} />
                <Input placeholder="Option D" value={qOptD} onChange={(e) => setQOptD(e.target.value)} />
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-bold">Correct Answer / Key</label>
              <Input
                placeholder="e.g. Option A or formula"
                value={qAns}
                onChange={(e) => setQAns(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <Button variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => addQuestionMutation.mutate()}
                disabled={!qChapter || !qText || !qAns || addQuestionMutation.isPending}
              >
                Save to Question Bank
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
