import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Drawer,
  Field,
  Input,
  NativeSelect,
  PageHeader,
  Progress,
  toast,
  type Column,
} from '@edugex/ui';
import { useQuery } from '@tanstack/react-query';
import { Activity, KeyRound, ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api, errorMessage, useApiMutation, useGet, useList } from '../../lib/api';
import { usePerm } from '../../lib/session';
import { defineModule } from '../registry';

type Audit = {
  id: string;
  at: string;
  action: string;
  entity: string;
  entityId: string | null;
  actorMembershipId: string | null;
  impersonatorUserId: string | null;
  ip: string | null;
  before: unknown;
  after: unknown;
};

function AuditViewer() {
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [open, setOpen] = useState<Audit | null>(null);
  const list = useList<Audit>('/api/audit', {
    entity: entity || undefined,
    action: action || undefined,
  });
  const cols: Column<Audit>[] = [
    { key: 'at', header: 'When', cell: (r) => new Date(r.at).toLocaleString(), width: 200 },
    {
      key: 'action',
      header: 'Action',
      cell: (r) => (
        <Badge tone={r.action.includes('delete') ? 'danger' : 'neutral'}>{r.action}</Badge>
      ),
      width: 140,
    },
    { key: 'entity', header: 'Entity', cell: (r) => r.entity, width: 160 },
    {
      key: 'entityId',
      header: 'Record',
      cell: (r) => <span className="font-mono text-xs">{r.entityId ?? '—'}</span>,
    },
    {
      key: 'actor',
      header: 'By',
      cell: (r) => (
        <span className="font-mono text-xs">
          {r.actorMembershipId?.slice(0, 8) ?? 'system'}
          {r.impersonatorUserId ? ' (impersonated)' : ''}
        </span>
      ),
      width: 180,
    },
    { key: 'ip', header: 'IP', cell: (r) => r.ip ?? '—', width: 140, hidden: true },
  ];
  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Every sensitive change, who made it and from where. Entries cannot be edited or deleted."
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <Input
          aria-label="Entity"
          placeholder="Entity (e.g. student)"
          className="max-w-xs"
          value={entity}
          onChange={(e) => setEntity(e.target.value.trim())}
        />
        <NativeSelect
          aria-label="Action"
          className="w-auto"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          <option value="">All actions</option>
          {[
            'create',
            'update',
            'soft_delete',
            'delete',
            'assign_roles',
            'set_overrides',
            'login',
            'publish',
            'refund',
            'retry',
          ].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </NativeSelect>
      </div>
      <DataTable
        rows={list.rows}
        columns={cols}
        rowKey={(r) => r.id}
        loading={list.isLoading || list.isFetchingNextPage}
        hasMore={list.hasNextPage}
        onEndReached={() => void list.fetchNextPage()}
        onRowClick={setOpen}
        storageKey="audit"
      />
      <Drawer
        open={Boolean(open)}
        onOpenChange={(o) => !o && setOpen(null)}
        title={`${open?.action ?? ''} ${open?.entity ?? ''}`}
      >
        {open && (
          <div className="grid gap-4 text-sm">
            <div>
              <p className="mb-1 font-medium">Before</p>
              <pre className="max-h-72 overflow-auto rounded-lg bg-surface-2 p-3 text-xs">
                {JSON.stringify(open.before, null, 2) ?? '—'}
              </pre>
            </div>
            <div>
              <p className="mb-1 font-medium">After</p>
              <pre className="max-h-72 overflow-auto rounded-lg bg-surface-2 p-3 text-xs">
                {JSON.stringify(open.after, null, 2) ?? '—'}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

type Job = {
  id: string;
  kind: string;
  status: string;
  total: number;
  done: number;
  failed: number;
  createdAt: string;
  finishedAt: string | null;
  failedChunks?: { idx: number; error: string | null; attempts: number; status: string }[];
};
const statusTone = (s: string) =>
  s === 'succeeded' ? 'success' : s === 'failed' ? 'danger' : s === 'partial' ? 'warning' : 'info';

/** Live job progress (polls every 2 s while running). Reused by import, report-card and fan-out screens. */
export function JobProgressCard({ jobId }: { jobId: string }) {
  const can = usePerm();
  const q = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => api.get<Job>(`/api/jobs/${jobId}`),
    refetchInterval: (query) =>
      query.state.data &&
      ['succeeded', 'failed', 'partial', 'cancelled'].includes(query.state.data.status)
        ? false
        : 2000,
  });
  const retry = useApiMutation(
    () => api.post<{ retried: number }>(`/api/jobs/${jobId}/retry`),
    [['job', jobId]],
  );
  const j = q.data;
  if (!j) return null;
  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="font-medium">{j.kind}</p>
        <Badge tone={statusTone(j.status)}>{j.status}</Badge>
      </div>
      <Progress value={j.done + j.failed} max={j.total} label={`${j.kind} progress`} />
      <p className="tabular mt-2 text-sm text-muted">
        {j.done.toLocaleString('en-IN')} of {j.total.toLocaleString('en-IN')} done
        {j.failed ? ` · ${j.failed} failed` : ''}
      </p>
      {j.failedChunks && j.failedChunks.length > 0 && (
        <div className="mt-3 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">
          <p className="font-medium text-danger">{j.failedChunks.length} chunk(s) failed</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-muted">
            {j.failedChunks.slice(0, 5).map((c) => (
              <li key={c.idx}>
                Chunk {c.idx + 1}: {c.error ?? 'unknown error'} (attempts {c.attempts})
              </li>
            ))}
          </ul>
          {can('jobs.retry', 'school') && (
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              loading={retry.isPending}
              onClick={() =>
                retry.mutate(undefined, {
                  onSuccess: (r) => toast.success(`Retrying ${r.retried} chunk(s)`),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Retry failed chunks
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

function Jobs() {
  const list = useList<Job>('/api/jobs');
  const [open, setOpen] = useState<string | null>(null);
  const cols: Column<Job>[] = [
    {
      key: 'createdAt',
      header: 'Started',
      cell: (r) => new Date(r.createdAt).toLocaleString(),
      width: 200,
    },
    { key: 'kind', header: 'Job', cell: (r) => r.kind },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
      width: 130,
    },
    {
      key: 'progress',
      header: 'Progress',
      cell: (r) => (
        <span className="tabular">
          {r.done + r.failed}/{r.total}
        </span>
      ),
      width: 140,
      align: 'right',
    },
  ];
  return (
    <div>
      <PageHeader
        title="Background jobs"
        description="Imports, report cards, notifications and other bulk work, with retry for failed chunks"
      />
      <DataTable
        rows={list.rows}
        columns={cols}
        rowKey={(r) => r.id}
        loading={list.isLoading}
        hasMore={list.hasNextPage}
        onEndReached={() => void list.fetchNextPage()}
        onRowClick={(r) => setOpen(r.id)}
      />
      <Drawer open={Boolean(open)} onOpenChange={(o) => !o && setOpen(null)} title="Job">
        {open && <JobProgressCard jobId={open} />}
      </Drawer>
    </div>
  );
}

type Role = {
  id: string;
  key: string;
  name: string;
  isSystem: boolean;
  grants: { perm: string; scope: string }[];
  requiresMfa: boolean;
};
type Catalogue = { modules: Record<string, string[]>; scopes: string[] };

function RoleEditor({
  role,
  catalogue,
  onClose,
}: {
  role: Role;
  catalogue: Catalogue;
  onClose: () => void;
}) {
  const [grants, setGrants] = useState<Record<string, string>>(() =>
    Object.fromEntries(role.grants.map((g) => [g.perm, g.scope])),
  );
  const save = useApiMutation(
    () =>
      api.patch(`/api/rbac/roles/${role.id}`, {
        grants: Object.entries(grants).map(([perm, scope]) => ({ perm, scope })),
      }),
    [['/api/rbac/roles']],
  );
  return (
    <Drawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={role.name}
      footer={
        !role.isSystem && (
          <Button
            loading={save.isPending}
            onClick={() =>
              save.mutate(undefined, {
                onSuccess: () => {
                  toast.success('Role saved');
                  onClose();
                },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            Save role
          </Button>
        )
      }
    >
      {role.isSystem && (
        <p className="mb-4 rounded-lg bg-surface-2 p-3 text-sm text-muted">
          System roles are read-only. Create a custom role cloned from this one to change it.
        </p>
      )}
      <div className="grid gap-4">
        {Object.entries(catalogue.modules).map(([mod, actions]) => (
          <div key={mod}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
              {mod.replace(/_/g, ' ')}
            </p>
            <div className="grid gap-1">
              {actions.map((a) => {
                const perm = `${mod}.${a}`;
                return (
                  <div key={perm} className="flex items-center justify-between gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={role.isSystem}
                        checked={perm in grants}
                        onChange={(e) =>
                          setGrants((g) => {
                            const n = { ...g };
                            if (e.target.checked) n[perm] = 'school';
                            else delete n[perm];
                            return n;
                          })
                        }
                      />
                      {a.replace(/_/g, ' ')}
                    </label>
                    {perm in grants && (
                      <NativeSelect
                        aria-label={`${perm} scope`}
                        disabled={role.isSystem}
                        className="h-8 w-32 text-xs"
                        value={grants[perm]}
                        onChange={(e) => setGrants((g) => ({ ...g, [perm]: e.target.value }))}
                      >
                        {catalogue.scopes.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </NativeSelect>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Drawer>
  );
}

function Roles() {
  const roles = useGet<{ items: Role[] }>(['/api/rbac/roles'], '/api/rbac/roles');
  const catalogue = useGet<Catalogue>(['catalogue'], '/api/rbac/catalogue');
  const [open, setOpen] = useState<Role | null>(null);
  const [newRole, setNewRole] = useState({ key: '', name: '', cloneFrom: 'teacher' });
  const create = useApiMutation(
    () => api.post<Role>('/api/rbac/roles', newRole),
    [['/api/rbac/roles']],
  );
  const can = usePerm();
  const sorted = useMemo(
    () =>
      [...(roles.data?.items ?? [])].sort(
        (a, b) => Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name),
      ),
    [roles.data],
  );
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Roles & permissions"
        description="Built-in roles for every stakeholder, plus custom roles for your school"
      />
      {can('roles.manage', 'school') && (
        <Card>
          <CardHeader
            title="New custom role"
            description="Start from an existing role, then adjust its permissions"
          />
          <form
            className="grid gap-3 p-5 sm:grid-cols-4 sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate(undefined, {
                onSuccess: (r) => {
                  toast.success('Role created');
                  setOpen(r);
                },
                onError: (er) => toast.error(errorMessage(er)),
              });
            }}
          >
            <Field id="rk" label="Key" hint="lowercase, e.g. senior_teacher" required>
              <Input
                id="rk"
                value={newRole.key}
                onChange={(e) => setNewRole({ ...newRole, key: e.target.value })}
              />
            </Field>
            <Field id="rn" label="Name" required>
              <Input
                id="rn"
                value={newRole.name}
                onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
              />
            </Field>
            <Field id="rc" label="Clone from">
              <NativeSelect
                id="rc"
                value={newRole.cloneFrom}
                onChange={(e) => setNewRole({ ...newRole, cloneFrom: e.target.value })}
              >
                {sorted.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Button type="submit" loading={create.isPending}>
              Create role
            </Button>
          </form>
        </Card>
      )}
      <Card>
        <ul className="divide-y divide-border">
          {sorted.map((r) => (
            <li key={r.id}>
              <button
                className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left hover:bg-surface-2"
                onClick={() => setOpen(r)}
              >
                <span>
                  <span className="font-medium">{r.name}</span>
                  <span className="ml-2 font-mono text-xs text-muted">{r.key}</span>
                </span>
                <span className="flex gap-2">
                  {r.requiresMfa && <Badge tone="warning">2FA</Badge>}
                  <Badge tone={r.isSystem ? 'neutral' : 'brand'}>
                    {r.isSystem ? 'System' : 'Custom'}
                  </Badge>
                  <Badge>{r.grants.length} permissions</Badge>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {open && catalogue.data && (
        <RoleEditor role={open} catalogue={catalogue.data} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

export const adminModule = defineModule({
  key: 'admin',
  nav: [
    {
      to: '/admin/roles',
      label: 'Roles & permissions',
      group: 'Administration',
      icon: <KeyRound />,
      perm: 'roles.view',
      scope: 'school',
      keywords: ['rbac', 'access'],
    },
    {
      to: '/admin/audit',
      label: 'Audit log',
      group: 'Administration',
      icon: <ScrollText />,
      perm: 'audit.view',
      scope: 'school',
    },
    {
      to: '/admin/jobs',
      label: 'Background jobs',
      group: 'Administration',
      icon: <Activity />,
      perm: 'jobs.view',
      scope: 'school',
      keywords: ['queue', 'import', 'progress'],
    },
  ],
  pages: [
    { path: '/admin/roles', component: Roles, perm: 'roles.view' },
    { path: '/admin/audit', component: AuditViewer, perm: 'audit.view' },
    { path: '/admin/jobs', component: Jobs, perm: 'jobs.view' },
  ],
});
