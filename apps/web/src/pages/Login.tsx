import { Button, ByGexart, EduGexLockup, Field, Input, Tabs, toast } from '@edugex/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { CalendarCheck, GraduationCap, Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { captchaHeaders, Turnstile } from '../components/Turnstile';
import { useGet } from '../lib/api';
import { authClient } from '../lib/auth';

const useSiteKey = () =>
  useGet<{ turnstileSiteKey: string | null }>(['public-config'], '/api/public/config').data
    ?.turnstileSiteKey;

/** Normalise "98300 12345" / "09830012345" to +919830012345. */
export const toE164India = (raw: string) => {
  const d = raw.replace(/\D/g, '').replace(/^0+/, '');
  return d.length === 10 ? `+91${d}` : d.startsWith('91') && d.length === 12 ? `+${d}` : raw.trim();
};

function StaffForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const siteKey = useSiteKey();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = id.includes('@')
      ? await authClient.signIn.email({
          email: id,
          password,
          fetchOptions: captchaHeaders(captcha),
        })
      : await authClient.signIn.username({
          username: id,
          password,
          fetchOptions: captchaHeaders(captcha),
        });
    setBusy(false);
    if (res.error) toast.error(res.error.message ?? 'Sign-in failed');
    else onDone();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="login-id" label={t('auth.email')} required>
        <Input
          id="login-id"
          autoComplete="username"
          value={id}
          onChange={(e) => setId(e.target.value)}
          required
        />
      </Field>
      <Field id="login-pw" label={t('auth.password')} required>
        <Input
          id="login-pw"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>
      <Turnstile siteKey={siteKey} onToken={setCaptcha} />
      <Button type="submit" size="lg" loading={busy} disabled={Boolean(siteKey) && !captcha}>
        {t('auth.signIn')}
      </Button>
      <a
        href="/forgot-password"
        className="text-center text-sm text-muted underline-offset-4 hover:underline"
      >
        {t('auth.forgot')}
      </a>
    </form>
  );
}

function OtpForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const siteKey = useSiteKey();
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await authClient.phoneNumber.sendOtp({
      phoneNumber: toE164India(phone),
      fetchOptions: captchaHeaders(captcha),
    });
    setBusy(false);
    if (res.error) toast.error(res.error.message ?? 'Could not send code');
    else setSent(true);
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await authClient.phoneNumber.verify({ phoneNumber: toE164India(phone), code });
    setBusy(false);
    if (res.error) toast.error(res.error.message ?? 'Invalid code');
    else onDone();
  };
  return sent ? (
    <form onSubmit={verify} className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t('auth.otpSent', { phone: toE164India(phone) })}</p>
      <Field id="otp" label={t('auth.otp')} required>
        <Input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={busy}>
        {t('auth.verify')}
      </Button>
      <button type="button" className="text-sm text-muted underline" onClick={() => setSent(false)}>
        Change number
      </button>
    </form>
  ) : (
    <form onSubmit={send} className="flex flex-col gap-4">
      <Field id="phone" label={t('auth.phone')} hint="We'll send a 6-digit code by SMS" required>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="98300 12345"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
      </Field>
      <Turnstile siteKey={siteKey} onToken={setCaptcha} />
      <Button type="submit" size="lg" loading={busy} disabled={Boolean(siteKey) && !captcha}>
        {t('auth.sendOtp')}
      </Button>
    </form>
  );
}

/** Branded split-screen login with role-aware redirect (the dashboard route picks the home). */
export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const done = async () => {
    await qc.invalidateQueries({ queryKey: ['me'] });
    void navigate({ to: '/' });
  };
  const features = [
    { icon: <CalendarCheck className="h-5 w-5" />, text: 'Attendance in seconds, even offline' },
    {
      icon: <GraduationCap className="h-5 w-5" />,
      text: 'Board-ready report cards for CBSE, WBBSE and ICSE',
    },
    { icon: <Wallet className="h-5 w-5" />, text: 'Online fees with instant receipts' },
  ];
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-navy-deep p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand/30 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-[#2563eb]/20 blur-3xl"
        />
        <EduGexLockup inverted size="lg" className="relative" />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="relative max-w-md"
        >
          <h1 className="font-display text-4xl font-semibold leading-tight">{t('app.tagline')}</h1>
          <ul className="mt-8 space-y-4">
            {features.map((f) => (
              <li key={f.text} className="flex items-center gap-3 text-white/80">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-brand">
                  {f.icon}
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </motion.div>
        <p className="relative text-xs text-white/50">Crafted in Kolkata by Gexart</p>
      </section>
      <section className="flex flex-col justify-center px-4 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <EduGexLockup className="mb-8 lg:hidden" />
          <h2 className="font-display text-2xl font-semibold">{t('auth.welcome')}</h2>
          <p className="mb-6 mt-1 text-sm text-muted">Sign in with your school account</p>
          <Tabs
            tabs={[
              { value: 'parent', label: t('auth.parent'), content: <OtpForm onDone={done} /> },
              { value: 'staff', label: t('auth.staff'), content: <StaffForm onDone={done} /> },
            ]}
          />
          <ByGexart className="mt-10 justify-center" />
        </div>
      </section>
    </div>
  );
}
