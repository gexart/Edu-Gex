import { Button, EmptyState, Spinner } from '@edugex/ui';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
} from '@tanstack/react-router';
import { Lock } from 'lucide-react';
import type { ComponentType } from 'react';
import { moduleEnabled, useMe, usePerm } from './lib/session';
import { MODULES } from './modules';
import type { PageDef } from './modules/registry';
import { LoginPage } from './pages/Login';
import { AppShell } from './shell/AppShell';

function RequireAuth() {
  const { data: me, isLoading } = useMe();
  if (isLoading)
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  if (!me) return <Navigate to="/login" />;
  if (!me.member && !me.isPlatformAdmin) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          icon={<Lock className="h-5 w-5" />}
          title="No school selected"
          description="Your account is not a member of this school. Open your school's EduGex address, or ask the school office for access."
          action={
            <Button variant="outline" onClick={() => location.assign('/login')}>
              Back to sign in
            </Button>
          }
        />
      </div>
    );
  }
  return <AppShell />;
}

/** Page-level permission and module gate (the API enforces the same rules). */
function Guarded({ page }: { page: PageDef }) {
  const can = usePerm();
  const { data: me } = useMe();
  if (page.module && !moduleEnabled(me, page.module))
    return (
      <EmptyState
        title="Module turned off"
        description="Your school has switched this module off."
      />
    );
  if (page.perm && !can(page.perm, page.scope))
    return (
      <EmptyState
        icon={<Lock className="h-5 w-5" />}
        title="No access"
        description="Your role doesn't include this page. Ask your school admin if you need it."
      />
    );
  const C: ComponentType = page.component;
  return <C />;
}

const root = createRootRoute({ component: () => <Outlet /> });
const login = createRoute({ getParentRoute: () => root, path: '/login', component: LoginPage });
const authed = createRoute({ getParentRoute: () => root, id: 'authed', component: RequireAuth });
const pages = MODULES.flatMap((m) => m.pages).map((p) =>
  createRoute({
    getParentRoute: () => authed,
    path: p.path,
    component: () => <Guarded page={p} />,
  }),
);

export const router = createRouter({
  routeTree: root.addChildren([login, authed.addChildren(pages)]),
  defaultPreload: 'intent',
  defaultNotFoundComponent: () => (
    <EmptyState title="Page not found" description="The page you're looking for doesn't exist." />
  ),
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
