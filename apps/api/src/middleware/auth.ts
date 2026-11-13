import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Resource, Action } from '@edugex/shared';
import { hasPermission } from '@edugex/shared';
import { SessionManager } from '../auth/session.ts';
import type { AppEnv } from '../types.ts';

export const COOKIE_NAME = 'edugex_session';

/**
 * Extracts and sets session on the Hono context if available
 */
export const sessionMiddleware = (): MiddlewareHandler<AppEnv> => {
  return async (c, next) => {
    const kv = c.env.KV_SESSIONS;
    const sessionManager = new SessionManager(kv);

    // Read session cookie or Bearer header
    let sessionId = getCookie(c, COOKIE_NAME);
    if (!sessionId) {
      const authHeader = c.req.header('Authorization');
      if (authHeader?.startsWith('Bearer ')) {
        sessionId = authHeader.substring(7);
      }
    }

    if (sessionId) {
      const session = await sessionManager.getSession(sessionId);
      if (session) {
        c.set('session', session);
        c.set('schoolId', session.schoolId);
        c.set('userId', session.userId);
        c.set('role', session.role);
      }
    }

    await next();
  };
};

/**
 * Ensures user is authenticated
 */
export const requireAuth = (): MiddlewareHandler<AppEnv> => {
  return async (c, next) => {
    const session = c.get('session');

    if (!session) {
      return c.json(
        {
          type: 'https://edugex.com/errors/unauthorized',
          title: 'Unauthorized',
          status: 401,
          detail: 'Valid authentication session is required to access this resource.',
        },
        401
      );
    }

    // Check forced password change requirement
    const path = c.req.path;
    const isExempt =
      path.endsWith('/api/auth/first-login-password') ||
      path.endsWith('/api/auth/me') ||
      path.endsWith('/api/auth/logout');

    if (session.mustChangePassword && !isExempt) {
      return c.json(
        {
          type: 'https://edugex.com/errors/password-change-required',
          title: 'Password Change Required',
          status: 403,
          code: 'PASSWORD_CHANGE_REQUIRED',
          detail: 'You must change your temporary password before proceeding.',
        },
        403
      );
    }

    await next();
  };
};

/**
 * Enforces centralized RBAC permissions for a given resource and action
 */
export const requirePermission = (resource: Resource, action: Action): MiddlewareHandler<AppEnv> => {
  return async (c, next) => {
    const session = c.get('session');

    if (!session) {
      return c.json(
        {
          type: 'https://edugex.com/errors/unauthorized',
          title: 'Unauthorized',
          status: 401,
          detail: 'Authentication required',
        },
        401
      );
    }

    const role = session.role;
    const allowed = hasPermission(role, resource, action);

    if (!allowed) {
      return c.json(
        {
          type: 'https://edugex.com/errors/forbidden',
          title: 'Forbidden',
          status: 403,
          detail: `Your role (${role}) does not have permission to ${action} ${resource}.`,
        },
        403
      );
    }

    await next();
  };
};

/**
 * Super Admin only guard (for impersonation and platform level operations)
 */
export const requireSuperAdmin = (): MiddlewareHandler<AppEnv> => {
  return async (c, next) => {
    const session = c.get('session');
    if (!session || session.role !== 'super_admin') {
      return c.json(
        {
          type: 'https://edugex.com/errors/forbidden',
          title: 'Forbidden',
          status: 403,
          detail: 'Only Super Admin can perform this action',
        },
        403
      );
    }
    await next();
  };
};