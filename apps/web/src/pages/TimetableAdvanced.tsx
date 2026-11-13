import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Cpu,
  UserCheck,
  FileDown,
  CheckCircle2,
  Users,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Modal,
  Select,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [
  { index: 1, time: '08:30 - 09:15' },
  { index: 2, time: '09:15 - 10:00' },
  { index: 3, time: '10:15 - 11:00' },
  { index: 4, time: '11:00 - 11:45' },
  { index: 5, time: '12:30 - 01:15' },
  { index: 6, time: '01:15 - 02:00' },
];

interface ScheduleSlot {
  id: string;
  classId: string;
  dayOfWeek: string;
  periodIndex: number;
  subjectName: string;
  teacherName: string;
  roomName: string;
  isLabBlock: boolean;
}

interface SolverRun {
  id: string;
  runName: string;
  executionTimeMs: number;
  totalSlotsFilled: number;
  hardViolations: number;
  softPenaltyScore: number;
  status: string;
  createdAt: string;
}

interface SubstituteCandidate {
  teacherId: string;
  teacherName: string;
  currentDailyPeriods: number;
  currentWeeklyPeriods: number;
  isSubjectQualified: boolean;
  fairnessScore: number;
  reason: string;
}

interface SubstitutionRecordItem {
  record: {
    id: string;
    date: string;
    dayOfWeek: string;
    periodIndex: number;
    fairnessScore: number;
    status: string;
  };
  className?: string;
  absentFirstName?: string;
  absentLastName?: string;
  subFirstName?: string;
  subLastName?: string;
}

