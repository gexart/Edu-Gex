import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  approvalWorkflows,
  approvalWorkflowRequests,
  customFormSchemas,
  customFormSubmissions,
  automationRules,
  automationRuleLogs,
} from '../db/schema.ts';
import {
  evaluateWorkflowStep,
  evaluateAutomationTrigger,
  type WorkflowStepConfig,
} from '@edugex/shared';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const workflowsRouter = new Hono<AppEnv>();

// ============================================================================
// 1. APPROVAL WORKFLOWS & REQUESTS INBOX
// ============================================================================

workflowsRouter.get('/definitions', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const workflows = await db
    .select()
    .from(approvalWorkflows)
    .where(eq(approvalWorkflows.schoolId, schoolId))
    .all();

  return c.json({ workflows });
});

workflowsRouter.post('/definitions', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `wf_${generateRandomHex(8)}`;
  await db.insert(approvalWorkflows).values({
    id,
    schoolId,
    workflowType: body.workflowType || 'purchase',
    name: body.name,
    description: body.description,
    stepsJson: JSON.stringify(body.steps || []),
    thresholdRulesJson: JSON.stringify(body.thresholdRules || {}),
    isActive: true,
    createdAt: now,
  });

  return c.json({ success: true, id });
});

workflowsRouter.get('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const requests = await db
    .select({
      request: approvalWorkflowRequests,
      workflowName: approvalWorkflows.name,
    })
    .from(approvalWorkflowRequests)
    .leftJoin(approvalWorkflows, eq(approvalWorkflowRequests.workflowId, approvalWorkflows.id))
    .where(eq(approvalWorkflowRequests.schoolId, schoolId))
    .orderBy(desc(approvalWorkflowRequests.createdAt));

  return c.json({ requests });
});

workflowsRouter.post('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const role = c.get('role');
  const userRole = String(role || 'staff');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `wfreq_${generateRandomHex(8)}`;
  await db.insert(approvalWorkflowRequests).values({
    id,
    schoolId,
    workflowId: body.workflowId,
    requesterId: userId,
    requesterRole: userRole,
    title: body.title,
    amountPaise: body.amountPaise ? Number(body.amountPaise) : null,
    currentStep: 1,
    status: 'pending',
    historyJson: JSON.stringify([
      { step: 1, action: 'submitted', by: userId, timestamp: now, comment: 'Initial request submission' },
    ]),
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ success: true, id });
});

workflowsRouter.post('/requests/:id/action', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const { action, comment } = await c.req.json(); // 'approve' | 'reject'
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  const req = await db
    .select()
    .from(approvalWorkflowRequests)
    .where(and(eq(approvalWorkflowRequests.schoolId, schoolId), eq(approvalWorkflowRequests.id, id)))
    .get();

  if (!req) return c.json({ error: 'Request not found' }, 404);

  const wf = await db
    .select()
    .from(approvalWorkflows)
    .where(eq(approvalWorkflows.id, req.workflowId))
    .get();

  const steps: WorkflowStepConfig[] = wf ? JSON.parse(wf.stepsJson) : [];
  const decision = evaluateWorkflowStep(req.currentStep, steps, action, req.amountPaise || undefined);

  const history = JSON.parse(req.historyJson);
  history.push({
    step: req.currentStep,
    action,
    by: userId,
    timestamp: now,
    comment: comment || decision.actionMessage,
  });

  await db
    .update(approvalWorkflowRequests)
    .set({
      currentStep: decision.nextStep || req.currentStep,
      status: decision.status,
      historyJson: JSON.stringify(history),
      updatedAt: now,
    })
    .where(eq(approvalWorkflowRequests.id, id));

  return c.json({ success: true, decision });
});

// ============================================================================
// 2. CUSTOM FORM BUILDER & SUBMISSIONS
// ============================================================================

workflowsRouter.get('/forms', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const forms = await db
    .select()
    .from(customFormSchemas)
    .where(eq(customFormSchemas.schoolId, schoolId))
    .orderBy(desc(customFormSchemas.createdAt));

  return c.json({ forms });
});

workflowsRouter.post('/forms', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `form_${generateRandomHex(8)}`;
  await db.insert(customFormSchemas).values({
    id,
    schoolId,
    formCode: body.formCode || `FRM-${Date.now().toString().slice(-4)}`,
    title: body.title,
    description: body.description,
    targetAudience: body.targetAudience || 'parent',
    fieldsJson: JSON.stringify(body.fields || []),
    isPublished: true,
    requiresSignature: Boolean(body.requiresSignature),
    createdAt: now,
  });

  return c.json({ success: true, id });
});

workflowsRouter.get('/forms/:formId/submissions', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const formId = c.req.param('formId');
  const db = drizzle(c.env.DB);

  const submissions = await db
    .select()
    .from(customFormSubmissions)
    .where(and(eq(customFormSubmissions.schoolId, schoolId), eq(customFormSubmissions.formId, formId)))
    .orderBy(desc(customFormSubmissions.createdAt));

  return c.json({ submissions });
});

// ============================================================================
// 3. AUTOMATION RULES ("WHEN THIS HAPPENS, DO THAT")
// ============================================================================

workflowsRouter.get('/automation-rules', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const rules = await db
    .select()
    .from(automationRules)
    .where(eq(automationRules.schoolId, schoolId))
    .all();

  const logs = await db
    .select()
    .from(automationRuleLogs)
    .where(eq(automationRuleLogs.schoolId, schoolId))
    .orderBy(desc(automationRuleLogs.executedAt))
    .limit(20);

  return c.json({ rules, logs });
});

workflowsRouter.post('/automation-rules/test-fire', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { ruleId, mockContext } = await c.req.json();
  const now = new Date().toISOString();

  const rule = await db
    .select()
    .from(automationRules)
    .where(and(eq(automationRules.schoolId, schoolId), eq(automationRules.id, ruleId)))
    .get();

  if (!rule) return c.json({ error: 'Automation rule not found' }, 404);

  const evalRes = evaluateAutomationTrigger(rule.triggerEvent, mockContext || {});

  if (evalRes.shouldFire) {
    const logId = `autolog_${generateRandomHex(8)}`;
    await db.insert(automationRuleLogs).values({
      id: logId,
      schoolId,
      ruleId,
      triggeredByEntityId: 'test_entity',
      status: 'success',
      details: JSON.stringify(evalRes.actionPayload),
      executedAt: now,
    });

    await db
      .update(automationRules)
      .set({
        runCount: rule.runCount + 1,
        lastRunAt: now,
      })
      .where(eq(automationRules.id, ruleId));
  }

  return c.json({ fired: evalRes.shouldFire, payload: evalRes.actionPayload });
});
