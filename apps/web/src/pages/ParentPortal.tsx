import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Bus,
  BookOpen,
  CreditCard,
  FileCheck2,
  HelpCircle,
  MessageSquare,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { Button, Input, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface ChildItem {
  id: string;
  admissionNo: string;
  fullName: string;
  className: string;
}

interface ParentHomeData {
  student: {
    id: string;
    admissionNo: string;
    fullName: string;
  } | null;
  today: {
    date: string;
    attendanceStatus: string;
    busStatus: string;
    homeworkDueCount: number;
    latestDiaryNote: string;
  };
  money: {
    totalDuesPaise: number;
    totalDuesFormatted: string;
    pendingDemandsCount: number;
  };
  school: {
    notices: Array<{ id: string; title: string; date: string }>;
    events: Array<{ id: string; title: string; date: string }>;
  };
}

interface DiaryEntry {
  id: string;
  entryDate: string;
  note: string;
  isAcknowledged: boolean;
}

interface ConsentFormItem {
  id: string;
  formType: string;
  title: string;
  description: string;
  dueDate: string;
  hasSigned: boolean;
  isAgreed: boolean | null;
}

interface HelpdeskItem {
  id: string;
  ticketNumber: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  slaDueAt?: string;
  createdAt: string;
}

export function ParentPortal() {
  const queryClient = useQueryClient();
  const [selectedChildId, setSelectedChildId] = useState<string>('stu_1');
  const [activeTab, setActiveTab] = useState<'home' | 'diary' | 'consent' | 'helpdesk'>('home');

  // Helpdesk new ticket state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState<'fees' | 'transport' | 'academics' | 'conduct' | 'general'>('fees');
  const [ticketDesc, setTicketDesc] = useState('');

  // 1. Fetch children
  const { data: childrenList } = useQuery({
    queryKey: ['parent', 'children'],
    queryFn: async () => {
      const res = await api.get<ChildItem[]>('/api/parent/children');
      return res;
    },
  });

  // 2. Fetch home summary
  const { data: homeData, isLoading: homeLoading } = useQuery({
    queryKey: ['parent', 'home', selectedChildId],
    queryFn: async () => {
      return api.get<ParentHomeData>(`/api/parent/home?studentId=${selectedChildId}`);
    },
    enabled: !!selectedChildId,
  });

  // 3. Fetch diary
  const { data: diaryList } = useQuery({
    queryKey: ['parent', 'diary', selectedChildId],
    queryFn: async () => {
      return api.get<DiaryEntry[]>(`/api/parent/diary?studentId=${selectedChildId}`);
    },
    enabled: activeTab === 'diary' || activeTab === 'home',
  });

  // 4. Fetch consent forms
  const { data: consentForms } = useQuery({
    queryKey: ['parent', 'consent-forms', selectedChildId],
    queryFn: async () => {
      return api.get<ConsentFormItem[]>(`/api/parent/consent-forms?studentId=${selectedChildId}`);
    },
    enabled: activeTab === 'consent',
  });

  // 5. Fetch helpdesk tickets
  const { data: ticketsList } = useQuery({
    queryKey: ['parent', 'helpdesk'],
    queryFn: async () => {
      return api.get<HelpdeskItem[]>('/api/parent/helpdesk');
    },
    enabled: activeTab === 'helpdesk',
  });

  // Acknowledge Diary Mutation
  const ackDiaryMutation = useMutation({
    mutationFn: async (diaryId: string) => {
      return api.post(`/api/parent/diary/${diaryId}/acknowledge`, {
        studentId: selectedChildId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'diary'] });
      queryClient.invalidateQueries({ queryKey: ['parent', 'home'] });
      alert('Diary note acknowledged with digital parent signature.');
    },
  });

  // Sign Consent Mutation
  const signConsentMutation = useMutation({
    mutationFn: async ({ formId, isAgreed }: { formId: string; isAgreed: boolean }) => {
      return api.post(`/api/parent/consent-forms/${formId}/sign`, {
        studentId: selectedChildId,
        isAgreed,
        signerName: 'Parent Signature',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'consent-forms'] });
      alert('Digital undertaking recorded successfully.');
    },
  });

  // Submit Helpdesk Ticket Mutation
  const createTicketMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ ticketNumber?: string }>('/api/parent/helpdesk', {
        studentId: selectedChildId,
        category: ticketCategory,
        subject: ticketSubject,
        description: ticketDesc,
      });
    },
    onSuccess: (data: { ticketNumber?: string }) => {
      setTicketSubject('');
      setTicketDesc('');
      queryClient.invalidateQueries({ queryKey: ['parent', 'helpdesk'] });
      alert(`Support ticket ${data.ticketNumber || 'TKT-NEW'} created. Resolution SLA: 48 hours.`);
    },
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Sibling Switcher Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-4 gap-3">
        <div>
          <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--muted)]">
            Parent & Guardian Portal
          </span>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
            Family Hub
          </h1>
        </div>

        {/* Sibling Switcher Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-mono text-[var(--muted)]">Ward:</span>
          {childrenList?.map((child) => (
            <button
              key={child.id}
              onClick={() => setSelectedChildId(child.id)}
              className={`px-3 py-1.5 rounded-xs text-xs font-mono transition-all ${
                selectedChildId === child.id
                  ? 'bg-[var(--ink)] text-white font-bold shadow-xs'
                  : 'bg-white border border-[var(--color-border)] text-[var(--muted)] hover:bg-[var(--paper)]'
              }`}
            >
              {child.fullName} ({child.className})
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 overflow-x-auto text-sm">
        <button
          onClick={() => setActiveTab('home')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'home'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" /> Today & Dues
        </button>

        <button
          onClick={() => setActiveTab('diary')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'diary'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" /> Class Daily Diary
        </button>

        <button
          onClick={() => setActiveTab('consent')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'consent'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FileCheck2 className="w-4 h-4" /> Digital Consents
        </button>

        <button
          onClick={() => setActiveTab('helpdesk')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'helpdesk'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <HelpCircle className="w-4 h-4" /> Helpdesk & Grievance
        </button>
      </div>

      {/* =========================================================================
          TAB 1: TODAY, MONEY, SCHOOL OVERVIEW (Single Scroll)
         ========================================================================= */}
      {activeTab === 'home' && (
        <div className="space-y-4">
          {homeLoading || !homeData ? (
            <div className="p-12 text-center">
              <Spinner label="Loading daily parent summary..." />
            </div>
          ) : (
            <div className="space-y-4">
              {/* CARD 1: TODAY (Attendance, Bus, Homework, Diary) */}
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                  <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[var(--accent)]" /> Today's Snapshot · {homeData.today.date}
                  </h3>
                  <Badge tone={homeData.today.attendanceStatus === 'present' ? 'forest' : 'brass'}>
                    ATTENDANCE: {homeData.today.attendanceStatus.toUpperCase()}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  {/* Bus Status */}
                  <div className="p-3 bg-[var(--paper)] rounded-xs space-y-1">
                    <span className="text-[10px] text-[var(--muted)] flex items-center gap-1 font-sans">
                      <Bus className="w-3.5 h-3.5 text-[var(--forest)]" /> Live Bus Status
                    </span>
                    <span className="font-bold text-[var(--ink)] block">{homeData.today.busStatus}</span>
                  </div>

                  {/* Homework Due */}
                  <div className="p-3 bg-[var(--paper)] rounded-xs space-y-1">
                    <span className="text-[10px] text-[var(--muted)] flex items-center gap-1 font-sans">
                      <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" /> Homework Due Today
                    </span>
                    <span className="font-bold text-[var(--ink)] block">
                      {homeData.today.homeworkDueCount > 0
                        ? `${homeData.today.homeworkDueCount} assignments pending`
                        : 'No pending homework for today'}
                    </span>
                  </div>
                </div>

                {/* Latest Daily Diary Note */}
                <div className="p-3 bg-[#F7FBF8] border border-[#BDE3C8] rounded-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[var(--forest)] font-bold uppercase">
                      Class Teacher Diary Note
                    </span>
                    <Badge tone="forest">LATEST</Badge>
                  </div>
                  <p className="text-xs font-sans text-[var(--ink)]">
                    "{homeData.today.latestDiaryNote}"
                  </p>
                </div>
              </div>

              {/* CARD 2: MONEY & DUES */}
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                  <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[var(--accent)]" /> Fee Demand & Online Payments
                  </h3>
                  <Badge tone={homeData.money.totalDuesPaise === 0 ? 'forest' : 'brass'}>
                    {homeData.money.totalDuesPaise === 0 ? 'CLEARED' : 'DUES PENDING'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[var(--muted)] font-mono block">TOTAL OUTSTANDING BALANCE</span>
                    <span className="font-mono text-2xl font-bold text-[var(--ink)]">
                      {homeData.money.totalDuesFormatted}
                    </span>
                  </div>

                  {homeData.money.totalDuesPaise > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-[var(--forest)] text-white font-mono text-xs"
                      onClick={() => alert('Redirecting to Razorpay payment gateway...')}
                    >
                      Pay Online Now
                    </Button>
                  )}
                </div>
              </div>

              {/* CARD 3: SCHOOL NOTICES & BULLETINS */}
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[var(--accent)]" /> Institutional Bulletins & Notices
                </h3>

                <div className="space-y-2 font-mono text-xs">
                  {homeData.school.notices.map((n) => (
                    <div key={n.id} className="p-2 border border-[var(--color-border)] rounded-xs flex justify-between">
                      <span className="font-sans font-medium text-[var(--ink)]">{n.title}</span>
                      <span className="text-[var(--muted)]">{n.date.substring(0, 10)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: CLASS DAILY DIARY
         ========================================================================= */}
      {activeTab === 'diary' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div>
            <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
              Daily Planner & Teacher Remarks
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Review daily class notes, homework instructions, and acknowledge with 1-tap parent sign-off.
            </p>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {diaryList?.map((entry) => (
              <div
                key={entry.id}
                className="p-3 border border-[var(--color-border)] rounded-xs space-y-2 hover:bg-[var(--paper)] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--ink)]">{entry.entryDate}</span>
                  {entry.isAcknowledged ? (
                    <Badge tone="forest">ACKNOWLEDGED</Badge>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-[var(--accent)] text-white text-[11px] py-1 px-2.5"
                      onClick={() => ackDiaryMutation.mutate(entry.id)}
                      disabled={ackDiaryMutation.isPending}
                    >
                      1-Tap Acknowledge
                    </Button>
                  )}
                </div>
                <p className="text-xs font-sans text-[var(--ink)] leading-relaxed">
                  {entry.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: DIGITAL CONSENT FORMS
         ========================================================================= */}
      {activeTab === 'consent' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Digital Parent Undertakings & Permission Slips
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Legally compliant digital consent for field trips, photo/media release, and medical authorization with IP audit trail.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {consentForms?.map((form) => (
              <div
                key={form.id}
                className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs"
              >
                <div className="flex items-center justify-between">
                  <Badge tone={form.hasSigned ? 'forest' : 'brass'}>
                    {form.hasSigned ? 'SIGNED & RECORDED' : 'ACTION REQUIRED'}
                  </Badge>
                  <span className="text-[10px] text-[var(--muted)]">Due: {form.dueDate}</span>
                </div>

                <div>
                  <h4 className="font-serif font-bold text-sm text-[var(--ink)] font-sans">{form.title}</h4>
                  <p className="text-xs text-[var(--muted)] font-sans mt-1">{form.description}</p>
                </div>

                {!form.hasSigned ? (
                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 bg-[var(--forest)] text-white font-mono text-xs"
                      onClick={() => signConsentMutation.mutate({ formId: form.id, isAgreed: true })}
                      disabled={signConsentMutation.isPending}
                    >
                      Agree & e-Sign
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="font-mono text-xs"
                      onClick={() => signConsentMutation.mutate({ formId: form.id, isAgreed: false })}
                    >
                      Decline
                    </Button>
                  </div>
                ) : (
                  <div className="p-2 bg-[var(--paper)] rounded-xs text-[11px] text-[var(--forest)] font-sans flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Consent authorized with digital e-signature.
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: HELPDESK & GRIEVANCE TICKETING
         ========================================================================= */}
      {activeTab === 'helpdesk' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* New Ticket Form */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[var(--accent)]" /> Log Support / Query Ticket
            </h3>

            <div>
              <label className="block mb-1 font-bold">Category</label>
              <select
                aria-label="Category Selection"
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as 'fees' | 'transport' | 'academics' | 'conduct' | 'general')}
                className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1.5 text-xs font-sans text-[var(--ink)]"
              >
                <option value="fees">Fee Demand & Ledger</option>
                <option value="transport">Bus Route & Pick-up</option>
                <option value="academics">Academics & Tests</option>
                <option value="conduct">Conduct & Discipline</option>
                <option value="general">General Administrative</option>
              </select>
            </div>

            <div>
              <label className="block mb-1 font-bold">Subject</label>
              <Input
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="e.g. Bus stop location adjustment request"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="block mb-1 font-bold">Detailed Description</label>
              <textarea
                aria-label="Detailed Description"
                value={ticketDesc}
                onChange={(e) => setTicketDesc(e.target.value)}
                rows={3}
                placeholder="Describe your inquiry or grievance..."
                className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
              />
            </div>

            <Button
              variant="primary"
              size="sm"
              className="w-full bg-[var(--ink)] text-white font-mono text-xs"
              onClick={() => createTicketMutation.mutate()}
              disabled={!ticketSubject || !ticketDesc || createTicketMutation.isPending}
            >
              Submit Ticket (48-Hr SLA)
            </Button>
          </div>

          {/* Past Tickets Table */}
          <div className="md:col-span-2 bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Your Support & Grievance Tickets
            </h3>

            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Ticket No</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 font-sans">Subject</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {ticketsList?.map((t) => (
                    <tr key={t.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-bold text-[var(--ink)]">{t.ticketNumber}</td>
                      <td className="py-2 px-3 text-[var(--muted)]">{t.category.toUpperCase()}</td>
                      <td className="py-2 px-3 font-sans text-[var(--ink)]">{t.subject}</td>
                      <td className="py-2 px-3">
                        <Badge tone={t.status === 'resolved' ? 'forest' : 'brass'}>
                          {t.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--muted)]">{t.createdAt.substring(0, 10)}</td>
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
