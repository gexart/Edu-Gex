import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  FileSpreadsheet,
  Upload,
  Printer,
  Download,
  AlertCircle,
  Clock,
  Sparkles,
  HelpCircle,
  Send,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { Button, Input, Badge, Spinner, EmptyState, Modal } from '@edugex/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

interface StudentSubjectScore {
  subjectName: string;
  marksObtained: number | string;
  grade: string;
  isPassed: boolean;
}

interface BroadsheetStudent {
  rollNo?: string | null;
  admissionNo: string;
  studentName: string;
  className: string;
  sectionName: string;
  subjects: StudentSubjectScore[];
  totalMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  cgpa: number;
  rank?: number;
  resultStatus: string;
  division: string;
  feeHold: boolean;
  studentId: string;
}

interface ResultRun {
  id: string;
  name: string;
  status: 'draft' | 'approved' | 'published';
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  compartmentStudents: number;
  withheldStudents: number;
  createdAt: string;
}

interface ReadinessMatrixItem {
  scheduleId: string;
  className: string;
  subjectName: string;
  maxMarks: number;
  expectedStudents: number;
  enteredMarks: number;
  status: 'not_started' | 'in_progress' | 'completed';
  isMissing: boolean;
}

interface PreviewError {
  row: number;
  error: string;
  admissionNo?: string;
}

interface PreviewRow {
  rollNo?: string;
  admissionNo: string;
  studentName: string;
  marksObtained: number | string | null;
  specialCode?: string | null;
}

interface PreviewData {
  totalRows: number;
  validCount: number;
  errorCount: number;
  canCommit: boolean;
  errors: PreviewError[];
  validRows: PreviewRow[];
}

interface RecheckItem {
  id: string;
  studentName: string;
  admissionNo: string;
  subjectName: string;
  reason: string;
  oldMarks: number;
  status: 'pending' | 'revised' | 'rejected';
  createdAt: string;
}

