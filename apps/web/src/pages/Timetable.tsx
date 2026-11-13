import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Printer,
  Plus,
  AlertTriangle,
  UserCheck,
  BookOpen,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Modal,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface PeriodItem {
  id: string;
  name: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
}

interface TimetableEntryItem {
  id: string;
  dayOfWeek: string;
  periodId: string;
  subjectId: string;
  teacherId: string;
  roomNumber?: string;
  subjectName: string;
  subjectCode: string;
  teacherFirstName: string;
  teacherLastName: string;
}

export function Timetable() {
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'class' | 'teacher' | 'periods' | 'substitutions'>('class');
  const [selectedClass, setSelectedClass] = useState('cls_10');
  const [selectedSection, setSelectedSection] = useState('sec_cls_10_a');
  const [selectedTeacher, setSelectedTeacher] = useState('stf_01');

  // Entry modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState('monday');
  const [selectedPeriod, setSelectedPeriod] = useState('prd_1');
  const [entrySubject, setEntrySubject] = useState('sub_eng');
  const [entryTeacher, setEntryTeacher] = useState('stf_01');
  const [entryRoom, setEntryRoom] = useState('Room 301');
  const [clashError, setClashError] = useState<string | null>(null);

  // Queries
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => api.get<Array<{ id: string; name: string }>>('/api/academics/classes'),
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list'],
    queryFn: () => api.get<Array<{ id: string; firstName: string; lastName: string; designation: string }>>('/api/staff'),
  });

  const { data: subjectsList = [] } = useQuery({
    queryKey: ['subjects-list'],
    queryFn: () => api.get<Array<{ id: string; name: string; code: string }>>('/api/academics/subjects'),
  });

  const { data: periodsList = [] } = useQuery({
    queryKey: ['timetable-periods'],
    queryFn: () => api.get<PeriodItem[]>('/api/timetable/periods'),
  });

  const { data: classEntries = [], isLoading: classLoading } = useQuery({
    queryKey: ['timetable-class', selectedClass, selectedSection],
    queryFn: () =>
      api.get<TimetableEntryItem[]>(`/api/timetable/class/${selectedClass}/${selectedSection}`),
    enabled: viewMode === 'class',
  });

  const { data: teacherEntries = [], isLoading: teacherLoading } = useQuery({
    queryKey: ['timetable-teacher', selectedTeacher],
    queryFn: () =>
      api.get<TimetableEntryItem[]>(`/api/timetable/teacher/${selectedTeacher}`),
    enabled: viewMode === 'teacher',
  });

  // Create entry mutation with clash detection
  const saveEntryMutation = useMutation({
    mutationFn: () =>
      api.post('/api/timetable/entry', {
        academicYearId: 'ay_2025_2026',
        classId: selectedClass,
        sectionId: selectedSection,
        dayOfWeek: selectedDay,
        periodId: selectedPeriod,
        subjectId: entrySubject,
        teacherId: entryTeacher,
        roomNumber: entryRoom,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timetable-class'] });
      queryClient.invalidateQueries({ queryKey: ['timetable-teacher'] });
      setEntryModalOpen(false);
      setClashError(null);
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      setClashError(msg || 'Timetable clash detected with this teacher or room.');
    },
  });

  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
  const teachingPeriods = periodsList.filter((p) => !p.isBreak);

  // Helper to find entry in grid
  const getEntryFor = (entries: TimetableEntryItem[], day: string, periodId: string) => {
    return entries.find(
      (e) => e.dayOfWeek.toLowerCase() === day.toLowerCase() && e.periodId === periodId
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Timetable & Schedules"
        description="Weekly periods schedule, faculty timetable allocations, conflict clash detection, and substitution management."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => window.print()}
            >
              Print Grid
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => setEntryModalOpen(true)}
            >
              Add Entry
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setViewMode('class')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            viewMode === 'class'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          View by Class & Section
        </button>
        <button
          onClick={() => setViewMode('teacher')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            viewMode === 'teacher'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <UserCheck className="w-4 h-4" strokeWidth={1.5} />
          View by Faculty Member
        </button>
        <button
          onClick={() => setViewMode('periods')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            viewMode === 'periods'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Clock className="w-4 h-4" strokeWidth={1.5} />
          Period Structure & Bells
        </button>
      </div>

      {/* VIEW: BY CLASS */}
      {viewMode === 'class' && (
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
            </div>
            <div className="text-xs text-[var(--muted-ink)] font-mono">
              Working Days: Mon - Sat • 8 Periods/Day
            </div>
          </div>

          {classLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading weekly class timetable…" />
            </div>
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] font-mono uppercase text-[var(--muted-ink)]">
                    <th className="py-3 px-3 w-24">Day</th>
                    {teachingPeriods.map((p) => (
                      <th key={p.id} className="py-3 px-2 border-l border-[var(--hairline)] text-center min-w-[110px]">
                        <div>{p.name}</div>
                        <div className="text-[10px] text-[var(--muted-ink)] font-normal">{p.startTime} - {p.endTime}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)] font-sans">
                  {daysOfWeek.map((day) => (
                    <tr key={day} className="hover:bg-[var(--paper)]/30">
                      <td className="py-3 px-3 font-semibold uppercase text-xs text-[var(--ink)] bg-[var(--paper)]/40 font-mono">
                        {day.slice(0, 3)}
                      </td>
                      {teachingPeriods.map((p) => {
                        const entry = getEntryFor(classEntries, day, p.id);
                        return (
                          <td key={p.id} className="py-2.5 px-2 border-l border-[var(--hairline)] text-center">
                            {entry ? (
                              <div className="p-1 bg-[var(--paper)] border border-[var(--hairline)] rounded text-left">
                                <div className="font-medium text-[var(--ink)] truncate">{entry.subjectName}</div>
                                <div className="text-[10px] text-[var(--muted-ink)] font-mono truncate">
                                  {entry.teacherFirstName} {entry.teacherLastName}
                                </div>
                                <div className="text-[9px] text-[var(--brass)] font-mono font-medium mt-0.5">
                                  {entry.roomNumber || 'Room 301'}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[var(--muted-ink)] font-mono text-[10px]">-</div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW: BY TEACHER */}
      {viewMode === 'teacher' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between gap-4">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Select Faculty Member</label>
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="h-8 px-2.5 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded font-sans"
              >
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.firstName} {st.lastName} ({st.designation})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-[var(--muted-ink)] font-mono">
              Individual Faculty Load & Assignments
            </div>
          </div>

          {teacherLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading faculty timetable…" />
            </div>
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] font-mono uppercase text-[var(--muted-ink)]">
                    <th className="py-3 px-3 w-24">Day</th>
                    {teachingPeriods.map((p) => (
                      <th key={p.id} className="py-3 px-2 border-l border-[var(--hairline)] text-center min-w-[110px]">
                        <div>{p.name}</div>
                        <div className="text-[10px] text-[var(--muted-ink)] font-normal">{p.startTime} - {p.endTime}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)] font-sans">
                  {daysOfWeek.map((day) => (
                    <tr key={day} className="hover:bg-[var(--paper)]/30">
                      <td className="py-3 px-3 font-semibold uppercase text-xs text-[var(--ink)] bg-[var(--paper)]/40 font-mono">
                        {day.slice(0, 3)}
                      </td>
                      {teachingPeriods.map((p) => {
                        const entry = getEntryFor(teacherEntries, day, p.id);
                        return (
                          <td key={p.id} className="py-2.5 px-2 border-l border-[var(--hairline)] text-center">
                            {entry ? (
                              <div className="p-1 bg-[var(--paper)] border border-[var(--hairline)] rounded text-left">
                                <div className="font-medium text-[var(--ink)] truncate">{entry.subjectName}</div>
                                <div className="text-[10px] text-[var(--brass)] font-mono font-medium mt-0.5">
                                  {entry.roomNumber || 'Room 301'}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[var(--muted-ink)] font-mono text-[10px]">Free</div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW: PERIOD STRUCTURE */}
      {viewMode === 'periods' && (
        <div className="space-y-4">
          <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                  <th className="py-2.5 px-3 w-16">Seq</th>
                  <th className="py-2.5 px-3">Period / Bell Title</th>
                  <th className="py-2.5 px-3">Start Time</th>
                  <th className="py-2.5 px-3">End Time</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {periodsList.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--paper)]/40">
                    <td className="py-2.5 px-3 font-mono text-xs">{p.periodNumber}</td>
                    <td className="py-2.5 px-3 font-medium text-[var(--ink)]">{p.name}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{p.startTime}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{p.endTime}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[var(--muted-ink)]">45 min</td>
                    <td className="py-2.5 px-3">
                      {p.isBreak ? (
                        <span className="px-2 py-0.5 text-xs bg-amber-500/10 text-amber-700 rounded border border-amber-500/30">
                          Recess / Break
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-xs bg-[var(--forest)]/10 text-[var(--forest)] rounded border border-[var(--forest)]/30">
                          Instructional
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Entry Modal */}
      <Modal
        open={entryModalOpen}
        onOpenChange={setEntryModalOpen}
        title="Add Timetable Slot"
      >
        <div className="space-y-4">
          {clashError && (
            <div className="p-3 bg-[var(--oxblood)]/10 text-[var(--oxblood)] border border-[var(--oxblood)]/30 rounded text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{clashError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Day of Week</label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded capitalize"
              >
                {daysOfWeek.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Period</label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
              >
                {teachingPeriods.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.startTime})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Subject</label>
            <select
              value={entrySubject}
              onChange={(e) => setEntrySubject(e.target.value)}
              className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              {subjectsList.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Faculty Member</label>
            <select
              value={entryTeacher}
              onChange={(e) => setEntryTeacher(e.target.value)}
              className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              {staffList.map((st) => (
                <option key={st.id} value={st.id}>{st.firstName} {st.lastName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Room Number</label>
            <input
              type="text"
              value={entryRoom}
              onChange={(e) => setEntryRoom(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setEntryModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveEntryMutation.isPending}
              onClick={() => saveEntryMutation.mutate()}
            >
              Save Slot
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