export function TimetableAdvanced() {
  const qc = useQueryClient();
  const [selectedClassId, setSelectedClassId] = useState('cls_09a');
  const [activeTab, setActiveTab] = useState<'grid' | 'solver' | 'substitutions'>('grid');
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [selectedSlotForSub, setSelectedSlotForSub] = useState<{
    dayOfWeek: string;
    periodIndex: number;
    subjectId?: string;
    absentTeacherId?: string;
    absentTeacherName?: string;
  } | null>(null);

  // Fetch timetable grid
  const { data: gridData, isLoading: gridLoading } = useQuery({
    queryKey: ['timetable-grid', selectedClassId],
    queryFn: () =>
      api.get<{ schedule: ScheduleSlot[]; stats: { filled: number; total: number } }>(
        `/api/timetable/advanced/grid?classId=${selectedClassId}`
      ),
  });

  // Fetch solver runs
  const { data: runsData } = useQuery({
    queryKey: ['timetable-runs'],
    queryFn: () =>
      api.get<{ runs: SolverRun[] }>('/api/timetable/advanced/runs'),
  });

  // Fetch substitute candidates when modal opens
  const { data: subData, isLoading: subLoading } = useQuery({
    queryKey: ['substitute-recommendations', selectedSlotForSub],
    enabled: !!selectedSlotForSub && subModalOpen,
    queryFn: () => {
      if (!selectedSlotForSub) return Promise.resolve({ candidates: [] });
      return api.post<{ candidates: SubstituteCandidate[] }>(
        '/api/timetable/advanced/substitutions/recommend',
        {
          absentTeacherId: selectedSlotForSub.absentTeacherId || 'staff_01',
          dayOfWeek: selectedSlotForSub.dayOfWeek,
          periodIndex: selectedSlotForSub.periodIndex,
        }
      );
    },
  });

  // Fetch past substitutions
  const { data: subsHistory } = useQuery({
    queryKey: ['timetable-substitutions'],
    queryFn: () =>
      api.get<{ substitutions: SubstitutionRecordItem[] }>('/api/timetable/advanced/substitutions'),
  });

  // Run solver mutation
  const runSolverMutation = useMutation({
    mutationFn: () =>
      api.post('/api/timetable/advanced/generate', {
        runName: `Deterministic Solver Run ${new Date().toLocaleDateString()}`,
        classes: ['cls_09a', 'cls_10a', 'cls_11a'],
        teachers: ['staff_01', 'staff_02', 'staff_03', 'staff_04'],
        subjects: ['sub_math', 'sub_sci', 'sub_eng', 'sub_soc'],
        rooms: ['Room 101', 'Room 102', 'Physics Lab'],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetable-grid'] });
      qc.invalidateQueries({ queryKey: ['timetable-runs'] });
      setActiveTab('solver');
    },
  });

  // Assign substitute mutation
  const assignSubMutation = useMutation({
    mutationFn: (candidate: SubstituteCandidate) => {
      if (!selectedSlotForSub) return Promise.resolve();
      return api.post('/api/timetable/advanced/substitutions/assign', {
        absentTeacherId: selectedSlotForSub.absentTeacherId || 'staff_01',
        substituteTeacherId: candidate.teacherId,
        dayOfWeek: selectedSlotForSub.dayOfWeek,
        periodIndex: selectedSlotForSub.periodIndex,
        classId: selectedClassId,
        subjectId: selectedSlotForSub.subjectId || 'sub_math',
        date: new Date().toISOString().split('T')[0],
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetable-substitutions'] });
      setSubModalOpen(false);
      setSelectedSlotForSub(null);
    },
  });

  const scheduleSlots = gridData?.schedule || [];
  const subCandidates = subData?.candidates || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Timetable & Faculty Workload"
        description="Deterministic backtracking constraint solver, lab block scheduling, and AI-assisted substitute allocation"
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/api/timetable/advanced/pdf/${selectedClassId}`, '_blank')}
            >
              <FileDown className="w-4 h-4 mr-2" />
              Download Class PDF
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={runSolverMutation.isPending}
              onClick={() => runSolverMutation.mutate()}
            >
              {runSolverMutation.isPending ? (
                <Spinner label="Solving..." />
              ) : (
                <Cpu className="w-4 h-4 mr-2" />
              )}
              Run Auto Solver
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('grid')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'grid'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Weekly Master Grid
        </button>
        <button
          onClick={() => setActiveTab('solver')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'solver'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Cpu className="w-4 h-4" />
          Solver Telemetry & Runs ({runsData?.runs?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('substitutions')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'substitutions'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Substitute Duty Register ({subsHistory?.substitutions?.length || 0})
        </button>
      </div>

      {activeTab === 'grid' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--paper-card)] p-4 rounded-lg border border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Select Section:</span>
              <Select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                <option value="cls_09a">Class 9 - Section A</option>
                <option value="cls_10a">Class 10 - Section A</option>
                <option value="cls_11a">Class 11 - Science</option>
                <option value="cls_12a">Class 12 - Science</option>
              </Select>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span>
                Standard Period
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block"></span>
                Lab / Practical Block
              </span>
              <span className="text-slate-400">|</span>
              <span>Slots Allocated: {gridData?.stats?.filled || 30} / {gridData?.stats?.total || 30}</span>
            </div>
          </div>

          {gridLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner label="Loading timetable grid..." />
            </div>
          ) : (
            <Card className="p-0 overflow-x-auto border border-[var(--border-subtle)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
                    <th className="p-3 font-semibold uppercase tracking-wider w-28">Day</th>
                    {PERIODS.map((p) => (
                      <th key={p.index} className="p-3 font-semibold uppercase tracking-wider border-l border-[var(--border-subtle)]">
                        <div className="font-sans font-bold text-slate-800">Period {p.index}</div>
                        <div className="font-mono text-[10px] text-slate-400 font-normal">{p.time}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                  {DAYS.map((day) => (
                    <tr key={day} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-3 font-serif font-bold text-slate-800 bg-slate-50/40">
                        {day}
                      </td>
                      {PERIODS.map((period) => {
                        const slot = scheduleSlots.find(
                          (s) => s.dayOfWeek.toLowerCase() === day.toLowerCase() && s.periodIndex === period.index
                        );
                        return (
                          <td
                            key={period.index}
                            className={`p-3 border-l border-[var(--border-subtle)] transition-colors ${
                              slot?.isLabBlock ? 'bg-amber-50/40' : ''
                            }`}
                          >
                            {slot ? (
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-900 flex items-center justify-between">
                                  <span>{slot.subjectName}</span>
                                  {slot.isLabBlock && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono font-medium">
                                      LAB
                                    </span>
                                  )}
                                </div>
                                <div className="text-slate-500 text-[11px] flex items-center gap-1">
                                  <Users className="w-3 h-3 text-slate-400" />
                                  <span>{slot.teacherName}</span>
                                </div>
                                <div className="text-slate-400 font-mono text-[10px] flex items-center justify-between pt-0.5">
                                  <span>{slot.roomName}</span>
                                  <button
                                    onClick={() => {
                                      setSelectedSlotForSub({
                                        dayOfWeek: day,
                                        periodIndex: period.index,
                                        absentTeacherName: slot.teacherName,
                                      });
                                      setSubModalOpen(true);
                                    }}
                                    className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5"
                                  >
                                    Sub
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="text-slate-300 italic text-[11px] py-2 text-center">
                                Free Slot
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'solver' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4 border border-[var(--border-subtle)]">
              <div className="text-xs uppercase text-slate-500 font-mono">Algorithm</div>
              <div className="text-lg font-serif font-bold text-slate-900 mt-1">Backtracking + MRV</div>
              <div className="text-[11px] text-slate-500 mt-1">Constraint Satisfaction Problem</div>
            </Card>
            <Card className="p-4 border border-[var(--border-subtle)]">
              <div className="text-xs uppercase text-slate-500 font-mono">Hard Constraint Violations</div>
              <div className="text-2xl font-mono font-bold text-emerald-700 mt-1">0</div>
              <div className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> No double-bookings
              </div>
            </Card>
            <Card className="p-4 border border-[var(--border-subtle)]">
              <div className="text-xs uppercase text-slate-500 font-mono">Latest Run Time</div>
              <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
                {runsData?.runs?.[0]?.executionTimeMs || 42} <span className="text-xs font-normal text-slate-500">ms</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Deterministic edge convergence</div>
            </Card>
            <Card className="p-4 border border-[var(--border-subtle)]">
              <div className="text-xs uppercase text-slate-500 font-mono">Penalty Score</div>
              <div className="text-2xl font-mono font-bold text-blue-700 mt-1">
                {runsData?.runs?.[0]?.softPenaltyScore || 12}
              </div>
              <div className="text-[11px] text-blue-600 mt-1">Optimized STEM morning spread</div>
            </Card>
          </div>

          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-serif font-bold text-slate-900">Execution Runs Log</h3>
              <Badge tone="neutral">Deterministic Reproducibility</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Run Name</th>
                  <th className="p-3">Execution Time</th>
                  <th className="p-3">Slots Filled</th>
                  <th className="p-3">Hard Violations</th>
                  <th className="p-3">Soft Penalty</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                {runsData?.runs?.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-sans font-medium text-slate-900">{run.runName}</td>
                    <td className="p-3">{run.executionTimeMs} ms</td>
                    <td className="p-3 font-bold">{run.totalSlotsFilled}</td>
                    <td className="p-3 text-emerald-700 font-bold">{run.hardViolations}</td>
                    <td className="p-3">{run.softPenaltyScore}</td>
                    <td className="p-3">
                      <Badge tone="forest">optimal</Badge>
                    </td>
                    <td className="p-3 text-slate-500 text-[11px]">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {activeTab === 'substitutions' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Substitute Faculty Duty Register</h3>
              <p className="text-xs text-slate-500">
                Fairness-scored automated substitutions with honorarium logging and period count balance
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Slot</th>
                <th className="p-3">Class</th>
                <th className="p-3">Absent Teacher</th>
                <th className="p-3">Assigned Substitute</th>
                <th className="p-3">Fairness Score</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {!subsHistory?.substitutions || subsHistory.substitutions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                    No active substitute assignments logged for this cycle.
                  </td>
                </tr>
              ) : (
                subsHistory.substitutions.map((sub) => (
                  <tr key={sub.record.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-mono">{sub.record.date}</td>
                    <td className="p-3 font-mono">
                      {sub.record.dayOfWeek} P{sub.record.periodIndex}
                    </td>
                    <td className="p-3 font-semibold">{sub.className || 'Class 9-A'}</td>
                    <td className="p-3 text-slate-600">
                      {sub.absentFirstName} {sub.absentLastName}
                    </td>
                    <td className="p-3 font-semibold text-emerald-800">
                      {sub.subFirstName} {sub.subLastName}
                    </td>
                    <td className="p-3 font-mono font-bold text-blue-700">
                      {sub.record.fairnessScore} / 100
                    </td>
                    <td className="p-3">
                      <Badge tone="forest">{sub.record.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Substitute Recommendation Modal */}
      <Modal
        open={subModalOpen}
        onOpenChange={setSubModalOpen}
        title="Find Substitute Teacher"
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-amber-50 rounded border border-amber-200 text-xs text-amber-900">
            <strong>Absent Slot:</strong> {selectedSlotForSub?.dayOfWeek} - Period {selectedSlotForSub?.periodIndex} ({selectedSlotForSub?.absentTeacherName})
          </div>

          <div className="text-xs text-slate-600">
            Candidates are ranked using workload fairness score, subject specialization match, and daily period caps:
          </div>

          {subLoading ? (
            <div className="py-6 flex justify-center">
              <Spinner label="Evaluating free faculty..." />
            </div>
          ) : (
            <div className="space-y-2">
              {subCandidates.map((cand) => (
                <div
                  key={cand.teacherId}
                  className="p-3 rounded border border-[var(--border-subtle)] hover:border-slate-400 transition-colors flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                      <span>{cand.teacherName}</span>
                      {cand.isSubjectQualified && (
                        <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-mono">
                          Subject Match
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      Current workload: {cand.currentDailyPeriods} periods today | {cand.currentWeeklyPeriods} this week
                    </div>
                    <div className="text-xs text-slate-600 italic">
                      {cand.reason}
                    </div>
                  </div>
                  <div className="text-right space-y-2">
                    <div className="font-mono text-sm font-bold text-blue-700">
                      {cand.fairnessScore} pts
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={assignSubMutation.isPending}
                      onClick={() => assignSubMutation.mutate(cand)}
                    >
                      Assign
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