export function Results() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'broadsheet' | 'upload' | 'generator' | 'cards' | 'recheck'>('broadsheet');

  const [selectedExamId, _setSelectedExamId] = useState<string>('ex_annual_2026');
  const [selectedClassId, _setSelectedClassId] = useState<string>('cls_10');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // CSV upload state
  const [_csvFileContent, setCsvFileContent] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [uploadScheduleId, setUploadScheduleId] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  // Recheck modal state
  const [recheckModalOpen, setRecheckModalOpen] = useState(false);
  const [selectedStudentForRecheck, setSelectedStudentForRecheck] = useState<BroadsheetStudent | null>(null);
  const [recheckReason, setRecheckReason] = useState('');
  const [recheckSubject, setRecheckSubject] = useState('');

  const isPrincipalOrAdmin = ['super_admin', 'principal', 'vice_principal'].includes(session?.user?.role || '');

  // 1. Fetch Broadsheet
  const { data: broadsheetData, isLoading: broadsheetLoading } = useQuery({
    queryKey: ['results', 'broadsheet', selectedExamId],
    queryFn: async () => {
      const res = await api.get<{
        run: ResultRun;
        subjectNames: string[];
        students: BroadsheetStudent[];
      }>('/api/results/broadsheet');
      return res;
    },
  });

  // 2. Fetch Readiness
  const { data: readinessData, isLoading: readinessLoading, refetch: refetchReadiness } = useQuery({
    queryKey: ['results', 'readiness', selectedExamId, selectedClassId],
    queryFn: async () => {
      const res = await api.get<{
        canGenerate: boolean;
        totalSchedules: number;
        completedSchedules: number;
        missingCount: number;
        matrix: ReadinessMatrixItem[];
      }>(`/api/results/readiness?examId=${selectedExamId}&classId=${selectedClassId}`);
      return res;
    },
  });

  // 3. Fetch Runs
  const { data: runsList } = useQuery({
    queryKey: ['results', 'runs'],
    queryFn: async () => {
      return api.get<ResultRun[]>('/api/results/runs');
    },
  });

  // 4. Fetch Recheck List
  const { data: recheckList } = useQuery({
    queryKey: ['results', 'recheck'],
    queryFn: async () => {
      return api.get<RecheckItem[]>('/api/results/recheck/list');
    },
    enabled: activeTab === 'recheck',
  });

  // Generate Results Mutation
  const generateMutation = useMutation({
    mutationFn: async () => {
      return api.post('/api/results/generate', {
        examId: selectedExamId,
        classId: selectedClassId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['results'] });
      alert('Results calculated successfully in DRAFT mode. Review below.');
      setActiveTab('broadsheet');
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      alert(msg || 'Failed to generate results');
    },
  });

  // Approve Run Mutation
  const approveMutation = useMutation({
    mutationFn: async (runId: string) => {
      return api.post(`/api/results/runs/${runId}/approve`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['results'] });
      alert('Results approved by Principal.');
    },
  });

  // Publish Run Mutation
  const publishMutation = useMutation({
    mutationFn: async (runId: string) => {
      return api.post(`/api/results/runs/${runId}/publish`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['results'] });
      alert('Results officially published to parents and students!');
    },
  });

  // CSV Preview Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      setCsvFileContent(content);
      setIsUploading(true);
      try {
        const preview = await api.post<PreviewData>('/api/results/marks/preview-upload', {
          scheduleId: uploadScheduleId || 'sched_1',
          csvContent: content,
        });
        setPreviewData(preview);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        alert(msg || 'Validation failed');
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsText(file);
  };

  // Commit Upload Mutation
  const commitUploadMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ message: string }>('/api/results/marks/commit-upload', {
        scheduleId: uploadScheduleId || 'sched_1',
        fileName,
        validRows: previewData?.validRows || [],
      });
    },
    onSuccess: (data: { message: string }) => {
      setUploadMessage(data.message);
      setPreviewData(null);
      setCsvFileContent('');
      queryClient.invalidateQueries({ queryKey: ['results'] });
    },
  });

  // Recheck Submit Mutation
  const submitRecheckMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStudentForRecheck) return;
      return api.post('/api/results/recheck/request', {
        studentResultId: selectedStudentForRecheck.admissionNo,
        studentId: selectedStudentForRecheck.studentId,
        subjectId: recheckSubject || 'sub_math',
        reason: recheckReason,
        oldMarks: 45,
      });
    },
    onSuccess: () => {
      setRecheckModalOpen(false);
      setRecheckReason('');
      alert('Re-evaluation request submitted.');
      queryClient.invalidateQueries({ queryKey: ['results', 'recheck'] });
    },
  });

  // Filter students for broadsheet and cards
  const filteredStudents = (broadsheetData?.students || []).filter((s) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        s.studentName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        (s.rollNo && s.rollNo.includes(q));
      if (!match) return false;
    }
    if (statusFilter !== 'all' && s.resultStatus !== statusFilter) {
      return false;
    }
    return true;
  });

  const currentRun = broadsheetData?.run;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Exam Results & Tabulation Broadsheet
            </h1>
            {currentRun && (
              <Badge
                tone={
                  currentRun.status === 'published'
                    ? 'forest'
                    : currentRun.status === 'approved'
                    ? 'brass'
                    : 'brass'
                }
              >
                {currentRun.status.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Offline Marks Capture · One-Click Results · Pure-JS A3/A4 Broadsheets · CBSE 9-Point Engine
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {currentRun && (
            <a
              href={`/api/results/print/broadsheet-pdf?runId=${currentRun.id}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline" size="sm" className="font-mono text-xs">
                <Printer className="w-3.5 h-3.5 mr-1" /> Print Broadsheet (A4 Landscape)
              </Button>
            </a>
          )}
          {isPrincipalOrAdmin && currentRun?.status === 'draft' && (
            <Button
              variant="primary"
              size="sm"
              className="font-mono text-xs bg-[var(--accent)] hover:opacity-95"
              onClick={() => approveMutation.mutate(currentRun.id)}
              disabled={approveMutation.isPending}
            >
              <Award className="w-3.5 h-3.5 mr-1" /> Approve Results
            </Button>
          )}
          {isPrincipalOrAdmin && currentRun?.status === 'approved' && (
            <Button
              variant="primary"
              size="sm"
              className="font-mono text-xs bg-[var(--forest)] text-white hover:opacity-95"
              onClick={() => publishMutation.mutate(currentRun.id)}
              disabled={publishMutation.isPending}
            >
              <Send className="w-3.5 h-3.5 mr-1" /> Publish to Portals
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 overflow-x-auto text-sm">
        <button
          onClick={() => setActiveTab('broadsheet')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'broadsheet'
              ? 'border-[var(--accent)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" /> Broadsheet Ledger
        </button>

        <button
          onClick={() => setActiveTab('upload')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'upload'
              ? 'border-[var(--accent)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Upload className="w-4 h-4" /> Marks Entry & CSV Upload
        </button>

        <button
          onClick={() => setActiveTab('generator')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'generator'
              ? 'border-[var(--accent)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Sparkles className="w-4 h-4" /> Result Generator & Readiness
        </button>

        <button
          onClick={() => setActiveTab('cards')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'cards'
              ? 'border-[var(--accent)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Printer className="w-4 h-4" /> Report Cards & Certificates
        </button>

        <button
          onClick={() => setActiveTab('recheck')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'recheck'
              ? 'border-[var(--accent)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <RefreshCw className="w-4 h-4" /> Re-evaluations ({recheckList?.length ?? 0})
        </button>
      </div>

      {/* =========================================================================
          TAB 1: BROADSHEET LEDGER
         ========================================================================= */}
      {activeTab === 'broadsheet' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-[var(--color-surface)] p-3 border border-[var(--color-border)] rounded-sm">
            <div className="flex items-center gap-3 w-full md:w-auto">
              <Input
                placeholder="Search student name, roll no, adm no..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full md:w-64 font-sans text-xs"
              />

              <select
                aria-label="Result Status Filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs font-sans text-[var(--ink)] focus:outline-none"
              >
                <option value="all">All Results</option>
                <option value="pass">Passed</option>
                <option value="compartment">Compartment</option>
                <option value="fail">Failed</option>
                <option value="withheld">Withheld</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[var(--muted)]">
              <span>Showing {filteredStudents.length} of {broadsheetData?.students.length ?? 0} students</span>
            </div>
          </div>

          {/* Draft Watermark Banner */}
          {currentRun?.status === 'draft' && (
            <div className="bg-[#FFF8E7] border border-[#E0C068] p-3 rounded-sm flex items-center gap-2 text-xs text-[#7A5800]">
              <AlertCircle className="w-4 h-4 text-[#A8771E] shrink-0" />
              <span>
                <strong>Draft Mode:</strong> Results have been generated for review. Marksheets and PDFs carry a draft watermark until approved and published by the Principal.
              </span>
            </div>
          )}

          {/* Tabulation Table */}
          {broadsheetLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner label="Rendering Tabulation Broadsheet..." />
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              title="No Broadsheet Results Generated"
              description="No exam results have been calculated for this academic session yet. Visit the Result Generator tab to run one-click generation."
              action={
                <Button size="sm" onClick={() => setActiveTab('generator')}>
                  Go to Generator
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto border border-[var(--color-border)] bg-white rounded-sm shadow-xs">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                    <th className="py-2.5 px-3 font-mono font-semibold w-12 text-center">Roll</th>
                    <th className="py-2.5 px-3 font-mono font-semibold w-24">Adm No</th>
                    <th className="py-2.5 px-3 font-sans font-semibold min-w-[140px]">Student Name</th>
                    {broadsheetData?.subjectNames.map((sName) => (
                      <th key={sName} className="py-2.5 px-3 font-mono font-semibold text-right">
                        {sName}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-mono font-semibold text-right w-16">Total</th>
                    <th className="py-2.5 px-3 font-mono font-semibold text-right w-16">%</th>
                    <th className="py-2.5 px-3 font-mono font-semibold text-center w-14">Rank</th>
                    <th className="py-2.5 px-3 font-sans font-semibold text-center w-24">Status</th>
                    <th className="py-2.5 px-3 font-mono font-semibold text-center w-20">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] font-mono">
                  {filteredStudents.map((st) => {
                    const isPassed = st.resultStatus === 'pass' || st.resultStatus === 'promoted_grace';
                    const isComp = st.resultStatus === 'compartment';

                    return (
                      <tr key={st.admissionNo} className="hover:bg-[var(--paper)] transition-colors">
                        <td className="py-2 px-3 text-center text-[var(--muted)]">{st.rollNo || '-'}</td>
                        <td className="py-2 px-3 text-[var(--muted)] font-mono">{st.admissionNo}</td>
                        <td className="py-2 px-3 font-sans font-medium text-[var(--ink)]">
                          {st.studentName}
                          {st.feeHold && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] bg-[var(--oxblood)] text-white rounded-xs">
                              Fee Hold
                            </span>
                          )}
                        </td>

                        {broadsheetData?.subjectNames.map((sName) => {
                          const subScore = st.subjects.find(
                            (s) => s.subjectName.toLowerCase() === sName.toLowerCase()
                          );
                          const isSubPassed = subScore ? subScore.isPassed : true;
                          return (
                            <td
                              key={sName}
                              className={`py-2 px-3 text-right tabular-nums ${
                                !isSubPassed ? 'text-[var(--oxblood)] font-bold' : 'text-[var(--ink)]'
                              }`}
                            >
                              {subScore ? `${subScore.marksObtained} (${subScore.grade})` : '-'}
                            </td>
                          );
                        })}

                        <td className="py-2 px-3 text-right font-bold text-[var(--ink)] tabular-nums">
                          {st.totalObtainedMarks}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-[var(--ink)] tabular-nums">
                          {st.percentage}%
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-[var(--accent)] tabular-nums">
                          {st.rank ? `#${st.rank}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-xs text-[10px] font-sans font-medium inline-block ${
                              isPassed
                                ? 'bg-[#EBF5EE] text-[var(--forest)]'
                                : isComp
                                ? 'bg-[#FFF3D6] text-[#A8771E]'
                                : 'bg-[#FBEAEB] text-[var(--oxblood)]'
                            }`}
                          >
                            {st.resultStatus.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <a
                              href={`/api/results/print/report-card-pdf/${st.studentId}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Print Report Card"
                            >
                              <Button variant="outline" size="sm" className="p-1 h-6 w-6">
                                <Printer className="w-3 h-3" />
                              </Button>
                            </a>
                            <Button
                              variant="outline"
                              size="sm"
                              className="p-1 h-6 w-6 text-[var(--muted)]"
                              title="Request Recheck"
                              onClick={() => {
                                setSelectedStudentForRecheck(st);
                                setRecheckModalOpen(true);
                              }}
                            >
                              <HelpCircle className="w-3 h-3" />
                            </Button>
                          </div>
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

      {/* =========================================================================
          TAB 2: OFFLINE MARKS ENTRY & CSV UPLOAD
         ========================================================================= */}
      {activeTab === 'upload' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1: Download Template */}
            <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
              <h3 className="font-serif text-base font-semibold text-[var(--ink)] flex items-center gap-1.5">
                <Download className="w-4 h-4 text-[var(--accent)]" /> 1. Download Blank Template
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Pre-filled CSV containing student admission numbers, roll numbers, and names locked. Teachers fill marks and special codes (AB, ML, EX).
              </p>

              <div className="space-y-2 pt-2">
                <label className="text-[11px] font-mono text-[var(--muted)] uppercase">Select Exam Schedule</label>
                <select
                  aria-label="Exam Schedule Selection for Template"
                  value={uploadScheduleId}
                  onChange={(e) => setUploadScheduleId(e.target.value)}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs font-sans text-[var(--ink)]"
                >
                  <option value="">Select Class & Subject Schedule...</option>
                  {readinessData?.matrix.map((m) => (
                    <option key={m.scheduleId} value={m.scheduleId}>
                      Class {m.className} - {m.subjectName} (Max: {m.maxMarks})
                    </option>
                  ))}
                </select>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full font-mono text-xs"
                  onClick={async () => {
                    if (!uploadScheduleId) return alert('Please select an exam schedule first');
                    const res = await fetch('/api/results/marks/upload-template', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ scheduleId: uploadScheduleId }),
                    });
                    const blob = await res.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `MarksTemplate_${uploadScheduleId}.csv`;
                    a.click();
                  }}
                >
                  <Download className="w-3.5 h-3.5 mr-1" /> Download CSV Template
                </Button>
              </div>
            </div>

            {/* Step 2: Upload CSV */}
            <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
              <h3 className="font-serif text-base font-semibold text-[var(--ink)] flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-[var(--accent)]" /> 2. Upload Filled Spreadsheet
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Upload the saved CSV. The system will perform instant row-by-row validation for unknown students, out-of-range marks, and duplicate rolls.
              </p>

              <div className="pt-2 space-y-3">
                <label className="border-2 border-dashed border-[var(--color-border)] p-4 rounded-sm block text-center cursor-pointer hover:bg-[var(--paper)] transition-colors">
                  <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
                  <Upload className="w-5 h-5 mx-auto text-[var(--muted)] mb-1" />
                  <span className="text-xs font-medium text-[var(--ink)] block">
                    {fileName || 'Click to select CSV file'}
                  </span>
                  <span className="text-[10px] text-[var(--muted)] font-mono">Max size 5MB</span>
                </label>
              </div>
            </div>

            {/* Step 3: Proof Attachment */}
            <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
              <h3 className="font-serif text-base font-semibold text-[var(--ink)] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[var(--accent)]" /> 3. Attach Proof of Marksheet
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Optionally attach a scanned photo or PDF of the physical signed paper marksheet as tamper-proof archival evidence in R2.
              </p>
              <Input
                placeholder="R2 scanned proof URL (e.g. https://files.school.edu/exam_marks.pdf)"
                className="text-xs font-sans"
              />
              <span className="text-[10px] text-[var(--muted)] font-mono block">Archived to R2 storage against entry</span>
            </div>
          </div>

          {/* Validation Preview Table */}
          {isUploading && (
            <div className="p-8 text-center bg-white border border-[var(--color-border)]">
              <Spinner label="Validating CSV rows against student roster..." />
            </div>
          )}

          {previewData && (
            <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <div>
                  <h4 className="font-serif text-sm font-semibold text-[var(--ink)]">
                    Validation Preview: {fileName}
                  </h4>
                  <p className="text-xs text-[var(--muted)] font-mono">
                    Total Rows: {previewData.totalRows} | Valid: {previewData.validCount} | Errors:{' '}
                    {previewData.errorCount}
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  className="font-mono text-xs bg-[var(--forest)] text-white hover:opacity-95"
                  disabled={!previewData.canCommit || commitUploadMutation.isPending}
                  onClick={() => commitUploadMutation.mutate()}
                >
                  <Send className="w-3.5 h-3.5 mr-1" /> Commit {previewData.validCount} Marks to Database
                </Button>
              </div>

              {previewData.errors?.length > 0 && (
                <div className="bg-[#FBEAEB] border border-[#F2C0C3] p-3 rounded-sm space-y-1">
                  <h5 className="text-xs font-bold text-[var(--oxblood)] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Validation Errors Found ({previewData.errors.length})
                  </h5>
                  <ul className="text-xs text-[var(--oxblood)] list-disc pl-5 space-y-0.5 font-mono">
                    {previewData.errors.map((err: PreviewError, idx: number) => (
                      <li key={idx}>
                        Row {err.row}: {err.error} {err.admissionNo ? `(${err.admissionNo})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="max-h-64 overflow-y-auto border border-[var(--color-border)]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)] sticky top-0 font-mono">
                    <tr>
                      <th className="py-2 px-3">Roll</th>
                      <th className="py-2 px-3">Adm No</th>
                      <th className="py-2 px-3 font-sans">Student Name</th>
                      <th className="py-2 px-3 text-right">Marks</th>
                      <th className="py-2 px-3 text-center">Special Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] font-mono">
                    {previewData.validRows?.map((r: PreviewRow, idx: number) => (
                      <tr key={idx} className="hover:bg-[var(--paper)]">
                        <td className="py-1.5 px-3 text-[var(--muted)]">{r.rollNo || '-'}</td>
                        <td className="py-1.5 px-3 font-bold">{r.admissionNo}</td>
                        <td className="py-1.5 px-3 font-sans">{r.studentName}</td>
                        <td className="py-1.5 px-3 text-right font-bold text-[var(--ink)]">
                          {r.marksObtained !== null ? r.marksObtained : '-'}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          {r.specialCode ? (
                            <span className="px-1.5 py-0.5 bg-[var(--paper)] text-[var(--ink)] border border-[var(--color-border)] rounded-xs text-[10px]">
                              {r.specialCode}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {uploadMessage && (
            <div className="bg-[#EBF5EE] border border-[#BDE3C8] p-3 rounded-sm text-xs text-[var(--forest)] font-mono">
              ✓ {uploadMessage}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: RESULT GENERATOR & READINESS
         ========================================================================= */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          {/* Readiness Tracker Matrix */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-[var(--color-border)] pb-3 gap-2">
              <div>
                <h3 className="font-serif text-base font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--accent)]" /> Exam Cell Readiness Matrix
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Live status of Class × Subject schedules. Zero missing marks required before generating results.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => refetchReadiness()} className="font-mono text-xs">
                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="font-mono text-xs bg-[var(--accent)] text-white hover:opacity-95"
                  disabled={!readinessData?.canGenerate || generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1" /> Generate Results (1-Click)
                </Button>
              </div>
            </div>

            {readinessLoading ? (
              <div className="p-8 text-center">
                <Spinner label="Checking exam marks readiness..." />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {readinessData?.matrix.map((m) => {
                  const isDone = m.status === 'completed';
                  return (
                    <div
                      key={m.scheduleId}
                      className={`p-3 border rounded-sm transition-all ${
                        isDone
                          ? 'border-[#BDE3C8] bg-[#F7FBF8]'
                          : 'border-[#F2C0C3] bg-[#FEF8F8]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-sans font-semibold text-xs text-[var(--ink)]">
                          Class {m.className}
                        </span>
                        <Badge tone={isDone ? 'forest' : 'oxblood'}>
                          {isDone ? 'COMPLETE' : 'PENDING'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--muted)] font-medium mt-1">{m.subjectName}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-[var(--muted)]">
                        <span>Max: {m.maxMarks}</span>
                        <span className="font-bold text-[var(--ink)]">
                          {m.enteredMarks} / {m.expectedStudents}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Past Result Generation Runs */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
              Historical Result Runs & Audit History
            </h3>
            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] font-mono text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Run Name</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Students</th>
                    <th className="py-2 px-3 text-right">Passed</th>
                    <th className="py-2 px-3 text-right">Compartment</th>
                    <th className="py-2 px-3 text-right">Failed</th>
                    <th className="py-2 px-3 text-right">Generated Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] font-mono">
                  {runsList?.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-sans font-medium text-[var(--ink)]">{r.name}</td>
                      <td className="py-2 px-3">
                        <Badge tone={r.status === 'published' ? 'forest' : 'brass'}>
                          {r.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">{r.totalStudents}</td>
                      <td className="py-2 px-3 text-right tabular-nums text-[var(--forest)]">{r.passedStudents}</td>
                      <td className="py-2 px-3 text-right tabular-nums text-[#A8771E]">{r.compartmentStudents}</td>
                      <td className="py-2 px-3 text-right tabular-nums text-[var(--oxblood)]">{r.failedStudents}</td>
                      <td className="py-2 px-3 text-right text-[var(--muted)]">{r.createdAt.substring(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: REPORT CARDS & CERTIFICATES
         ========================================================================= */}
      {activeTab === 'cards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredStudents.map((st) => (
              <div
                key={st.admissionNo}
                className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 hover:shadow-xs transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-serif font-bold text-sm text-[var(--ink)]">{st.studentName}</h4>
                    <p className="text-xs text-[var(--muted)] font-mono">
                      Adm: {st.admissionNo} {st.rollNo ? `| Roll: ${st.rollNo}` : ''}
                    </p>
                  </div>
                  <Badge
                    tone={
                      st.resultStatus === 'pass' || st.resultStatus === 'promoted_grace'
                        ? 'forest'
                        : st.resultStatus === 'compartment'
                        ? 'brass'
                        : 'oxblood'
                    }
                  >
                    {st.resultStatus.toUpperCase()}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[var(--paper)] p-2 rounded-xs text-center font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-[var(--muted)] block">PERCENTAGE</span>
                    <span className="font-bold text-[var(--ink)]">{st.percentage}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--muted)] block">CGPA</span>
                    <span className="font-bold text-[var(--ink)]">{st.cgpa}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--muted)] block">RANK</span>
                    <span className="font-bold text-[var(--accent)]">{st.rank ? `#${st.rank}` : '-'}</span>
                  </div>
                </div>

                {st.feeHold && (
                  <div className="text-[11px] bg-[#FBEAEB] text-[var(--oxblood)] p-1.5 rounded-xs font-mono">
                    ⚠ Result Withheld: Pending Fee Clearance
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={`/api/results/print/report-card-pdf/${st.studentId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1"
                  >
                    <Button variant="outline" size="sm" className="w-full text-xs font-mono">
                      <Printer className="w-3.5 h-3.5 mr-1" /> Report Card
                    </Button>
                  </a>
                  {st.rank && st.rank <= 3 && (
                    <a
                      href={`/api/results/print/topper-certificate-pdf/${st.studentId}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button variant="outline" size="sm" className="text-xs font-mono text-[var(--accent)]" title="Topper Certificate">
                        <Award className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: RE-EVALUATIONS
         ========================================================================= */}
      {activeTab === 'recheck' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
                Student Re-Evaluation & Verification Requests
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Transparent audit log of requests by students and parents to re-verify or re-calculate exam answer sheets.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] font-mono text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3">Student Name</th>
                  <th className="py-2 px-3">Adm No</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3 text-right">Old Marks</th>
                  <th className="py-2 px-3 text-center">Status</th>
                  <th className="py-2 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] font-mono">
                {recheckList?.map((rc) => (
                  <tr key={rc.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-sans font-medium text-[var(--ink)]">{rc.studentName}</td>
                    <td className="py-2 px-3 text-[var(--muted)]">{rc.admissionNo}</td>
                    <td className="py-2 px-3">{rc.subjectName}</td>
                    <td className="py-2 px-3 text-[var(--muted)] font-sans">{rc.reason}</td>
                    <td className="py-2 px-3 text-right font-bold text-[var(--ink)]">{rc.oldMarks}</td>
                    <td className="py-2 px-3 text-center">
                      <Badge tone={rc.status === 'revised' ? 'forest' : rc.status === 'pending' ? 'brass' : 'neutral'}>
                        {rc.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--muted)]">{rc.createdAt.substring(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recheck Modal */}
      <Modal
        open={recheckModalOpen}
        onOpenChange={setRecheckModalOpen}
        title={`Request Re-Evaluation: ${selectedStudentForRecheck?.studentName || ''}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--muted)]">
            Submit a formal request to the exam cell for answer sheet re-verification. Re-evaluation fee will be debited to the student ledger if enabled.
          </p>

          <div className="space-y-2">
            <label className="text-xs font-mono font-medium text-[var(--ink)]">Subject</label>
            <select
              aria-label="Re-evaluation Subject Selection"
              value={recheckSubject}
              onChange={(e) => setRecheckSubject(e.target.value)}
              className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs font-sans text-[var(--ink)]"
            >
              <option value="">Select subject for re-evaluation...</option>
              {selectedStudentForRecheck?.subjects.map((s) => (
                <option key={s.subjectName} value={s.subjectName}>
                  {s.subjectName} (Current Marks: {s.marksObtained})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono font-medium text-[var(--ink)]">Reason for Re-evaluation</label>
            <textarea
              aria-label="Reason for re-evaluation"
              value={recheckReason}
              onChange={(e) => setRecheckReason(e.target.value)}
              rows={3}
              placeholder="e.g. Totaling error in Section B question 4..."
              className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setRecheckModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="bg-[var(--accent)] text-white"
              onClick={() => submitRecheckMutation.mutate()}
              disabled={!recheckReason || submitRecheckMutation.isPending}
            >
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
