import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AppEnv } from './types.ts';
import { sessionMiddleware } from './middleware/auth.ts';
import { authRouter } from './routes/auth.ts';
import { schoolRouter } from './routes/school.ts';
import { academicsRouter } from './routes/academics.ts';
import { studentsRouter } from './routes/students.ts';
import { guardiansRouter } from './routes/guardians.ts';
import { staffRouter } from './routes/staff.ts';
import { admissionsRouter } from './routes/admissions.ts';
import { promotionsRouter } from './routes/promotions.ts';
import { auditLogsRouter } from './routes/auditLogs.ts';
import { dashboardsRouter } from './routes/dashboards.ts';
import { searchRouter } from './routes/search.ts';
import { importExportRouter } from './routes/importExport.ts';
import { uploadRouter } from './routes/upload.ts';
import { attendanceRouter } from './routes/attendance.ts';
import { timetableRouter } from './routes/timetable.ts';
import { examsRouter } from './routes/exams.ts';
import { learningRouter } from './routes/learning.ts';
import { commsRouter } from './routes/comms.ts';
import { libraryRouter } from './routes/library.ts';
import { wellbeingRouter } from './routes/wellbeing.ts';
import { feesRouter } from './routes/fees.ts';
import { accountsRouter } from './routes/accounts.ts';
import { payrollRouter } from './routes/payroll.ts';
import { facilitiesRouter } from './routes/facilities.ts';
import { inventoryRouter } from './routes/inventory.ts';
import { analyticsRouter } from './routes/analytics.ts';
import { superAdminRouter } from './routes/superAdmin.ts';
import { resultsRouter } from './routes/results.ts';
import { student360Router } from './routes/student360.ts';
import { transportLiveRouter } from './routes/transport_live.ts';
import { safetyRouter } from './routes/safety.ts';
import { healthRouter } from './routes/health.ts';
import { parentPortalRouter } from './routes/parent_portal.ts';
import { studentLifeRouter } from './routes/student_life.ts';
import { teacherWorkspaceRouter } from './routes/teacher_workspace.ts';
import { cbtRouter } from './routes/cbt.ts';
import { hrLifecycleRouter } from './routes/hr_lifecycle.ts';
import { accountsDepthRouter } from './routes/accounts_depth.ts';
import { managementRouter } from './routes/management.ts';
import { lmsRouter } from './routes/lms.ts';
import { cbtAdvancedRouter } from './routes/cbt_advanced.ts';
import { cmsRouter } from './routes/cms.ts';
import { publicPortalRouter } from './routes/public_portal.ts';
import { onlineAdmissionsRouter } from './routes/online_admissions.ts';
import { enquiryCrmRouter } from './routes/enquiry_crm.ts';
import { timetableAdvancedRouter } from './routes/timetable_advanced.ts';
import { examLogisticsRouter } from './routes/exam_logistics.ts';
import { libraryDepthRouter } from './routes/library_depth.ts';
import { canteenPosRouter } from './routes/canteen_pos.ts';
import { workflowsRouter } from './routes/workflows_automation.ts';
import { integrationsRouter } from './routes/integrations_sso.ts';
import { dpdpComplianceRouter } from './routes/dpdp_compliance.ts';
import { publicVerificationRouter } from './routes/public_verification.ts';
import { seedDatabase } from './seed.ts';

const app = new Hono<AppEnv>();

// CORS middleware
app.use(
  '/api/*',
  cors({
    origin: (origin) => origin || '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'x-csrf-token'],
    credentials: true,
  })
);

// Global Session Middleware for /api/*
app.use('/api/*', sessionMiddleware());

// Healthcheck
app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    version: '3.0.0',
    phase: 'Phase 3 of 3 (Complete Enterprise Indian School ERP)',
    timestamp: new Date().toISOString(),
  });
});

// Seed endpoint (convenient for setup and tests)
app.post('/api/seed', async (c) => {
  try {
    const result = await seedDatabase(c.env.DB);
    return c.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: 'Failed to seed database', details: message }, 500);
  }
});

// Mount modular sub-routers
app.route('/api/auth', authRouter);
app.route('/api/school', schoolRouter);
app.route('/api/academics', academicsRouter);
app.route('/api/students', studentsRouter);
app.route('/api/guardians', guardiansRouter);
app.route('/api/staff', staffRouter);
app.route('/api/admissions', admissionsRouter);
app.route('/api/promotions', promotionsRouter);
app.route('/api/audit-logs', auditLogsRouter);
app.route('/api/dashboards', dashboardsRouter);
app.route('/api/search', searchRouter);
app.route('/api/import-export', importExportRouter);
app.route('/api/upload', uploadRouter);
app.route('/api/attendance', attendanceRouter);
app.route('/api/timetable', timetableRouter);
app.route('/api/exams', examsRouter);
app.route('/api/learning', learningRouter);
app.route('/api/comms', commsRouter);
app.route('/api/library', libraryRouter);
app.route('/api/wellbeing', wellbeingRouter);
app.route('/api/fees', feesRouter);
app.route('/api/accounts', accountsRouter);
app.route('/api/payroll', payrollRouter);
app.route('/api/facilities', facilitiesRouter);
app.route('/api/inventory', inventoryRouter);
app.route('/api/analytics', analyticsRouter);
app.route('/api/super-admin', superAdminRouter);
app.route('/api/results', resultsRouter);
app.route('/api/student360', student360Router);
app.route('/api/transport/live', transportLiveRouter);
app.route('/api/safety', safetyRouter);
app.route('/api/health', healthRouter);
app.route('/api/parent', parentPortalRouter);
app.route('/api/student-life', studentLifeRouter);
app.route('/api/teacher', teacherWorkspaceRouter);
app.route('/api/cbt', cbtRouter);
app.route('/api/hr', hrLifecycleRouter);
app.route('/api/accounts-depth', accountsDepthRouter);
app.route('/api/management', managementRouter);
app.route('/api/lms', lmsRouter);
app.route('/api/cbt-advanced', cbtAdvancedRouter);
app.route('/api/cms', cmsRouter);
app.route('/api/public', publicPortalRouter);
app.route('/api/admissions-online', onlineAdmissionsRouter);
app.route('/api/crm', enquiryCrmRouter);
app.route('/api/timetable-advanced', timetableAdvancedRouter);
app.route('/api/timetable/advanced', timetableAdvancedRouter);
app.route('/api/exam-logistics', examLogisticsRouter);
app.route('/api/exams/logistics', examLogisticsRouter);
app.route('/api/library-depth', libraryDepthRouter);
app.route('/api/library/depth', libraryDepthRouter);
app.route('/api/canteen-pos', canteenPosRouter);
app.route('/api/canteen/pos', canteenPosRouter);
app.route('/api/workflows', workflowsRouter);
app.route('/api/integrations', integrationsRouter);
app.route('/api/dpdp', dpdpComplianceRouter);
app.route('/api/public', publicVerificationRouter);

// Cloudflare Workers Static Assets fallback for Frontend SPA
app.all('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('EduGex API Server is Running. Static assets binding not active.', 200);
});

export default app;
