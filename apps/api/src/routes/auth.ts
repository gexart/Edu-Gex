import { Hono, type Context } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  loginSchema,
  firstLoginPasswordChangeSchema,
  resetPasswordRequestSchema,
  resetPasswordConfirmSchema,
  totpVerifySchema,
  impersonateSchema,
  type UserPublicProfile,
} from '@edugex/shared';
import { users, schools } from '../db/schema.ts';
import { hashPassword, verifyPassword, generateTotpSecret, verifyTotpCode } from '../auth/crypto.ts';
import { SessionManager } from '../auth/session.ts';
import { COOKIE_NAME, requireAuth, requireSuperAdmin } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';

import type { AppEnv } from '../types.ts';

export const authRouter = new Hono<AppEnv>();

// Helper to set session cookie
function applySessionCookie(c: Context<AppEnv>, sessionId: string) {
  const isProd = c.env.ENVIRONMENT === 'production' || c.env.ENVIRONMENT === 'staging';
  setCookie(c, COOKIE_NAME, sessionId, {
    path: '/',
    httpOnly: true,
    secure: isProd,
    sameSite: 'Lax',
    maxAge: 86400,
  });
}

/**
 * POST /api/auth/login
 */
authRouter.post('/login', async (c) => {
  const body = await c.req.json();
  const parseResult = loginSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { email, password, code } = parseResult.data;
  const sessionManager = new SessionManager(c.env.KV_SESSIONS);

  // Rate limiting check
  const rateLimitKey = `login:${email.toLowerCase()}`;
  const rateLimit = await sessionManager.checkRateLimit(rateLimitKey);
  if (!rateLimit.allowed) {
    return c.json(
      {
        error: 'Too many failed login attempts. Please try again in 15 minutes.',
        code: 'RATE_LIMITED',
      },
      429
    );
  }

  const db = drizzle(c.env.DB);
  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  const user = foundUsers[0];
  if (!user || !user.isActive) {
    await sessionManager.recordLoginFailure(rateLimitKey);
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  const passwordValid = await verifyPassword(password, user.passwordHash, user.passwordSalt);
  if (!passwordValid) {
    await sessionManager.recordLoginFailure(rateLimitKey);
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  // Check 2FA TOTP if enabled
  if (user.totpEnabled && user.totpSecret) {
    if (!code) {
      return c.json(
        {
          twoFactorRequired: true,
          message: 'Two-factor authentication code required',
        },
        200
      );
    }
    const totpValid = await verifyTotpCode(user.totpSecret, code);
    if (!totpValid) {
      await sessionManager.recordLoginFailure(rateLimitKey);
      return c.json({ error: 'Invalid two-factor authentication code' }, 401);
    }
  }

  // Successful auth -> reset rate limit
  await sessionManager.resetRateLimit(rateLimitKey);

  // Create session in KV
  const session = await sessionManager.createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    schoolId: user.schoolId,
    mustChangePassword: Boolean(user.mustChangePassword),
  });

  applySessionCookie(c, session.sessionId);

  // Audit log
  await logAuditEvent(c, {
    action: 'login',
    resource: 'auth',
    resourceId: user.id,
    schoolId: user.schoolId,
    session,
  });

  const profile: UserPublicProfile = {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role,
    schoolId: user.schoolId,
    mustChangePassword: Boolean(user.mustChangePassword),
    twoFactorEnabled: Boolean(user.totpEnabled),
    impersonatedBy: null,
  };

  return c.json({ user: profile, sessionId: session.sessionId });
});

/**
 * POST /api/auth/logout
 */
authRouter.post('/logout', async (c) => {
  const sessionManager = new SessionManager(c.env.KV_SESSIONS);
  const session = c.get('session');
  if (session) {
    await sessionManager.destroySession(session.sessionId);
    await logAuditEvent(c, {
      action: 'logout',
      resource: 'auth',
      resourceId: session.userId,
      session,
    });
  }

  deleteCookie(c, COOKIE_NAME, { path: '/' });
  return c.json({ success: true });
});

/**
 * GET /api/auth/me
 */
