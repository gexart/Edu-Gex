import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/fees: owned by the fees module. */
export const feeRoutes = new Hono<AppEnv>();
