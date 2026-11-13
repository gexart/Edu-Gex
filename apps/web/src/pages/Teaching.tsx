import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  FileCheck,
  FolderOpen,
  Plus,
  CheckCircle2,
  Clock,
  Download,
  Upload,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface SyllabusTopicItem {
  id: string;
  classId: string;
  subjectId: string;
  chapterNumber: number;
  chapterTitle: string;
  topicTitle: string;
  plannedClasses: number;
  isCompleted: boolean;
  completedAt?: string | null;
  remarks?: string | null;
  className: string;
  subjectName: string;
}

interface HomeworkItem {
  id: string;
  title: string;
  description: string;
  attachmentUrl?: string | null;
  assignedDate: string;
  dueDate: string;
  maxScore: number;
  className: string;
  sectionName: string;
  subjectName: string;
  teacherFirstName: string;
  teacherLastName: string;
}

interface HomeworkSubmissionItem {
  id: string;
  studentId: string;
  submissionText?: string | null;
  attachmentUrl?: string | null;
  submittedAt: string;
  status: string;
  score?: number | null;
  feedback?: string | null;
  studentFirstName: string;
  studentLastName: string;
  rollNo?: string | null;
  admissionNo: string;
}

interface StudyMaterialItem {
  id: string;
  title: string;
  description?: string | null;
  fileUrl: string;
  fileType: string;
  createdAt: string;
  className: string;
  subjectName: string;
}

