import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/hostel: owned by the transport module. */
export const hostelRoutes = new Hono<AppEnv>();
