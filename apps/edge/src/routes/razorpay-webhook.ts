import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** /webhooks/razorpay: owned by the fees module. */
export const razorpayWebhookRoutes = new Hono<AppEnv>();
