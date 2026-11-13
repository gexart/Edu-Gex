import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Calendar,
  Lock,
  Unlock,
  Printer,
  Download,
  FileText,
  Save,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { calculateGradeAndPoints } from '@edugex/shared';
import { api } from '../lib/api';

interface ExamItem {
  id: string;
  name: string;
  type: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface ExamScheduleItem {
  id: string;
  examId: string;
  classId: string;
  subjectId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  maxMarks: number;
  passMarks: number;
  roomNumber?: string;
  className: string;
  subjectName: string;
  subjectCode: string;
}

interface MarksRow {
  studentId: string;
  admissionNo: string;
  rollNo?: string | null;
  studentName: string;
  marksObtained: number | null;
  isAbsent: boolean;
  isExempt: boolean;
  grade: string;
  gradePoint: number;
  remarks: string;
  isLocked: boolean;
}

interface SeatingPlanItem {
  id: string;
  roomNumber: string;
  deskNumber: string;
  seatLabel: string;
  studentId: string;
  studentName: string;
  rollNo?: string;
  className: string;
  sectionName: string;
}

export function Exams() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'marks' | 'admit' | 'report' | 'analysis'>('marks');
  const [selectedExam, setSelectedExam] = useState('ex_midterm_2026');
  const [selectedSchedule, setSelectedSchedule] = useState('sch_10_eng');
  const [selectedStudentId, setSelectedStudentId] = useState('stu_0001');

  // Marks local state
  const [marksState, setMarksState] = useState<Record<string, { marks: number | null; isAbsent: boolean; isExempt: boolean; remarks: string }>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');

  // Queries
  const { data: examsList = [] } = useQuery({
    queryKey: ['exams-list'],
    queryFn: () => api.get<ExamItem[]>('/api/exams'),
  });

  const { data: schedules = [] } = useQuery({
    queryKey: ['exam-schedules', selectedExam],
    queryFn: () => api.get<ExamScheduleItem[]>(`/api/exams/${selectedExam}/schedules`),
  });

  const { data: marksData, isLoading: marksLoading } = useQuery({
    queryKey: ['exam-marks', selectedSchedule],
    queryFn: async () => {
      const res = await api.get<{
        schedule: ExamScheduleItem;
        isLocked: boolean;
        rows: MarksRow[];
      }>(`/api/exams/marks/${selectedSchedule}?sectionId=sec_cls_10_a`);

      // Initialize local state
      const initial: Record<string, { marks: number | null; isAbsent: boolean; isExempt: boolean; remarks: string }> = {};
      for (const r of res.rows) {
        initial[r.studentId] = {
          marks: r.marksObtained,
          isAbsent: r.isAbsent,
          isExempt: r.isExempt,
          remarks: r.remarks,
        };
      }
      setMarksState(initial);
      return res;
    },
    enabled: activeTab === 'marks',
  });

  const { data: seatingPlan = [] } = useQuery({
    queryKey: ['exam-seating', selectedExam],
    queryFn: () => api.get<SeatingPlanItem[]>(`/api/exams/${selectedExam}/seating-plan`),
    enabled: activeTab === 'admit',
  });

  const { data: analysisData } = useQuery({
    queryKey: ['exam-analysis', selectedExam],
    queryFn: () =>
      api.get<{
        examId: string;
        subjectWise: Array<{
          subjectName: string;
          className: string;
          maxMarks: number;
          averageMarks: number;
          passPercentage: number;
          studentCount: number;
        }>;
      }>(`/api/exams/${selectedExam}/analysis`),
    enabled: activeTab === 'analysis',
  });

