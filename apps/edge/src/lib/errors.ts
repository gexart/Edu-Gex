import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class ApiError extends HTTPException {
  constructor(
    status: ContentfulStatusCode,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(status, { message });
  }
}

export const notFound = (what = 'Resource') => new ApiError(404, 'not_found', `${what} not found`);
export const forbidden = (msg = 'You do not have permission to do this') =>
  new ApiError(403, 'forbidden', msg);
export const unauthorized = () => new ApiError(401, 'unauthorized', 'Sign in required');
export const badRequest = (msg: string, details?: unknown) =>
  new ApiError(400, 'bad_request', msg, details);
export const conflict = (msg: string) => new ApiError(409, 'conflict', msg);
export const tooMany = (retryAfter: number) =>
  new ApiError(429, 'rate_limited', `Too many requests; retry in ${retryAfter}s`, { retryAfter });
