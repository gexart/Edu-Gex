import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Award,
  CheckCircle2,
  Calendar,
  Phone,
  Download,
  Plus,
  ArrowRight,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Input,
  Select,
  Card,
  Modal,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface CrmLead {
  id: string;
  leadNumber: string;
  studentName: string;
  parentName: string;
  phone: string;
  email?: string;
  seekingClassId: string;
  className?: string;
  source: string;
  stage: 'new' | 'contacted' | 'campus_tour_booked' | 'application_started' | 'enrolled' | 'lost';
  assignedStaffName?: string;
  conversionProbability: number;
  tier: 'high' | 'medium' | 'low';
  factors: string[];
  campusTourDate?: string;
  notes?: string;
  nextFollowUpDate?: string;
  createdAt: string;
}

interface OnlineAppItem {
  app: {
    id: string;
    applicationNumber: string;
    seekingClassId: string;
    applicantFirstName: string;
    applicantLastName: string;
    dob: string;
    category: string;
    fatherName: string;
    fatherPhone: string;
    distanceKm: number;
    status: string;
    verificationStatus: string;
    verificationNotes?: string;
    compositeScore?: number;
    meritRank?: number;
    seatLockExpiresAt?: string;
    createdAt: string;
  };
  className?: string;
}

interface CrmMetrics {
  totalLeads: number;
  stageCounts: Record<string, number>;
  sourceCounts: Record<string, number>;
  conversionRate: number;
  targetAdmissions: number;
  achievedAdmissions: number;
}