authRouter.get('/me', requireAuth(), async (c) => {
  const session = c.get('session');
  const db = drizzle(c.env.DB);

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  const user = foundUsers[0];
  if (!user || !user.isActive) {
    return c.json({ error: 'User no longer active' }, 401);
  }

  // Fetch school details
  const foundSchools = await db
    .select()
    .from(schools)
    .where(eq(schools.id, user.schoolId))
    .limit(1);
  const school = foundSchools[0] ?? null;

  const profile: UserPublicProfile = {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: session.role, // role from session (handles impersonation)
    schoolId: user.schoolId,
    mustChangePassword: Boolean(user.mustChangePassword),
    twoFactorEnabled: Boolean(user.totpEnabled),
    impersonatedBy: session.impersonatedBy ?? null,
  };

  return c.json({ user: profile, school });
});

/**
 * POST /api/auth/first-login-password
 */
authRouter.post('/first-login-password', requireAuth(), async (c) => {
  const session = c.get('session');
  const body = await c.req.json();
  const parseResult = firstLoginPasswordChangeSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { currentPassword, newPassword } = parseResult.data;
  const db = drizzle(c.env.DB);

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  const user = foundUsers[0];
  if (!user) return c.json({ error: 'User not found' }, 404);

  const currentValid = await verifyPassword(currentPassword, user.passwordHash, user.passwordSalt);
  if (!currentValid) {
    return c.json({ error: 'Current password is incorrect' }, 400);
  }

  const { hash: newHash, salt: newSalt } = await hashPassword(newPassword);

  await db
    .update(users)
    .set({
      passwordHash: newHash,
      passwordSalt: newSalt,
      mustChangePassword: false,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, user.id));

  // Update session in KV
  const sessionManager = new SessionManager(c.env.KV_SESSIONS);
  session.mustChangePassword = false;
  await sessionManager.updateSession(session);

  await logAuditEvent(c, {
    action: 'change_password_first_login',
    resource: 'users',
    resourceId: user.id,
    session,
  });

  return c.json({ success: true, message: 'Password updated successfully' });
});

/**
 * POST /api/auth/change-password
 */
authRouter.post('/change-password', requireAuth(), async (c) => {
  const session = c.get('session');
  const body = await c.req.json();
  const parseResult = firstLoginPasswordChangeSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { currentPassword, newPassword } = parseResult.data;
  const db = drizzle(c.env.DB);

  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user) return c.json({ error: 'User not found' }, 404);

  const currentValid = await verifyPassword(currentPassword, user.passwordHash, user.passwordSalt);
  if (!currentValid) {
    return c.json({ error: 'Current password is incorrect' }, 400);
  }

  const { hash: newHash, salt: newSalt } = await hashPassword(newPassword);

  await db
    .update(users)
    .set({
      passwordHash: newHash,
      passwordSalt: newSalt,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, user.id));

  await logAuditEvent(c, {
    action: 'change_password',
    resource: 'users',
    resourceId: user.id,
    session,
  });

  return c.json({ success: true, message: 'Password changed successfully' });
});

/**
 * POST /api/auth/forgot-password
 */
authRouter.post('/forgot-password', async (c) => {
  const body = await c.req.json();
  const parseResult = resetPasswordRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { email } = parseResult.data;
  const db = drizzle(c.env.DB);
  const user = (await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1))[0];

  if (user) {
    const resetToken = crypto.randomUUID();
    await c.env.KV_SESSIONS.put(`pwdreset:${resetToken}`, user.id, { expirationTtl: 900 });
    return c.json({
      success: true,
      message: 'If the email exists, a password reset link has been dispatched.',
      token: c.env.ENVIRONMENT !== 'production' ? resetToken : undefined,
    });
  }

  return c.json({
    success: true,
    message: 'If the email exists, a password reset link has been dispatched.',
  });
});

/**
 * POST /api/auth/reset-password
 */
authRouter.post('/reset-password', async (c) => {
  const body = await c.req.json();
  const parseResult = resetPasswordConfirmSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { token, newPassword } = parseResult.data;
  const userId = await c.env.KV_SESSIONS.get(`pwdreset:${token}`);
  if (!userId) {
    return c.json({ error: 'Invalid or expired password reset token' }, 400);
  }

  const db = drizzle(c.env.DB);
  const user = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (!user) {
    return c.json({ error: 'User not found' }, 404);
  }

  const { hash: newHash, salt: newSalt } = await hashPassword(newPassword);
  await db
    .update(users)
    .set({
      passwordHash: newHash,
      passwordSalt: newSalt,
      mustChangePassword: false,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, user.id));

  await c.env.KV_SESSIONS.delete(`pwdreset:${token}`);

  return c.json({ success: true, message: 'Password has been reset successfully' });
});

