import { DurableObject } from 'cloudflare:workers';

/**
 * Sliding-window rate limiter. One object per key prefix shard (e.g. "auth:ip:1.2.3.4"),
 * so a hot key never funnels through a single global object.
 */
export class RateLimiter extends DurableObject {
  private hits: number[] = [];

  async hit(limit: number, windowSec: number): Promise<{ ok: boolean; retryAfter: number }> {
    const now = Date.now();
    const windowMs = windowSec * 1000;
    this.hits = this.hits.filter((t) => now - t < windowMs);
    if (this.hits.length >= limit) {
      const retryAfter = Math.ceil((this.hits[0]! + windowMs - now) / 1000);
      return { ok: false, retryAfter: Math.max(1, retryAfter) };
    }
    this.hits.push(now);
    // In-memory is fine: an evicted object only forgets recent hits (fails open briefly);
    // WAF rate-limiting rules remain as the hard outer limit.
    return { ok: true, retryAfter: 0 };
  }
}

/**
 * Per-tenant token bucket for bulk work and outbound messaging, so one school's
 * 60k-recipient broadcast cannot starve another school's jobs (noisy-neighbour control).
 */
export class TenantBudget extends DurableObject {
  async take(
    bucket: string,
    cost: number,
    ratePerSec: number,
    burst: number,
  ): Promise<{ ok: boolean; waitSec: number }> {
    const key = `b:${bucket}`;
    const now = Date.now() / 1000;
    const s = (await this.ctx.storage.get<{ tokens: number; at: number }>(key)) ?? {
      tokens: burst,
      at: now,
    };
    const tokens = Math.min(burst, s.tokens + (now - s.at) * ratePerSec);
    if (tokens < cost) {
      await this.ctx.storage.put(key, { tokens, at: now });
      return { ok: false, waitSec: Math.ceil((cost - tokens) / ratePerSec) };
    }
    await this.ctx.storage.put(key, { tokens: tokens - cost, at: now });
    return { ok: true, waitSec: 0 };
  }
}
