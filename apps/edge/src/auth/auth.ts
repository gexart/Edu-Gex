import { authDrizzle, schema, type DbHandle } from '@edugex/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { captcha } from 'better-auth/plugins/captcha';
import { phoneNumber } from 'better-auth/plugins/phone-number';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { username } from 'better-auth/plugins/username';

export interface AuthConfig {
  db: DbHandle;
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
  /** Turnstile secret; when absent (local dev/tests) captcha is not enforced. */
  turnstileSecret?: string;
  /** Deliver OTP codes (SMS/WhatsApp through the messaging adapters). */
  sendOtp: (phone: string, code: string, purpose: 'login' | 'reset') => Promise<void>;
  sendPasswordReset: (email: string, url: string) => Promise<void>;
  /** Short sessions for privileged staff are enforced in the session middleware. */
  sessionDays?: number;
}

/** Indian mobile numbers in E.164 (+91 followed by 10 digits starting 6-9). */
export const isIndianMobile = (p: string) => /^\+91[6-9]\d{9}$/.test(p);

export function createAuth(cfg: AuthConfig) {
  return betterAuth({
    appName: 'EduGex',
    baseURL: cfg.baseURL,
    basePath: '/auth',
    secret: cfg.secret,
    trustedOrigins: cfg.trustedOrigins,
    database: drizzleAdapter(authDrizzle(cfg.db), {
      provider: 'pg',
      schema: {
        user: schema.authUser,
        session: schema.authSession,
        account: schema.authAccount,
        verification: schema.authVerification,
        twoFactor: schema.authTwoFactor,
      },
    }),
    emailAndPassword: {
      enabled: true,
      // Accounts are provisioned by schools (invites/imports), never by public sign-up.
      disableSignUp: true,
      minPasswordLength: 10,
      sendResetPassword: async ({ user, url }) => cfg.sendPasswordReset(user.email, url),
    },
    session: {
      expiresIn: 60 * 60 * 24 * (cfg.sessionDays ?? 30),
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 },
      additionalFields: {
        activeSchoolId: { type: 'string', required: false, input: false },
        impersonatedBy: { type: 'string', required: false, input: false },
      },
    },
    user: {
      additionalFields: {
        isPlatformAdmin: { type: 'boolean', required: false, input: false, defaultValue: false },
        locale: { type: 'string', required: false, defaultValue: 'en' },
      },
    },
    rateLimit: { enabled: false }, // we rate-limit with the RateLimiter DO + WAF rules
    advanced: {
      cookiePrefix: 'edugex',
      useSecureCookies: cfg.baseURL.startsWith('https://'),
      defaultCookieAttributes: { sameSite: 'lax', httpOnly: true },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    plugins: [
      username(),
      phoneNumber({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 5,
        phoneNumberValidator: isIndianMobile,
        sendOTP: ({ phoneNumber: phone, code }) => cfg.sendOtp(phone, code, 'login'),
        sendPasswordResetOTP: ({ phoneNumber: phone, code }) => cfg.sendOtp(phone, code, 'reset'),
      }),
      twoFactor({ issuer: 'EduGex' }),
      ...(cfg.turnstileSecret
        ? [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: cfg.turnstileSecret,
              endpoints: [
                '/sign-in/email',
                '/sign-in/username',
                '/phone-number/send-otp',
                '/request-password-reset',
                '/phone-number/request-password-reset',
              ],
            }),
          ]
        : []),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
