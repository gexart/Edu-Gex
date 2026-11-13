import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Grid,
  Lock,
  Package,
  Users,
  AlertTriangle,
  CheckCircle2,
  FileDown,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Select,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface DateSheetItem {
  sheet: {
    id: string;
    examId: string;
    classId: string;
    subjectId: string;
    examDate: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    maxMarks: number;
    isGapDayBefore: boolean;
  };
  className: string;
  subjectName: string;
}

interface SeatingPlanItem {
  plan: {
    id: string;
    roomNumber: string;
    deskNumber: string;
    studentId: string;
    seatLabel: string;
  };
  studentFirstName: string;
  studentLastName: string;
  studentRollNo: string;
  className: string;
}

interface InvigilationRosterItem {
  roster: {
    id: string;
    examDate: string;
    session: string;
    roomNumber: string;
    teacherId: string;
    role: string;
    honorariumPaise: number;
    attendanceStatus: string;
  };
  teacherFirstName: string;
  teacherLastName: string;
}

interface BundleLogisticsItem {
  id: string;
  bundleNumber: string;
  roomNumber: string;
  questionPaperCount: number;
  securitySealCode: string;
  status: 'sealed_vault' | 'dispatched_to_hall' | 'opened_in_room' | 'answers_collected' | 'returned_to_strongroom';
  answerSheetsReceived: number;
}

interface ElectiveClashItem {
  studentName: string;
  className: string;
  subjectA: string;
  subjectB: string;
  examDate: string;
  timeSlot: string;
}

