import type { DomainConfig } from '@edugex/config';
import type { PermissionSet, RoleKey } from '@edugex/core';
import type { DbHandle } from '@edugex/db';
import type { Auth } from './auth/auth';
import type { QueueName, QueuePort } from './lib/queues';

/** Minimal KV surface we use (lets tests pass an in-memory map). */
export interface KVPort {
  get(key: string, type: 'json'): Promise<unknown>;
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface FilePort {
  put(
    key: string,
    body: ArrayBuffer | ReadableStream | string,
    meta?: { contentType?: string },
  ): Promise<void>;
  get(key: string): Promise<{ body: ReadableStream; contentType?: string; size: number } | null>;
  delete(key: string): Promise<void>;
}

export interface RateLimitPort {
  /** Sliding-window limit. Returns ok=false with seconds to wait when exceeded. */
  hit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; retryAfter: number }>;
}

export interface Deps {
  db: DbHandle;
  /** Read replica with Hyperdrive caching ON: only for cachedReference() call sites. */
  dbCached: DbHandle;
  kv: KVPort;
  files: FilePort;
  queues: QueuePort;
  limiter: RateLimitPort;
  auth: Auth;
  domain: DomainConfig;
  environment: string;
  /** Enforce TOTP for MFA-required roles (true in staging/production). */
  enforceMfa: boolean;
  secrets: {
    turnstile?: string;
    filesSigning: string;
    fieldEncryption: string;
    razorpayWebhook?: string;
    razorpayKeyId?: string;
    razorpayKeySecret?: string;
  };
  now: () => Date;
  devSchoolSlug?: string;
  /** Values safe to send to browsers. */
  publicConfig: { turnstileSiteKey?: string };
  /** Background work that must finish after the response (ctx.waitUntil). */
  defer: (p: Promise<unknown>) => void;
  enqueue: (q: QueueName, body: unknown) => Promise<void>;
  /** Release per-request resources (DB clients) after the response. */
  cleanup?: () => Promise<void>;
}

export interface Tenant {
  schoolId: string;
  slug: string;
  name: string;
  timezone: string;
  status: string;
  modules: Record<string, boolean>;
  branding: { logoKey?: string; accent?: string };
}

export interface Member {
  schoolId: string;
  userId: string;
  membershipId: string;
  displayName: string;
  roles: RoleKey[];
  customRoleKeys: string[];
  perms: PermissionSet;
  /** Sections this member teaches or class-teaches (section scope). */
  sectionIds: string[];
  /** Students linked to this guardian (children scope). */
  childStudentIds: string[];
  studentId: string | null;
  staffId: string | null;
  requiresMfa: boolean;
  mfaEnabled: boolean;
  impersonatedBy: string | null;
}

export type AppEnv = {
  Variables: {
    requestId: string;
    deps: Deps;
    tenant: Tenant | null;
    userId: string | null;
    sessionId: string | null;
    impersonatedBy: string | null;
    member: Member | null;
    isPlatformAdmin: boolean;
  };
};
