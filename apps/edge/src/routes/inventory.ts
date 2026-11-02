import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/inventory: owned by the library module. */
export const inventoryRoutes = new Hono<AppEnv>();