export function ExamLogistics() {
  const qc = useQueryClient();
  const [selectedExamId, setSelectedExamId] = useState('exam_term1');
  const [activeTab, setActiveTab] = useState<'datesheets' | 'seating' | 'roster_bundles'>('datesheets');
  const [selectedRoomPdf, setSelectedRoomPdf] = useState('Room 201');

  // Fetch Date-sheets & Elective Clashes
  const { data: sheetsData, isLoading: sheetsLoading } = useQuery({
    queryKey: ['exam-datesheets', selectedExamId],
    queryFn: () =>
      api.get<{ sheets: DateSheetItem[]; clashes: ElectiveClashItem[] }>(
        `/api/exams/logistics/date-sheets/${selectedExamId}`
      ),
  });

  // Fetch Seating Plans
  const { data: seatingData, isLoading: seatingLoading } = useQuery({
    queryKey: ['exam-seating', selectedExamId],
    queryFn: () =>
      api.get<{ plans: SeatingPlanItem[] }>(
        `/api/exams/logistics/seating/${selectedExamId}`
      ),
  });

  // Fetch Invigilation Rosters
  const { data: rosterData, isLoading: rosterLoading } = useQuery({
    queryKey: ['exam-roster', selectedExamId],
    queryFn: () =>
      api.get<{ rosters: InvigilationRosterItem[] }>(
        `/api/exams/logistics/invigilation/${selectedExamId}`
      ),
  });

  // Fetch Bundle Logistics
  const { data: bundlesData, isLoading: bundlesLoading } = useQuery({
    queryKey: ['exam-bundles', selectedExamId],
    queryFn: () =>
      api.get<{ bundles: BundleLogisticsItem[] }>(
        `/api/exams/logistics/bundles/${selectedExamId}`
      ),
  });

  // Generate Seating Plan Mutation
  const generateSeatingMutation = useMutation({
    mutationFn: () =>
      api.post('/api/exams/logistics/seating/generate', {
        examId: selectedExamId,
        classAId: 'cls_09',
        classBId: 'cls_11',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exam-seating'] });
      setActiveTab('seating');
    },
  });

  // Generate Invigilation Roster Mutation
  const generateRosterMutation = useMutation({
    mutationFn: () =>
      api.post('/api/exams/logistics/invigilation/generate', {
        examId: selectedExamId,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exam-roster'] });
    },
  });

  // Update Bundle Custody Status Mutation
  const updateBundleMutation = useMutation({
    mutationFn: ({ id, status, answerSheetsReceived }: { id: string; status: string; answerSheetsReceived?: number }) =>
      api.put(`/api/exams/logistics/bundles/${id}/status`, {
        status,
        answerSheetsReceived,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exam-bundles'] });
    },
  });

  const clashes = sheetsData?.clashes || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination Logistics & Seating Command"
        description="Elective clash detection, alternating mixed-class seating generation, and tamper-sealed bundle custody"
        actions={
          <div className="flex items-center gap-3">
            <Select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
            >
              <option value="exam_term1">Term 1 Final Assessments 2026</option>
              <option value="exam_mock">Mid-Term Board Mock 2026</option>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/api/exams/logistics/seating-pdf/${selectedExamId}/${selectedRoomPdf}`, '_blank')}
            >
              <FileDown className="w-4 h-4 mr-2" />
              Room Door Slip PDF
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('datesheets')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'datesheets'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Date-Sheets & Clash Check ({sheetsData?.sheets?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('seating')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'seating'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Grid className="w-4 h-4" />
          Mixed-Class Seating Plan ({seatingData?.plans?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('roster_bundles')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'roster_bundles'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          Invigilation & Bundle Custody ({bundlesData?.bundles?.length || 0})
        </button>
      </div>

      {/* Tab 1: Date Sheets & Elective Clash Check */}
      {activeTab === 'datesheets' && (
        <div className="space-y-4">
          {/* Clash Alert Banner */}
          {clashes.length > 0 ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <h4 className="font-semibold text-red-900 text-sm">Elective Schedule Clash Detected</h4>
                <p className="text-xs text-red-700 mt-0.5">
                  The following students have overlapping examinations scheduled on the same date and time slot:
                </p>
                <div className="mt-2 space-y-1">
                  {clashes.map((c: ElectiveClashItem, idx: number) => (
                    <div key={idx} className="text-xs font-mono text-red-800">
                      • {c.studentName} ({c.className}): {c.subjectA} & {c.subjectB} on {c.examDate} ({c.timeSlot})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Elective clash matrix verified. No candidate has simultaneous examination papers scheduled.</span>
            </div>
          )}

          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Official Exam Date-Sheet</h3>
                <p className="text-xs text-slate-500 font-mono">Standardized timings with gap-day configuration</p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Timing</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Max Marks</th>
                  <th className="p-3">Prep Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {sheetsLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <Spinner label="Loading date-sheets..." />
                    </td>
                  </tr>
                ) : (
                  sheetsData?.sheets?.map((s) => (
                    <tr key={s.sheet.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-900">{s.sheet.examDate}</td>
                      <td className="p-3 font-mono text-slate-600">
                        {s.sheet.startTime} - {s.sheet.endTime}
                      </td>
                      <td className="p-3 font-semibold">{s.className || 'Class 9'}</td>
                      <td className="p-3 font-serif font-medium text-slate-900">{s.subjectName || 'Mathematics'}</td>
                      <td className="p-3 font-mono">{s.sheet.durationMinutes} mins</td>
                      <td className="p-3 font-mono font-bold">{s.sheet.maxMarks}</td>
                      <td className="p-3">
                        {s.sheet.isGapDayBefore ? (
                          <Badge tone="forest">Gap Day</Badge>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 2: Mixed-Class Seating Plan */}
      {activeTab === 'seating' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--paper-card)] p-4 rounded-lg border border-[var(--border-subtle)]">
            <div>
              <div className="font-semibold text-sm text-slate-900">Anti-Collusion Mixed Seating Engine</div>
              <div className="text-xs text-slate-500">
                Pairs alternating benches (e.g. Left: Class 9 candidate, Right: Class 11 candidate) to eliminate exam malpractice.
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                size="sm"
                disabled={generateSeatingMutation.isPending}
                onClick={() => generateSeatingMutation.mutate()}
              >
                {generateSeatingMutation.isPending ? (
                  <Spinner label="Allocating..." />
                ) : (
                  <Grid className="w-4 h-4 mr-2" />
                )}
                Generate Mixed Seating Plan
              </Button>
            </div>
          </div>

          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Allocated Examination Desks</h3>
                <p className="text-xs text-slate-500 font-mono">Sorted by examination room and bench number</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Room Slip Preview:</span>
                <Select
                  value={selectedRoomPdf}
                  onChange={(e) => setSelectedRoomPdf(e.target.value)}
                >
                  <option value="Room 201">Room 201</option>
                  <option value="Room 202">Room 202</option>
                  <option value="Room 203">Room 203</option>
                  <option value="Room 204">Room 204</option>
                </Select>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Room</th>
                  <th className="p-3">Desk #</th>
                  <th className="p-3">Seat Label</th>
                  <th className="p-3">Candidate Name</th>
                  <th className="p-3">Roll No</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {seatingLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <Spinner label="Loading seating plan..." />
                    </td>
                  </tr>
                ) : (
                  seatingData?.plans?.map((p) => {
                    const isLeft = p.plan.seatLabel.endsWith('-L');
                    return (
                      <tr key={p.plan.id} className="hover:bg-slate-50/50">
                        <td className="p-3 font-mono font-semibold">{p.plan.roomNumber}</td>
                        <td className="p-3 font-mono">Desk {p.plan.deskNumber}</td>
                        <td className="p-3 font-mono font-bold text-blue-800">{p.plan.seatLabel}</td>
                        <td className="p-3 font-medium text-slate-900">
                          {p.studentFirstName} {p.studentLastName}
                        </td>
                        <td className="p-3 font-mono text-slate-600">{p.studentRollNo || '—'}</td>
                        <td className="p-3 font-semibold">{p.className || 'Class 9'}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                              isLeft ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isLeft ? 'LEFT (Class A)' : 'RIGHT (Class B)'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 3: Invigilation Roster & Bundle Logistics */}
      {activeTab === 'roster_bundles' && (
        <div className="space-y-6">
          {/* Invigilation Roster Section */}
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Faculty Invigilation Roster</h3>
                <p className="text-xs text-slate-500">
                  Duty distribution ensuring teachers are never assigned to invigilate their own subject
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={generateRosterMutation.isPending}
                onClick={() => generateRosterMutation.mutate()}
              >
                {generateRosterMutation.isPending ? (
                  <Spinner label="Assigning..." />
                ) : (
                  <Users className="w-4 h-4 mr-2" />
                )}
                Auto-Assign Roster
              </Button>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Room</th>
                  <th className="p-3">Session</th>
                  <th className="p-3">Invigilator</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Honorarium</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {rosterLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <Spinner label="Loading roster..." />
                    </td>
                  </tr>
                ) : (
                  rosterData?.rosters?.map((r) => (
                    <tr key={r.roster.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono">{r.roster.examDate}</td>
                      <td className="p-3 font-mono font-semibold">{r.roster.roomNumber}</td>
                      <td className="p-3 capitalize font-mono">{r.roster.session}</td>
                      <td className="p-3 font-medium text-slate-900">
                        {r.teacherFirstName} {r.teacherLastName}
                      </td>
                      <td className="p-3">
                        <Badge tone="neutral">{r.roster.role}</Badge>
                      </td>
                      <td className="p-3 font-mono text-emerald-700 font-semibold">
                        ₹{(r.roster.honorariumPaise / 100).toFixed(0)}
                      </td>
                      <td className="p-3">
                        <Badge tone="forest">{r.roster.attendanceStatus}</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          {/* Bundle Logistics Section */}
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Confidential Question Paper & Answer Sheet Bundles</h3>
                <p className="text-xs text-slate-500 font-mono">Chain of custody tracking with barcode seals</p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Bundle ID</th>
                  <th className="p-3">Room</th>
                  <th className="p-3">Paper Count</th>
                  <th className="p-3">Security Seal</th>
                  <th className="p-3">Custody Status</th>
                  <th className="p-3">Answer Sheets Received</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {bundlesLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <Spinner label="Loading bundles..." />
                    </td>
                  </tr>
                ) : (
                  bundlesData?.bundles?.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-900">{b.bundleNumber}</td>
                      <td className="p-3 font-mono">{b.roomNumber}</td>
                      <td className="p-3 font-mono font-semibold">{b.questionPaperCount} papers</td>
                      <td className="p-3 font-mono text-amber-800 flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-amber-600" />
                        <span>{b.securitySealCode}</span>
                      </td>
                      <td className="p-3">
                        <Badge
                          tone={
                            b.status === 'returned_to_strongroom'
                              ? 'forest'
                              : b.status === 'sealed_vault'
                              ? 'brass'
                              : 'neutral'
                          }
                        >
                          {b.status.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono font-bold">
                        {b.answerSheetsReceived || 0} sheets
                      </td>
                      <td className="p-3">
                        {b.status !== 'returned_to_strongroom' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateBundleMutation.mutate({
                                id: b.id,
                                status: 'returned_to_strongroom',
                                answerSheetsReceived: b.questionPaperCount,
                              })
                            }
                          >
                            Return to Vault
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
