import {
  Avatar,
  Button,
  ByGexart,
  CommandPalette,
  DropdownMenu,
  EduGexLockup,
  cn,
  type CommandItem,
} from '@edugex/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  Languages,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../lib/auth';
import { LOCALES, setLocale } from '../lib/i18n';
import { moduleEnabled, useMe, usePerm } from '../lib/session';
import { applySchoolAccent, getTheme, setTheme } from '../lib/theme';
import { MODULES } from '../modules';
import type { NavItem } from '../modules/registry';

/** Typed as string: module routes are registered at runtime from the registry. */
const ACCOUNT: string = '/account';

const GROUP_ORDER: NavItem['group'][] = [
  'Overview',
  'People',
  'Academics',
  'Exams',
  'Finance',
  'Communication',
  'Operations',
  'Insights',
  'Administration',
  'Platform',
];

export function useNav(): NavItem[] {
  const { data: me } = useMe();
  const can = usePerm();
  return useMemo(
    () =>
      MODULES.flatMap((m) => m.nav).filter(
        (n) =>
          (!n.perm || can(n.perm, n.scope)) &&
          (!n.module || moduleEnabled(me, n.module)) &&
          (n.group !== 'Platform' || me?.isPlatformAdmin),
      ),
    [me, can],
  );
}

export function AppShell() {
  const { data: me } = useMe();
  const nav = useNav();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setThemeState] = useState(getTheme());
  useEffect(() => applySchoolAccent(me?.tenant?.branding?.accent), [me?.tenant?.branding?.accent]);
  useEffect(() => setMobileOpen(false), [path]);

  const groups = GROUP_ORDER.map((g) => ({ g, items: nav.filter((n) => n.group === g) })).filter(
    (x) => x.items.length,
  );
  const commands: CommandItem[] = nav.map((n) => ({
    id: n.to,
    label: n.label,
    group: n.group,
    keywords: n.keywords,
    icon: n.icon,
    run: () => void navigate({ to: n.to }),
  }));

  const signOut = async () => {
    await authClient.signOut();
    qc.clear();
    void navigate({ to: '/login' });
  };

  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col gap-1 overflow-y-auto px-3 pb-6">
      {groups.map(({ g, items }) => (
        <div key={g} className="mt-4">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
            {g}
          </p>
          {items.map((n) => {
            const active = path === n.to || (n.to !== '/' && path.startsWith(`${n.to}/`));
            return (
              <Link
                key={n.to}
                to={n.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 transition hover:bg-white/8 hover:text-white',
                  active &&
                    'bg-white/10 font-medium text-white shadow-[inset_3px_0_0_var(--brand-orange)]',
                )}
              >
                <span className="text-white/60 [&>svg]:h-4 [&>svg]:w-4">{n.icon}</span>
                {n.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-navy-deep lg:flex dark:bg-[#080e1a]">
        <div className="px-6 pb-2 pt-6">
          <EduGexLockup inverted size="sm" />
        </div>
        {sidebar}
      </aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div className="absolute inset-0 bg-navy-deep/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy-deep">
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
              <EduGexLockup inverted size="sm" />
              <button
                className="rounded p-1 text-white/70"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6">
          <button
            className="rounded-md p-2 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">
              {me?.tenant?.name ?? 'EduGex'}
            </p>
            {me?.member && (
              <p className="truncate text-xs text-muted">
                {me.member.roles.map((r) => r.replace(/_/g, ' ')).join(', ')}
              </p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              icon={<Search className="h-4 w-4" />}
              onClick={() =>
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
              }
            >
              {t('nav.search')}{' '}
              <kbd className="ml-2 rounded border border-border px-1 text-[10px] text-muted">
                Ctrl K
              </kbd>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle dark mode"
              onClick={() => {
                const next = theme === 'dark' ? 'light' : 'dark';
                setTheme(next);
                setThemeState(next);
              }}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <DropdownMenu
              trigger={
                <Button variant="ghost" size="icon" aria-label={t('common.language')}>
                  <Languages className="h-4 w-4" />
                </Button>
              }
              items={LOCALES.map((l) => ({ label: l.label, onSelect: () => setLocale(l.code) }))}
            />
            <DropdownMenu
              trigger={
                <button className="ml-1 rounded-full" aria-label="Account menu">
                  <Avatar name={me?.member?.displayName ?? 'User'} />
                </button>
              }
              items={[
                {
                  label: t('nav.account'),
                  icon: <UserRound className="h-4 w-4" />,
                  onSelect: () => void navigate({ to: ACCOUNT }),
                },
                {
                  label: 'Security & 2FA',
                  icon: <ShieldCheck className="h-4 w-4" />,
                  onSelect: () => void navigate({ to: ACCOUNT }),
                },
                'separator',
                {
                  label: t('auth.signOut'),
                  icon: <LogOut className="h-4 w-4" />,
                  danger: true,
                  onSelect: () => void signOut(),
                },
              ]}
            />
          </div>
        </header>
        {me?.impersonatedBy && (
          <div
            role="status"
            className="bg-warning px-4 py-1.5 text-center text-sm font-medium text-white"
          >
            You are viewing this school as another user (impersonation is logged).
          </div>
        )}
        {me?.member?.requiresMfa && !me.member.mfaEnabled && (
          <div
            role="status"
            className="border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-sm"
          >
            Your role requires two-step verification.{' '}
            <Link to={ACCOUNT} className="font-medium underline">
              Set it up now
            </Link>
            .
          </div>
        )}
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="flex items-center justify-between border-t border-border px-6 py-3 text-xs text-muted">
          <span>© {new Date().getFullYear()} EduGex</span>
          <ByGexart />
        </footer>
      </div>
      <CommandPalette items={commands} />
    </div>
  );
}
