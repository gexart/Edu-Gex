import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  ShieldCheck,
  Calendar,
  Wrench,
  Plus,
  Download,
  Send,
} from 'lucide-react';
import { Button, Input, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface VacancyItem {
  id: string;
  jobTitle: string;
  department: string;
  openingsCount: number;
  qualificationRequired: string;
  status: string;
}

interface ApplicantItem {
  id: string;
  vacancyId: string;
  applicantName: string;
  email: string;
  phone: string;
  yearsExperience: number;
  currentStage: string;
}

interface ComplianceItem {
  id: string;
  staffName: string;
  designation: string;
  checkType: string;
  status: string;
  verificationDate?: string;
  validUntil?: string;
  referenceNumber?: string;
}

interface DutyRosterItem {
  id: string;
  staffName: string;
  dutyType: string;
  location: string;
  dutyDate: string;
  startTime: string;
  endTime: string;
  status: string;
}

interface MaintenanceItem {
  id: string;
  ticketNumber: string;
  category: string;
  priority: string;
  location: string;
  title: string;
  status: string;
  createdAt: string;
}

export function HrLifecycle() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'recruitment' | 'compliance' | 'roster' | 'maintenance'>('recruitment');

  // New Maintenance Ticket Form state
  const [mntCategory, setMntCategory] = useState<'electrical' | 'plumbing' | 'it_hardware' | 'civil_infrastructure'>('electrical');
  const [mntLocation, setMntLocation] = useState('');
  const [mntTitle, setMntTitle] = useState('');
  const [mntDesc, setMntDesc] = useState('');

  // 1. Fetch Vacancies
  const { data: vacData, isLoading: vacLoading } = useQuery({
    queryKey: ['hr', 'vacancies'],
    queryFn: async () => api.get<{ items: VacancyItem[] }>('/api/hr/vacancies'),
  });

  // 2. Fetch Applicants
  const { data: appData } = useQuery({
    queryKey: ['hr', 'applicants'],
    queryFn: async () => api.get<{ items: ApplicantItem[] }>('/api/hr/applicants'),
  });

  // 3. Fetch Compliance Checks
  const { data: compData } = useQuery({
    queryKey: ['hr', 'compliance'],
    queryFn: async () => api.get<{ items: ComplianceItem[] }>('/api/hr/compliance'),
  });

  // 4. Fetch Duty Rosters
  const { data: rosterData } = useQuery({
    queryKey: ['hr', 'rosters'],
    queryFn: async () => api.get<{ items: DutyRosterItem[] }>('/api/hr/duty-rosters'),
  });

  // 5. Fetch Maintenance Tickets
  const { data: mntData } = useQuery({
    queryKey: ['hr', 'maintenance'],
    queryFn: async () => api.get<{ items: MaintenanceItem[] }>('/api/hr/maintenance'),
  });

  // Report Maintenance Mutation
  const reportMaintenanceMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ success: boolean; ticketNumber: string }>('/api/hr/maintenance', {
        category: mntCategory,
        location: mntLocation,
        title: mntTitle,
        description: mntDesc,
      });
    },
    onSuccess: (data) => {
      setMntLocation('');
      setMntTitle('');
      setMntDesc('');
      queryClient.invalidateQueries({ queryKey: ['hr', 'maintenance'] });
      alert(`Maintenance Ticket ${data.ticketNumber} logged successfully. Priority SLA assigned.`);
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Staff HR & Operations Center
            </h1>
            <Badge tone="brass">POCSO & Labour Law Aligned</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Faculty Recruitment · Police & POCSO Verification · Shift Rosters · Biometric Punch · Maintenance Helpdesk
          </p>
        </div>
      </div>

      {/* Institutional Navigation Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 text-xs font-mono">
        <button
          onClick={() => setActiveTab('recruitment')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'recruitment'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" /> Recruitment & Vacancies
        </button>
        <button
          onClick={() => setActiveTab('compliance')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'compliance'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Compliance & Background Checks
        </button>
        <button
          onClick={() => setActiveTab('roster')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'roster'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" /> Duty Rosters & Biometric Punch
        </button>
        <button
          onClick={() => setActiveTab('maintenance')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'maintenance'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Wrench className="w-4 h-4" /> Facility Maintenance Helpdesk
        </button>
      </div>

      {/* =========================================================================
          TAB 1: RECRUITMENT & APPLICANTS
         ========================================================================= */}
      {activeTab === 'recruitment' && (
        <div className="space-y-6">
          {/* Active Vacancies */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Active Institutional Openings
            </h3>
            {vacLoading ? (
              <Spinner label="Loading vacancies..." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
                {vacData?.items?.map((v) => (
                  <div key={v.id} className="border border-[var(--color-border)] p-3 rounded space-y-1.5 bg-[var(--paper)]">
                    <div className="flex items-center justify-between">
                      <strong className="text-[var(--ink)] font-sans text-sm">{v.jobTitle}</strong>
                      <Badge tone="brass">{v.openingsCount} Openings</Badge>
                    </div>
                    <p className="text-[var(--muted)]">{v.department} · {v.qualificationRequired}</p>
                    <Badge tone="forest">{v.status.toUpperCase()}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Applicant Pipeline */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Candidate Applicant Registry & Offer Letters
            </h3>

            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3 font-sans">Applicant Name</th>
                    <th className="py-2 px-3">Contact</th>
                    <th className="py-2 px-3">Experience</th>
                    <th className="py-2 px-3">Stage</th>
                    <th className="py-2 px-3 text-right">Offer Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {appData?.items?.map((app) => (
                    <tr key={app.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-sans font-bold text-[var(--ink)]">
                        {app.applicantName}
                      </td>
                      <td className="py-2 px-3 text-[var(--muted)]">
                        {app.phone} · {app.email}
                      </td>
                      <td className="py-2 px-3">{app.yearsExperience} Years</td>
                      <td className="py-2 px-3">
                        <Badge tone={app.currentStage === 'offered' ? 'forest' : 'brass'}>
                          {app.currentStage.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <a
                          href={`/api/hr/applicants/${app.id}/offer-letter`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button variant="outline" size="sm" className="font-mono text-[11px] py-1">
                            <Download className="w-3 h-3 mr-1" /> Formal Offer PDF
                          </Button>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: COMPLIANCE & BACKGROUND CHECKS
         ========================================================================= */}
      {activeTab === 'compliance' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Child Safety, POCSO & Police Verification Compliance Register
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Mandatory background verification records for all teaching and non-teaching campus staff.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3 font-sans">Staff Member</th>
                  <th className="py-2 px-3">Designation</th>
                  <th className="py-2 px-3">Verification Check</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Verified On</th>
                  <th className="py-2 px-3">Reference No</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {compData?.items?.map((cp) => (
                  <tr key={cp.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-sans font-bold text-[var(--ink)]">{cp.staffName}</td>
                    <td className="py-2 px-3 text-[var(--muted)]">{cp.designation}</td>
                    <td className="py-2 px-3">
                      <Badge tone="neutral">{cp.checkType.replace('_', ' ').toUpperCase()}</Badge>
                    </td>
                    <td className="py-2 px-3">
                      <Badge tone={cp.status === 'verified' ? 'forest' : 'oxblood'}>
                        {cp.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3">{cp.verificationDate || 'Pending'}</td>
                    <td className="py-2 px-3 text-[var(--muted)]">{cp.referenceNumber || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: DUTY ROSTERS & BIOMETRIC SYNC
         ========================================================================= */}
      {activeTab === 'roster' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Campus Supervision Rosters & Biometric Clock
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Morning gate arrival, corridor supervision, bus departure incharge, and biometric attendance.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3 font-sans">Staff Member</th>
                  <th className="py-2 px-3">Duty Assignment</th>
                  <th className="py-2 px-3">Location</th>
                  <th className="py-2 px-3">Shift Hours</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {rosterData?.items?.map((rs) => (
                  <tr key={rs.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-sans font-bold text-[var(--ink)]">{rs.staffName}</td>
                    <td className="py-2 px-3">
                      <Badge tone="brass">{rs.dutyType.replace('_', ' ').toUpperCase()}</Badge>
                    </td>
                    <td className="py-2 px-3 text-[var(--muted)]">{rs.location}</td>
                    <td className="py-2 px-3">{rs.startTime} - {rs.endTime}</td>
                    <td className="py-2 px-3">
                      <Badge tone="forest">{rs.status.toUpperCase()}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: FACILITY MAINTENANCE HELPDESK
         ========================================================================= */}
      {activeTab === 'maintenance' && (
        <div className="space-y-6">
          {/* Log New Ticket Form */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[var(--accent)]" /> Report Campus Facility / Repair Work Order
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-bold">Category</label>
                <select
                  value={mntCategory}
                  onChange={(e) => setMntCategory(e.target.value as 'electrical' | 'plumbing' | 'it_hardware' | 'civil_infrastructure')}
                  className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs text-[var(--ink)]"
                >
                  <option value="electrical">Electrical & Lighting</option>
                  <option value="plumbing">Plumbing & Sanitation</option>
                  <option value="it_hardware">IT Hardware & Projectors</option>
                  <option value="civil_infrastructure">Civil & Carpentry Repairs</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 font-bold">Campus Location</label>
                <Input
                  placeholder="e.g. Senior Physics Lab 2"
                  value={mntLocation}
                  onChange={(e) => setMntLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-bold">Issue Title</label>
              <Input
                placeholder="e.g. Overhead projector power supply sparking"
                value={mntTitle}
                onChange={(e) => setMntTitle(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="block font-bold">Details</label>
              <textarea
                value={mntDesc}
                onChange={(e) => setMntDesc(e.target.value)}
                rows={2}
                placeholder="Provide specific notes for campus estate engineer..."
                className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => reportMaintenanceMutation.mutate()}
                disabled={!mntLocation || !mntTitle || reportMaintenanceMutation.isPending}
              >
                <Send className="w-3.5 h-3.5 mr-1" /> Log Maintenance Work Order
              </Button>
            </div>
          </div>

          {/* Tickets Register */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Work Order Log & Resolution SLA
            </h3>

            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Ticket No</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 font-sans">Title & Location</th>
                    <th className="py-2 px-3">Priority</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {mntData?.items?.map((tk) => (
                    <tr key={tk.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-bold text-[var(--ink)]">{tk.ticketNumber}</td>
                      <td className="py-2 px-3 text-[var(--muted)]">{tk.category.replace('_', ' ').toUpperCase()}</td>
                      <td className="py-2 px-3 font-sans">
                        <strong className="block text-[var(--ink)]">{tk.title}</strong>
                        <span className="text-[11px] text-[var(--muted)]">{tk.location}</span>
                      </td>
                      <td className="py-2 px-3">
                        <Badge tone={tk.priority === 'emergency' ? 'oxblood' : 'brass'}>
                          {tk.priority.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2 px-3">
                        <Badge tone={tk.status === 'resolved' ? 'forest' : 'brass'}>
                          {tk.status.toUpperCase()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
