import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /api/library: owned by the library module. */
export const libraryRoutes = new Hono<AppEnv>();