export function Teaching() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'syllabus' | 'homework' | 'materials'>('syllabus');
  const [selectedClass, setSelectedClass] = useState('cls_10');
  const [selectedSubject, setSelectedSubject] = useState('sub_math');

  // Homework Modal
  const [hwModalOpen, setHwModalOpen] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwDescription, setHwDescription] = useState('');
  const [hwDueDate, setHwDueDate] = useState('2026-11-20');
  const [hwMaxScore, setHwMaxScore] = useState(10);

  // Submissions Modal
  const [submissionsModalOpen, setSubmissionsModalOpen] = useState(false);
  const [selectedHwId, setSelectedHwId] = useState<string | null>(null);

  // Grading Modal
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [gradingSubmissionId, setGradingSubmissionId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState(8);
  const [gradeFeedback, setGradeFeedback] = useState('');

  // Material Modal
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matDescription, setMatDescription] = useState('');
  const [matFileUrl, setMatFileUrl] = useState('/materials/handbook.pdf');
  const [matFileType, setMatFileType] = useState<'pdf' | 'notes' | 'docx' | 'slide'>('pdf');

  // Queries
  const { data: syllabusList = [], isLoading: syllabusLoading } = useQuery({
    queryKey: ['syllabus', selectedClass, selectedSubject],
    queryFn: () =>
      api.get<SyllabusTopicItem[]>(
        `/api/learning/syllabus?classId=${selectedClass}&subjectId=${selectedSubject}`
      ),
    enabled: activeTab === 'syllabus',
  });

  const { data: homeworkList = [], isLoading: hwLoading } = useQuery({
    queryKey: ['homework', selectedClass],
    queryFn: () =>
      api.get<HomeworkItem[]>(`/api/learning/homework?classId=${selectedClass}&sectionId=sec_cls_10_a`),
    enabled: activeTab === 'homework',
  });

  const { data: submissions = [], isLoading: subsLoading } = useQuery({
    queryKey: ['hw-submissions', selectedHwId],
    queryFn: () =>
      api.get<HomeworkSubmissionItem[]>(`/api/learning/homework/${selectedHwId}/submissions`),
    enabled: Boolean(selectedHwId),
  });

  const { data: materialsList = [], isLoading: matLoading } = useQuery({
    queryKey: ['study-materials', selectedClass, selectedSubject],
    queryFn: () =>
      api.get<StudyMaterialItem[]>(
        `/api/learning/materials?classId=${selectedClass}&subjectId=${selectedSubject}`
      ),
    enabled: activeTab === 'materials',
  });

  // Toggle syllabus mutation
  const toggleSyllabusMutation = useMutation({
    mutationFn: (id: string) => api.put(`/api/learning/syllabus/${id}/toggle`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['syllabus'] });
    },
  });

  // Create Homework Mutation
  const createHwMutation = useMutation({
    mutationFn: () =>
      api.post('/api/learning/homework', {
        classId: selectedClass,
        sectionId: 'sec_cls_10_a',
        subjectId: selectedSubject,
        title: hwTitle,
        description: hwDescription,
        assignedDate: new Date().toISOString().split('T')[0]!,
        dueDate: hwDueDate,
        maxScore: hwMaxScore,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['homework'] });
      setHwModalOpen(false);
      setHwTitle('');
      setHwDescription('');
    },
  });

  // Grade Submission Mutation
  const gradeSubmissionMutation = useMutation({
    mutationFn: () =>
      api.post(`/api/learning/homework/submissions/${gradingSubmissionId}/grade`, {
        score: gradeScore,
        feedback: gradeFeedback,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hw-submissions'] });
      setGradeModalOpen(false);
      setGradeFeedback('');
    },
  });

  // Upload Material Mutation
  const uploadMaterialMutation = useMutation({
    mutationFn: () =>
      api.post('/api/learning/materials', {
        classId: selectedClass,
        subjectId: selectedSubject,
        title: matTitle,
        description: matDescription,
        fileUrl: matFileUrl,
        fileType: matFileType,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-materials'] });
      setMatModalOpen(false);
      setMatTitle('');
      setMatDescription('');
    },
  });

  const totalTopics = syllabusList.length;
  const completedTopics = syllabusList.filter((t) => t.isCompleted).length;
  const progressPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teaching Tools, Syllabus & Homework"
        description="Curriculum progress tracking, digital assignments, student homework evaluations, and institutional study materials."
        actions={
          <div className="flex gap-2">
            {activeTab === 'homework' && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
                onClick={() => setHwModalOpen(true)}
              >
                Create Homework
              </Button>
            )}
            {activeTab === 'materials' && (
              <Button
                variant="primary"
                size="sm"
                icon={<Upload className="w-4 h-4" strokeWidth={1.5} />}
                onClick={() => setMatModalOpen(true)}
              >
                Upload Resource
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('syllabus')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'syllabus'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          Syllabus & Lesson Plans
        </button>
        <button
          onClick={() => setActiveTab('homework')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'homework'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <FileCheck className="w-4 h-4" strokeWidth={1.5} />
          Homework & Submissions
        </button>
        <button
          onClick={() => setActiveTab('materials')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'materials'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <FolderOpen className="w-4 h-4" strokeWidth={1.5} />
          Study Materials Library
        </button>
      </div>

      {/* TAB 1: SYLLABUS TRACKING */}
      {activeTab === 'syllabus' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Class</label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                >
                  <option value="cls_10">Class 10</option>
                  <option value="cls_09">Class 9</option>
                  <option value="cls_11">Class 11</option>
                  <option value="cls_12">Class 12</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Subject</label>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
                >
                  <option value="sub_math">Mathematics (041)</option>
                  <option value="sub_sci">Science (086)</option>
                  <option value="sub_eng">English Core (301)</option>
                </select>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs uppercase font-mono text-[var(--muted-ink)]">Curriculum Completion</div>
              <div className="text-lg font-bold font-mono text-[var(--forest)]">
                {progressPct}% ({completedTopics}/{totalTopics} Topics)
              </div>
            </div>
          </div>

          {syllabusLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading syllabus topics…" />
            </div>
          ) : syllabusList.length === 0 ? (
            <EmptyState title="No syllabus items" description="No syllabus topics recorded for this selection." />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3 w-16">Ch #</th>
                    <th className="py-2.5 px-3">Chapter Title</th>
                    <th className="py-2.5 px-3">Key Concepts / Topic</th>
                    <th className="py-2.5 px-3 w-28 text-center">Periods</th>
                    <th className="py-2.5 px-3 w-32 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Completed On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {syllabusList.map((t) => (
                    <tr key={t.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                      <td className="py-3 px-3 font-mono text-xs font-semibold">{t.chapterNumber}</td>
                      <td className="py-3 px-3 font-medium text-[var(--ink)]">{t.chapterTitle}</td>
                      <td className="py-3 px-3 text-xs text-[var(--muted-ink)]">{t.topicTitle}</td>
                      <td className="py-3 px-3 font-mono text-xs text-center">{t.plannedClasses}</td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyllabusMutation.mutate(t.id)}
                          className={`px-2.5 py-1 text-xs font-mono rounded border inline-flex items-center gap-1 ${
                            t.isCompleted
                              ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30 font-bold'
                              : 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)]'
                          }`}
                        >
                          {t.isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          {t.isCompleted ? 'Completed' : 'Pending'}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-[var(--muted-ink)]">
                        {t.completedAt || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HOMEWORK & SUBMISSIONS */}
      {activeTab === 'homework' && (
        <div className="space-y-4">
          {hwLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading homework assignments…" />
            </div>
          ) : homeworkList.length === 0 ? (
            <EmptyState title="No homework assignments" description="No homework active for this class section." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {homeworkList.map((hw) => (
                <div key={hw.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs uppercase font-mono text-[var(--brass)] font-semibold">
                        {hw.subjectName} • {hw.className}-{hw.sectionName}
                      </div>
                      <h4 className="text-base font-semibold text-[var(--ink)] mt-0.5">{hw.title}</h4>
                    </div>
                    <Badge tone="neutral">Max Score: {hw.maxScore}</Badge>
                  </div>

                  <p className="text-xs text-[var(--muted-ink)] line-clamp-2">{hw.description}</p>

                  <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono text-[var(--muted-ink)]">
                    <div>Due: {hw.dueDate}</div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedHwId(hw.id);
                        setSubmissionsModalOpen(true);
                      }}
                    >
                      View Submissions
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STUDY MATERIALS */}
      {activeTab === 'materials' && (
        <div className="space-y-4">
          {matLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading library resources…" />
            </div>
          ) : materialsList.length === 0 ? (
            <EmptyState title="No study materials" description="No digital notes uploaded yet for this subject." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {materialsList.map((m) => (
                <div key={m.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[var(--paper)] border border-[var(--hairline)] rounded">
                      {m.fileType}
                    </span>
                    <h4 className="font-semibold text-sm text-[var(--ink)] pt-1">{m.title}</h4>
                    <p className="text-xs text-[var(--muted-ink)]">{m.description || 'Institutional syllabus resource.'}</p>
                  </div>
                  <a
                    href={m.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 border border-[var(--hairline)] rounded hover:bg-[var(--paper)] text-[var(--ink)]"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Homework Modal */}
      <Modal open={hwModalOpen} onOpenChange={setHwModalOpen} title="Assign New Homework">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Assignment Title</label>
            <input
              type="text"
              placeholder="e.g. Chapter 4 Practice Set"
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Detailed Description & Instructions</label>
            <textarea
              rows={3}
              placeholder="Explain required questions, formatting, and submission rules..."
              value={hwDescription}
              onChange={(e) => setHwDescription(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Due Date</label>
              <input
                type="date"
                value={hwDueDate}
                onChange={(e) => setHwDueDate(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Max Score</label>
              <input
                type="number"
                value={hwMaxScore}
                onChange={(e) => setHwMaxScore(parseInt(e.target.value) || 10)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setHwModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={createHwMutation.isPending} onClick={() => createHwMutation.mutate()}>
              Publish Homework
            </Button>
          </div>
        </div>
      </Modal>

      {/* Submissions Review Modal */}
      <Modal open={submissionsModalOpen} onOpenChange={setSubmissionsModalOpen} title="Student Submissions">
        <div className="space-y-4 max-h-96 overflow-y-auto">
          {subsLoading ? (
            <Spinner label="Loading submissions…" />
          ) : submissions.length === 0 ? (
            <p className="text-xs text-[var(--muted-ink)] py-4 text-center">No submissions yet received from students.</p>
          ) : (
            <div className="divide-y divide-[var(--hairline)]">
              {submissions.map((sub) => (
                <div key={sub.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-[var(--ink)]">{sub.studentFirstName} {sub.studentLastName} (Roll {sub.rollNo || '-'})</div>
                    <div className="text-[10px] text-[var(--muted-ink)] font-mono">Submitted on {sub.submittedAt}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[var(--ink)]">
                      {sub.score !== null && sub.score !== undefined ? `${sub.score} Pts` : 'Ungraded'}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setGradingSubmissionId(sub.id);
                        setGradeScore(sub.score || 8);
                        setGradeFeedback(sub.feedback || '');
                        setGradeModalOpen(true);
                      }}
                    >
                      Grade
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Grade Submission Modal */}
      <Modal open={gradeModalOpen} onOpenChange={setGradeModalOpen} title="Evaluate & Grade Submission">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Score Obtained</label>
            <input
              type="number"
              value={gradeScore}
              onChange={(e) => setGradeScore(parseFloat(e.target.value) || 0)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Teacher Feedback</label>
            <textarea
              rows={3}
              placeholder="Good reasoning, neat presentation..."
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setGradeModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={gradeSubmissionMutation.isPending} onClick={() => gradeSubmissionMutation.mutate()}>
              Save Evaluation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Upload Material Modal */}
      <Modal open={matModalOpen} onOpenChange={setMatModalOpen} title="Upload Study Material">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Title</label>
            <input
              type="text"
              placeholder="e.g. Chapter 3 Formula Sheet"
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Resource URL or File Path</label>
            <input
              type="text"
              value={matFileUrl}
              onChange={(e) => setMatFileUrl(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Resource Type</label>
            <select
              value={matFileType}
              onChange={(e) => setMatFileType(e.target.value as 'pdf' | 'notes' | 'docx' | 'slide')}
              className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              <option value="pdf">PDF Document</option>
              <option value="notes">Lecture Notes</option>
              <option value="docx">Word File</option>
              <option value="slide">Presentation Slides</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setMatModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={uploadMaterialMutation.isPending} onClick={() => uploadMaterialMutation.mutate()}>
              Upload Resource
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
