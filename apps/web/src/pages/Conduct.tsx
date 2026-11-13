import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface ConductItem {
  id: string;
  studentId: string;
  type: 'achievement' | 'disciplinary';
  title: string;
  description: string;
  severityOrLevel: string;
  actionTaken?: string | null;
  date: string;
  studentFirstName: string;
  studentLastName: string;
  admissionNo: string;
  rollNo?: string | null;
  staffFirstName: string;
  staffLastName: string;
}

export function Conduct() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'all' | 'achievement' | 'disciplinary'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // New Conduct Form state
  const [entryType, setEntryType] = useState<'achievement' | 'disciplinary'>('achievement');
  const [entryStudentId, setEntryStudentId] = useState('stu_0001');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [entryLevel, setEntryLevel] = useState('school');
  const [entryAction, setEntryAction] = useState('');
  const entryDate = new Date().toISOString().split('T')[0]!;

  const { data: conductLogs = [], isLoading } = useQuery({
    queryKey: ['conduct-logs', activeTab],
    queryFn: () => {
      const typeQuery = activeTab === 'all' ? '' : `?type=${activeTab}`;
      return api.get<ConductItem[]>(`/api/wellbeing/conduct${typeQuery}`);
    },
  });

  const createConductMutation = useMutation({
    mutationFn: () =>
      api.post('/api/wellbeing/conduct', {
        studentId: entryStudentId,
        type: entryType,
        title: entryTitle,
        description: entryDescription,
        severityOrLevel: entryLevel,
        actionTaken: entryAction || undefined,
        date: entryDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conduct-logs'] });
      setModalOpen(false);
      setEntryTitle('');
      setEntryDescription('');
      setEntryAction('');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Conduct, Wellbeing & Achievements"
        description="Official institutional registry of student co-curricular honors, olympiad awards, pastoral care and disciplinary logs."
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
            onClick={() => setModalOpen(true)}
          >
            Record Entry
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'all'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          All Entries ({conductLogs.length})
        </button>
        <button
          onClick={() => setActiveTab('achievement')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'achievement'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Award className="w-4 h-4" strokeWidth={1.5} />
          Merit & Achievements
        </button>
        <button
          onClick={() => setActiveTab('disciplinary')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'disciplinary'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
          Pastoral & Disciplinary
        </button>
      </div>

      {isLoading ? (
        <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
          <Spinner label="Loading student conduct journal…" />
        </div>
      ) : conductLogs.length === 0 ? (
        <EmptyState title="No records found" description="No conduct entries recorded." />
      ) : (
        <div className="space-y-3">
          {conductLogs.map((log) => (
            <div key={log.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-[10px] font-mono uppercase font-bold rounded border ${
                    log.type === 'achievement'
                      ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30'
                      : 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                  }`}>
                    {log.type} • {log.severityOrLevel}
                  </span>
                  <h4 className="font-semibold text-base text-[var(--ink)]">{log.title}</h4>
                </div>
                <div className="text-xs text-[var(--muted-ink)] font-mono">{log.date}</div>
              </div>

              <p className="text-sm text-[var(--ink)]/90">{log.description}</p>

              {log.actionTaken && (
                <div className="p-2 bg-[var(--paper)] rounded text-xs text-[var(--ink)]">
                  <span className="font-semibold font-mono uppercase text-[var(--muted-ink)]">Action Taken: </span>
                  {log.actionTaken}
                </div>
              )}

              <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono text-[var(--muted-ink)]">
                <div>
                  Student: <strong className="text-[var(--ink)]">{log.studentFirstName} {log.studentLastName}</strong> ({log.admissionNo})
                </div>
                <div>Recorded by {log.staffFirstName} {log.staffLastName}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Record Modal */}
      <Modal open={modalOpen} onOpenChange={setModalOpen} title="Record Conduct or Honor">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Record Type</label>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as 'achievement' | 'disciplinary')}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded capitalize"
              >
                <option value="achievement">Achievement / Award</option>
                <option value="disciplinary">Disciplinary Log</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Level / Severity</label>
              <input
                type="text"
                placeholder="e.g. Zonal / Minor"
                value={entryLevel}
                onChange={(e) => setEntryLevel(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Student</label>
            <select
              value={entryStudentId}
              onChange={(e) => setEntryStudentId(e.target.value)}
              className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              <option value="stu_0001">Aarav Sharma (THA/2026/0001)</option>
              <option value="stu_0002">Diya Verma (THA/2026/0002)</option>
              <option value="stu_0003">Vivaan Gupta (THA/2026/0003)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Title / Honor</label>
            <input
              type="text"
              placeholder="e.g. Winner - Inter-School Debate Championship"
              value={entryTitle}
              onChange={(e) => setEntryTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Incident / Award Description</label>
            <textarea
              rows={3}
              placeholder="Detailed description..."
              value={entryDescription}
              onChange={(e) => setEntryDescription(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Action / Recognition Awarded</label>
            <input
              type="text"
              placeholder="e.g. Trophy & certificate awarded"
              value={entryAction}
              onChange={(e) => setEntryAction(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={createConductMutation.isPending} onClick={() => createConductMutation.mutate()}>
              Save Log
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
