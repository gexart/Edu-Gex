import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GitPullRequest,
  FormInput,
  Zap,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Modal,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface WorkflowRequestItem {
  request: {
    id: string;
    workflowId: string;
    requesterId: string;
    requesterRole: string;
    title: string;
    amountPaise: number | null;
    currentStep: number;
    status: 'pending' | 'approved' | 'rejected' | 'escalated';
    historyJson: string;
    createdAt: string;
  };
  workflowName: string;
}

interface FormSchemaItem {
  id: string;
  formCode: string;
  title: string;
  description: string;
  targetAudience: string;
  fieldsJson: string;
  isPublished: boolean;
  requiresSignature: boolean;
  createdAt: string;
}

interface AutomationRuleItem {
  id: string;
  ruleName: string;
  triggerEvent: string;
  runCount: number;
  lastRunAt: string | null;
  isActive: boolean;
}

interface AutomationLogItem {
  id: string;
  ruleId: string;
  status: string;
  details: string;
  executedAt: string;
}

export function WorkflowsAutomation() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'approvals' | 'forms' | 'automation'>('approvals');
  const [selectedReq, setSelectedReq] = useState<WorkflowRequestItem | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Fetch Requests Inbox
  const { data: reqsData, isLoading: reqsLoading } = useQuery({
    queryKey: ['workflow-requests'],
    queryFn: () =>
      api.get<{ requests: WorkflowRequestItem[] }>('/api/workflows/requests'),
  });

  // Fetch Custom Forms
  const { data: formsData, isLoading: formsLoading } = useQuery({
    queryKey: ['custom-forms'],
    queryFn: () =>
      api.get<{ forms: FormSchemaItem[] }>('/api/workflows/forms'),
  });

  // Fetch Automation Rules
  const { data: autoData, isLoading: autoLoading } = useQuery({
    queryKey: ['automation-rules'],
    queryFn: () =>
      api.get<{ rules: AutomationRuleItem[]; logs: AutomationLogItem[] }>(
        '/api/workflows/automation-rules'
      ),
  });

  // Action on Approval Request Mutation
  const actionMutation = useMutation({
    mutationFn: ({ id, action, comment }: { id: string; action: 'approve' | 'reject'; comment?: string }) =>
      api.post<{ success: boolean; decision: { status: string; actionMessage: string } }>(
        `/api/workflows/requests/${id}/action`,
        { action, comment }
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-requests'] });
    },
  });

  // Test-Fire Automation Rule Mutation
  const testFireMutation = useMutation({
    mutationFn: (ruleId: string) =>
      api.post<{ fired: boolean; payload?: Record<string, unknown> }>(
        '/api/workflows/automation-rules/test-fire',
        {
          ruleId,
          mockContext: { consecutiveAbsentDays: 4, feeOverdueDays: 20, inventoryStock: 5, reorderLevel: 10 },
        }
      ),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['automation-rules'] });
      alert(
        data.fired
          ? `Automation rule triggered successfully! Dispatched action: ${JSON.stringify(data.payload)}`
          : 'Automation criteria condition was not met with current parameters.'
      );
    },
  });

  const requests = reqsData?.requests || [];
  const forms = formsData?.forms || [];
  const rules = autoData?.rules || [];
  const logs = autoData?.logs || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Workflows, Custom Forms & Rule Automation"
        description="Multi-tier sequential approval chains, financial auto-escalation thresholds, dynamic form builder, and scheduled automation rules"
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('approvals')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'approvals'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <GitPullRequest className="w-4 h-4" />
          Approvals Inbox ({requests.filter((r) => r.request.status === 'pending').length} Pending)
        </button>
        <button
          onClick={() => setActiveTab('forms')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'forms'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FormInput className="w-4 h-4" />
          Custom Forms Studio ({forms.length})
        </button>
        <button
          onClick={() => setActiveTab('automation')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'automation'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-4 h-4" />
          Automation Rules & Engine ({rules.length})
        </button>
      </div>

      {/* Tab 1: Approvals Inbox */}
      {activeTab === 'approvals' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Institutional Approval Requests</h3>
              <p className="text-xs text-slate-500">
                Purchase requisitions, leave applications, fee concessions, and student outing permits
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
              <tr>
                <th className="p-3">Title / Subject</th>
                <th className="p-3">Workflow Type</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Requester Role</th>
                <th className="p-3">Step</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {reqsLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center">
                    <Spinner label="Loading requests..." />
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                    No active approval requests in queue.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.request.id} className="hover:bg-slate-50/50">
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{r.request.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {new Date(r.request.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="p-3 font-mono font-medium text-slate-700">
                      {r.workflowName || 'General Approval'}
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-900">
                      {r.request.amountPaise ? `₹${(r.request.amountPaise / 100).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="p-3 capitalize font-mono text-slate-600">{r.request.requesterRole}</td>
                    <td className="p-3 font-mono">Tier {r.request.currentStep}</td>
                    <td className="p-3">
                      <Badge
                        tone={
                          r.request.status === 'approved'
                            ? 'forest'
                            : r.request.status === 'pending'
                            ? 'brass'
                            : r.request.status === 'escalated'
                            ? 'oxblood'
                            : 'neutral'
                        }
                      >
                        {r.request.status}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {r.request.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={actionMutation.isPending}
                              onClick={() => actionMutation.mutate({ id: r.request.id, action: 'approve' })}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={actionMutation.isPending}
                              onClick={() => actionMutation.mutate({ id: r.request.id, action: 'reject' })}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedReq(r);
                            setHistoryModalOpen(true);
                          }}
                        >
                          Audit History
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tab 2: Custom Forms Studio */}
      {activeTab === 'forms' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {formsLoading ? (
              <div className="p-8 col-span-3 text-center">
                <Spinner label="Loading custom forms..." />
              </div>
            ) : (
              forms.map((f) => {
                const fields = JSON.parse(f.fieldsJson || '[]');
                return (
                  <Card key={f.id} className="p-4 border border-[var(--border-subtle)] space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          {f.formCode}
                        </span>
                        <h4 className="font-serif font-bold text-slate-900 mt-1">{f.title}</h4>
                      </div>
                      <Badge tone="forest">Published</Badge>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{f.description}</p>
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>Audience: {f.targetAudience}</span>
                      <span>{fields.length} Fields</span>
                    </div>
                    <div className="pt-1 flex items-center justify-between">
                      {f.requiresSignature && (
                        <span className="text-[10px] text-emerald-800 flex items-center gap-1 font-mono">
                          <ShieldCheck className="w-3.5 h-3.5" /> E-Signature Enforced
                        </span>
                      )}
                      <Button size="sm" variant="outline" className="ml-auto">
                        View Schema
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Automation Rules & Engine */}
      {activeTab === 'automation' && (
        <div className="space-y-6">
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Configured Autonomous Rules</h3>
                <p className="text-xs text-slate-500 font-mono">
                  Event triggers executing automatically via Cloudflare Workers & Queues
                </p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Rule Name</th>
                  <th className="p-3">Trigger Event</th>
                  <th className="p-3">Execution Count</th>
                  <th className="p-3">Last Triggered</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Simulator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {autoLoading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center">
                      <Spinner label="Loading rules..." />
                    </td>
                  </tr>
                ) : (
                  rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-semibold text-slate-900">{rule.ruleName}</td>
                      <td className="p-3 font-mono text-blue-700">{rule.triggerEvent}</td>
                      <td className="p-3 font-mono font-bold">{rule.runCount} executions</td>
                      <td className="p-3 font-mono text-slate-500">
                        {rule.lastRunAt ? new Date(rule.lastRunAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="p-3">
                        <Badge tone="forest">Active</Badge>
                      </td>
                      <td className="p-3">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={testFireMutation.isPending}
                          onClick={() => testFireMutation.mutate(rule.id)}
                        >
                          <Play className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Test Trigger
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          {/* Execution Log */}
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Recent Automation Dispatch Logs</h3>
                <p className="text-xs text-slate-500 font-mono">Immutable audit journal of background rule executions</p>
              </div>
            </div>
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Execution Diagnostics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/50">
                    <td className="p-3 text-slate-600">{new Date(l.executedAt).toLocaleString()}</td>
                    <td className="p-3">
                      <Badge tone="forest">{l.status}</Badge>
                    </td>
                    <td className="p-3 font-sans text-slate-800 text-[11px]">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* History Modal */}
      <Modal
        open={historyModalOpen}
        onOpenChange={setHistoryModalOpen}
        title={`Audit Trail - ${selectedReq?.request.title || 'Request'}`}
      >
        <div className="space-y-4 pt-2">
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {selectedReq?.request.historyJson &&
              (JSON.parse(selectedReq.request.historyJson) as Array<{
                step: number;
                action?: string;
                comment?: string;
                by?: string;
                status?: string;
                note?: string;
                reviewer?: string;
                timestamp: string;
              }>).map((h, idx: number) => (
                <div key={idx} className="py-2.5 flex items-start justify-between">
                  <div>
                    <div className="font-semibold text-slate-900 capitalize">
                      Step {h.step}: {h.action || h.status || 'Updated'}
                    </div>
                    <div className="text-slate-600 mt-0.5">{h.comment || h.note || 'No notes provided'}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">By: {h.by || h.reviewer || 'System'}</div>
                  </div>
                  <div className="text-right font-mono text-[10px] text-slate-400">
                    {new Date(h.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
