import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/learning: owned by the learning module. */
export const learningRoutes = new Hono<AppEnv>();