/**
 * POST /api/auth/2fa/setup
 */
authRouter.post('/2fa/setup', requireAuth(), async (c) => {
  const session = c.get('session');
  const secret = generateTotpSecret();
  const db = drizzle(c.env.DB);

  await db
    .update(users)
    .set({ totpSecret: secret })
    .where(eq(users.id, session.userId));

  const otpAuthUri = `otpauth://totp/EduGex:${encodeURIComponent(session.email)}?secret=${secret}&issuer=EduGex%20Academy`;

  return c.json({
    secret,
    otpAuthUri,
  });
});

/**
 * POST /api/auth/2fa/verify
 */
authRouter.post('/2fa/verify', requireAuth(), async (c) => {
  const session = c.get('session');
  const body = await c.req.json();
  const parseResult = totpVerifySchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const db = drizzle(c.env.DB);
  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user || !user.totpSecret) {
    return c.json({ error: '2FA setup not initiated' }, 400);
  }

  const valid = await verifyTotpCode(user.totpSecret, parseResult.data.code);
  if (!valid) {
    return c.json({ error: 'Invalid verification code' }, 400);
  }

  await db
    .update(users)
    .set({ totpEnabled: true })
    .where(eq(users.id, user.id));

  await logAuditEvent(c, {
    action: 'enable_2fa',
    resource: 'users',
    resourceId: user.id,
    session,
  });

  return c.json({ success: true, message: 'Two-factor authentication enabled' });
});

/**
 * POST /api/auth/impersonate
 * Super Admin only: Login as another user
 */
authRouter.post('/impersonate', requireSuperAdmin(), async (c) => {
  const currentSession = c.get('session');
  const body = await c.req.json();
  const parseResult = impersonateSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const { userId } = parseResult.data;
  const db = drizzle(c.env.DB);
  const targetUser = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (!targetUser) {
    return c.json({ error: 'Target user not found' }, 404);
  }

  const sessionManager = new SessionManager(c.env.KV_SESSIONS);
  const newSession = await sessionManager.createSession({
    userId: targetUser.id,
    email: targetUser.email,
    name: targetUser.name,
    role: targetUser.role,
    schoolId: targetUser.schoolId,
    mustChangePassword: false,
    impersonatedBy: {
      userId: currentSession.userId,
      email: currentSession.email,
      role: currentSession.role,
    },
  });

  applySessionCookie(c, newSession.sessionId);

  // Critical audit trail entry
  await logAuditEvent(c, {
    action: 'impersonate_user',
    resource: 'users',
    resourceId: targetUser.id,
    session: currentSession,
    newValues: { targetUserEmail: targetUser.email, targetRole: targetUser.role },
  });

  return c.json({
    success: true,
    impersonating: targetUser.email,
    sessionId: newSession.sessionId,
  });
});

/**
 * POST /api/auth/impersonate/revert
 * Reverts impersonation back to the original Super Admin account
 */
authRouter.post('/impersonate/revert', requireAuth(), async (c) => {
  const session = c.get('session');
  if (!session.impersonatedBy) {
    return c.json({ error: 'Not currently impersonating' }, 400);
  }

  const db = drizzle(c.env.DB);
  const originalUser = (await db.select().from(users).where(eq(users.id, session.impersonatedBy.userId)).limit(1))[0];
  if (!originalUser) {
    return c.json({ error: 'Original user not found' }, 404);
  }

  const sessionManager = new SessionManager(c.env.KV_SESSIONS);
  await sessionManager.destroySession(session.sessionId);

  const restoredSession = await sessionManager.createSession({
    userId: originalUser.id,
    email: originalUser.email,
    name: originalUser.name,
    role: originalUser.role,
    schoolId: originalUser.schoolId,
    mustChangePassword: false,
  });

  applySessionCookie(c, restoredSession.sessionId);

  await logAuditEvent(c, {
    action: 'revert_impersonation',
    resource: 'users',
    resourceId: originalUser.id,
    session: restoredSession,
  });

  return c.json({ success: true, message: 'Reverted back to admin account' });
});