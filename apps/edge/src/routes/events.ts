import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/events: owned by the admissions module. */
export const eventRoutes = new Hono<AppEnv>();
