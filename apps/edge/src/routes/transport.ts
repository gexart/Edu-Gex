import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/transport: owned by the transport module. */
export const transportRoutes = new Hono<AppEnv>();
