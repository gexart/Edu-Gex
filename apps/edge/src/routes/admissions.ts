import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/admissions: owned by the admissions module. */
export const admissionRoutes = new Hono<AppEnv>();
