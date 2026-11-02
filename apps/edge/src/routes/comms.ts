import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/comms: owned by the comms module. */
export const commsRoutes = new Hono<AppEnv>();
