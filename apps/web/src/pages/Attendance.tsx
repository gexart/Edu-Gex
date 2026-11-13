import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  AlertTriangle,
  Printer,
  Save,
  Users,
  FileText,
  Check,
  X,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Spinner,
  EmptyState,
  Modal,
} from '@edugex/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

interface StudentAttendanceRow {
  studentId: string;
  admissionNo: string;
  rollNo?: string | null;
  name: string;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'leave';
  isMarked: boolean;
  remarks: string;
}

interface DailyAttendanceResponse {
  date: string;
  classId: string;
  sectionId: string;
  totalStudents: number;
  markedCount: number;
  students: StudentAttendanceRow[];
}

interface MonthlyStudentSummary {
  studentId: string;
  admissionNo: string;
  rollNo?: string | null;
  name: string;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  percentage: number;
  isDefaulter: boolean;
  dates: Record<string, string>;
}

interface MonthlyRegisterResponse {
  month: string;
  classId: string;
  sectionId: string;
  summary: MonthlyStudentSummary[];
}

interface StaffAttendanceItem {
  staffId: string;
  empCode: string;
  name: string;
  designation: string;
  department: string;
  status: string;
  checkInTime: string;
  checkOutTime: string;
  remarks: string;
}

interface LeaveApplicationItem {
  id: string;
  applicantType: 'staff' | 'student';
  applicantId: string;
  studentId?: string | null;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedAt: string;
  reviewRemarks?: string | null;
}