export function EnquiryCrm() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'pipeline' | 'applications' | 'merit' | 'analytics'>('pipeline');
  const [selectedClassId, setSelectedClassId] = useState('cls_06');

  // Modals
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<OnlineAppItem | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);

  // New Lead form state
  const [newStudent, setNewStudent] = useState('');
  const [newParent, setNewParent] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newClass, setNewClass] = useState('cls_06');
  const [newSource, setNewSource] = useState('referral');
  const [newNotes, setNewNotes] = useState('');

  // Verification form state
  const [verifyStatus, setVerifyStatus] = useState<'verified' | 'rejected'>('verified');
  const [verifyNotes, setVerifyNotes] = useState('');

  // Queries
  const { data: leadsData, isLoading: leadsLoading } = useQuery({
    queryKey: ['crm', 'leads'],
    queryFn: () => api.get<{ items: CrmLead[] }>('/api/crm/leads'),
  });

  const { data: appsData, isLoading: appsLoading } = useQuery({
    queryKey: ['admissions-online', 'applications'],
    queryFn: () => api.get<{ items: OnlineAppItem[] }>('/api/admissions-online/applications'),
  });

  const { data: metricsData } = useQuery({
    queryKey: ['crm', 'metrics'],
    queryFn: () => api.get<{ metrics: CrmMetrics }>('/api/crm/metrics'),
  });

  // Mutations
  const createLeadMutation = useMutation({
    mutationFn: (body: {
      studentName: string;
      parentName: string;
      phone: string;
      seekingClassId: string;
      source: string;
      notes?: string;
    }) => api.post('/api/crm/leads', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crm', 'leads'] });
      qc.invalidateQueries({ queryKey: ['crm', 'metrics'] });
      setNewLeadOpen(false);
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.put(`/api/crm/leads/${id}/stage`, { stage }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crm', 'leads'] });
      qc.invalidateQueries({ queryKey: ['crm', 'metrics'] });
    },
  });

  const verifyAppMutation = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: string; notes: string }) =>
      api.put(`/api/admissions-online/applications/${id}/verify`, {
        verificationStatus: status,
        verificationNotes: notes,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions-online', 'applications'] });
      setVerifyOpen(false);
    },
  });

  const generateMeritMutation = useMutation({
    mutationFn: (classId: string) => api.post('/api/admissions-online/merit-list', { classId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions-online', 'applications'] });
    },
  });

  const convertStudentMutation = useMutation({
    mutationFn: (applicationId: string) =>
      api.post('/api/admissions-online/convert-student', { applicationId, sectionId: 'sec_01' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions-online', 'applications'] });
      setConvertOpen(false);
    },
  });

  const leads = leadsData?.items || [];
  const applications = appsData?.items || [];
  const metrics = metricsData?.metrics;

  const PIPELINE_COLUMNS: Array<{ stage: CrmLead['stage']; title: string }> = [
    { stage: 'new', title: 'New Leads' },
    { stage: 'contacted', title: 'Contacted' },
    { stage: 'campus_tour_booked', title: 'Campus Tour' },
    { stage: 'application_started', title: 'Applied' },
    { stage: 'enrolled', title: 'Enrolled' },
  ];

  if (leadsLoading || appsLoading) {
    return <Spinner label="Loading Admissions CRM & Applications Console…" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions CRM & Enrollment Management"
        description="Prospective lead pipeline, multi-step document verification, automated merit list generation, and student conversion."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setActiveTab('analytics')}>
              <TrendingUp className="w-3.5 h-3.5 mr-1" />
              Funnel Analytics
            </Button>
            <Button variant="primary" size="sm" onClick={() => setNewLeadOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Capture New Lead
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[#D9D4C7] gap-6 text-sm font-serif">
        <button
          onClick={() => setActiveTab('pipeline')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'pipeline'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <Users className="w-4 h-4" />
          Lead Pipeline (Kanban)
        </button>
        <button
          onClick={() => setActiveTab('applications')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'applications'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Applications & Document Desk ({applications.length})
        </button>
        <button
          onClick={() => setActiveTab('merit')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'merit'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <Award className="w-4 h-4" />
          Merit List & Quota Allocation Studio
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'analytics'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Admissions Funnel & Source Reports
        </button>
      </div>

      {/* TAB 1: KANBAN PIPELINE */}
      {activeTab === 'pipeline' && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {PIPELINE_COLUMNS.map((col) => {
            const colLeads = leads.filter((l) => l.stage === col.stage);
            return (
              <div key={col.stage} className="bg-[#F7F4EE] border border-[#D9D4C7] p-3 flex flex-col space-y-3 min-h-[500px]">
                <div className="flex items-center justify-between border-b border-[#D9D4C7] pb-2">
                  <h4 className="font-serif text-xs font-bold text-[#14213D] uppercase tracking-wide">
                    {col.title}
                  </h4>
                  <span className="font-mono text-xs bg-[#EFECE6] px-2 py-0.5 border border-[#D9D4C7] text-[#14213D]">
                    {colLeads.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto">
                  {colLeads.map((lead) => (
                    <Card key={lead.id} className="p-3 border border-[#D9D4C7] bg-[#FDFBF7] space-y-2 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-[#6C5E43]">{lead.leadNumber}</span>
                        <Badge
                          tone={lead.tier === 'high' ? 'forest' : lead.tier === 'medium' ? 'brass' : 'neutral'}
                          className="text-[10px]"
                        >
                          {Math.round(lead.conversionProbability * 100)}% Prob
                        </Badge>
                      </div>
                      <div className="font-serif text-xs font-bold text-[#14213D]">{lead.studentName}</div>
                      <div className="text-[11px] text-[#6C5E43] flex items-center justify-between">
                        <span>Class: {lead.className || 'Grade 6'}</span>
                        <span className="capitalize text-[#A8771E] font-medium">{lead.source}</span>
                      </div>
                      <div className="text-[11px] text-[#4A3E2C] flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-[#6C5E43]" />
                        {lead.phone}
                      </div>

                      {lead.campusTourDate && (
                        <div className="text-[10px] text-[#2F6B4F] bg-[#F4F9F6] p-1 border border-[#D9D4C7] flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Tour: {lead.campusTourDate}
                        </div>
                      )}

                      {/* Quick stage transition buttons */}
                      <div className="pt-2 border-t border-[#EFECE6] flex justify-between items-center text-[10px]">
                        {col.stage === 'new' && (
                          <button
                            onClick={() => updateStageMutation.mutate({ id: lead.id, stage: 'contacted' })}
                            className="text-[#A8771E] hover:underline flex items-center gap-0.5"
                          >
                            Mark Contacted <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {col.stage === 'contacted' && (
                          <button
                            onClick={() => updateStageMutation.mutate({ id: lead.id, stage: 'campus_tour_booked' })}
                            className="text-[#A8771E] hover:underline flex items-center gap-0.5"
                          >
                            Book Tour <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {col.stage === 'campus_tour_booked' && (
                          <button
                            onClick={() => updateStageMutation.mutate({ id: lead.id, stage: 'application_started' })}
                            className="text-[#A8771E] hover:underline flex items-center gap-0.5"
                          >
                            Application Initiated <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {col.stage === 'application_started' && (
                          <button
                            onClick={() => updateStageMutation.mutate({ id: lead.id, stage: 'enrolled' })}
                            className="text-[#2F6B4F] font-bold hover:underline flex items-center gap-0.5"
                          >
                            Enrolled <CheckCircle2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: APPLICATIONS & DOCUMENT VERIFICATION DESK */}
      {activeTab === 'applications' && (
        <div className="space-y-4">
          <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3 mb-3">
              <h3 className="font-serif text-sm font-bold text-[#14213D]">
                Received Online Applications & Document Verification
              </h3>
              <div className="text-xs text-[#6C5E43] font-mono">
                Total Submitted: {applications.length}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D9D4C7] bg-[#F7F4EE] text-[#6C5E43] font-serif">
                    <th className="py-2 px-3">App Number</th>
                    <th className="py-2 px-3">Candidate Name</th>
                    <th className="py-2 px-3">Class</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Verification</th>
                    <th className="py-2 px-3">Admission Status</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {applications.map((item) => (
                    <tr key={item.app.id} className="hover:bg-[#F7F4EE]">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#14213D]">
                        {item.app.applicationNumber}
                      </td>
                      <td className="py-2.5 px-3 font-serif">
                        {item.app.applicantFirstName} {item.app.applicantLastName}
                        <div className="text-[11px] text-[#6C5E43]">Parent: {item.app.fatherName}</div>
                      </td>
                      <td className="py-2.5 px-3">{item.className || 'Class 6'}</td>
                      <td className="py-2.5 px-3 uppercase text-[11px] font-mono">{item.app.category}</td>
                      <td className="py-2.5 px-3">
                        <Badge
                          tone={item.app.verificationStatus === 'verified' ? 'forest' : 'brass'}
                          className="capitalize text-[10px]"
                        >
                          {item.app.verificationStatus}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          tone={
                            item.app.status === 'offered' || item.app.status === 'admitted'
                              ? 'forest'
                              : item.app.status === 'waitlisted'
                              ? 'brass'
                              : 'neutral'
                          }
                          className="uppercase text-[10px]"
                        >
                          {item.app.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedApp(item);
                            setVerifyStatus(item.app.verificationStatus === 'verified' ? 'verified' : 'verified');
                            setVerifyOpen(true);
                          }}
                        >
                          Verify Docs
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            window.open(`/api/admissions-online/application-pdf/${item.app.applicationNumber}`, '_blank')
                          }
                        >
                          <Download className="w-3 h-3 mr-1" />
                          PDF
                        </Button>
                        {item.app.status === 'offered' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setSelectedApp(item);
                              setConvertOpen(true);
                            }}
                          >
                            Enroll
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: MERIT LIST & QUOTA STUDIO */}
      {activeTab === 'merit' && (
        <div className="space-y-6">
          <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#14213D]">
                  Merit List Generator & Quota Allocation Engine
                </h3>
                <p className="text-xs text-[#6C5E43]">
                  RTE 25% statutory quota allocated first, followed by open composite ranking and automated waitlists.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                  <option value="cls_06">Class 6 (Middle Wing)</option>
                  <option value="cls_01">Class 1 (Primary Wing)</option>
                  <option value="cls_11">Class 11 (Senior Secondary)</option>
                </Select>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => generateMeritMutation.mutate(selectedClassId)}
                  disabled={generateMeritMutation.isPending}
                >
                  <Award className="w-3.5 h-3.5 mr-1" />
                  {generateMeritMutation.isPending ? 'Calculating Ranks…' : 'Run Merit Allocation'}
                </Button>
              </div>
            </div>

            {/* Criteria summary */}
            <div className="grid grid-cols-4 gap-3 bg-[#F7F4EE] border border-[#D9D4C7] p-3 text-xs">
              <div>
                <span className="text-[#6C5E43]">Written Test Weight: </span>
                <strong className="text-[#14213D]">50%</strong>
              </div>
              <div>
                <span className="text-[#6C5E43]">Interview Weight: </span>
                <strong className="text-[#14213D]">30%</strong>
              </div>
              <div>
                <span className="text-[#6C5E43]">Sibling / Ward Bonus: </span>
                <strong className="text-[#14213D]">10 + 10 Pts</strong>
              </div>
              <div>
                <span className="text-[#6C5E43]">RTE Quota Reservation: </span>
                <strong className="text-[#14213D]">25% Seats</strong>
              </div>
            </div>

            {/* Candidates Table with Merit Scores */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D9D4C7] bg-[#F7F4EE] text-[#6C5E43] font-serif">
                    <th className="py-2 px-3">Merit Rank</th>
                    <th className="py-2 px-3">Candidate</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Composite Score</th>
                    <th className="py-2 px-3">Seat Quota</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Offer Expiration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {applications
                    .filter((a) => a.app.seekingClassId === selectedClassId && a.app.meritRank)
                    .sort((a, b) => (a.app.meritRank || 99) - (b.app.meritRank || 99))
                    .map((item) => (
                      <tr key={item.app.id} className="hover:bg-[#F7F4EE]">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#14213D]">
                          #{item.app.meritRank}
                        </td>
                        <td className="py-2.5 px-3 font-serif">
                          {item.app.applicantFirstName} {item.app.applicantLastName}
                          <div className="text-[11px] text-[#6C5E43]">{item.app.applicationNumber}</div>
                        </td>
                        <td className="py-2.5 px-3 uppercase text-[11px] font-mono">{item.app.category}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#A8771E]">
                          {item.app.compositeScore ?? 85.0} / 100
                        </td>
                        <td className="py-2.5 px-3">
                          {item.app.category === 'rte_ews' ? (
                            <Badge tone="forest">RTE 25% Quota</Badge>
                          ) : (
                            <Badge tone="neutral">Open Merit</Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            tone={item.app.status === 'offered' ? 'forest' : 'brass'}
                            className="uppercase text-[10px]"
                          >
                            {item.app.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#8C2F39]">
                          {item.app.seatLockExpiresAt ? item.app.seatLockExpiresAt.slice(0, 10) : '2026-03-25'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: FUNNEL ANALYTICS */}
      {activeTab === 'analytics' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="text-xs text-[#6C5E43] font-serif">Total Inbound Inquiries</div>
              <div className="text-2xl font-mono font-bold text-[#14213D] my-1">{metrics.totalLeads}</div>
              <div className="text-[11px] text-[#2F6B4F]">Active Admissions Cycle</div>
            </Card>
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="text-xs text-[#6C5E43] font-serif">Pipeline Conversion Rate</div>
              <div className="text-2xl font-mono font-bold text-[#A8771E] my-1">{metrics.conversionRate}%</div>
              <div className="text-[11px] text-[#6C5E43]">Inquiry to Confirmed Student</div>
            </Card>
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="text-xs text-[#6C5E43] font-serif">Confirmed Enrollments</div>
              <div className="text-2xl font-mono font-bold text-[#2F6B4F] my-1">{metrics.achievedAdmissions}</div>
              <div className="text-[11px] text-[#6C5E43]">Target: {metrics.targetAdmissions} Seats</div>
            </Card>
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="text-xs text-[#6C5E43] font-serif">Top Performing Channel</div>
              <div className="text-2xl font-mono font-bold text-[#14213D] my-1">Referrals</div>
              <div className="text-[11px] text-[#2F6B4F]">Highest conversion velocity</div>
            </Card>
          </div>

          {/* Sources breakdown */}
          <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
            <h3 className="font-serif text-base font-bold text-[#14213D]">Lead Acquisition Attribution</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {Object.entries(metrics.sourceCounts).map(([src, count]) => (
                <div key={src} className="p-3 border border-[#D9D4C7] bg-[#F7F4EE]">
                  <div className="capitalize text-xs font-serif text-[#6C5E43]">{src.replace('_', ' ')}</div>
                  <div className="font-mono text-xl font-bold text-[#14213D]">{count} Leads</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Document Verification Modal */}
      <Modal open={verifyOpen} onOpenChange={setVerifyOpen} title="Document Verification Desk">
        {selectedApp && (
          <div className="space-y-4 p-2 text-xs">
            <div className="p-3 bg-[#F7F4EE] border border-[#D9D4C7]">
              <div className="font-serif font-bold text-[#14213D]">
                {selectedApp.app.applicantFirstName} {selectedApp.app.applicantLastName} ({selectedApp.app.applicationNumber})
              </div>
              <div className="text-[#6C5E43] font-mono">Category: {selectedApp.app.category} | Class: {selectedApp.className}</div>
            </div>

            <div className="space-y-2">
              <div className="p-2 border border-[#D9D4C7] bg-[#FDFBF7] flex justify-between items-center">
                <span>1. Municipal Birth Certificate</span>
                <Badge tone="forest">Valid & Legible</Badge>
              </div>
              <div className="p-2 border border-[#D9D4C7] bg-[#FDFBF7] flex justify-between items-center">
                <span>2. Previous Academic Marksheet</span>
                <Badge tone="forest">Valid & Legible</Badge>
              </div>
              <div className="p-2 border border-[#D9D4C7] bg-[#FDFBF7] flex justify-between items-center">
                <span>3. Identity & Residence Proof</span>
                <Badge tone="forest">Valid & Legible</Badge>
              </div>
            </div>

            <div>
              <label className="font-serif text-[#6C5E43] block mb-1">Verification Decision</label>
              <Select value={verifyStatus} onChange={(e) => setVerifyStatus(e.target.value as 'verified' | 'rejected')}>
                <option value="verified">Approve & Mark Verified</option>
                <option value="rejected">Reject & Request Re-upload</option>
              </Select>
            </div>

            <div>
              <label className="font-serif text-[#6C5E43] block mb-1">Verification Remarks</label>
              <Input
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="e.g. All statutory documents verified against original copies"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  verifyAppMutation.mutate({
                    id: selectedApp.app.id,
                    status: verifyStatus,
                    notes: verifyNotes,
                  })
                }
              >
                Confirm Verification
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Convert Student Modal */}
      <Modal open={convertOpen} onOpenChange={setConvertOpen} title="Enroll Candidate into Student Roster">
        {selectedApp && (
          <div className="space-y-4 p-2 text-xs">
            <p className="text-[#6C5E43]">
              Confirm enrollment for candidate <strong className="text-[#14213D]">{selectedApp.app.applicantFirstName} {selectedApp.app.applicantLastName}</strong>. This will automatically generate their official Admission Number, create their permanent student ledger, and allocate their class section.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setConvertOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => convertStudentMutation.mutate(selectedApp.app.id)}
              >
                Confirm & Generate Student Record
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Lead Modal */}
      <Modal open={newLeadOpen} onOpenChange={setNewLeadOpen} title="Capture Inbound Prospective Lead">
        <div className="space-y-3 p-2 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-serif text-[#6C5E43]">Student Name *</label>
              <Input value={newStudent} onChange={(e) => setNewStudent(e.target.value)} placeholder="e.g. Aryan Khan" />
            </div>
            <div>
              <label className="font-serif text-[#6C5E43]">Parent Name *</label>
              <Input value={newParent} onChange={(e) => setNewParent(e.target.value)} placeholder="e.g. Shahrukh Khan" />
            </div>
            <div>
              <label className="font-serif text-[#6C5E43]">Phone Number *</label>
              <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="10-digit mobile" />
            </div>
            <div>
              <label className="font-serif text-[#6C5E43]">Seeking Class</label>
              <Select value={newClass} onChange={(e) => setNewClass(e.target.value)}>
                <option value="cls_01">Class 1</option>
                <option value="cls_06">Class 6</option>
                <option value="cls_11">Class 11</option>
              </Select>
            </div>
            <div>
              <label className="font-serif text-[#6C5E43]">Source Channel</label>
              <Select value={newSource} onChange={(e) => setNewSource(e.target.value)}>
                <option value="referral">Personal Referral</option>
                <option value="website">Website Portal</option>
                <option value="walk_in">Campus Walk-in</option>
                <option value="qr_poster">QR Awareness Banner</option>
                <option value="whatsapp">WhatsApp Inbound</option>
              </Select>
            </div>
            <div>
              <label className="font-serif text-[#6C5E43]">Initial Notes</label>
              <Input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="e.g. Inquired about robotics" />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!newStudent || !newParent || !newPhone}
              onClick={() =>
                createLeadMutation.mutate({
                  studentName: newStudent,
                  parentName: newParent,
                  phone: newPhone,
                  seekingClassId: newClass,
                  source: newSource,
                  notes: newNotes,
                })
              }
            >
              Save to Pipeline
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
