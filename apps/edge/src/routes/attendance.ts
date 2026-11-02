import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/attendance: owned by the attendance module. */
export const attendanceRoutes = new Hono<AppEnv>();
