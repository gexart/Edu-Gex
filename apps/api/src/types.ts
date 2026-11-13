import type { SessionData } from '@edugex/shared';

export type AppEnv = {
  Bindings: {
    DB: D1Database;
    KV_SESSIONS: KVNamespace;
    R2_STORAGE?: R2Bucket;
    ASSETS?: Fetcher;
    ENVIRONMENT?: string;
    CSRF_SECRET?: string;
    SESSION_TTL_SECONDS?: number;
  };
  Variables: {
    session: SessionData;
    schoolId: string;
    userId: string;
    role: string;
  };
};

