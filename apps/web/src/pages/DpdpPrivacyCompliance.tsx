import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldAlert,
  UserCheck,
  FileDown,
  Clock,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface ConsentRecordItem {
  consent: {
    id: string;
    studentId: string;
    parentId: string;
    policyVersion: string;
    purposesJson: string;
    consentStatus: 'granted' | 'withdrawn';
    auditFingerprint: string;
    ipAddress: string | null;
    signedAt: string;
    withdrawnAt: string | null;
  };
  studentFirstName: string;
  studentLastName: string;
  studentRollNo: string;
  parentName: string;
  parentPhone: string;
}

interface DsarRequestItem {
  req: {
    id: string;
    studentId: string;
    parentId: string;
    requestType: 'access_export' | 'correction' | 'erasure';
    details: string;
    status: 'received' | 'under_review' | 'completed' | 'rejected';
    slaDeadline: string;
    resolutionNotes?: string;
    createdAt: string;
  };
  studentFirstName: string;
  studentLastName: string;
  parentName: string;
  daysRemaining: number;
  isOverdue: boolean;
}

interface BreachItem {
  id: string;
  incidentTitle: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  affectedRecordsCount: number;
  containmentAction: string;
  reportedToDpb: boolean;
  grievanceOfficerSignoff: string;
  createdAt: string;
}

