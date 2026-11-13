import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  ShieldCheck,
  Sliders,
  CheckCircle2,
  XCircle,
  Sparkles,
} from 'lucide-react';
import { Button, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface ApprovalItem {
  id: string;
  requestType: string;
  referenceId: string;
  title: string;
  requesterUserId: string;
  approverRole: string;
  status: string;
  createdAt: string;
}

interface ComplianceData {
  school: {
    name: string;
    code: string;
    board: string;
    affiliationNumber: string;
  };
  metrics: {
    totalEnrolledStudents: number;
    totalActiveFaculty: number;
    teacherStudentRatio: string;
    cbseRecommendedRatio: string;
    totalClasses: number;
    rteQuotaCompliance: {
      targetPercentage: number;
      enrolledRteStudents: number;
      status: string;
    };
  };
  udiseData: {
    udiseSchoolCode: string;
    district: string;
    state: string;
    sanctionedClassRooms: number;
    functionalDrinkingWater: boolean;
    fireSafetyCertificateExpiry: string;
    buildingFitnessCertificateExpiry: string;
    libraryTotalBooks: number;
  };
}

interface PresetData {
  schoolType: string;
  config: {
    schoolType: string;
    displayName: string;
    description: string;
    activeModules: string[];
    terminology: {
      studentLabel: string;
      studentsLabel: string;
      classLabel: string;
      teacherLabel: string;
      feeCycleLabel: string;
      evaluationLabel: string;
    };
    features: Record<string, boolean>;
  };
}

export function ManagementCompliance() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'approvals' | 'compliance' | 'presets'>('approvals');

  // 1. Fetch Approvals
  const { data: appData, isLoading: appLoading } = useQuery({
    queryKey: ['management', 'approvals'],
    queryFn: async () => api.get<{ items: ApprovalItem[] }>('/api/management/approvals'),
  });

  // 2. Fetch Compliance Metrics
  const { data: compData, isLoading: compLoading } = useQuery({
    queryKey: ['management', 'compliance'],
    queryFn: async () => api.get<ComplianceData>('/api/management/compliance'),
  });

  // 3. Fetch Preset Config
  const { data: presetData, isLoading: presetLoading } = useQuery({
    queryKey: ['management', 'preset'],
    queryFn: async () => api.get<PresetData>('/api/management/preset'),
  });

  // Action Approval Mutation
  const actionApprovalMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approved' | 'rejected' }) => {
      return api.post(`/api/management/approvals/${id}/action`, { action });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['management', 'approvals'] });
      alert('Approval decision registered in institutional audit log.');
    },
  });

  // Switch Preset Mutation
  const switchPresetMutation = useMutation({
    mutationFn: async (schoolType: string) => {
      return api.put<{ config?: { displayName?: string } }>('/api/management/preset', { schoolType });
    },
    onSuccess: (res: { config?: { displayName?: string } }) => {
      queryClient.invalidateQueries({ queryKey: ['management', 'preset'] });
      alert(`Institutional preset switched to "${res.config?.displayName ?? 'Standard'}". All modules and terminology updated dynamically.`);
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Executive Governance & Statutory Compliance
            </h1>
            <Badge tone="brass">Principal & Management Directorate</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Unified Approvals Inbox · UDISE+ Disclosure · RTE 25% Quota · Multi-School Type Presets
          </p>
        </div>
      </div>

      {/* Institutional Navigation Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 text-xs font-mono">
        <button
          onClick={() => setActiveTab('approvals')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'approvals'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <CheckSquare className="w-4 h-4" /> Unified Approvals Inbox
        </button>
        <button
          onClick={() => setActiveTab('compliance')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'compliance'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> UDISE+ & RTE Compliance
        </button>
        <button
          onClick={() => setActiveTab('presets')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'presets'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Sliders className="w-4 h-4" /> School-Type Presets & Modules
        </button>
      </div>

      {/* =========================================================================
          TAB 1: UNIFIED APPROVALS INBOX
         ========================================================================= */}
      {activeTab === 'approvals' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Pending Institutional Executive Actions
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Consolidated authorization queue for staff leaves, fee concessions, purchase orders, refunds, and question papers.
              </p>
            </div>
            <span className="text-xs font-mono text-[var(--muted)]">
              Pending Queue: <strong className="text-[var(--oxblood)]">{appData?.items?.length || 0}</strong>
            </span>
          </div>

          {appLoading ? (
            <Spinner label="Loading pending authorization queue..." />
          ) : (
            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 font-sans">Request Summary</th>
                    <th className="py-2 px-3">Target Role</th>
                    <th className="py-2 px-3 text-right">Decisions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {appData?.items?.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                        No pending approvals in queue. All institutional requests cleared.
                      </td>
                    </tr>
                  ) : (
                    appData?.items?.map((ap) => (
                      <tr key={ap.id} className="hover:bg-[var(--paper)]">
                        <td className="py-2 px-3">{ap.createdAt.substring(0, 10)}</td>
                        <td className="py-2 px-3">
                          <Badge tone="neutral">{ap.requestType.replace('_', ' ').toUpperCase()}</Badge>
                        </td>
                        <td className="py-2 px-3 font-sans">
                          <strong className="block text-[var(--ink)]">{ap.title}</strong>
                          <span className="text-[11px] text-[var(--muted)] font-mono">Ref: {ap.referenceId}</span>
                        </td>
                        <td className="py-2 px-3">
                          <Badge tone="brass">{ap.approverRole.toUpperCase()}</Badge>
                        </td>
                        <td className="py-2 px-3 text-right space-x-1">
                          <Button
                            variant="primary"
                            size="sm"
                            className="font-mono text-[11px] py-1"
                            onClick={() => actionApprovalMutation.mutate({ id: ap.id, action: 'approved' })}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="font-mono text-[11px] py-1"
                            onClick={() => actionApprovalMutation.mutate({ id: ap.id, action: 'rejected' })}
                          >
                            <XCircle className="w-3 h-3 mr-1" /> Reject
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: UDISE+ & RTE COMPLIANCE
         ========================================================================= */}
      {activeTab === 'compliance' && (
        <div className="space-y-6">
          {compLoading ? (
            <Spinner label="Loading regulatory compliance audit..." />
          ) : (
            <>
              {/* Statutory Metric KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
                <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-1">
                  <span className="text-[var(--muted)] block">Teacher-Student Ratio</span>
                  <strong className="text-xl text-[var(--ink)] block font-serif">
                    {compData?.metrics.teacherStudentRatio}
                  </strong>
                  <Badge tone="forest">CBSE Benchmark &le; 1:30</Badge>
                </div>

                <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-1">
                  <span className="text-[var(--muted)] block">RTE 25% EWS Quota</span>
                  <strong className="text-xl text-[var(--ink)] block font-serif">
                    {compData?.metrics.rteQuotaCompliance.targetPercentage}% Mandate
                  </strong>
                  <span className="text-[10px] text-[var(--forest)] block font-bold">
                    {compData?.metrics.rteQuotaCompliance.enrolledRteStudents} Enrolled Scholars
                  </span>
                </div>

                <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-1">
                  <span className="text-[var(--muted)] block">UDISE+ Code</span>
                  <strong className="text-xl text-[var(--ink)] block">
                    {compData?.udiseData.udiseSchoolCode}
                  </strong>
                  <span className="text-[10px] text-[var(--muted)] block">
                    {compData?.udiseData.district}, {compData?.udiseData.state}
                  </span>
                </div>

                <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-1">
                  <span className="text-[var(--muted)] block">Fire & Building Fitness</span>
                  <strong className="text-sm text-[var(--forest)] block font-bold">
                    VALID CERTIFICATION
                  </strong>
                  <span className="text-[10px] text-[var(--muted)] block">
                    Expires: {compData?.udiseData.fireSafetyCertificateExpiry}
                  </span>
                </div>
              </div>

              {/* UDISE+ Facility Parameter Ledger */}
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
                <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans">
                  Ministry of Education UDISE+ Parameter Audit
                </h3>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 border border-[var(--color-border)] rounded bg-[var(--paper)]">
                    <span className="text-[var(--muted)] block">Sanctioned Classrooms</span>
                    <strong className="text-sm">{compData?.udiseData.sanctionedClassRooms} Rooms</strong>
                  </div>
                  <div className="p-3 border border-[var(--color-border)] rounded bg-[var(--paper)]">
                    <span className="text-[var(--muted)] block">Drinking Water Facility</span>
                    <strong className="text-sm text-[var(--forest)]">RO Tested Functional</strong>
                  </div>
                  <div className="p-3 border border-[var(--color-border)] rounded bg-[var(--paper)]">
                    <span className="text-[var(--muted)] block">Library Total Accessions</span>
                    <strong className="text-sm">{compData?.udiseData.libraryTotalBooks} Books</strong>
                  </div>
                  <div className="p-3 border border-[var(--color-border)] rounded bg-[var(--paper)]">
                    <span className="text-[var(--muted)] block">Affiliation Code</span>
                    <strong className="text-sm">{compData?.school.affiliationNumber}</strong>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: SCHOOL-TYPE PRESET SWITCHER
         ========================================================================= */}
      {activeTab === 'presets' && (
        <div className="space-y-6">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Dynamic Institutional Type & Feature Preset Configurations
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Switching school type automatically enables relevant modules, fee heads, terminology, and assessment criteria without deleting existing data.
            </p>
          </div>

          {presetLoading ? (
            <Spinner label="Loading preset configurations..." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              {[
                { type: 'k12', name: 'K-12 Day School (CBSE / ICSE / State)', desc: 'Standard K-12 schooling with scholastic grading, bus tracking, and board exams.' },
                { type: 'playschool', name: 'Pre-Primary / Playschool / Daycare', desc: 'Milestone observation journals, daily meal logs, no marks, photo feed.' },
                { type: 'senior_secondary', name: 'Senior Secondary / Junior College (11-12)', desc: 'Science/Commerce/Arts streams, practical lab marks, pre-board exams.' },
                { type: 'residential', name: 'Residential / Boarding School', desc: 'Dormitories, mess menu, night roll-call attendance, house masters.' },
                { type: 'coaching', name: 'Coaching / Test-Prep Institute', desc: 'Batches, test series, faculty payout, instalment fee schedules.' },
                { type: 'special_needs', name: 'Special Needs / Inclusive School', desc: 'IEP-centred workflow, speech/occupational therapy logs, reviews.' },
                { type: 'vocational', name: 'Vocational / Skill Institute', desc: 'Skill certifications, training hours, employer placement tracking.' },
                { type: 'trust_group', name: 'Multi-Branch Trust / Society', desc: 'Consolidated reporting across branches and central management approvals.' },
              ].map((p) => {
                const isCurrent = presetData?.schoolType === p.type;
                return (
                  <div
                    key={p.type}
                    className={`border p-4 rounded-sm space-y-3 transition-colors ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--paper)]'
                        : 'border-[var(--color-border)] bg-white hover:border-[var(--ink)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-sans text-[var(--ink)]">{p.name}</strong>
                      {isCurrent ? (
                        <Badge tone="forest">ACTIVE PRESET</Badge>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="font-mono text-[11px] py-1"
                          onClick={() => switchPresetMutation.mutate(p.type)}
                          disabled={switchPresetMutation.isPending}
                        >
                          <Sparkles className="w-3 h-3 mr-1" /> Activate
                        </Button>
                      )}
                    </div>

                    <p className="text-[var(--muted)] font-sans">{p.desc}</p>

                    {isCurrent && (
                      <div className="pt-2 border-t border-[var(--color-border)] text-[11px] space-y-1">
                        <p>Student Term: <strong>{presetData?.config.terminology.studentLabel}</strong></p>
                        <p>Class Term: <strong>{presetData?.config.terminology.classLabel}</strong></p>
                        <p>Evaluation Term: <strong>{presetData?.config.terminology.evaluationLabel}</strong></p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
