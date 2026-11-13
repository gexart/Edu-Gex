import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  ssoConfigurations,
  dltTemplates,
  outboundNotificationLogs,
  hardwareDevices,
  publicApiKeys,
} from '../db/schema.ts';
import { formatDltMessage } from '@edugex/shared';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const integrationsRouter = new Hono<AppEnv>();

// ============================================================================
// 1. SSO CONFIGURATIONS (Google Workspace & Microsoft Entra OIDC)
// ============================================================================

integrationsRouter.get('/sso', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const configs = await db
    .select({
      id: ssoConfigurations.id,
      provider: ssoConfigurations.provider,
      clientId: ssoConfigurations.clientId,
      discoveryUrl: ssoConfigurations.discoveryUrl,
      roleMappingJson: ssoConfigurations.roleMappingJson,
      isActive: ssoConfigurations.isActive,
      createdAt: ssoConfigurations.createdAt,
    })
    .from(ssoConfigurations)
    .where(eq(ssoConfigurations.schoolId, schoolId))
    .all();

  return c.json({ configs });
});

integrationsRouter.post('/sso', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `sso_${generateRandomHex(8)}`;
  await db.insert(ssoConfigurations).values({
    id,
    schoolId,
    provider: body.provider, // google_workspace, microsoft_entra
    clientId: body.clientId,
    clientSecret: body.clientSecret || null,
    discoveryUrl: body.discoveryUrl,
    roleMappingJson: JSON.stringify(body.roleMapping || {}),
    isActive: true,
    createdAt: now,
  });

  return c.json({ success: true, id });
});

// ============================================================================
// 2. INDIAN DLT SMS & WHATSAPP NOTIFICATION DISPATCH
// ============================================================================

integrationsRouter.get('/dlt-templates', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const templates = await db
    .select()
    .from(dltTemplates)
    .where(eq(dltTemplates.schoolId, schoolId))
    .all();

  return c.json({ templates });
});

integrationsRouter.post('/dlt-templates', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `dlt_${generateRandomHex(8)}`;
  await db.insert(dltTemplates).values({
    id,
    schoolId,
    entityId: body.entityId,
    senderId: body.senderId,
    templateId: body.templateId,
    category: body.category || 'transactional',
    templateText: body.templateText,
    variablesJson: JSON.stringify(body.variables || []),
    isActive: true,
    createdAt: now,
  });

  return c.json({ success: true, id });
});

integrationsRouter.post('/notifications/dispatch', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { channel, recipient, templateId, variables } = await c.req.json();
  const now = new Date().toISOString();

  const template = await db
    .select()
    .from(dltTemplates)
    .where(and(eq(dltTemplates.schoolId, schoolId), eq(dltTemplates.templateId, templateId)))
    .get();

  let contentPreview = `Notification to ${recipient}`;
  if (template) {
    const formatted = formatDltMessage(template.templateText, variables || {});
    contentPreview = formatted.formattedMessage;
  }

  const logId = `nlog_${generateRandomHex(8)}`;
  await db.insert(outboundNotificationLogs).values({
    id: logId,
    schoolId,
    channel: channel || 'sms_dlt',
    recipient,
    templateCode: templateId,
    contentPreview,
    status: 'delivered',
    retryCount: 0,
    costPaise: channel === 'whatsapp' ? 45 : 12, // WhatsApp ~45 paise, DLT SMS ~12 paise
    providerReference: `WABA_${generateRandomHex(12).toUpperCase()}`,
    createdAt: now,
  });

  return c.json({ success: true, logId, contentPreview });
});

integrationsRouter.get('/notifications/logs', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const logs = await db
    .select()
    .from(outboundNotificationLogs)
    .where(eq(outboundNotificationLogs.schoolId, schoolId))
    .orderBy(desc(outboundNotificationLogs.createdAt))
    .limit(50);

  return c.json({ logs });
});

// ============================================================================
// 3. HARDWARE DEVICES & PUBLIC API KEYS
// ============================================================================

integrationsRouter.get('/devices', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const devices = await db
    .select()
    .from(hardwareDevices)
    .where(eq(hardwareDevices.schoolId, schoolId))
    .all();

  return c.json({ devices });
});

integrationsRouter.post('/devices', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `dev_${generateRandomHex(8)}`;
  await db.insert(hardwareDevices).values({
    id,
    schoolId,
    deviceType: body.deviceType, // biometric_scanner, rfid_turnstile, bus_gps_unit
    deviceName: body.deviceName,
    serialNumber: body.serialNumber || `SN-${generateRandomHex(8).toUpperCase()}`,
    apiKeyHash: `hash_${generateRandomHex(16)}`,
    locationName: body.locationName || 'Main School Gate',
    lastHeartbeatAt: now,
    status: 'active',
    createdAt: now,
  });

  return c.json({ success: true, id });
});

integrationsRouter.get('/api-keys', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const keys = await db
    .select({
      id: publicApiKeys.id,
      keyName: publicApiKeys.keyName,
      keyPrefix: publicApiKeys.keyPrefix,
      scopesJson: publicApiKeys.scopesJson,
      rateLimitPerMinute: publicApiKeys.rateLimitPerMinute,
      totalRequests: publicApiKeys.totalRequests,
      isActive: publicApiKeys.isActive,
      createdAt: publicApiKeys.createdAt,
    })
    .from(publicApiKeys)
    .where(eq(publicApiKeys.schoolId, schoolId))
    .all();

  return c.json({ keys });
});

integrationsRouter.post('/api-keys', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const secretToken = `edugex_live_${generateRandomHex(24)}`;
  const prefix = secretToken.slice(0, 16);
  const id = `key_${generateRandomHex(8)}`;

  await db.insert(publicApiKeys).values({
    id,
    schoolId,
    keyName: body.keyName || 'External Student Information System',
    keyPrefix: prefix,
    keyHash: `hash_${generateRandomHex(16)}`,
    scopesJson: JSON.stringify(body.scopes || ['read:students', 'read:attendance']),
    rateLimitPerMinute: Number(body.rateLimitPerMinute) || 120,
    totalRequests: 0,
    isActive: true,
    createdAt: now,
  });

  return c.json({ success: true, id, secretToken });
});