export function DpdpPrivacyCompliance() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'consents' | 'dsar' | 'breaches'>('consents');

  // Fetch Consents
  const { data: consentsData, isLoading: consentsLoading } = useQuery({
    queryKey: ['dpdp-consents'],
    queryFn: () =>
      api.get<{ consents: ConsentRecordItem[] }>('/api/dpdp/consents'),
  });

  // Fetch DSAR Requests
  const { data: dsarData, isLoading: dsarLoading } = useQuery({
    queryKey: ['dpdp-requests'],
    queryFn: () =>
      api.get<{ requests: DsarRequestItem[] }>('/api/dpdp/requests'),
  });

  // Fetch Breaches
  const { data: breachesData, isLoading: breachesLoading } = useQuery({
    queryKey: ['dpdp-breaches'],
    queryFn: () =>
      api.get<{ breaches: BreachItem[] }>('/api/dpdp/breaches'),
  });

  // Withdraw Consent Mutation
  const withdrawMutation = useMutation({
    mutationFn: (id: string) =>
      api.put(`/api/dpdp/consents/${id}/withdraw`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dpdp-consents'] });
    },
  });

  // Resolve DSAR Mutation
  const resolveDsarMutation = useMutation({
    mutationFn: ({ id, status, resolutionNotes }: { id: string; status: string; resolutionNotes: string }) =>
      api.put(`/api/dpdp/requests/${id}/resolve`, { status, resolutionNotes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dpdp-requests'] });
    },
  });

  const consents = consentsData?.consents || [];
  const requests = dsarData?.requests || [];
  const breaches = breachesData?.breaches || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="India DPDP Act 2023 Statutory Compliance"
        description="Section 9 verifiable parental consent registry, Data Principal Rights (DSAR) with 30-day statutory SLA countdowns, and CERT-In breach audit"
        actions={
          <div className="flex items-center gap-3">
            <Badge tone="forest">Section 9 Consent Compliant</Badge>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('consents')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'consents'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Parental Consent Register ({consents.length})
        </button>
        <button
          onClick={() => setActiveTab('dsar')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'dsar'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          Data Principal Requests (DSAR) ({requests.filter((r) => r.req.status === 'received').length} Active)
        </button>
        <button
          onClick={() => setActiveTab('breaches')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'breaches'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Breach & CERT-In Log ({breaches.length})
        </button>
      </div>

      {/* Tab 1: Parental Consent Register */}
      {activeTab === 'consents' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Verifiable Parental Consent Records</h3>
              <p className="text-xs text-slate-500 font-mono">
                Mandatory under Section 9 of the DPDP Act 2023 prior to processing children's personal data
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
              <tr>
                <th className="p-3">Student Candidate</th>
                <th className="p-3">Verifying Parent</th>
                <th className="p-3">Policy Version</th>
                <th className="p-3">Permitted Purposes</th>
                <th className="p-3">Audit Fingerprint</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {consentsLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center">
                    <Spinner label="Loading consent registry..." />
                  </td>
                </tr>
              ) : (
                consents.map((c) => {
                  const purposes: string[] = JSON.parse(c.consent.purposesJson || '[]');
                  const isGranted = c.consent.consentStatus === 'granted';
                  return (
                    <tr key={c.consent.id} className="hover:bg-slate-50/50">
                      <td className="p-3">
                        <div className="font-semibold text-slate-900">
                          {c.studentFirstName} {c.studentLastName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">Roll: {c.studentRollNo || '—'}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-slate-800">{c.parentName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{c.parentPhone}</div>
                      </td>
                      <td className="p-3 font-mono">{c.consent.policyVersion}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                          {purposes.map((p) => (
                            <span key={p} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {p.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-blue-800 font-bold">
                        {c.consent.auditFingerprint}
                      </td>
                      <td className="p-3">
                        <Badge tone={isGranted ? 'forest' : 'oxblood'}>
                          {c.consent.consentStatus}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {isGranted && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={withdrawMutation.isPending}
                            onClick={() => withdrawMutation.mutate(c.consent.id)}
                          >
                            Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tab 2: DSAR Requests */}
      {activeTab === 'dsar' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Data Principal Rights Request Desk (DSAR)</h3>
              <p className="text-xs text-slate-500 font-mono">
                Statutory 30-day response window under Section 11 & Section 12
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
              <tr>
                <th className="p-3">Request Type</th>
                <th className="p-3">Candidate / Parent</th>
                <th className="p-3">Request Summary</th>
                <th className="p-3">Statutory SLA</th>
                <th className="p-3">Status</th>
                <th className="p-3">Fulfillment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {dsarLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <Spinner label="Loading requests..." />
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                    No active Data Principal Rights requests on record.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.req.id} className="hover:bg-slate-50/50">
                    <td className="p-3 capitalize font-semibold text-slate-900">
                      {r.req.requestType.replace(/_/g, ' ')}
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-slate-900">
                        {r.studentFirstName} {r.studentLastName}
                      </div>
                      <div className="text-[11px] text-slate-500">Applicant: {r.parentName}</div>
                    </td>
                    <td className="p-3 text-slate-700 max-w-xs">{r.req.details}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span className={r.isOverdue ? 'text-red-700 font-bold' : 'text-slate-800'}>
                          {r.daysRemaining} days left
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">Cutoff: {r.req.slaDeadline}</div>
                    </td>
                    <td className="p-3">
                      <Badge tone={r.req.status === 'completed' ? 'forest' : 'brass'}>
                        {r.req.status.replace(/_/g, ' ')}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {r.req.requestType === 'access_export' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => window.open(`/api/dpdp/export-pdf/${r.req.id}`, '_blank')}
                          >
                            <FileDown className="w-3.5 h-3.5 mr-1" />
                            Export PDF
                          </Button>
                        )}
                        {r.req.status !== 'completed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={resolveDsarMutation.isPending}
                            onClick={() =>
                              resolveDsarMutation.mutate({
                                id: r.req.id,
                                status: 'completed',
                                resolutionNotes: 'Statutory compliance verification and data inventory exported.',
                              })
                            }
                          >
                            Mark Resolved
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tab 3: Data Breach Register */}
      {activeTab === 'breaches' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Data Breach Incident Register</h3>
              <p className="text-xs text-slate-500 font-mono">
                Mandatory CERT-In & Data Protection Board reporting and containment log
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
              <tr>
                <th className="p-3">Incident Title</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Affected Records</th>
                <th className="p-3">Containment Action</th>
                <th className="p-3">CERT-In Reported</th>
                <th className="p-3">Officer Signoff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {breachesLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <Spinner label="Loading breach log..." />
                  </td>
                </tr>
              ) : breaches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                    Zero security breach incidents on record. Perimeter security intact.
                  </td>
                </tr>
              ) : (
                breaches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-semibold text-slate-900">{b.incidentTitle}</td>
                    <td className="p-3">
                      <Badge tone={b.severity === 'critical' || b.severity === 'high' ? 'oxblood' : 'brass'}>
                        {b.severity}
                      </Badge>
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-800">{b.affectedRecordsCount} records</td>
                    <td className="p-3 text-slate-600 text-xs">{b.containmentAction}</td>
                    <td className="p-3">
                      {b.reportedToDpb ? (
                        <span className="text-emerald-700 font-bold font-mono">REPORTED</span>
                      ) : (
                        <span className="text-slate-400 font-mono">Not Required (Low)</span>
                      )}
                    </td>
                    <td className="p-3 font-semibold text-slate-800">{b.grievanceOfficerSignoff}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
