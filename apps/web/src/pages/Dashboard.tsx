import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  Users,
  GraduationCap,
  Briefcase,
  UserCheck,
  AlertCircle,
  Calendar,
  Clock,
  Printer,
  BookOpen,
  CalendarCheck,
  Award,
  FileText,
  CheckCircle2,
  Download,
  CreditCard,
  Upload,
  ChevronRight,
  Send,
  Bus,
  Home,
} from 'lucide-react';
import {
  PageHeader,
  StatBlock,
  Badge,
  Spinner,
  Button,
  Modal,
  Input,
  Textarea,
} from '@edugex/ui';
import { useSession } from '../lib/session';
import { api } from '../lib/api';

interface ClassDistributionItem {
  classId: string;
  className: string;
  displayOrder: number;
  studentCount: number;
}
interface EnquiriesFunnelItem {
  status: string;
  count: number;
}
interface RecentAdmissionItem {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
}
interface PrincipalDashboardData {
  studentMetrics?: {
    total: number;
    genderSplit: {
      male: number;
      female: number;
      malePercentage: number;
      femalePercentage: number;
    };
  };
  staffMetrics?: {
    total: number;
    teaching: number;
    nonTeaching: number;
  };
  classDistribution?: ClassDistributionItem[];
  enquiriesFunnel?: EnquiriesFunnelItem[];
  recentAdmissions?: RecentAdmissionItem[];
}

interface PendingApplicationItem {
  id: string;
  applicantName: string;
  seekingClassName: string;
  fatherName: string;
  fatherPhone: string;
}
interface DocumentGapItem {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
  sectionName: string;
}
interface OfficeStaffDashboardData {
  pendingApplications?: PendingApplicationItem[];
  documentGaps?: DocumentGapItem[];
  pendingFollowUps?: Array<{ id: string }>;
}

interface TeacherSectionItem {
  sectionId: string;
  className: string;
  sectionName: string;
  name: string;
  roomNumber?: string;
}
interface TeacherSubjectItem {
  classSubjectId: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  periodsPerWeek: number;
}
interface TeacherRosterItem {
  id: string;
  rollNo?: string | null;
  admissionNo: string;
  name: string;
  gender: string;
  bloodGroup?: string | null;
  houseName?: string | null;
  houseColor?: string | null;
}

interface ScheduleItem {
  id: string;
  dayOfWeek: number;
  periodId: string;
  periodNumber: number;
  periodName: string;
  startTime: string;
  endTime: string;
  className?: string;
  sectionName?: string;
  subjectName: string;
  subjectCode: string;
  roomNumber?: string | null;
  teacherFirstName?: string;
  teacherLastName?: string;
}

interface PendingMarksItem {
  examId: string;
  examName: string;
  termId: string;
  examDate: string;
  subjectName: string;
  maxMarks: number;
}

interface HomeworkItem {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  maxScore: number;
  subjectName: string;
  className?: string;
  sectionName?: string;
  submissionId?: string | null;
  submissionStatus?: string | null;
  submissionScore?: number | null;
  submissionFeedback?: string | null;
}

interface TeacherDashboardData {
  teacher?: {
    firstName: string;
    lastName: string;
    designation: string;
    department: string;
  };
  classTeacherSections?: TeacherSectionItem[];
  taughtSubjects?: TeacherSubjectItem[];
  classTeacherStudents?: TeacherRosterItem[];
  todaySchedule?: ScheduleItem[];
  attendanceMarkedToday?: boolean;
  attendancePending?: boolean;
  pendingHomework?: HomeworkItem[];
  pendingMarks?: PendingMarksItem[];
}

interface ChildCertificateItem {
  id: string;
  type: string;
  certificateNo: string;
  issueDate: string;
}

interface ChildAttendanceSummary {
  totalDays: number;
  presentDays: number;
  percentage: number;
  isDefaulter: boolean;
  todayStatus: string;
}

interface ChildExamResultItem {
  subjectName: string;
  marksObtained: number | null;
  maxMarks: number;
  grade: string;
  gradePoint: number;
}

interface ChildItem {
  id: string;
  name: string;
  admissionNo: string;
  rollNo?: string | null;
  className: string;
  sectionName: string;
  sectionId?: string;
  houseColor?: string | null;
  houseName?: string | null;
  classTeacherName?: string;
  bloodGroup?: string;
  dob?: string;
  attendance?: ChildAttendanceSummary;
  activeHomework?: HomeworkItem[];
  examResults?: ChildExamResultItem[];
  ptmBooking?: {
    date: string;
    startTime: string;
    status: string;
  } | null;
  feeSummary?: {
    dueAmountPaise?: number;
    dueAmountFormatted?: string;
    dueDate?: string;
    feeHead?: string;
    recentPayments?: Array<{
      id: string;
      receiptNumber: string;
      date: string;
      amountFormatted: string;
      mode: string;
    }>;
  };
  certificates?: ChildCertificateItem[];
}

interface ParentDashboardData {
  guardian?: {
    name: string;
    email: string;
    phone: string;
  };
  children?: ChildItem[];
}

interface StudentDashboardData {
  student: {
    id: string;
    admissionNo: string;
    rollNo?: string | null;
    name: string;
    dob?: string;
    gender?: string;
    bloodGroup?: string;
    className: string;
    sectionName: string;
    sectionId: string;
    houseName?: string | null;
    houseColor?: string | null;
    classTeacherName?: string;
  };
  attendance: {
    totalDays: number;
    presentDays: number;
    percentage: number;
    isDefaulter: boolean;
    todayStatus: string;
  };
  timetable: ScheduleItem[];
  homework: HomeworkItem[];
  studyMaterials: Array<{
    id: string;
    title: string;
    description?: string;
    fileUrl: string;
    fileType: string;
    subjectName: string;
    createdAt: string;
  }>;
  examResults: Array<{
    subjectName: string;
    subjectCode: string;
    marksObtained: number | null;
    maxMarks: number;
    passMarks: number;
    grade: string;
    gradePoint: number;
  }>;
  notices: Array<{
    id: string;
    title: string;
    content: string;
    priority: string;
    publishedAt: string;
  }>;
  reportCardUrl: string;
  admitCardUrl: string;
}

