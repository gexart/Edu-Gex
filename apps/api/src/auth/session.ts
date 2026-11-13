import type { SessionData } from '@edugex/shared';
import { generateRandomHex } from './crypto.ts';

const SESSION_PREFIX = 'sess:';
const RATELIMIT_PREFIX = 'ratelimit:';
const DEFAULT_TTL_SECONDS = 86400; // 24 hours

export interface SessionContext {
  session: SessionData | null;
}

export class SessionManager {
  constructor(private kv: KVNamespace) {}

  /**
   * Create new session and persist to KV
   */
  async createSession(data: Omit<SessionData, 'sessionId' | 'createdAt' | 'expiresAt'>): Promise<SessionData> {
    const sessionId = generateRandomHex(32);
    const now = Date.now();
    const expiresAt = now + DEFAULT_TTL_SECONDS * 1000;

    const session: SessionData = {
      ...data,
      sessionId,
      createdAt: now,
      expiresAt,
    };

    await this.kv.put(`${SESSION_PREFIX}${sessionId}`, JSON.stringify(session), {
      expirationTtl: DEFAULT_TTL_SECONDS,
    });

    return session;
  }

  /**
   * Fetch active session from KV
   */
  async getSession(sessionId: string): Promise<SessionData | null> {
    if (!sessionId) return null;
    const raw = await this.kv.get(`${SESSION_PREFIX}${sessionId}`);
    if (!raw) return null;

    try {
      const session = JSON.parse(raw) as SessionData;
      if (Date.now() > session.expiresAt) {
        await this.destroySession(sessionId);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  /**
   * Update active session data (e.g., after password change or impersonation)
   */
  async updateSession(session: SessionData): Promise<void> {
    const remainingSeconds = Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000));
    await this.kv.put(`${SESSION_PREFIX}${session.sessionId}`, JSON.stringify(session), {
      expirationTtl: remainingSeconds,
    });
  }

  /**
   * Destroy session
   */
  async destroySession(sessionId: string): Promise<void> {
    if (!sessionId) return;
    await this.kv.delete(`${SESSION_PREFIX}${sessionId}`);
  }

  /**
   * Check and record login rate limiting
   * Returns true if allowed, false if limit exceeded
   */
  async checkRateLimit(identifier: string, maxAttempts = 5, _windowSeconds = 900): Promise<{ allowed: boolean; remaining: number }> {
    const key = `${RATELIMIT_PREFIX}${identifier}`;
    const rawCount = await this.kv.get(key);
    const current = rawCount ? parseInt(rawCount, 10) : 0;

    if (current >= maxAttempts) {
      return { allowed: false, remaining: 0 };
    }

    return { allowed: true, remaining: maxAttempts - current };
  }

  /**
   * Increment failure count on rate limit key
   */
  async recordLoginFailure(identifier: string, windowSeconds = 900): Promise<void> {
    const key = `${RATELIMIT_PREFIX}${identifier}`;
    const rawCount = await this.kv.get(key);
    const current = rawCount ? parseInt(rawCount, 10) : 0;
    await this.kv.put(key, String(current + 1), { expirationTtl: windowSeconds });
  }

  /**
   * Reset rate limit on successful authentication
   */
  async resetRateLimit(identifier: string): Promise<void> {
    const key = `${RATELIMIT_PREFIX}${identifier}`;
    await this.kv.delete(key);
  }
}

