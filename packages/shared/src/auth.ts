import { z } from 'zod';
import type { SystemRole } from './rbac.ts';

export const indianPhoneRegex = /^(?:\+91|91)?[6-9]\d{9}$/;

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  code: z.string().optional(), // 2FA TOTP code if enabled
});

export type LoginInput = z.infer<typeof loginSchema>;

export const firstLoginPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  confirmPassword: z.string().min(1, 'Please confirm your new password'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export type FirstLoginPasswordChangeInput = z.infer<typeof firstLoginPasswordChangeSchema>;

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export type ResetPasswordRequestInput = z.infer<typeof resetPasswordRequestSchema>;

export const resetPasswordConfirmSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  confirmPassword: z.string().min(1, 'Please confirm your new password'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export type ResetPasswordConfirmInput = z.infer<typeof resetPasswordConfirmSchema>;

export const totpVerifySchema = z.object({
  code: z.string().length(6, 'TOTP code must be 6 digits').regex(/^\d{6}$/, 'Must be numeric'),
});

export type TotpVerifyInput = z.infer<typeof totpVerifySchema>;

export const impersonateSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
});

export type ImpersonateInput = z.infer<typeof impersonateSchema>;

export interface SessionData {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: SystemRole | string;
  schoolId: string;
  mustChangePassword?: boolean;
  impersonatedBy?: {
    userId: string;
    email: string;
    role: string;
  };
  createdAt: number;
  expiresAt: number;
}

export interface UserPublicProfile {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: SystemRole | string;
  schoolId: string;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  impersonatedBy?: {
    userId: string;
    email: string;
    role: string;
  } | null;
}

