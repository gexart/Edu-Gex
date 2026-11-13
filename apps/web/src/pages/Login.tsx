import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input, Field } from '@edugex/ui';
import { Shield, School, CheckCircle2, ArrowRight } from 'lucide-react';
import { api, ApiError } from '../lib/api';

export function Login() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [email, setEmail] = useState('principal@heritage.edu.in');
  const [password, setPassword] = useState('Password@123');
  const [totpCode, setTotpCode] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const demoAccounts = [
    { role: 'Principal', email: 'principal@heritage.edu.in', label: 'Administration' },
    { role: 'Office Staff', email: 'office@heritage.edu.in', label: 'Admissions' },
    { role: 'Teacher', email: 'teacher@heritage.edu.in', label: 'Class Teacher' },
    { role: 'Parent', email: 'parent@heritage.edu.in', label: 'Parent Portal' },
    { role: 'Student', email: 'student@heritage.edu.in', label: 'Class 10-A' },
    { role: 'Super Admin', email: 'superadmin@edugex.com', label: 'Platform Owner' },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const res = await api.post<{
        twoFactorRequired?: boolean;
        user?: { id: string; role: string; mustChangePassword: boolean };
      }>('/api/auth/login', {
        email,
        password,
        code: totpCode || undefined,
      });

      if (res.twoFactorRequired) {
        setNeedsTotp(true);
        setLoading(false);
        return;
      }

      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });

      if (res.user?.mustChangePassword) {
        navigate({ to: '/first-login-password' });
      } else {
        navigate({ to: '/' });
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Invalid email or password.');
      } else {
        setErrorMessage('Authentication service temporarily unavailable. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--paper)]">
      {/* Left Institutional Identity Panel */}
      <div className="w-full md:w-5/12 bg-[var(--ink)] text-[#F7F4EE] p-8 md:p-14 flex flex-col justify-between border-r border-[#243049] relative">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 border border-[var(--brass)]/50 rounded-[var(--radius-sm)] flex items-center justify-center bg-[var(--brass)]/10 text-[var(--brass)]">
              <School className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <span className="font-serif text-lg tracking-wider font-semibold block text-[#FFFFFF]">
                THE HERITAGE ACADEMY
              </span>
              <span className="text-[10px] font-mono tracking-widest text-[var(--brass)] uppercase">
                CBSE Affiliation No: 2130042
              </span>
            </div>
          </div>

          <div className="max-w-md my-10">
            <h1 className="font-serif text-3xl md:text-4xl leading-tight font-medium text-[#FFFFFF] mb-4">
              Institutional Governance & Academic Records System
            </h1>
            <p className="text-sm text-[#A0AABF] leading-relaxed font-sans">
              Centralized platform for admissions ledger, student master directories, teacher assignments, transfer certificates, and immutable audit journals.
            </p>
          </div>
        </div>

        {/* Quick Demo Credentials */}
        <div className="relative z-10 mt-8 pt-6 border-t border-[#243049]">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--brass)] block mb-3 font-semibold">
            Select Demo Persona (Click to Fill):
          </span>
          <div className="grid grid-cols-2 gap-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.role}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('Password@123');
                  setNeedsTotp(false);
                }}
                className={`text-left p-2 rounded-[var(--radius-sm)] border text-xs transition-colors ${
                  email === acc.email
                    ? 'border-[var(--brass)] bg-[var(--brass)]/15 text-white'
                    : 'border-[#243049] bg-[#162137] text-[#C9D4EA] hover:border-[#3D4C6C]'
                }`}
              >
                <div className="font-medium flex items-center justify-between">
                  <span>{acc.role}</span>
                  {email === acc.email && <CheckCircle2 className="w-3 h-3 text-[var(--brass)]" />}
                </div>
                <div className="text-[10px] text-[#8695B3] font-mono mt-0.5">{acc.label}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Login Ledger Form */}
      <div className="w-full md:w-7/12 flex items-center justify-center p-6 md:p-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <span className="text-xs font-mono uppercase tracking-widest text-[var(--brass)] font-semibold">
              Authorized Portal Access
            </span>
            <h2 className="font-serif text-2xl font-medium text-[var(--ink)] mt-1">
              Sign in to EduGex
            </h2>
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Enter your institutional credentials to securely access your workspace.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-6 p-3.5 border border-[var(--oxblood)]/40 bg-[var(--oxblood-soft)] rounded-[var(--radius-sm)] text-xs text-[var(--oxblood)] font-medium">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field id="login-email" label="Institutional Email" required>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@heritage.edu.in"
                required
                autoComplete="email"
              />
            </Field>

            <Field id="login-password" label="Password" required>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </Field>

            {needsTotp && (
              <Field id="login-totp" label="Two-Factor Authentication Code (6 digits)" required>
                <Input
                  id="login-totp"
                  type="text"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  required
                  autoFocus
                  className="font-mono tracking-widest text-base"
                />
              </Field>
            )}

            <div className="pt-2">
              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {needsTotp ? 'Verify Code & Sign In' : 'Sign In'}
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-[var(--hairline)] flex items-center justify-between text-xs text-[var(--muted-ink)]">
            <div className="flex items-center gap-1.5 font-mono">
              <Shield className="w-3.5 h-3.5 text-[var(--brass)]" />
              <span>TLS 1.3 | WebCrypto PBKDF2</span>
            </div>
            <a href="/forgot-password" className="hover:text-[var(--ink)] hover:underline">
              Forgot password?
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
