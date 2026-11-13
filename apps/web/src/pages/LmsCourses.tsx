import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Video,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  MessageSquare,
  HelpCircle,
  Award,
  Lock,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { Button, Input, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface CourseItem {
  id: string;
  title: string;
  code: string;
  classId?: string;
  subjectId?: string;
  teacherStaffId: string;
  description?: string;
  isPublished: boolean;
  createdAt: string;
}

interface CourseSectionItem {
  id: string;
  title: string;
  orderIndex: number;
  releaseDate?: string;
  isUnlocked: boolean;
  missingPrerequisites: string[];
  items: Array<{
    id: string;
    title: string;
    itemType: 'rich_note' | 'video' | 'document' | 'link' | 'quiz' | 'assignment';
    contentJson?: string;
    fileUrl?: string;
    videoUrl?: string;
    durationMinutes: number;
    isCompleted: boolean;
  }>;
}

interface CourseDetailResponse {
  course: CourseItem;
  sections: CourseSectionItem[];
  progressPercent: number;
  isCompleted: boolean;
  totalItems: number;
  completedItems: number;
}

interface DiscussionThread {
  id: string;
  title: string;
  content: string;
  authorRole: string;
  isPinned: boolean;
  isResolved: boolean;
  createdAt: string;
}

interface DoubtItem {
  id: string;
  doubtText: string;
  photoUrl?: string;
  status: 'open' | 'answered' | 'resolved';
  answerText?: string;
  isFaq: boolean;
  createdAt: string;
}

export function LmsCourses() {
  const queryClient = useQueryClient();
  const [selectedCourseId, setSelectedCourseId] = useState<string>('crs_demo_phy10');
  const [activeTab, setActiveTab] = useState<'curriculum' | 'discussions' | 'doubts' | 'push_notes'>('curriculum');

  // Push Note Form state
  const [pushTitle, setPushTitle] = useState('');
  const [pushContent, setPushContent] = useState('');

  // Ask Doubt Form state
  const [doubtText, setDoubtText] = useState('');

  // 1. Fetch Courses list
  const { data: coursesData, isLoading: coursesLoading } = useQuery({
    queryKey: ['lms', 'courses'],
    queryFn: async () => api.get<{ items: CourseItem[] }>('/api/lms/courses'),
  });

  // 2. Fetch Selected Course Detail
  const { data: courseDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['lms', 'course', selectedCourseId],
    queryFn: async () => api.get<CourseDetailResponse>(`/api/lms/courses/${selectedCourseId}?studentId=stu_0001`),
    enabled: !!selectedCourseId,
  });

  // 3. Fetch Discussions
  const { data: discData } = useQuery({
    queryKey: ['lms', 'discussions', selectedCourseId],
    queryFn: async () => api.get<{ items: DiscussionThread[] }>(`/api/lms/courses/${selectedCourseId}/discussions`),
    enabled: !!selectedCourseId && activeTab === 'discussions',
  });

  // 4. Fetch Doubts
  const { data: doubtsData } = useQuery({
    queryKey: ['lms', 'doubts', selectedCourseId],
    queryFn: async () => api.get<{ items: DoubtItem[] }>(`/api/lms/courses/${selectedCourseId}/doubts`),
    enabled: !!selectedCourseId && activeTab === 'doubts',
  });

  // Mark Item Progress Mutation
  const progressMutation = useMutation({
    mutationFn: async ({ itemId, status }: { itemId: string; status: string }) => {
      return api.post(`/api/lms/courses/${selectedCourseId}/items/${itemId}/progress`, {
        studentId: 'stu_0001',
        status,
        timeSpentSeconds: 120,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lms', 'course', selectedCourseId] });
    },
  });

  // Push Note Mutation
  const pushNoteMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ success: boolean; message: string }>(`/api/lms/courses/${selectedCourseId}/push-notes`, {
        title: pushTitle,
        noteContent: pushContent,
        sectionId: 'sec_101',
      });
    },
    onSuccess: (res) => {
      alert(res.message);
      setPushTitle('');
      setPushContent('');
      setActiveTab('curriculum');
    },
  });

  // Submit Doubt Mutation
  const doubtMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/api/lms/courses/${selectedCourseId}/doubts`, {
        studentId: 'stu_0001',
        teacherStaffId: 'stf_01',
        doubtText,
      });
    },
    onSuccess: () => {
      alert('Your question has been routed directly to your subject teacher.');
      setDoubtText('');
      queryClient.invalidateQueries({ queryKey: ['lms', 'doubts', selectedCourseId] });
    },
  });

  const coursesList = coursesData?.items || [];
  const currentCourse = courseDetail?.course;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 bg-[var(--paper)] border border-[var(--color-border)] rounded text-[var(--accent)]">
              <BookOpen className="w-5 h-5" strokeWidth={1.5} />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
                LMS Courses & Learning Studio
              </h1>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Integrated Moodle-style curriculum spaces, rich notes with KaTeX, video lessons, doubt forums, and certificates.
              </p>
            </div>
          </div>
        </div>

        {/* Course Switcher */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-mono text-[var(--ink-muted)] uppercase">Course Space:</label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="bg-[var(--paper)] border border-[var(--color-border)] rounded px-3 py-1.5 text-xs font-sans text-[var(--ink)] focus:outline-none"
          >
            {coursesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.code})
              </option>
            ))}
            {coursesList.length === 0 && <option value="crs_demo_phy10">Class 10 Physics: Electromagnetism (PHY10)</option>}
          </select>
        </div>
      </div>

      {coursesLoading || detailLoading ? (
        <div className="py-20 flex justify-center">
          <Spinner label="Loading courses..." />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Course Banner Card */}
          <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Badge tone="brass" className="font-mono text-[10px]">
                    {currentCourse?.code || 'PHY-10'}
                  </Badge>
                  <span className="text-xs text-[var(--ink-muted)]">Class 10 Secondary Academic Track</span>
                </div>
                <h2 className="font-serif text-xl font-bold text-[var(--ink)]">
                  {currentCourse?.title || 'Class 10 Physics: Advanced Electromagnetism'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-1 max-w-2xl">
                  {currentCourse?.description ||
                    'Comprehensive coverage of electromagnetic induction, Lenz’s law, magnetic flux, and electrical power generation.'}
                </p>
              </div>

              {/* Progress & Certificate Block */}
              <div className="flex flex-col sm:flex-row items-center gap-4 bg-[var(--paper-subtle)] border border-[var(--color-border)] p-3 rounded">
                <div className="text-right">
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-xs text-[var(--ink-muted)]">Syllabus Completion</span>
                    <span className="font-mono text-sm font-bold text-[var(--ink)]">
                      {courseDetail?.progressPercent ?? 65}%
                    </span>
                  </div>
                  <div className="w-40 bg-[var(--color-border)] h-2 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-[var(--accent)] h-full transition-all duration-300"
                      style={{ width: `${courseDetail?.progressPercent ?? 65}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[var(--ink-muted)] mt-1 block">
                    {courseDetail?.completedItems ?? 8} of {courseDetail?.totalItems ?? 12} items completed
                  </span>
                </div>

                <a
                  href={`/api/lms/courses/${selectedCourseId}/certificate?studentId=stu_0001`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 bg-[var(--paper)] border border-[var(--color-border)] rounded text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] transition-colors"
                >
                  <Award className="w-4 h-4 text-[var(--accent)]" />
                  <span>Certificate</span>
                </a>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 border-t border-[var(--color-border)] pt-4 mt-4">
              <button
                onClick={() => setActiveTab('curriculum')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
                  activeTab === 'curriculum'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> Curriculum & Modules
              </button>
              <button
                onClick={() => setActiveTab('push_notes')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
                  activeTab === 'push_notes'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Send className="w-3.5 h-3.5" /> Push Study Notes
              </button>
              <button
                onClick={() => setActiveTab('discussions')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
                  activeTab === 'discussions'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Discussion Forum
              </button>
              <button
                onClick={() => setActiveTab('doubts')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors flex items-center gap-1.5 ${
                  activeTab === 'doubts'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" /> Doubts & FAQs
              </button>
            </div>
          </div>

          {/* TAB 1: CURRICULUM MODULES */}
          {activeTab === 'curriculum' && (
            <div className="space-y-4">
              {courseDetail?.sections && courseDetail.sections.length > 0 ? (
                courseDetail.sections.map((sec, sIdx) => (
                  <div
                    key={sec.id}
                    className={`border rounded p-4 ${
                      sec.isUnlocked
                        ? 'border-[var(--color-border)] bg-[var(--paper)]'
                        : 'border-dashed border-[var(--color-border)] bg-[var(--paper-subtle)] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)] mb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--ink-muted)]">
                          Module {sIdx + 1}:
                        </span>
                        <h3 className="font-serif text-base font-bold text-[var(--ink)]">{sec.title}</h3>
                        {!sec.isUnlocked && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[var(--alert-oxblood)] font-mono">
                            <Lock className="w-3 h-3" /> Locked (Requires prerequisites)
                          </span>
                        )}
                      </div>
                      {sec.releaseDate && (
                        <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                          Scheduled: {sec.releaseDate}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {sec.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-3 border border-[var(--color-border)] rounded bg-[var(--paper)] hover:border-[var(--ink-muted)] transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="p-1.5 rounded bg-[var(--paper-subtle)] border border-[var(--color-border)] text-[var(--ink)]">
                              {item.itemType === 'video' ? (
                                <Video className="w-4 h-4 text-blue-600" />
                              ) : item.itemType === 'quiz' ? (
                                <HelpCircle className="w-4 h-4 text-[var(--accent)]" />
                              ) : (
                                <FileText className="w-4 h-4 text-emerald-600" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-semibold text-[var(--ink)]">{item.title}</h4>
                                <Badge tone="outline" className="text-[9px] uppercase font-mono">
                                  {item.itemType.replace('_', ' ')}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-[var(--ink-muted)] mt-0.5 font-mono">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {item.durationMinutes} mins
                                </span>
                                {item.isCompleted && (
                                  <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                                    <CheckCircle2 className="w-3 h-3" /> Completed
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {item.itemType === 'quiz' ? (
                              <a
                                href={`/cbt/exam/cbt_demo_101`}
                                className="px-2.5 py-1 bg-[var(--ink)] text-[var(--paper)] text-[11px] font-semibold rounded hover:bg-[var(--accent)] transition-colors inline-flex items-center gap-1"
                              >
                                Take Quiz <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <Button
                                size="sm"
                                variant={item.isCompleted ? 'outline' : 'primary'}
                                onClick={() =>
                                  progressMutation.mutate({
                                    itemId: item.id,
                                    status: item.isCompleted ? 'viewed' : 'completed',
                                  })
                                }
                              >
                                {item.isCompleted ? 'Completed' : 'Mark Completed'}
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="border border-[var(--color-border)] rounded p-8 text-center text-xs text-[var(--ink-muted)]">
                  No modules provisioned for this course space yet. Use the course studio to add syllabus chapters.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PUSH STUDY NOTES */}
          {activeTab === 'push_notes' && (
            <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5 max-w-2xl space-y-4">
              <div>
                <h3 className="font-serif text-base font-bold text-[var(--ink)] flex items-center gap-2">
                  <Send className="w-4 h-4 text-[var(--accent)]" /> Dispatch Handouts & KaTeX Notes to Students
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-1">
                  Pushes formatted study material directly into the student and family portals with read/view tracking.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Handout Title</label>
                <Input
                  placeholder="e.g. Lenz's Law Formula Sheet & Solved Numerical Problems"
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Notes Content (Supports Markdown & KaTeX equations)
                </label>
                <textarea
                  rows={6}
                  placeholder="State Faraday's First Law: Induced EMF ε = -dΦ/dt..."
                  value={pushContent}
                  onChange={(e) => setPushContent(e.target.value)}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2.5 text-xs font-sans text-[var(--ink)] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setActiveTab('curriculum')}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={!pushTitle || !pushContent || pushNoteMutation.isPending}
                  onClick={() => pushNoteMutation.mutate()}
                >
                  {pushNoteMutation.isPending ? 'Publishing...' : 'Dispatch Notes to Class'}
                </Button>
              </div>
            </div>
          )}

          {/* TAB 3: DISCUSSIONS FORUM */}
          {activeTab === 'discussions' && (
            <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h3 className="font-serif text-base font-bold text-[var(--ink)] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[var(--accent)]" /> Course Collaboration Forum
                </h3>
                <Button size="sm" variant="outline">
                  <Plus className="w-3.5 h-3.5 mr-1" /> New Thread
                </Button>
              </div>

              <div className="space-y-3">
                {(discData?.items || []).map((th) => (
                  <div key={th.id} className="border border-[var(--color-border)] rounded p-3 bg-[var(--paper)]">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {th.isPinned && (
                          <Badge tone="brass" className="text-[10px]">
                            Pinned
                          </Badge>
                        )}
                        <h4 className="text-xs font-bold text-[var(--ink)]">{th.title}</h4>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                        {th.createdAt.substring(0, 10)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink)] mt-1.5">{th.content}</p>
                  </div>
                ))}
                {(!discData?.items || discData.items.length === 0) && (
                  <div className="text-center py-6 text-xs text-[var(--ink-muted)]">
                    No active forum threads. Be the first to start a topic.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: DOUBTS & FAQS */}
          {activeTab === 'doubts' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Ask a Doubt Form */}
              <div className="border border-[var(--color-border)] bg-[var(--paper)] rounded p-5 space-y-3">
                <h3 className="font-serif text-sm font-bold text-[var(--ink)] flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-[var(--accent)]" /> Ask Teacher a Doubt
                </h3>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Your question is directly routed to your lead subject teacher.
                </p>

                <textarea
                  rows={4}
                  placeholder="Explain why the induced current opposes the change in flux..."
                  value={doubtText}
                  onChange={(e) => setDoubtText(e.target.value)}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
                />

                <Button
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={!doubtText || doubtMutation.isPending}
                  onClick={() => doubtMutation.mutate()}
                >
                  {doubtMutation.isPending ? 'Sending...' : 'Submit Doubt to Teacher'}
                </Button>
              </div>

              {/* Resolved Doubts & FAQs list */}
              <div className="md:col-span-2 border border-[var(--color-border)] bg-[var(--paper)] rounded p-5 space-y-3">
                <h3 className="font-serif text-sm font-bold text-[var(--ink)]">
                  Course Doubts & Knowledge Base
                </h3>
                <div className="space-y-3">
                  {(doubtsData?.items || []).map((d) => (
                    <div key={d.id} className="border border-[var(--color-border)] rounded p-3 bg-[var(--paper)]">
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                        <span>Q: {d.doubtText}</span>
                        <Badge
                          tone={d.status === 'resolved' ? 'forest' : 'brass'}
                        >
                          {d.status.toUpperCase()}
                        </Badge>
                      </div>
                      {d.answerText && (
                        <div className="mt-2 p-2 bg-[var(--paper-subtle)] border-l-2 border-[var(--accent)] rounded-r text-xs text-[var(--ink)]">
                          <span className="font-bold text-[10px] text-[var(--ink-muted)] block mb-0.5">
                            Teacher Response:
                          </span>
                          {d.answerText}
                        </div>
                      )}
                    </div>
                  ))}
                  {(!doubtsData?.items || doubtsData.items.length === 0) && (
                    <div className="text-center py-6 text-xs text-[var(--ink-muted)]">
                      No doubts submitted yet for this course.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
