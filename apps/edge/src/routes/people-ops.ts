import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/people-ops: owned by the peopleops module. */
export const peopleOpsRoutes = new Hono<AppEnv>();