  // Save Marks Mutation
  const saveMarksMutation = useMutation({
    mutationFn: (lockImmediately: boolean) => {
      const marksPayload = (marksData?.rows || []).map((r) => {
        const item = marksState[r.studentId];
        return {
          studentId: r.studentId,
          marksObtained: item?.isAbsent || item?.isExempt ? null : item?.marks,
          isAbsent: Boolean(item?.isAbsent),
          isExempt: Boolean(item?.isExempt),
          remarks: item?.remarks || '',
        };
      });

      return api.post(`/api/exams/marks/${selectedSchedule}`, {
        marks: marksPayload,
        lockImmediately,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exam-marks'] });
      setSaveSuccessMsg('Marks saved and CBSE grades computed successfully.');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    },
  });

  // Request Unlock Mutation
  const requestUnlockMutation = useMutation({
    mutationFn: () =>
      api.post(`/api/exams/marks/${selectedSchedule}/unlock-request`, {
        reason: unlockReason,
      }),
    onSuccess: () => {
      setUnlockModalOpen(false);
      setUnlockReason('');
      setSaveSuccessMsg('Unlock request submitted to Principal for moderation.');
    },
  });

  const handleMarkChange = (studentId: string, val: string, maxMarks: number) => {
    const num = val === '' ? null : Math.max(0, Math.min(maxMarks, parseFloat(val)));
    setMarksState((prev) => ({
      ...prev,
      [studentId]: {
        marks: num,
        isAbsent: false,
        isExempt: false,
        remarks: prev[studentId]?.remarks || '',
      },
    }));
  };

  const currentSchedule = schedules.find((s) => s.id === selectedSchedule);
  const isLocked = Boolean(marksData?.isLocked);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations, Grading & Report Cards"
        description="Term assessments, spreadsheet marks entry, CBSE 9-point grading scale, automated admit cards and letterhead report cards."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => window.print()}
            >
              Print
            </Button>
          </div>
        }
      />

