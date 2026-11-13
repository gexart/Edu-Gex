import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
} from '@tanstack/react-router';
import { Spinner, EmptyState, Button } from '@edugex/ui';
import { useSession } from './lib/session';
import { Login } from './pages/Login';
import { FirstLoginPassword } from './pages/FirstLoginPassword';
import { AppShell } from './shell/AppShell';
import { Dashboard } from './pages/Dashboard';
import { Academics } from './pages/Academics';
import { Students } from './pages/Students';
import { Staff } from './pages/Staff';
import { Admissions } from './pages/Admissions';
import { Promotions } from './pages/Promotions';
import { Certificates } from './pages/Certificates';
import { ImportExport } from './pages/ImportExport';
import { AuditLogs } from './pages/AuditLogs';
import { Settings } from './pages/Settings';
import { DesignSystem } from './pages/DesignSystem';
import { Attendance } from './pages/Attendance';
import { Timetable } from './pages/Timetable';
import { Exams } from './pages/Exams';
import { Results } from './pages/Results';
import { Teaching } from './pages/Teaching';
import { Communication } from './pages/Communication';
import { Library } from './pages/Library';
import { Conduct } from './pages/Conduct';
import { Fees } from './pages/Fees';
import { Accounts } from './pages/Accounts';
import { Payroll } from './pages/Payroll';
import { Facilities } from './pages/Facilities';
import { Inventory } from './pages/Inventory';
import { Student360 } from './pages/Student360';
import { BusTracking } from './pages/BusTracking';
import { CampusSafety } from './pages/CampusSafety';
import { HealthInfirmary } from './pages/HealthInfirmary';
import { ParentPortal } from './pages/ParentPortal';
import { TeacherWorkspace } from './pages/TeacherWorkspace';
import { HrLifecycle } from './pages/HrLifecycle';
import { AccountsDepth } from './pages/AccountsDepth';
import { ManagementCompliance } from './pages/ManagementCompliance';
import { LmsCourses } from './pages/LmsCourses';
import { OnlineExamArena } from './pages/OnlineExamArena';
import { ExamGradingAnalytics } from './pages/ExamGradingAnalytics';
import { PublicWebsiteCms } from './pages/PublicWebsiteCms';
import { OnlineAdmissionPortal } from './pages/OnlineAdmissionPortal';
import { EnquiryCrm } from './pages/EnquiryCrm';
import { TimetableAdvanced } from './pages/TimetableAdvanced';
import { ExamLogistics } from './pages/ExamLogistics';
import { LibraryCanteenDepth } from './pages/LibraryCanteenDepth';
import { WorkflowsAutomation } from './pages/WorkflowsAutomation';
import { IntegrationsHub } from './pages/IntegrationsHub';
import { DpdpPrivacyCompliance } from './pages/DpdpPrivacyCompliance';

function RequireAuth() {
  const { data: session, isLoading } = useSession();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--paper)]">
        <Spinner label="Verifying session credentials…" />
      </div>
    );
  }

  if (!session?.user) {
    return <Navigate to="/login" />;
  }

  if (session.user.mustChangePassword) {
    return <Navigate to="/first-login-password" />;
  }

  return <AppShell />;
}

// Root route
const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

// Public auth routes
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: Login,
});

const firstLoginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/first-login-password',
  component: FirstLoginPassword,
});

// Authenticated layout route
const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'authed',
  component: RequireAuth,
});

// App feature routes
const dashboardRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/',
  component: Dashboard,
});

const academicsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/academics',
  component: Academics,
});

const studentsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/students',
  component: Students,
});

const staffRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/staff',
  component: Staff,
});

const admissionsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/admissions',
  component: Admissions,
});

const promotionsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/promotions',
  component: Promotions,
});

const certificatesRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/certificates',
  component: Certificates,
});

const importRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/import',
  component: ImportExport,
});

const auditLogsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/audit-logs',
  component: AuditLogs,
});

const settingsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/settings',
  component: Settings,
});

const designRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/design',
  component: DesignSystem,
});

const attendanceRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/attendance',
  component: Attendance,
});

const timetableRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/timetable',
  component: Timetable,
});

const examsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/exams',
  component: Exams,
});

const resultsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/results',
  component: Results,
});

const teachingRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/teaching',
  component: Teaching,
});

const commsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/communication',
  component: Communication,
});

const libraryRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/library',
  component: Library,
});

const conductRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/conduct',
  component: Conduct,
});

const feesRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/fees',
  component: Fees,
});

const accountsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/accounts',
  component: Accounts,
});

const payrollRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/payroll',
  component: Payroll,
});

const facilitiesRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/facilities',
  component: Facilities,
});

const inventoryRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/inventory',
  component: Inventory,
});

const student360Route = createRoute({
  getParentRoute: () => authedRoute,
  path: '/student-360',
  component: Student360,
});

const busTrackingRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/transport/live',
  component: BusTracking,
});

const safetyRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/safety',
  component: CampusSafety,
});

const healthRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/health',
  component: HealthInfirmary,
});

const parentPortalRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/parent',
  component: ParentPortal,
});

const teacherWorkspaceRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/teacher/workspace',
  component: TeacherWorkspace,
});

const hrLifecycleRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/hr/lifecycle',
  component: HrLifecycle,
});

const accountsDepthRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/accounts/depth',
  component: AccountsDepth,
});

const managementComplianceRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/management/compliance',
  component: ManagementCompliance,
});

const lmsCoursesRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/lms/courses',
  component: LmsCourses,
});

const onlineExamArenaRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/cbt/exam/$testId',
  component: OnlineExamArena,
});

const examGradingRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/cbt/grading',
  component: ExamGradingAnalytics,
});

const publicWebsiteCmsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/cms/website',
  component: PublicWebsiteCms,
});

const onlineAdmissionPortalRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/admissions/portal',
  component: OnlineAdmissionPortal,
});

const publicAdmissionsPortalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admissions-portal',
  component: OnlineAdmissionPortal,
});

const enquiryCrmRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/admissions/crm',
  component: EnquiryCrm,
});

const timetableAdvancedRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/timetable/advanced',
  component: TimetableAdvanced,
});

const examLogisticsRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/exams/logistics',
  component: ExamLogistics,
});

const libraryCanteenDepthRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/campus/library-canteen',
  component: LibraryCanteenDepth,
});

const workflowsAutomationRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/system/workflows',
  component: WorkflowsAutomation,
});

const integrationsHubRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/system/integrations',
  component: IntegrationsHub,
});

const dpdpPrivacyRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/compliance/dpdp',
  component: DpdpPrivacyCompliance,
});

// Build Route Tree
const routeTree = rootRoute.addChildren([
  loginRoute,
  firstLoginRoute,
  publicAdmissionsPortalRoute,
  authedRoute.addChildren([
    dashboardRoute,
    student360Route,
    parentPortalRoute,
    busTrackingRoute,
    safetyRoute,
    healthRoute,
    teacherWorkspaceRoute,
    hrLifecycleRoute,
    accountsDepthRoute,
    managementComplianceRoute,
    lmsCoursesRoute,
    onlineExamArenaRoute,
    examGradingRoute,
    publicWebsiteCmsRoute,
    onlineAdmissionPortalRoute,
    enquiryCrmRoute,
    timetableAdvancedRoute,
    examLogisticsRoute,
    libraryCanteenDepthRoute,
    workflowsAutomationRoute,
    integrationsHubRoute,
    dpdpPrivacyRoute,
    academicsRoute,
    studentsRoute,
    staffRoute,
    attendanceRoute,
    timetableRoute,
    examsRoute,
    resultsRoute,
    teachingRoute,
    commsRoute,
    libraryRoute,
    conductRoute,
    feesRoute,
    accountsRoute,
    payrollRoute,
    facilitiesRoute,
    inventoryRoute,
    admissionsRoute,
    promotionsRoute,
    certificatesRoute,
    importRoute,
    auditLogsRoute,
    settingsRoute,
    designRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultNotFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center bg-[var(--paper)] p-6">
      <EmptyState
        title="Page not found"
        description="The institutional record or route you requested does not exist."
        action={
          <Button variant="outline" onClick={() => window.location.assign('/')}>
            Return to Dashboard
          </Button>
        }
      />
    </div>
  ),
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