export function Attendance() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [activeTab, setActiveTab] = useState<'daily' | 'register' | 'staff' | 'leaves'>('daily');
  const [selectedClass, setSelectedClass] = useState('cls_10');
  const [selectedSection, setSelectedSection] = useState('sec_cls_10_a');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]!);
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Daily marking local state
  const [dailyMarks, setDailyMarks] = useState<Record<string, { status: StudentAttendanceRow['status']; remarks: string }>>({});

  // Leave Modal
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('casual');
  const [leaveStartDate, setLeaveStartDate] = useState(new Date().toISOString().split('T')[0]!);
  const [leaveEndDate, setLeaveEndDate] = useState(new Date().toISOString().split('T')[0]!);
  const [leaveReason, setLeaveReason] = useState('');

  // Queries
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => api.get<Array<{ id: string; name: string }>>('/api/academics/classes'),
  });

  const { data: dailyData, isLoading: dailyLoading } = useQuery({
    queryKey: ['attendance-daily', selectedClass, selectedSection, selectedDate],
    queryFn: async () => {
      const res = await api.get<DailyAttendanceResponse>(
        `/api/attendance/daily?classId=${selectedClass}&sectionId=${selectedSection}&date=${selectedDate}`
      );
      // Initialize local state
      const initialMap: Record<string, { status: StudentAttendanceRow['status']; remarks: string }> = {};
      for (const st of res.students) {
        initialMap[st.studentId] = { status: st.status, remarks: st.remarks };
      }
      setDailyMarks(initialMap);
      return res;
    },
    enabled: activeTab === 'daily',
  });

  const { data: registerData, isLoading: registerLoading } = useQuery({
    queryKey: ['attendance-register', selectedClass, selectedSection, selectedMonth],
    queryFn: () =>
      api.get<MonthlyRegisterResponse>(
        `/api/attendance/register?classId=${selectedClass}&sectionId=${selectedSection}&month=${selectedMonth}`
      ),
    enabled: activeTab === 'register',
  });

  const { data: staffData, isLoading: staffLoading } = useQuery({
    queryKey: ['attendance-staff', selectedDate],
    queryFn: () =>
      api.get<{ date: string; staff: StaffAttendanceItem[] }>(
        `/api/attendance/staff?date=${selectedDate}`
      ),
    enabled: activeTab === 'staff',
  });

  const { data: leaves = [], isLoading: leavesLoading } = useQuery({
    queryKey: ['attendance-leaves'],
    queryFn: () => api.get<LeaveApplicationItem[]>('/api/attendance/leaves'),
    enabled: activeTab === 'leaves',
  });

  // Save Daily Attendance Mutation
  const saveDailyMutation = useMutation({
    mutationFn: (records: { studentId: string; status: StudentAttendanceRow['status']; remarks: string }[]) =>
      api.post('/api/attendance/daily', {
        classId: selectedClass,
        sectionId: selectedSection,
        date: selectedDate,
        records,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-daily'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-register'] });
      setSaveSuccessMsg('Attendance register saved and locked for audit.');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    },
  });

  // Apply Leave Mutation
  const applyLeaveMutation = useMutation({
    mutationFn: () =>
      api.post('/api/attendance/leaves/apply', {
        applicantType: session?.user?.role === 'student' || session?.user?.role === 'parent' ? 'student' : 'staff',
        applicantId: session?.user?.id || 'usr_staff',
        leaveType,
        startDate: leaveStartDate,
        endDate: leaveEndDate,
        reason: leaveReason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-leaves'] });
      setLeaveModalOpen(false);
      setLeaveReason('');
    },
  });

  // Review Leave Mutation
  const reviewLeaveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'rejected' }) =>
      api.post(`/api/attendance/leaves/${id}/review`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-leaves'] });
    },
  });

  const markAllPresent = () => {
    if (!dailyData?.students) return;
    const nextMap: Record<string, { status: StudentAttendanceRow['status']; remarks: string }> = {};
    for (const st of dailyData.students) {
      nextMap[st.studentId] = { status: 'present', remarks: '' };
    }
    setDailyMarks(nextMap);
  };

  const handleStatusChange = (studentId: string, status: StudentAttendanceRow['status']) => {
    setDailyMarks((prev) => ({
      ...prev,
      [studentId]: {
        status,
        remarks: prev[studentId]?.remarks || '',
      },
    }));
  };

  const handleSave = () => {
    if (!dailyData?.students) return;
    const payload = dailyData.students.map((st) => ({
      studentId: st.studentId,
      status: dailyMarks[st.studentId]?.status || 'present',
      remarks: dailyMarks[st.studentId]?.remarks || '',
    }));
    saveDailyMutation.mutate(payload);
  };

  // Compute daily stats
  const studentsList = dailyData?.students || [];
  const total = studentsList.length;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;

  for (const st of studentsList) {
    const s = dailyMarks[st.studentId]?.status || st.status;
    if (s === 'present') presentCount++;
    else if (s === 'absent') absentCount++;
    else if (s === 'late') lateCount++;
    else if (s === 'half_day') halfDayCount++;
  }
  const effectivePct = total > 0 ? Math.round(((presentCount + lateCount + halfDayCount * 0.5) / total) * 1000) / 10 : 100;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Leave Registers"
        description="Daily classroom marking, monthly roll call ledger, staff attendance and leave application workflows."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => window.print()}
            >
              Print Register
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<FileText className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => setLeaveModalOpen(true)}
            >
              Apply Leave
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
          onClick={() => setActiveTab('daily')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'daily'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" strokeWidth={1.5} />
          Daily Classroom Marking
        </button>
        <button
          onClick={() => setActiveTab('register')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'register'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <FileText className="w-4 h-4" strokeWidth={1.5} />
          Monthly Register & Defaulters
        </button>
        <button
          onClick={() => setActiveTab('staff')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'staff'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={1.5} />
          Faculty & Staff Attendance
        </button>
        <button
          onClick={() => setActiveTab('leaves')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'leaves'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Clock className="w-4 h-4" strokeWidth={1.5} />
          Leave Applications ({leaves.filter((l) => l.status === 'pending').length})
        </button>
      </div>

      {/* TAB 1: DAILY CLASSROOM MARKING */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded-[var(--radius-sm)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Class</label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Section</label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                >
                  <option value="sec_cls_10_a">Section A</option>
                  <option value="sec_cls_10_b">Section B</option>
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                />
              </div>
            </div>

            {/* Quick action buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={markAllPresent}
              >
                Mark All Present
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Save className="w-4 h-4" strokeWidth={1.5} />}
                loading={saveDailyMutation.isPending}
                onClick={handleSave}
              >
                Save Attendance
              </Button>
            </div>
          </div>

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="p-3 bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <div className="text-xs uppercase font-mono text-[var(--muted-ink)]">Roster Strength</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--ink)]">{total}</div>
            </div>
            <div className="p-3 bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <div className="text-xs uppercase font-mono text-[var(--forest)]">Present</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--forest)]">{presentCount}</div>
            </div>
            <div className="p-3 bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <div className="text-xs uppercase font-mono text-[var(--oxblood)]">Absent</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--oxblood)]">{absentCount}</div>
            </div>
            <div className="p-3 bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <div className="text-xs uppercase font-mono text-[var(--brass)]">Late / Half-Day</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--brass)]">{lateCount + halfDayCount}</div>
            </div>
            <div className="p-3 bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <div className="text-xs uppercase font-mono text-[var(--muted-ink)]">Presence Rate</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--ink)]">{effectivePct}%</div>
            </div>
          </div>

          {/* Student Grid */}
          {dailyLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading class attendance roster…" />
            </div>
          ) : studentsList.length === 0 ? (
            <EmptyState
              title="No students found"
              description="No active students are currently enrolled in this section."
            />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3 w-16">Roll</th>
                    <th className="py-2.5 px-3 w-32">Adm No</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3 text-center">Status (Tap to toggle)</th>
                    <th className="py-2.5 px-3 w-48">Remarks / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {studentsList.map((st) => {
                    const currentStatus = dailyMarks[st.studentId]?.status || st.status;
                    return (
                      <tr key={st.studentId} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="py-2 px-3 font-mono text-xs tabular-nums text-[var(--muted-ink)]">
                          {st.rollNo || '-'}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs text-[var(--ink)]">
                          {st.admissionNo}
                        </td>
                        <td className="py-2 px-3 font-medium text-[var(--ink)]">
                          {st.name}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            {(['present', 'absent', 'late', 'half_day', 'leave'] as const).map((s) => {
                              const active = currentStatus === s;
                              let btnClass = 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)]';
                              if (active) {
                                if (s === 'present') btnClass = 'bg-[var(--forest)] text-white border-[var(--forest)]';
                                else if (s === 'absent') btnClass = 'bg-[var(--oxblood)] text-white border-[var(--oxblood)]';
                                else if (s === 'late') btnClass = 'bg-[var(--brass)] text-white border-[var(--brass)]';
                                else if (s === 'half_day') btnClass = 'bg-amber-600 text-white border-amber-600';
                                else if (s === 'leave') btnClass = 'bg-blue-600 text-white border-blue-600';
                              }
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => handleStatusChange(st.studentId, s)}
                                  className={`px-2.5 py-1 text-xs uppercase font-mono font-medium rounded border transition-all ${btnClass}`}
                                >
                                  {s === 'half_day' ? 'Half' : s}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            placeholder="Optional note"
                            value={dailyMarks[st.studentId]?.remarks || ''}
                            onChange={(e) =>
                              setDailyMarks((prev) => ({
                                ...prev,
                                [st.studentId]: {
                                  status: prev[st.studentId]?.status || 'present',
                                  remarks: e.target.value,
                                },
                              }))
                            }
                            className="h-7 px-2 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded w-full"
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

      {/* TAB 2: MONTHLY REGISTER & DEFAULTERS */}
      {activeTab === 'register' && (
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
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Section</label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                >
                  <option value="sec_cls_10_a">Section A</option>
                  <option value="sec_cls_10_b">Section B</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Session Month</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                />
              </div>
            </div>

            <div className="text-xs text-[var(--muted-ink)] font-mono">
              <span className="inline-block w-3 h-3 bg-[var(--forest)] rounded-full mr-1 align-middle"></span> Present
              <span className="inline-block w-3 h-3 bg-[var(--oxblood)] rounded-full ml-3 mr-1 align-middle"></span> Absent (&lt;75% Defaulter)
            </div>
          </div>

          {registerLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading monthly register records…" />
            </div>
          ) : !registerData?.summary || registerData.summary.length === 0 ? (
            <EmptyState
              title="No records found"
              description="No attendance has been logged for this class and month."
            />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-[var(--muted-ink)] font-mono uppercase">
                    <th className="py-2.5 px-2 w-10">Roll</th>
                    <th className="py-2.5 px-3 w-40">Student Name</th>
                    <th className="py-2.5 px-2 text-right">Working</th>
                    <th className="py-2.5 px-2 text-right">Present</th>
                    <th className="py-2.5 px-2 text-right">Absent</th>
                    <th className="py-2.5 px-3 text-right">Rate %</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)] font-mono">
                  {registerData.summary.map((st) => (
                    <tr key={st.studentId} className="hover:bg-[var(--paper)]/50">
                      <td className="py-2 px-2 text-[var(--muted-ink)] tabular-nums">{st.rollNo || '-'}</td>
                      <td className="py-2 px-3 font-sans font-medium text-[var(--ink)]">{st.name}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{st.totalDays}</td>
                      <td className="py-2 px-2 text-right text-[var(--forest)] font-semibold tabular-nums">{st.presentDays}</td>
                      <td className="py-2 px-2 text-right text-[var(--oxblood)] font-semibold tabular-nums">{st.absentDays}</td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums">
                        <span className={st.percentage < 75 ? 'text-[var(--oxblood)]' : 'text-[var(--ink)]'}>
                          {st.percentage}%
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center font-sans">
                        {st.isDefaulter ? (
                          <span className="px-2 py-0.5 text-[10px] bg-[var(--oxblood)]/10 text-[var(--oxblood)] font-medium rounded border border-[var(--oxblood)]/30 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Defaulter
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] bg-[var(--forest)]/10 text-[var(--forest)] font-medium rounded border border-[var(--forest)]/30">
                            Regular
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FACULTY & STAFF ATTENDANCE */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
                />
              </div>
            </div>
            <div className="text-xs text-[var(--muted-ink)] font-mono">
              Total Teaching & Administrative Staff: {staffData?.staff.length || 0}
            </div>
          </div>

          {staffLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading staff attendance register…" />
            </div>
          ) : !staffData?.staff || staffData.staff.length === 0 ? (
            <EmptyState title="No staff records" description="No staff attendance recorded for this date." />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3">Emp Code</th>
                    <th className="py-2.5 px-3">Staff Name</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Designation</th>
                    <th className="py-2.5 px-3">Check In</th>
                    <th className="py-2.5 px-3">Check Out</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {staffData.staff.map((st) => (
                    <tr key={st.staffId} className="hover:bg-[var(--paper)]/50">
                      <td className="py-2 px-3 font-mono text-xs">{st.empCode}</td>
                      <td className="py-2 px-3 font-medium text-[var(--ink)]">{st.name}</td>
                      <td className="py-2 px-3 text-xs text-[var(--muted-ink)]">{st.department}</td>
                      <td className="py-2 px-3 text-xs text-[var(--muted-ink)]">{st.designation}</td>
                      <td className="py-2 px-3 font-mono text-xs">{st.checkInTime || '-'}</td>
                      <td className="py-2 px-3 font-mono text-xs">{st.checkOutTime || '-'}</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 text-xs font-mono uppercase rounded border ${
                          st.status === 'present'
                            ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30'
                            : 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                        }`}>
                          {st.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LEAVE APPLICATIONS */}
      {activeTab === 'leaves' && (
        <div className="space-y-4">
          <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                  <th className="py-2.5 px-3">Applicant</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {leavesLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center"><Spinner label="Loading leaves…" /></td>
                  </tr>
                ) : leaves.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--muted-ink)]">No leave applications found.</td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l.id} className="hover:bg-[var(--paper)]/40">
                      <td className="py-2 px-3 font-medium text-[var(--ink)]">
                        <span className="capitalize">{l.applicantType}</span> ({l.applicantId})
                      </td>
                      <td className="py-2 px-3 font-mono text-xs uppercase">{l.leaveType}</td>
                      <td className="py-2 px-3 font-mono text-xs">{l.startDate} to {l.endDate}</td>
                      <td className="py-2 px-3 text-xs">{l.reason}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 text-xs font-mono uppercase rounded border ${
                          l.status === 'approved'
                            ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30'
                            : l.status === 'rejected'
                            ? 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                            : 'bg-[var(--brass)]/10 text-[var(--brass)] border-[var(--brass)]/30'
                        }`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        {l.status === 'pending' && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => reviewLeaveMutation.mutate({ id: l.id, status: 'approved' })}
                              className="px-2 py-1 text-xs bg-[var(--forest)] text-white rounded hover:opacity-90 inline-flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                            <button
                              onClick={() => reviewLeaveMutation.mutate({ id: l.id, status: 'rejected' })}
                              className="px-2 py-1 text-xs bg-[var(--oxblood)] text-white rounded hover:opacity-90 inline-flex items-center gap-1"
                            >
                              <X className="w-3 h-3" /> Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Leave Application Modal */}
      <Modal
        open={leaveModalOpen}
        onOpenChange={setLeaveModalOpen}
        title="Apply for Leave"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Leave Category</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              <option value="casual">Casual Leave</option>
              <option value="medical">Medical / Sick Leave</option>
              <option value="earned">Earned Leave</option>
              <option value="family">Family / Emergency Leave</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Start Date</label>
              <input
                type="date"
                value={leaveStartDate}
                onChange={(e) => setLeaveStartDate(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">End Date</label>
              <input
                type="date"
                value={leaveEndDate}
                onChange={(e) => setLeaveEndDate(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Reason for Leave</label>
            <textarea
              rows={3}
              placeholder="State genuine institutional reason"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setLeaveModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={applyLeaveMutation.isPending}
              onClick={() => applyLeaveMutation.mutate()}
            >
              Submit Application
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