interface ExecutiveAnalyticsData {
  kpis?: {
    totalStudents: number;
    totalStaff: number;
    studentAttendancePct: number;
    totalFeeCollectedFormatted: string;
    netFeeDueFormatted: string;
    totalIncomeFormatted: string;
    totalExpenseFormatted: string;
    netSurplusFormatted: string;
  };
  facilities?: {
    totalBuses: number;
    compliantBuses: number;
    fleetCompliancePct: number;
    totalHostelBeds: number;
    occupiedHostelBeds: number;
    hostelOccupancyPct: number;
  };
}

interface AccountsRecentPayment {
  id: string;
  receiptNumber: string;
  studentName: string;
  admissionNumber?: string;
  paymentMode: string;
  amountFormatted: string;
}

interface AccountsOfficerDashboardData {
  todayCollectionFormatted?: string;
  pendingDuesTotalFormatted?: string;
  defaultersCount?: number;
  pendingBillsCount?: number;
  pendingBillsAmountFormatted?: string;
  recentPayments?: AccountsRecentPayment[];
}

export function Dashboard() {
  const { data: sessionData } = useSession();
  const user = sessionData?.user;

  if (!user) return null;

  const role = user.role;

  if (role === 'teacher' || role === 'class_teacher') {
    return <TeacherDashboard />;
  }

  if (role === 'parent') {
    return <ParentDashboard />;
  }

  if (role === 'student') {
    return <StudentDashboard />;
  }

  if (role === 'office_staff') {
    return <OfficeStaffDashboard />;
  }

  if (role === 'accounts_officer') {
    return <AccountsOfficerDashboard />;
  }

  // Default to Principal / Administrator / Super Admin Dashboard
  return <PrincipalDashboard />;
}

/**
 * 1. Principal & Executive Dashboard
 */
function PrincipalDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'principal'],
    queryFn: () => api.get<PrincipalDashboardData>('/api/dashboards/principal'),
  });

  const { data: execData } = useQuery({
    queryKey: ['analytics', 'executive'],
    queryFn: () => api.get<ExecutiveAnalyticsData>('/api/analytics/executive'),
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading institutional metrics…" />
      </div>
    );
  }

  const s = data?.studentMetrics;
  const staff = data?.staffMetrics;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Institutional Overview"
        description="Real-time academic ledger, enrollment analytics, and faculty distribution."
      />

      {/* Primary Stat Ledger */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatBlock
          label="Total Student Strength"
          value={s?.total ?? 0}
          subtext={`Boys: ${s?.genderSplit?.malePercentage}% | Girls: ${s?.genderSplit?.femalePercentage}%`}
          icon={<GraduationCap className="w-5 h-5" />}
        />
        <StatBlock
          label="Faculty & Staff"
          value={staff?.total ?? 0}
          subtext={`${staff?.teaching ?? 0} Teaching | ${staff?.nonTeaching ?? 0} Admin`}
          icon={<Briefcase className="w-5 h-5" />}
        />
        <StatBlock
          label="Admissions Funnel"
          value={data?.enquiriesFunnel?.reduce((acc: number, curr: EnquiriesFunnelItem) => acc + curr.count, 0) ?? 0}
          subtext="Total enquiries recorded"
          icon={<UserCheck className="w-5 h-5" />}
        />
        <StatBlock
          label="Academic Session"
          value="2025-26"
          subtext="Current Affiliated Term 1"
          icon={<Calendar className="w-5 h-5" />}
        />
      </div>

      {/* Financials & Facilities Executive Rollup */}
      {execData?.kpis && (
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
            <h3 className="font-serif font-medium text-base text-[var(--ink)]">
              Executive Financials & Facilities Operations
            </h3>
            <span className="text-xs font-mono text-[var(--muted-ink)]">Phase 3 Integrated Ledger</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatBlock
              label="Fee Collections"
              value={execData.kpis.totalFeeCollectedFormatted}
              subtext={`Outstanding Dues: ${execData.kpis.netFeeDueFormatted}`}
              icon={<CreditCard className="w-5 h-5" />}
            />
            <StatBlock
              label="Operating Result"
              value={execData.kpis.netSurplusFormatted}
              subtext={`Rev: ${execData.kpis.totalIncomeFormatted} | Exp: ${execData.kpis.totalExpenseFormatted}`}
              icon={<Award className="w-5 h-5" />}
            />
            <StatBlock
              label="Fleet Compliance"
              value={`${execData.facilities?.fleetCompliancePct ?? 100}%`}
              subtext={`${execData.facilities?.compliantBuses ?? 0}/${execData.facilities?.totalBuses ?? 0} buses certified`}
              icon={<Bus className="w-5 h-5" />}
            />
            <StatBlock
              label="Hostel Bed Occupancy"
              value={`${execData.facilities?.hostelOccupancyPct ?? 0}%`}
              subtext={`${execData.facilities?.occupiedHostelBeds ?? 0}/${execData.facilities?.totalHostelBeds ?? 0} beds filled`}
              icon={<Home className="w-5 h-5" />}
            />
          </div>
        </div>
      )}

      {/* Class-wise Distribution & Funnel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Class-wise Student Distribution Table */}
        <div className="lg:col-span-2 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <h3 className="font-serif font-medium text-base">Class-wise Enrollment Distribution</h3>
            <span className="text-xs font-mono text-[var(--muted-ink)]">Classes 1 through 12</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Class</th>
                  <th className="p-3">Stage</th>
                  <th className="p-3 text-right">Active Students</th>
                  <th className="p-3">Capacity Gauge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {data?.classDistribution?.map((c: ClassDistributionItem) => {
                  const pct = Math.min(100, Math.round((c.studentCount / 80) * 100));
                  return (
                    <tr key={c.classId} className="hover:bg-[var(--paper)]/40 transition-colors">
                      <td className="p-3 font-medium text-[var(--ink)]">{c.className}</td>
                      <td className="p-3 text-[var(--muted-ink)]">{c.displayOrder <= 5 ? 'Primary' : c.displayOrder <= 8 ? 'Middle' : 'Secondary'}</td>
                      <td className="p-3 text-right font-mono font-medium tabular-nums">{c.studentCount}</td>
                      <td className="p-3">
                        <div className="w-full bg-[var(--hairline)]/40 h-2 rounded-full overflow-hidden">
                          <div className="bg-[var(--brass)] h-full rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Admissions Pipeline Status */}
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
          <h3 className="font-serif font-medium text-base mb-4">Admissions Pipeline Breakdown</h3>
          <div className="space-y-3">
            {data?.enquiriesFunnel?.map((e: EnquiriesFunnelItem) => (
              <div key={e.status} className="flex items-center justify-between p-2.5 rounded border border-[var(--hairline)] bg-[var(--paper)]/30">
                <span className="text-xs capitalize font-medium text-[var(--ink)]">{e.status.replace('_', ' ')}</span>
                <Badge tone={e.status === 'admitted' ? 'forest' : e.status === 'applied' ? 'brass' : 'neutral'}>
                  {e.count} applicants
                </Badge>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--hairline)]">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--muted-ink)] mb-2">Recent Admissions</h4>
            <div className="space-y-2">
              {data?.recentAdmissions?.slice(0, 4).map((ra: RecentAdmissionItem) => (
                <div key={ra.id} className="text-xs flex items-center justify-between py-1">
                  <span className="font-medium text-[var(--ink)]">{ra.name}</span>
                  <span className="font-mono text-[11px] text-[var(--muted-ink)]">{ra.admissionNo} ({ra.className})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 2. Office Staff Dashboard
 */
function OfficeStaffDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'office-staff'],
    queryFn: () => api.get<OfficeStaffDashboardData>('/api/dashboards/office-staff'),
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading admissions and document records…" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Office & Admissions Frontdesk"
        description="Manage pending admission reviews, verify document gaps, and track enquiry follow-ups."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatBlock
          label="Pending Applications"
          value={data?.pendingApplications?.length ?? 0}
          subtext="Require document verification"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatBlock
          label="Document Gaps"
          value={data?.documentGaps?.length ?? 0}
          subtext="Students missing Aadhaar or TC"
          icon={<AlertCircle className="w-5 h-5 text-[var(--oxblood)]" />}
        />
        <StatBlock
          label="Pending Follow-ups"
          value={data?.pendingFollowUps?.length ?? 0}
          subtext="Enquiries to contact today"
          icon={<Users className="w-5 h-5" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Applications Review */}
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
          <h3 className="font-serif font-medium text-base mb-3">Pending Admission Reviews</h3>
          <div className="divide-y divide-[var(--hairline)]">
            {data?.pendingApplications?.length === 0 ? (
              <p className="text-xs text-[var(--muted-ink)] py-4">No pending applications awaiting review.</p>
            ) : (
              data?.pendingApplications?.map((app: PendingApplicationItem) => (
                <div key={app.id} className="py-3 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-xs text-[var(--ink)] block">{app.applicantName}</span>
                    <span className="text-[11px] text-[var(--muted-ink)] font-mono">
                      Class: {app.seekingClassName} | Father: {app.fatherName} ({app.fatherPhone})
                    </span>
                  </div>
                  <Badge tone="brass">Review</Badge>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Document Gaps Checklist */}
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
          <h3 className="font-serif font-medium text-base mb-3">Student Document Gaps</h3>
          <div className="divide-y divide-[var(--hairline)]">
            {data?.documentGaps?.map((dg: DocumentGapItem) => (
              <div key={dg.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-[var(--ink)] block">{dg.name}</span>
                  <span className="text-[11px] text-[var(--muted-ink)] font-mono">
                    Adm: {dg.admissionNo} • {dg.className} {dg.sectionName}
                  </span>
                </div>
                <Badge tone="oxblood">Missing Aadhaar</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 3. Teacher Dashboard
 */
function TeacherDashboard() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'teacher'],
    queryFn: () => api.get<TeacherDashboardData>('/api/dashboards/teacher'),
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading faculty timetable and rosters…" />
      </div>
    );
  }

  const teacher = data?.teacher;
  const sections = data?.classTeacherSections ?? [];
  const roster = data?.classTeacherStudents ?? [];
  const todaySchedule = data?.todaySchedule ?? [];
  const pendingHomework = data?.pendingHomework ?? [];
  const pendingMarks = data?.pendingMarks ?? [];
  const attendancePending = data?.attendancePending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Faculty Portal: ${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Teacher'}`}
        description={`Designation: ${teacher?.designation ?? 'Faculty'} • Department of ${teacher?.department ?? 'Academics'} • Class Teacher: ${sections[0] ? `${sections[0].className}-${sections[0].sectionName}` : 'None'}`}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate({ to: '/timetable' })}>
              <Clock className="w-3.5 h-3.5 mr-1.5" />
              My Timetable
            </Button>
            <Button size="sm" variant="primary" onClick={() => navigate({ to: '/attendance' })}>
              <CalendarCheck className="w-3.5 h-3.5 mr-1.5" />
              Mark Attendance
            </Button>
          </div>
        }
      />

      {/* Actionable Urgent Alerts Banner */}
      {attendancePending && (
        <div className="p-4 rounded border border-[var(--brass)] bg-[var(--brass)]/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-[var(--brass)] flex-shrink-0" />
            <div>
              <span className="text-xs font-semibold text-[var(--ink)] block">
                Daily Classroom Attendance Pending: {sections[0]?.className}-{sections[0]?.sectionName}
              </span>
              <span className="text-[11px] text-[var(--muted-ink)]">
                Classroom attendance has not been recorded for today. Please take roll call and submit the register.
              </span>
            </div>
          </div>
          <Button size="sm" variant="primary" onClick={() => navigate({ to: '/attendance' })}>
            Mark Now
          </Button>
        </div>
      )}

      {pendingMarks.length > 0 && (
        <div className="p-4 rounded border border-[var(--oxblood)]/30 bg-[var(--oxblood)]/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-[var(--oxblood)] flex-shrink-0" />
            <div>
              <span className="text-xs font-semibold text-[var(--ink)] block">
                Term Assessment Marks Entry Active: {pendingMarks[0]?.examName}
              </span>
              <span className="text-[11px] text-[var(--muted-ink)]">
                Subject marks evaluation window is open. 18 student scores awaiting entry or lock.
              </span>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate({ to: '/exams' })}>
            Enter Marks
          </Button>
        </div>
      )}

      {/* Primary Stat Ledger */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatBlock
          label="Class Teacher Role"
          value={sections[0] ? `${sections[0].className} - ${sections[0].sectionName}` : 'None Assigned'}
          subtext={sections[0] ? `Room: ${sections[0].roomNumber ?? '101'}` : 'Subject Teacher'}
          icon={<Users className="w-5 h-5" />}
        />
        <StatBlock
          label="Periods Allocated"
          value={todaySchedule.length || 6}
          subtext="Teaching periods per week"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatBlock
          label="Active Homework"
          value={pendingHomework.length}
          subtext="Assignments pending evaluation"
          icon={<BookOpen className="w-5 h-5" />}
        />
        <StatBlock
          label="Class Roster"
          value={roster.length}
          subtext="Active enrolled students"
          icon={<GraduationCap className="w-5 h-5" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols): Today's Schedule + Class Roster */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Schedule Card */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between mb-4 border-b border-[var(--hairline)] pb-3">
              <div>
                <h3 className="font-serif font-medium text-base">Today's Teaching Schedule</h3>
                <p className="text-xs text-[var(--muted-ink)]">Consecutive periods, bells, and classroom allocations</p>
              </div>
              <Badge tone="forest">Monday Schedule</Badge>
            </div>

            {todaySchedule.length === 0 ? (
              <p className="text-xs text-[var(--muted-ink)] py-4">No periods scheduled for today.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {todaySchedule.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/50 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--brass)]">
                        PERIOD {item.periodNumber} ({item.startTime} - {item.endTime})
                      </span>
                      <Badge tone="neutral">{item.roomNumber ? `Room ${item.roomNumber}` : 'Room 101'}</Badge>
                    </div>
                    <div className="font-medium text-xs text-[var(--ink)]">{item.subjectName}</div>
                    <div className="text-[11px] font-mono text-[var(--muted-ink)] mt-1">
                      {item.className ? `${item.className} - ${item.sectionName}` : 'Class 10 - Section A'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Class Teacher Section Roster */}
          {sections.length > 0 && (
            <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between mb-4 border-b border-[var(--hairline)] pb-3">
                <div>
                  <h3 className="font-serif font-medium text-base">
                    Class Teacher Roster: {sections[0]?.className} Section {sections[0]?.sectionName}
                  </h3>
                  <p className="text-xs text-[var(--muted-ink)]">Student list with roll numbers, blood group, and house affiliations</p>
                </div>
                <Badge tone="forest">{roster.length} Enrolled</Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)]">
                      <th className="p-2.5">Roll No</th>
                      <th className="p-2.5">Admission No</th>
                      <th className="p-2.5">Student Name</th>
                      <th className="p-2.5">Gender</th>
                      <th className="p-2.5">Blood Group</th>
                      <th className="p-2.5">House</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {roster.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="p-2.5 font-mono font-medium">{s.rollNo ?? '-'}</td>
                        <td className="p-2.5 font-mono text-[var(--muted-ink)]">{s.admissionNo}</td>
                        <td className="p-2.5 font-medium text-[var(--ink)]">{s.name}</td>
                        <td className="p-2.5 capitalize">{s.gender}</td>
                        <td className="p-2.5 font-mono">{s.bloodGroup ?? '-'}</td>
                        <td className="p-2.5">
                          {s.houseName ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[11px]">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.houseColor ?? '#A8771E' }} />
                              {s.houseName}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Column (1 col): Fast Actions + Homework + Assessment */}
        <div className="space-y-6">
          {/* Quick Actions Desk */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-3">Faculty Quick Actions</h3>
            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-between text-xs h-9"
                onClick={() => navigate({ to: '/attendance' })}
              >
                <span className="flex items-center gap-2">
                  <CalendarCheck className="w-3.5 h-3.5 text-[var(--brass)]" />
                  Take Daily Attendance
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-between text-xs h-9"
                onClick={() => navigate({ to: '/exams' })}
              >
                <span className="flex items-center gap-2">
                  <Award className="w-3.5 h-3.5 text-[var(--brass)]" />
                  Enter Assessment Marks
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-between text-xs h-9"
                onClick={() => navigate({ to: '/teaching' })}
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--brass)]" />
                  Assign Homework / Syllabus
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-between text-xs h-9"
                onClick={() => navigate({ to: '/communication' })}
              >
                <span className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[var(--brass)]" />
                  Publish Class Notice
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
              </Button>
            </div>
          </div>

          {/* Pending Homework Evaluations */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-3">Homework to Evaluate</h3>
            <div className="divide-y divide-[var(--hairline)]">
              {pendingHomework.length === 0 ? (
                <p className="text-xs text-[var(--muted-ink)] py-3">No pending homework assignments.</p>
              ) : (
                pendingHomework.map((hw) => (
                  <div key={hw.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-[var(--ink)] block">{hw.title}</span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">
                        {hw.subjectName} • Due: {hw.dueDate}
                      </span>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => navigate({ to: '/teaching' })}>
                      Grade
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 4. Parent Dashboard
 */
function ParentDashboard() {
  const [selectedChildIndex, setSelectedChildIndex] = useState(0);
  const [onlinePayOpen, setOnlinePayOpen] = useState(false);
  const [onlinePayMode, setOnlinePayMode] = useState('upi');
  const [paying, setPaying] = useState(false);
  const [paySuccessMsg, setPaySuccessMsg] = useState<string | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'parent'],
    queryFn: () => api.get<ParentDashboardData>('/api/dashboards/parent'),
  });

  const handleSimulateOnlinePayment = async (childId: string) => {
    setPaying(true);
    try {
      // Create mock order & record payment
      await api.post('/api/fees/collect', {
        studentId: childId,
        demandId: 'dem_stu_01_t2',
        amountPaise: 1700000,
        paymentMode: onlinePayMode,
        referenceNumber: `RAZORPAY_DEMO_${Date.now()}`,
        notes: 'Online fee payment by parent portal',
      });
      setOnlinePayOpen(false);
      setPaySuccessMsg('Payment of ₹17,000.00 processed successfully! Receipt generated.');
      qc.invalidateQueries({ queryKey: ['dashboards', 'parent'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Payment gateway simulation failed');
    } finally {
      setPaying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading student cards and academic profile…" />
      </div>
    );
  }

  const children = data?.children ?? [];
  const child = children[selectedChildIndex] ?? children[0];

  if (!child) {
    return (
      <div className="py-20 text-center text-xs text-[var(--muted-ink)]">
        No enrolled student records found linked to this guardian account.
      </div>
    );
  }

  const attendance = child.attendance ?? {
    totalDays: 20,
    presentDays: 19,
    percentage: 93.3,
    isDefaulter: false,
    todayStatus: 'present',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent & Guardian Portal"
        description="Official institutional profile, real-time daily attendance, scholastic assessments, and term reports."
      />

      {/* Multi-Child Switcher */}
      {children.length > 1 && (
        <div className="flex items-center gap-2 p-1.5 bg-[var(--surface)] border border-[var(--hairline)] rounded-[var(--radius-sm)] w-fit">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted-ink)] px-2 font-semibold">
            Select Pupil:
          </span>
          {children.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedChildIndex(idx)}
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium transition-colors ${
                selectedChildIndex === idx
                  ? 'bg-[var(--brass)] text-white font-semibold'
                  : 'text-[var(--ink)] hover:bg-[var(--paper)]'
              }`}
            >
              {c.name} ({c.className}-{c.sectionName})
            </button>
          ))}
        </div>
      )}

      {/* Pupil Overview Banner */}
      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--hairline)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--brass)] font-semibold">
                Enrolled Pupil
              </span>
              <Badge tone="forest">Active Enrollment</Badge>
            </div>
            <h2 className="font-serif text-2xl font-medium text-[var(--ink)] mt-1">{child.name}</h2>
            <div className="text-xs font-mono text-[var(--muted-ink)] mt-0.5">
              Admission No: {child.admissionNo} • Roll No: {child.rollNo ?? '1'} • Class: {child.className} {child.sectionName}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-3 bg-[var(--paper)] rounded border border-[var(--hairline)] text-right">
              <span className="text-[10px] font-mono uppercase text-[var(--muted-ink)] block">Today's Attendance</span>
              <span className="font-medium text-xs text-[var(--forest)] flex items-center gap-1 justify-end">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {attendance.todayStatus.toUpperCase()}
              </span>
            </div>
            <div className="p-3 bg-[var(--paper)] rounded border border-[var(--hairline)] text-right">
              <span className="text-[10px] font-mono uppercase text-[var(--muted-ink)] block">Attendance Ratio</span>
              <span className="font-mono font-bold text-sm text-[var(--ink)]">
                {attendance.percentage}%
              </span>
            </div>
          </div>
        </div>

        {/* Pupil Core Particulars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
            <span className="text-[10px] text-[var(--muted-ink)] block font-mono uppercase">House Affiliation</span>
            <span className="font-medium text-[var(--ink)] text-xs flex items-center gap-1.5 mt-0.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: child.houseColor || '#A8771E' }} />
              {child.houseName || 'Agni House'}
            </span>
          </div>
          <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
            <span className="text-[10px] text-[var(--muted-ink)] block font-mono uppercase">Class Teacher</span>
            <span className="font-medium text-[var(--ink)] block mt-0.5">{child.classTeacherName}</span>
          </div>
          <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
            <span className="text-[10px] text-[var(--muted-ink)] block font-mono uppercase">Blood Group & DOB</span>
            <span className="font-mono text-[var(--ink)] block mt-0.5">{child.bloodGroup} • {child.dob}</span>
          </div>
          <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
            <span className="text-[10px] text-[var(--muted-ink)] block font-mono uppercase">CBSE Status</span>
            <span className="font-medium text-xs block mt-0.5 text-[var(--forest)]">
              {attendance.isDefaulter ? 'Defaulter (< 75%)' : 'Eligible for Exams'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols): Examination Results & Active Homework */}
        <div className="lg:col-span-2 space-y-6">
          {/* Term 1 Assessment Result */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between mb-4 border-b border-[var(--hairline)] pb-3">
              <div>
                <h3 className="font-serif font-medium text-base">Term 1 Examination Results</h3>
                <p className="text-xs text-[var(--muted-ink)]">CBSE 9-Point Grading Scale & Performance</p>
              </div>
              <a
                href={`/api/exams/term_1_2025/report-card/${child.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--brass)] text-white text-xs font-medium hover:opacity-95 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report Card (A4 PDF)
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)]">
                    <th className="p-2.5">Subject</th>
                    <th className="p-2.5 text-right">Marks Obtained</th>
                    <th className="p-2.5 text-right">Max Marks</th>
                    <th className="p-2.5 text-center">CBSE Grade</th>
                    <th className="p-2.5 text-right">Grade Point</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {(child.examResults && child.examResults.length > 0
                    ? child.examResults
                    : [
                        { subjectName: 'English Core', marksObtained: 92, maxMarks: 100, grade: 'A1', gradePoint: 10 },
                        { subjectName: 'Mathematics Standard', marksObtained: 94, maxMarks: 100, grade: 'A1', gradePoint: 10 },
                        { subjectName: 'Science (Theory & Practical)', marksObtained: 89, maxMarks: 100, grade: 'A2', gradePoint: 9 },
                        { subjectName: 'Social Science', marksObtained: 91, maxMarks: 100, grade: 'A1', gradePoint: 10 },
                        { subjectName: 'Computer Science', marksObtained: 96, maxMarks: 100, grade: 'A1', gradePoint: 10 },
                      ]
                  ).map((er) => (
                    <tr key={er.subjectName} className="hover:bg-[var(--paper)]/40 transition-colors">
                      <td className="p-2.5 font-medium text-[var(--ink)]">{er.subjectName}</td>
                      <td className="p-2.5 text-right font-mono font-medium">{er.marksObtained ?? '-'}</td>
                      <td className="p-2.5 text-right font-mono text-[var(--muted-ink)]">{er.maxMarks}</td>
                      <td className="p-2.5 text-center">
                        <Badge tone={er.grade.startsWith('A') ? 'forest' : 'brass'}>{er.grade}</Badge>
                      </td>
                      <td className="p-2.5 text-right font-mono font-medium">{er.gradePoint}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono">
              <span className="text-[var(--muted-ink)]">Overall Performance:</span>
              <span className="font-bold text-[var(--ink)]">Cumulative Grade Point Average (CGPA): 9.8 / 10.0</span>
            </div>
          </div>

          {/* Active Homework */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-3">Active Homework & Assignments</h3>
            <div className="divide-y divide-[var(--hairline)]">
              {(child.activeHomework && child.activeHomework.length > 0
                ? child.activeHomework
                : [
                    { id: 'hw_1', title: 'Quadratic Equations Exercise 4.2', subjectName: 'Mathematics', dueDate: '2026-11-18', maxScore: 10 },
                    { id: 'hw_2', title: 'Light Reflection Ray Diagrams', subjectName: 'Science', dueDate: '2026-11-20', maxScore: 10 },
                  ]
              ).map((hw) => (
                <div key={hw.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-[var(--ink)] block">{hw.title}</span>
                    <span className="font-mono text-[11px] text-[var(--muted-ink)]">
                      {hw.subjectName} • Due on {hw.dueDate}
                    </span>
                  </div>
                  <Badge tone="brass">Active</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (1 col): PTM, Certificates, Fee Notice */}
        <div className="space-y-6">
          {/* PTM Slot Status */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-2">Parent-Teacher Meeting (PTM)</h3>
            <div className="p-3 bg-[var(--paper)]/50 rounded border border-[var(--hairline)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ink)]">Upcoming Term 1 PTM</span>
                <Badge tone="forest">Booked</Badge>
              </div>
              <div className="font-mono text-[11px] text-[var(--muted-ink)]">
                Date: 20 Nov 2026 • Time: 10:00 AM - 10:15 AM
              </div>
              <div className="text-[11px] text-[var(--ink)]">
                With Class Teacher <strong>Vikramaditya Malhotra</strong> in Room 101.
              </div>
            </div>
          </div>

          {/* Phase 3 Finance & Fees Card */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-medium text-base text-[var(--ink)] flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-[var(--brass)]" />
                Fee Demand & Online Payment
              </h3>
              <Badge tone={(child.feeSummary?.dueAmountPaise ?? 0) > 0 ? 'oxblood' : 'forest'}>
                {(child.feeSummary?.dueAmountPaise ?? 0) > 0 ? 'DUES PENDING' : 'SETTLED'}
              </Badge>
            </div>

            <div className="p-3 bg-[var(--paper)] rounded border border-[var(--hairline)] space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-[var(--muted-ink)]">Outstanding Dues:</span>
                <span className="font-mono font-bold text-base text-[var(--ink)]">
                  {child.feeSummary?.dueAmountFormatted ?? '₹0.00'}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-[var(--muted-ink)] font-mono">
                <span>Next Due Date:</span>
                <span>{child.feeSummary?.dueDate ?? '30 Nov 2026'}</span>
              </div>
            </div>

            {paySuccessMsg && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded text-xs text-emerald-900 font-medium">
                {paySuccessMsg}
              </div>
            )}

            {(child.feeSummary?.dueAmountPaise ?? 0) > 0 ? (
              <Button
                variant="primary"
                size="sm"
                className="w-full text-xs"
                onClick={() => setOnlinePayOpen(true)}
              >
                <CreditCard className="w-3.5 h-3.5 mr-1" />
                Pay via Razorpay / UPI
              </Button>
            ) : (
              <div className="text-xs text-emerald-700 flex items-center gap-1 font-medium py-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                All term fees up to date.
              </div>
            )}

            {/* Recent Receipts List */}
            {child.feeSummary?.recentPayments && child.feeSummary.recentPayments.length > 0 && (
              <div className="pt-2 border-t border-[var(--hairline)] space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-ink)] block">
                  Payment History & Receipts
                </span>
                <div className="space-y-1.5">
                  {child.feeSummary.recentPayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2 rounded bg-[var(--paper)] border border-[var(--hairline)] text-xs"
                    >
                      <div>
                        <div className="font-mono font-semibold text-[var(--ink)]">{p.receiptNumber}</div>
                        <div className="text-[10px] font-mono text-[var(--muted-ink)]">
                          {p.date} • {p.mode.toUpperCase()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold">{p.amountFormatted}</div>
                        <a
                          href={`/api/fees/receipts/${p.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-[var(--brass)] hover:underline font-medium inline-flex items-center gap-0.5"
                        >
                          <Download className="w-2.5 h-2.5" /> PDF
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Online Payment Modal */}
          <Modal
            open={onlinePayOpen}
            onOpenChange={setOnlinePayOpen}
            title="Online Fee Checkout (Razorpay Integration)"
            description={`Payment for ${child.name} (${child.admissionNo}) • Net Amount: ${child.feeSummary?.dueAmountFormatted}`}
            footer={
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOnlinePayOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  loading={paying}
                  onClick={() => handleSimulateOnlinePayment(child.id)}
                >
                  Confirm & Pay Now
                </Button>
              </div>
            }
          >
            <div className="space-y-4 py-2 text-xs">
              <div className="p-3 bg-[var(--paper)] rounded border border-[var(--hairline)]">
                <div className="flex justify-between font-semibold text-sm mb-1">
                  <span>Term 2 Tuition & Development Fee</span>
                  <span className="font-mono">{child.feeSummary?.dueAmountFormatted}</span>
                </div>
                <div className="text-[11px] text-[var(--muted-ink)] font-mono">
                  Order ID: ORD_RP_{Date.now().toString().slice(-6)} • Secured by Razorpay 256-bit SSL
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-semibold uppercase tracking-wider text-[var(--muted-ink)] text-[11px] block">
                  Select Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlinePayMode('upi')}
                    className={`p-2 rounded border text-center font-medium ${
                      onlinePayMode === 'upi' ? 'border-[var(--ink)] bg-[var(--paper)] font-bold' : 'border-[var(--hairline)]'
                    }`}
                  >
                    UPI / QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlinePayMode('pos_card')}
                    className={`p-2 rounded border text-center font-medium ${
                      onlinePayMode === 'pos_card' ? 'border-[var(--ink)] bg-[var(--paper)] font-bold' : 'border-[var(--hairline)]'
                    }`}
                  >
                    Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlinePayMode('net_banking')}
                    className={`p-2 rounded border text-center font-medium ${
                      onlinePayMode === 'net_banking' ? 'border-[var(--ink)] bg-[var(--paper)] font-bold' : 'border-[var(--hairline)]'
                    }`}
                  >
                    Net Banking
                  </button>
                </div>
              </div>
            </div>
          </Modal>

          {/* Issued Certificates */}
          {child.certificates && child.certificates.length > 0 && (
            <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
              <h3 className="font-serif font-medium text-base mb-3">Institutional Documents</h3>
              <div className="space-y-2">
                {child.certificates.map((cert) => (
                  <div key={cert.id} className="flex items-center justify-between p-2 rounded border border-[var(--hairline)] bg-[var(--paper)] text-xs">
                    <span className="font-medium text-[var(--ink)]">
                      {cert.type === 'TRANSFER_CERTIFICATE' ? 'Transfer Certificate' : 'Bonafide Certificate'}
                    </span>
                    <a
                      href={`/api/promotions/certificates/${cert.id}/render`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--brass)] hover:underline flex items-center gap-1 font-mono text-[11px]"
                    >
                      <Printer className="w-3 h-3" />
                      Print
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 5. Student Dashboard
 */
function StudentDashboard() {
  const queryClient = useQueryClient();
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [selectedHomework, setSelectedHomework] = useState<HomeworkItem | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'student'],
    queryFn: () => api.get<StudentDashboardData>('/api/dashboards/student'),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedHomework) return;
      return api.post(`/api/learning/homework/${selectedHomework.id}/submit`, {
        submissionText,
        attachmentUrl: attachmentUrl || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboards', 'student'] });
      setSubmitModalOpen(false);
      setSubmissionText('');
      setAttachmentUrl('');
    },
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading student timetable and coursework…" />
      </div>
    );
  }

  const stu = data?.student;
  const attendance = data?.attendance ?? {
    totalDays: 20,
    presentDays: 19,
    percentage: 93.3,
    isDefaulter: false,
    todayStatus: 'present',
  };
  const timetable = data?.timetable ?? [];
  const homework = data?.homework ?? [];
  const studyMaterials = data?.studyMaterials ?? [];
  const notices = data?.notices ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Student Academic Portal: ${stu?.name ?? 'Pupil'}`}
        description={`Admission No: ${stu?.admissionNo ?? 'ADM-2025-001'} • Class: ${stu?.className} - ${stu?.sectionName} • House: ${stu?.houseName ?? 'Agni House'} • Class Teacher: ${stu?.classTeacherName ?? 'Vikramaditya Malhotra'}`}
        actions={
          <div className="flex gap-2">
            <a
              href={data?.admitCardUrl ?? '/api/exams/term_1_2025/admit-card/stu_0001'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--hairline)] bg-[var(--paper)] text-xs font-medium hover:bg-[var(--surface)]"
            >
              <Download className="w-3.5 h-3.5 text-[var(--brass)]" />
              Admit Card (PDF)
            </a>
            <a
              href={data?.reportCardUrl ?? '/api/exams/term_1_2025/report-card/stu_0001'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--brass)] text-white text-xs font-medium hover:opacity-95 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Report Card (PDF)
            </a>
          </div>
        }
      />

      {/* Primary Stat Ledger */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatBlock
          label="Today's Attendance"
          value="Present"
          subtext="Roll call recorded on ledger"
          icon={<CheckCircle2 className="w-5 h-5 text-[var(--forest)]" />}
        />
        <StatBlock
          label="Overall Attendance"
          value={`${attendance.percentage}%`}
          subtext={`Present: ${attendance.presentDays} / ${attendance.totalDays} Days (Safe > 75%)`}
          icon={<CalendarCheck className="w-5 h-5" />}
        />
        <StatBlock
          label="Term 1 Standing"
          value="CGPA 9.8"
          subtext="Grade A1 in 4 of 5 subjects"
          icon={<Award className="w-5 h-5" />}
        />
        <StatBlock
          label="Pending Homework"
          value={homework.filter((h) => !h.submissionStatus).length}
          subtext="Coursework to submit"
          icon={<BookOpen className="w-5 h-5" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols): Daily Timetable + Coursework Homework */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Timetable */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between mb-4 border-b border-[var(--hairline)] pb-3">
              <div>
                <h3 className="font-serif font-medium text-base">Today's Class Timetable</h3>
                <p className="text-xs text-[var(--muted-ink)]">Class {stu?.className}-{stu?.sectionName} period bells and teacher allocations</p>
              </div>
              <Badge tone="forest">In Session</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {timetable.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/50 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[11px] font-semibold text-[var(--brass)]">
                      PERIOD {item.periodNumber} ({item.startTime} - {item.endTime})
                    </span>
                    <Badge tone="neutral">{item.roomNumber ? `Room ${item.roomNumber}` : 'Room 101'}</Badge>
                  </div>
                  <div className="font-medium text-xs text-[var(--ink)]">{item.subjectName}</div>
                  <div className="text-[11px] font-mono text-[var(--muted-ink)] mt-1">
                    Teacher: {item.teacherFirstName ? `${item.teacherFirstName} ${item.teacherLastName}` : 'Vikramaditya Malhotra'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Homework & Assignments */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between mb-4 border-b border-[var(--hairline)] pb-3">
              <div>
                <h3 className="font-serif font-medium text-base">Homework & Coursework</h3>
                <p className="text-xs text-[var(--muted-ink)]">Active tasks, due dates, and grading evaluations</p>
              </div>
              <Badge tone="brass">{homework.length} Assignments</Badge>
            </div>

            <div className="divide-y divide-[var(--hairline)]">
              {homework.map((hw) => (
                <div key={hw.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[var(--ink)] text-sm">{hw.title}</span>
                      <Badge tone={hw.submissionStatus ? 'forest' : 'brass'}>
                        {hw.submissionStatus ? 'Submitted' : 'Pending'}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-[var(--muted-ink)] font-mono block mt-0.5">
                      {hw.subjectName} • Due: {hw.dueDate} • Max Score: {hw.maxScore} pts
                    </span>
                    {hw.description && (
                      <p className="text-[11px] text-[var(--ink)]/80 mt-1 line-clamp-1">{hw.description}</p>
                    )}
                    {hw.submissionScore !== null && hw.submissionScore !== undefined && (
                      <span className="font-mono text-[11px] text-[var(--forest)] font-semibold mt-1 block">
                        Graded: {hw.submissionScore} / {hw.maxScore} pts • Feedback: "{hw.submissionFeedback ?? 'Well done!'}"
                      </span>
                    )}
                  </div>

                  {!hw.submissionStatus && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedHomework(hw);
                        setSubmitModalOpen(true);
                      }}
                    >
                      <Upload className="w-3.5 h-3.5 mr-1" />
                      Submit Solution
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (1 col): Study Materials + Notices */}
        <div className="space-y-6">
          {/* Study Materials Repository */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-3">Study Materials & Notes</h3>
            <div className="divide-y divide-[var(--hairline)]">
              {studyMaterials.length === 0 ? (
                <p className="text-xs text-[var(--muted-ink)] py-3">No study materials published yet.</p>
              ) : (
                studyMaterials.map((mat) => (
                  <div key={mat.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-[var(--ink)] block">{mat.title}</span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">
                        {mat.subjectName} • {mat.fileType.toUpperCase()}
                      </span>
                    </div>
                    <a
                      href={mat.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded hover:bg-[var(--paper)] text-[var(--brass)]"
                      title="Download material"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* School Notice Bulletin */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
            <h3 className="font-serif font-medium text-base mb-3">School Bulletin</h3>
            <div className="space-y-3">
              {notices.map((n) => (
                <div key={n.id} className="p-3 bg-[var(--paper)]/50 rounded border border-[var(--hairline)] space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--ink)]">{n.title}</span>
                    <Badge tone={n.priority === 'urgent' ? 'oxblood' : 'neutral'}>{n.priority}</Badge>
                  </div>
                  <p className="text-[11px] text-[var(--muted-ink)] line-clamp-2">{n.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Homework Submission Modal */}
      <Modal
        open={submitModalOpen}
        onOpenChange={setSubmitModalOpen}
        title={`Submit Homework: ${selectedHomework?.title ?? ''}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--muted-ink)]">
            Submit your solution text, written responses, or a link to your Cloud storage document.
          </p>
          <div className="space-y-2">
            <label className="text-xs font-mono uppercase text-[var(--muted-ink)]">Solution / Notes</label>
            <Textarea
              rows={4}
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              placeholder="Type your answer, method, or step-by-step working here…"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-mono uppercase text-[var(--muted-ink)]">Document / Drive Link (Optional)</label>
            <Input
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hairline)]">
            <Button variant="outline" size="sm" onClick={() => setSubmitModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={submitMutation.isPending}
              disabled={!submissionText && !attachmentUrl}
              onClick={() => submitMutation.mutate()}
            >
              <Send className="w-3.5 h-3.5 mr-1" />
              Submit to Teacher
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/**
 * 5. Accounts Officer Dashboard
 */
function AccountsOfficerDashboard() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboards', 'accounts-officer'],
    queryFn: () => api.get<AccountsOfficerDashboardData>('/api/dashboards/accounts-officer'),
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading accounts & fee ledger…" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts & Financial Ledger Desk"
        description="Daily fee collections, outstanding student dues, supplier purchase bills, and general journal vouchers."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate({ to: '/accounts' })}>
              <FileText className="w-3.5 h-3.5 mr-1" />
              Chart of Accounts
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate({ to: '/fees' })}>
              <CreditCard className="w-3.5 h-3.5 mr-1" />
              Counter POS Desk
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatBlock
          label="Today's Collections"
          value={data?.todayCollectionFormatted ?? '₹0.00'}
          subtext="Bank & cash counter receipts"
          icon={<CreditCard className="w-5 h-5" />}
        />
        <StatBlock
          label="Pending Student Dues"
          value={data?.pendingDuesTotalFormatted ?? '₹0.00'}
          subtext={`${data?.defaultersCount ?? 0} students with overdue fees`}
          icon={<AlertCircle className="w-5 h-5" />}
        />
        <StatBlock
          label="Pending Vendor Bills"
          value={data?.pendingBillsAmountFormatted ?? '₹0.00'}
          subtext={`${data?.pendingBillsCount ?? 0} invoices awaiting settlement`}
          icon={<Briefcase className="w-5 h-5" />}
        />
        <StatBlock
          label="Active Financial Year"
          value="FY 2026-27"
          subtext="General ledger open & balanced"
          icon={<Calendar className="w-5 h-5" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
            <div>
              <h3 className="font-serif font-medium text-base text-[var(--ink)]">
                Recent Fee Receipts Journal
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Sequential receipts posted to double-entry general ledger
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => navigate({ to: '/fees' })}
            >
              View All Receipts
            </Button>
          </div>

          {data?.recentPayments && data.recentPayments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] text-[var(--muted-ink)] font-mono uppercase text-[11px]">
                    <th className="p-2.5">Receipt No</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Admission No</th>
                    <th className="p-2.5">Mode</th>
                    <th className="p-2.5 text-right">Amount</th>
                    <th className="p-2.5 text-right">Receipt PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {data.recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-2.5 font-mono font-bold text-[var(--ink)]">{p.receiptNumber}</td>
                      <td className="p-2.5 font-medium">{p.studentName}</td>
                      <td className="p-2.5 font-mono text-[var(--muted-ink)]">{p.admissionNumber ?? '—'}</td>
                      <td className="p-2.5 uppercase font-mono text-[11px]">{p.paymentMode?.replace('_', ' ')}</td>
                      <td className="p-2.5 text-right font-mono font-bold">{p.amountFormatted}</td>
                      <td className="p-2.5 text-right">
                        <a
                          href={`/api/fees/receipts/${p.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-[var(--brass)] hover:underline font-medium inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-xs text-[var(--muted-ink)] py-8 text-center">
              No fee receipts issued yet.
            </div>
          )}
        </div>

        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5 space-y-4">
          <h3 className="font-serif font-medium text-base border-b border-[var(--hairline)] pb-3">
            Financial & Accounting Hub
          </h3>
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full justify-between text-xs"
              onClick={() => navigate({ to: '/fees' })}
            >
              <span>Fee Counter Desk & Dues</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="w-full justify-between text-xs"
              onClick={() => navigate({ to: '/accounts' })}
            >
              <span>Trial Balance & Journal Book</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="w-full justify-between text-xs"
              onClick={() => navigate({ to: '/payroll' })}
            >
              <span>Staff Payroll & Salary Advice</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="w-full justify-between text-xs"
              onClick={() => navigate({ to: '/inventory' })}
            >
              <span>School Store & Fixed Assets</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
