import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Clock } from 'lucide-react';
import {
  PageHeader,
  Button,
  Select,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface AuditLogItem {
  id: string;
  createdAt: string;
  userEmail: string;
  userRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  ipAddress?: string;
  oldValuesJson?: string | null;
  newValuesJson?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  impersonatedBy?: { email: string; userId: string } | null;
}

export function AuditLogs() {
  const [page, setPage] = useState(1);
  const [resource, setResource] = useState('');
  const [action, setAction] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, resource, action],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('page', String(page));
      q.set('limit', '20');
      if (resource) q.set('resource', resource);
      if (action) q.set('action', action);
      return api.get<{ items: AuditLogItem[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/api/audit-logs?${q.toString()}`);
    },
  });

  const logs: AuditLogItem[] = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Trail & Compliance Journal"
        description="Tamper-evident record of all system state changes, admissions, credentials modifications, and impersonation sessions."
      />

      {/* Filter Bar */}
      <div className="p-3 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Select value={resource} onChange={(e) => { setResource(e.target.value); setPage(1); }}>
          <option value="">All Entities & Resources</option>
          <option value="students">Students</option>
          <option value="staff">Staff & Faculty</option>
          <option value="admissions">Admissions & Enquiries</option>
          <option value="certificates">Certificates (TC & Bonafide)</option>
          <option value="users">User Accounts & Roles</option>
          <option value="schools">School Configuration</option>
        </Select>

        <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="">All Actions</option>
          <option value="create_student">Create Student</option>
          <option value="update_student">Update Student</option>
          <option value="issue_tc">Issue Transfer Certificate</option>
          <option value="issue_bonafide">Issue Bonafide</option>
          <option value="impersonate_user">Admin Impersonation</option>
          <option value="bulk_promotion">Bulk Promotion</option>
        </Select>

        <div className="flex items-center text-xs font-mono text-[var(--muted-ink)] justify-end">
          <Clock className="w-3.5 h-3.5 mr-1 text-[var(--brass)]" />
          <span>Synced with Cloudflare D1</span>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
        {isLoading ? (
          <div className="p-16 flex justify-center">
            <Spinner label="Loading compliance journal logs…" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            title="No audit entries found"
            description="All operational events will be logged immutably into this journal."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Timestamp (UTC)</th>
                  <th className="p-3">Actor / Email</th>
                  <th className="p-3">Active Role</th>
                  <th className="p-3">Action Executed</th>
                  <th className="p-3">Resource Target</th>
                  <th className="p-3">IP Address</th>
                  <th className="p-3 text-right">State Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)] font-mono">
                {logs.map((log: AuditLogItem) => (
                  <tr key={log.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                    <td className="p-3 text-[var(--muted-ink)] tabular-nums">
                      {log.createdAt.replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="p-3 font-sans font-medium text-[var(--ink)]">
                      {log.userEmail}
                      {log.impersonatedBy && (
                        <span className="block text-[10px] text-[var(--brass)] font-mono">
                          (via Admin: {log.impersonatedBy.email})
                        </span>
                      )}
                    </td>
                    <td className="p-3 uppercase text-[11px] text-[var(--muted-ink)]">{log.userRole}</td>
                    <td className="p-3 font-semibold text-[var(--ink)]">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--paper)] border border-[var(--hairline)]">
                        {log.action}
                      </span>
                    </td>
                    <td className="p-3 text-[var(--muted-ink)]">{log.resource}</td>
                    <td className="p-3 text-[var(--muted-ink)]">{log.ipAddress ?? '127.0.0.1'}</td>
                    <td className="p-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs font-sans"
                        onClick={() => setSelectedLog(log)}
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        View Diff
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="p-3 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono text-[var(--muted-ink)] bg-[var(--paper)]/30">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} audit events)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Diff Inspection Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onOpenChange={(o) => !o && setSelectedLog(null)}
        title="Audit Record State Snapshot Inspection"
        wide
      >
        {selectedLog && (
          <div className="space-y-4 text-xs font-mono">
            <div className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/50 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[var(--muted-ink)] block font-mono">Event ID:</span>
                <span className="font-medium text-[var(--ink)]">{selectedLog.id}</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] block font-mono">Timestamp:</span>
                <span className="font-medium text-[var(--ink)]">{selectedLog.createdAt}</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] block font-mono">Actor Email:</span>
                <span className="font-medium text-[var(--ink)]">{selectedLog.userEmail}</span>
              </div>
              <div>
                <span className="text-[var(--muted-ink)] block font-mono">Action & Resource:</span>
                <span className="font-medium text-[var(--ink)]">
                  {selectedLog.action} on {selectedLog.resource}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="font-bold text-[var(--muted-ink)] block mb-1 uppercase tracking-wider text-[10px]">
                  Old Values Snapshot:
                </span>
                <pre className="p-3 rounded border border-[var(--hairline)] bg-[var(--surface)] overflow-x-auto max-h-60 text-[11px] leading-relaxed">
                  {selectedLog.oldValues
                    ? JSON.stringify(selectedLog.oldValues, null, 2)
                    : '// No prior state (Entity Created)'}
                </pre>
              </div>

              <div>
                <span className="font-bold text-[var(--forest)] block mb-1 uppercase tracking-wider text-[10px]">
                  New Values Committed:
                </span>
                <pre className="p-3 rounded border border-[var(--hairline)] bg-[var(--surface)] overflow-x-auto max-h-60 text-[11px] leading-relaxed">
                  {selectedLog.newValues
                    ? JSON.stringify(selectedLog.newValues, null, 2)
                    : '// No new state (Entity Deleted)'}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--hairline)]">
              <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