      {saveSuccessMsg && (
        <div className="p-3 bg-[var(--forest)]/10 text-[var(--forest)] border border-[var(--forest)]/30 rounded text-sm flex items-center justify-between">
          <span>{saveSuccessMsg}</span>
          <button onClick={() => setSaveSuccessMsg('')} className="text-xs uppercase font-mono tracking-wider">Dismiss</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('marks')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'marks'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          Marks Spreadsheet & Grading
        </button>
        <button
          onClick={() => setActiveTab('admit')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'admit'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <FileText className="w-4 h-4" strokeWidth={1.5} />
          Hall Tickets & Seating Plan
        </button>
        <button
          onClick={() => setActiveTab('report')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'report'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Award className="w-4 h-4" strokeWidth={1.5} />
          A4 Printable Report Card
        </button>
        <button
          onClick={() => setActiveTab('analysis')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'analysis'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" strokeWidth={1.5} />
          Principal Result Analytics
        </button>
      </div>

      {/* TAB 1: MARKS SPREADSHEET */}
      {activeTab === 'marks' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Examination</label>
                <select
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
                >
                  {examsList.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Subject Schedule</label>
                <select
                  value={selectedSchedule}
                  onChange={(e) => setSelectedSchedule(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
                >
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subjectName} ({s.className}) - Max: {s.maxMarks}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isLocked ? (
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 text-xs bg-[var(--oxblood)]/10 text-[var(--oxblood)] rounded border border-[var(--oxblood)]/30 font-mono flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Marks Locked
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => setUnlockModalOpen(true)}>
                    Request Unlock
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 text-xs bg-[var(--forest)]/10 text-[var(--forest)] rounded border border-[var(--forest)]/30 font-mono flex items-center gap-1.5">
                    <Unlock className="w-3.5 h-3.5" /> Entry Open
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Save className="w-4 h-4" strokeWidth={1.5} />}
                    loading={saveMarksMutation.isPending}
                    onClick={() => saveMarksMutation.mutate(true)}
                  >
                    Submit & Lock Marks
                  </Button>
                </div>
              )}
            </div>
          </div>

          {marksLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading student marks ledger…" />
            </div>
          ) : !marksData?.rows || marksData.rows.length === 0 ? (
            <EmptyState title="No marks entered" description="No student records match this schedule." />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3 w-16">Roll</th>
                    <th className="py-2.5 px-3 w-32">Adm No</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3 w-40 text-right">Marks (Max: {currentSchedule?.maxMarks ?? 100})</th>
                    <th className="py-2.5 px-3 text-center w-28">CBSE Grade</th>
                    <th className="py-2.5 px-3 text-center w-24">Grade Point</th>
                    <th className="py-2.5 px-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {marksData.rows.map((r) => {
                    const local = marksState[r.studentId];
                    const marksVal = local?.marks ?? r.marksObtained;
                    const isAbs = local?.isAbsent ?? r.isAbsent;
                    const isEx = local?.isExempt ?? r.isExempt;
                    const { grade, gradePoint } = calculateGradeAndPoints(
                      marksVal,
                      currentSchedule?.maxMarks ?? 100,
                      isAbs,
                      isEx
                    );

                    return (
                      <tr key={r.studentId} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="py-2 px-3 font-mono text-xs tabular-nums text-[var(--muted-ink)]">{r.rollNo || '-'}</td>
                        <td className="py-2 px-3 font-mono text-xs">{r.admissionNo}</td>
                        <td className="py-2 px-3 font-medium text-[var(--ink)]">{r.studentName}</td>
                        <td className="py-2 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              disabled={isLocked || isAbs || isEx}
                              value={marksVal !== null && marksVal !== undefined ? marksVal : ''}
                              onChange={(e) => handleMarkChange(r.studentId, e.target.value, currentSchedule?.maxMarks ?? 100)}
                              className="w-20 h-8 px-2 text-right font-mono text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded focus:outline-none focus:ring-1 focus:ring-[var(--brass)]"
                              placeholder="0"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setMarksState((prev) => ({
                                  ...prev,
                                  [r.studentId]: {
                                    marks: null,
                                    isAbsent: !isAbs,
                                    isExempt: false,
                                    remarks: prev[r.studentId]?.remarks || '',
                                  },
                                }))
                              }
                              className={`px-1.5 py-1 text-[10px] font-mono uppercase rounded border ${
                                isAbs
                                  ? 'bg-[var(--oxblood)] text-white border-[var(--oxblood)]'
                                  : 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)]'
                              }`}
                            >
                              AB
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className={`px-2 py-0.5 text-xs font-mono font-bold rounded border ${
                            grade.startsWith('A')
                              ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30'
                              : grade.startsWith('B')
                              ? 'bg-blue-500/10 text-blue-700 border-blue-500/30'
                              : grade.startsWith('C') || grade === 'D'
                              ? 'bg-[var(--brass)]/10 text-[var(--brass)] border-[var(--brass)]/30'
                              : 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                          }`}>
                            {grade}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-medium tabular-nums">{gradePoint.toFixed(1)}</td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Teacher feedback"
                            value={local?.remarks ?? r.remarks}
                            onChange={(e) =>
                              setMarksState((prev) => ({
                                ...prev,
                                [r.studentId]: {
                                  marks: prev[r.studentId]?.marks ?? r.marksObtained,
                                  isAbsent: prev[r.studentId]?.isAbsent ?? r.isAbsent,
                                  isExempt: prev[r.studentId]?.isExempt ?? r.isExempt,
                                  remarks: e.target.value,
                                },
                              }))
                            }
                            className="w-full h-8 px-2 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HALL TICKETS & SEATING PLAN */}
      {activeTab === 'admit' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between">
            <div className="flex items-center gap-3">
              <label className="text-xs uppercase font-mono text-[var(--muted-ink)]">Candidate Hall Ticket</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
              >
                <option value="stu_0001">Aarav Sharma (Roll: 1 - Class 10-A)</option>
                <option value="stu_0002">Diya Verma (Roll: 2 - Class 10-A)</option>
                <option value="stu_0003">Vivaan Gupta (Roll: 3 - Class 10-A)</option>
              </select>
            </div>

            <a
              href={`/api/exams/${selectedExam}/admit-card/${selectedStudentId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--ink)] text-[var(--surface)] rounded hover:opacity-90 transition-opacity"
            >
              <Download className="w-3.5 h-3.5" /> Download Admit Card PDF
            </a>
          </div>

          {/* Automated Seating Plan Table */}
          <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
            <div className="p-3 bg-[var(--paper)] border-b border-[var(--hairline)] flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[var(--ink)]">
                Automated Examination Hall Seating Arrangement
              </h3>
              <span className="text-xs text-[var(--muted-ink)] font-mono">{seatingPlan.length} Desks Allocated</span>
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--paper)]/50 border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                  <th className="py-2.5 px-3">Examination Hall / Room</th>
                  <th className="py-2.5 px-3">Desk Number</th>
                  <th className="py-2.5 px-3">Seat Code</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Roll No</th>
                  <th className="py-2.5 px-3">Class</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)] font-mono text-xs">
                {seatingPlan.slice(0, 15).map((sp) => (
                  <tr key={sp.id} className="hover:bg-[var(--paper)]/50">
                    <td className="py-2 px-3 font-sans font-medium text-[var(--ink)]">{sp.roomNumber}</td>
                    <td className="py-2 px-3 text-[var(--brass)] font-semibold">{sp.deskNumber}</td>
                    <td className="py-2 px-3">{sp.seatLabel}</td>
                    <td className="py-2 px-3 font-sans text-[var(--ink)]">{sp.studentName}</td>
                    <td className="py-2 px-3">{sp.rollNo || '-'}</td>
                    <td className="py-2 px-3 font-sans">{sp.className} - {sp.sectionName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: A4 PRINTABLE REPORT CARD */}
      {activeTab === 'report' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between">
            <div className="flex items-center gap-3">
              <label className="text-xs uppercase font-mono text-[var(--muted-ink)]">Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
              >
                <option value="stu_0001">Aarav Sharma (Class 10-A • Roll 1)</option>
                <option value="stu_0002">Diya Verma (Class 10-A • Roll 2)</option>
                <option value="stu_0003">Vivaan Gupta (Class 10-A • Roll 3)</option>
              </select>
            </div>

            <a
              href={`/api/exams/${selectedExam}/report-card/${selectedStudentId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--ink)] text-[var(--surface)] rounded hover:opacity-90 transition-opacity"
            >
              <Download className="w-3.5 h-3.5" /> Download Report Card PDF
            </a>
          </div>

          {/* Letterhead Preview Container */}
          <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded p-8 max-w-4xl mx-auto shadow-sm print:shadow-none print:border-none">
            {/* Header */}
            <div className="border-b-2 border-[var(--hairline)] pb-4 text-center">
              <div className="text-2xl font-serif font-bold text-[var(--ink)]">THE HERITAGE ACADEMY</div>
              <div className="text-xs text-[var(--muted-ink)] font-sans mt-0.5">
                Affiliation No: 2130842 • CBSE Secondary & Senior Secondary
              </div>
              <div className="text-xs text-[var(--muted-ink)] font-sans">
                Sector 14, Heritage Enclave, Rohini, New Delhi - 110085 • Phone: +91 11 2618 4500
              </div>
              <div className="text-sm font-mono font-bold tracking-wider text-[var(--brass)] uppercase mt-2">
                OFFICIAL ACADEMIC REPORT CARD (2026-2027)
              </div>
            </div>

            {/* Student particulars box */}
            <div className="grid grid-cols-3 gap-2 p-3 bg-[var(--paper)] border border-[var(--hairline)] rounded my-4 text-xs">
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Candidate: </span>
                <span className="font-semibold text-[var(--ink)]">Aarav Sharma</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Admission No: </span>
                <span className="font-mono">THA/2026/0001</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Class & Sec: </span>
                <span>Class 10 - Section A</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Roll Number: </span>
                <span className="font-mono">01</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Date of Birth: </span>
                <span className="font-mono">14/06/2010</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] uppercase font-mono">Attendance: </span>
                <span className="font-mono font-bold text-[var(--forest)]">95.0% (114/120 Days)</span>
              </div>
            </div>

            {/* Scholastic Table */}
            <div className="my-4">
              <div className="text-xs font-mono font-bold uppercase text-[var(--ink)] mb-1.5">
                PART 1: SCHOLASTIC PERFORMANCE
              </div>
              <table className="w-full text-left border-collapse text-xs border border-[var(--hairline)]">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] font-mono uppercase text-[var(--muted-ink)]">
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-2 text-right">Max Marks</th>
                    <th className="py-2 px-2 text-right">Marks Obtained</th>
                    <th className="py-2 px-2 text-center">CBSE Grade</th>
                    <th className="py-2 px-3 text-right">Grade Point</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)] font-mono">
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium">English Core</td>
                    <td className="py-2 px-2 text-right">100</td>
                    <td className="py-2 px-2 text-right font-bold">88</td>
                    <td className="py-2 px-2 text-center text-[var(--forest)] font-bold">A2</td>
                    <td className="py-2 px-3 text-right">9.0</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium">Mathematics</td>
                    <td className="py-2 px-2 text-right">100</td>
                    <td className="py-2 px-2 text-right font-bold">96</td>
                    <td className="py-2 px-2 text-center text-[var(--forest)] font-bold">A1</td>
                    <td className="py-2 px-3 text-right">10.0</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium">Science</td>
                    <td className="py-2 px-2 text-right">100</td>
                    <td className="py-2 px-2 text-right font-bold">91</td>
                    <td className="py-2 px-2 text-center text-[var(--forest)] font-bold">A1</td>
                    <td className="py-2 px-3 text-right">10.0</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium">Social Science</td>
                    <td className="py-2 px-2 text-right">100</td>
                    <td className="py-2 px-2 text-right font-bold">84</td>
                    <td className="py-2 px-2 text-center text-[var(--forest)] font-bold">A2</td>
                    <td className="py-2 px-3 text-right">9.0</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium">Hindi Course-A</td>
                    <td className="py-2 px-2 text-right">100</td>
                    <td className="py-2 px-2 text-right font-bold">82</td>
                    <td className="py-2 px-2 text-center text-[var(--forest)] font-bold">A2</td>
                    <td className="py-2 px-3 text-right">9.0</td>
                  </tr>
                  <tr className="bg-[var(--paper)] font-bold border-t-2 border-[var(--hairline)]">
                    <td className="py-2.5 px-3 font-sans uppercase">Total / Cumulative Result</td>
                    <td className="py-2.5 px-2 text-right">500</td>
                    <td className="py-2.5 px-2 text-right">441 (88.2%)</td>
                    <td className="py-2.5 px-2 text-center text-[var(--forest)]">PASSED</td>
                    <td className="py-2.5 px-3 text-right">CGPA: 9.4</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Remarks */}
            <div className="p-3 bg-[var(--paper)] border border-[var(--hairline)] rounded my-4 text-xs space-y-1">
              <div>
                <span className="font-mono uppercase text-[var(--muted-ink)]">Class Teacher Remarks: </span>
                <span className="font-medium text-[var(--ink)]">Exemplary academic dedication and peer collaboration. Strong logical skills.</span>
              </div>
              <div>
                <span className="font-mono uppercase text-[var(--muted-ink)]">Principal Remarks: </span>
                <span className="font-medium text-[var(--ink)]">Promoted to the next academic level with Merit Honors.</span>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-8 flex items-center justify-between text-xs text-[var(--muted-ink)] font-mono border-t border-[var(--hairline)] mt-6">
              <div className="text-center">
                <div className="w-36 border-b border-[var(--muted-ink)] mb-1"></div>
                Class Teacher
              </div>
              <div className="text-center">
                <div className="w-36 border-b border-[var(--muted-ink)] mb-1"></div>
                Parent / Guardian
              </div>
              <div className="text-center">
                <div className="w-36 border-b border-[var(--muted-ink)] mb-1"></div>
                Principal & School Seal
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PRINCIPAL RESULT ANALYTICS */}
      {activeTab === 'analysis' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {analysisData?.subjectWise.map((sw, idx) => (
              <div key={idx} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-[var(--ink)]">{sw.subjectName}</span>
                  <Badge tone="neutral">{sw.className}</Badge>
                </div>
                <div className="flex items-baseline justify-between pt-2 border-t border-[var(--hairline)]">
                  <div>
                    <div className="text-[10px] uppercase font-mono text-[var(--muted-ink)]">Class Average</div>
                    <div className="text-lg font-bold font-mono text-[var(--ink)]">{sw.averageMarks} / {sw.maxMarks}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase font-mono text-[var(--forest)]">Pass Rate</div>
                    <div className="text-lg font-bold font-mono text-[var(--forest)]">{sw.passPercentage}%</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unlock Request Modal */}
      <Modal
        open={unlockModalOpen}
        onOpenChange={setUnlockModalOpen}
        title="Request Marks Entry Unlock"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--muted-ink)]">
            This marks sheet is currently locked. Submitting an unlock request will alert the Principal and log an entry in the institutional audit trail.
          </p>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Justification Reason</label>
            <textarea
              rows={3}
              placeholder="e.g. Scrutiny re-totaling error in question 4 for roll no 12"
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setUnlockModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={requestUnlockMutation.isPending}
              onClick={() => requestUnlockMutation.mutate()}
            >
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
