import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, toast } from '@edugex/ui';
import { Link } from '@tanstack/react-router';
import { LayoutDashboard, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { useState, type ReactNode } from 'react';
import { api, useApiMutation, useGet } from '../../lib/api';
import { authClient } from '../../lib/auth';
import { useMe } from '../../lib/session';
import { useNav } from '../../shell/AppShell';
import { defineModule } from '../registry';

/** Role dashboards register widgets here; the home page shows those matching the member's roles. */
export type DashboardWidget = {
  id: string;
  roles: string[] | '*';
  order: number;
  render: () => ReactNode;
};
const widgets: DashboardWidget[] = [];
export const registerWidget = (w: DashboardWidget) => widgets.push(w);

function Home() {
  const { data: me } = useMe();
  const nav = useNav();
  const roles = me?.member?.roles ?? [];
  const mine = widgets
    .filter((w) => w.roles === '*' || w.roles.some((r) => (roles as string[]).includes(r)))
    .sort((a, b) => a.order - b.order);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <div>
      <PageHeader
        title={`${greet}, ${me?.member?.displayName?.split(' ')[0] ?? ''}`}
        description={me?.tenant?.name}
      />
      {mine.length > 0 && (
        <div className="mb-6 grid gap-4">
          {mine.map((w) => (
            <div key={w.id}>{w.render()}</div>
          ))}
        </div>
      )}
      <Card>
        <CardHeader title="Quick links" description="Everything your role can open" />
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {nav
            .filter((n) => n.to !== '/')
            .slice(0, 16)
            .map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="flex items-center gap-3 rounded-lg border border-border px-3 py-3 text-sm transition hover:border-brand hover:bg-brand-soft/40"
              >
                <span className="text-brand [&>svg]:h-4 [&>svg]:w-4">{n.icon}</span>
                {n.label}
              </Link>
            ))}
        </div>
      </Card>
    </div>
  );
}

function TwoFactorSetup() {
  const { data: me, refetch } = useMe();
  const [password, setPassword] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const [backup, setBackup] = useState<string[]>([]);
  const [code, setCode] = useState('');
  if (me?.member?.mfaEnabled) return <Badge tone="success">Two-step verification is on</Badge>;
  return (
    <div className="flex flex-col gap-4">
      {!qr ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await authClient.twoFactor.enable({ password });
            if (r.error || !r.data || r.data.method !== 'totp')
              return void toast.error(r.error?.message ?? 'Could not start setup');
            setQr(await QRCode.toDataURL(r.data.totpURI));
            setBackup(r.data.backupCodes);
          }}
        >
          <Field id="tf-pw" label="Confirm your password" required>
            <Input
              id="tf-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Button type="submit" className="self-start">
            Start setup
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await authClient.twoFactor.verifyTotp({ code });
            if (r.error) return void toast.error(r.error.message ?? 'Invalid code');
            toast.success('Two-step verification enabled');
            void refetch();
          }}
        >
          <img
            src={qr}
            alt="Scan this QR code with your authenticator app"
            className="h-48 w-48 rounded-lg border border-border bg-white p-2"
          />
          <p className="text-sm text-muted">Save these backup codes somewhere safe:</p>
          <code className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-3 text-xs">
            {backup.map((b) => (
              <span key={b}>{b}</span>
            ))}
          </code>
          <Field id="tf-code" label="6-digit code from the app" required>
            <Input
              id="tf-code"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </Field>
          <Button type="submit" className="self-start">
            Verify and turn on
          </Button>
        </form>
      )}
    </div>
  );
}

type SessionRow = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  updatedAt: string;
  current: boolean;
};

function Account() {
  const { data: me } = useMe();
  const sessions = useGet<{ items: SessionRow[] }>(['sessions'], '/api/me/sessions');
  const revoke = useApiMutation((id: string) => api.del(`/api/me/sessions/${id}`), [['sessions']]);
  return (
    <div className="grid gap-6">
      <PageHeader title="My account" description={me?.member?.displayName} />
      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Two-step verification
            </span>
          }
          description={me?.member?.requiresMfa ? 'Required for your role' : 'Recommended'}
        />
        <div className="p-5">
          <TwoFactorSetup />
        </div>
      </Card>
      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4" /> Signed-in devices
            </span>
          }
        />
        <ul className="divide-y divide-border">
          {sessions.data?.items.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate">{s.userAgent ?? 'Unknown device'}</p>
                <p className="text-xs text-muted">
                  {s.ipAddress ?? '—'} · last active {new Date(s.updatedAt).toLocaleString()}
                </p>
              </div>
              {s.current ? (
                <Badge tone="brand">This device</Badge>
              ) : (
                <Button variant="outline" size="sm" onClick={() => revoke.mutate(s.id)}>
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export const coreModule = defineModule({
  key: 'core',
  nav: [
    {
      to: '/',
      label: 'Dashboard',
      group: 'Overview',
      icon: <LayoutDashboard />,
      keywords: ['home'],
    },
  ],
  pages: [
    { path: '/', component: Home },
    { path: '/account', component: Account },
  ],
});
