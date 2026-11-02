import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/timetable: owned by the attendance module. */
export const timetableRoutes = new Hono<AppEnv>();
