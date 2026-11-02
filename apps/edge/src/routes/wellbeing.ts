import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/wellbeing: owned by the library module. */
export const wellbeingRoutes = new Hono<AppEnv>();
