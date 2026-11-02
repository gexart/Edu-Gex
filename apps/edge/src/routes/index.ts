import type { Hono } from 'hono';
import type { AppEnv } from '../types';
import { meRoutes } from './me';
import { settingsRoutes } from './settings';
import { rbacRoutes } from './rbac';
import { auditRoutes } from './audit';
import { jobRoutes } from './jobs';
import { publicRoutes } from './public';
import { studentRoutes } from './students';
import { staffRoutes } from './staff';
import { academicsRoutes } from './academics';
import { fileRoutes } from './files';
import '../services/scopes';

/** Mount all module routers. Modules add themselves here. */
export function mountRoutes(app: Hono<AppEnv>) {
  app.get('/api/health', (c) => c.json({ ok: true, env: c.get('deps').environment }));
  app.route('/api/public', publicRoutes);
  app.route('/api/me', meRoutes);
  app.route('/api/settings', settingsRoutes);
  app.route('/api/rbac', rbacRoutes);
  app.route('/api/audit', auditRoutes);
  app.route('/api/jobs', jobRoutes);
  app.route('/api/students', studentRoutes);
  app.route('/api/staff', staffRoutes);
  app.route('/api/academics', academicsRoutes);
  app.route('/files', fileRoutes);
}
