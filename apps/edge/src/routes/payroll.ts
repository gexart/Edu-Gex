import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/payroll: owned by the fees module. */
export const payrollRoutes = new Hono<AppEnv>();
