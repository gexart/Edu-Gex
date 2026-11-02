import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/frontoffice: owned by the admissions module. */
export const frontofficeRoutes = new Hono<AppEnv>();
