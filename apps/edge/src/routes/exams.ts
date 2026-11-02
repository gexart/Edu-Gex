import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/exams: owned by the exams module. */
export const examRoutes = new Hono<AppEnv>();
