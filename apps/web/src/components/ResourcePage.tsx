import type { Permission } from '@edugex/core';
import {
  Button,
  DataTable,
  Drawer,
  Field,
  Input,
  NativeSelect,
  PageHeader,
  Switch,
  Textarea,
  toast,
  type Column,
} from '@edugex/ui';
import { Download, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { api, ApiError, errorMessage, qs, useApiMutation, useList, type Params } from '../lib/api';
import { usePerm } from '../lib/session';

export type FieldDef = {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'tel' | 'textarea' | 'select' | 'switch' | 'remote';
  required?: boolean;
  hint?: string;
  options?: { value: string; label: string }[];
  /** For type 'remote': list endpoint and how to label options. */
  remote?: { endpoint: string; label: (r: Record<string, unknown>) => string; params?: Params };
  /** Only shown when creating. */
  createOnly?: boolean;
  /** Convert the form string to the API value. */
  parse?: (v: unknown) => unknown;
  default?: unknown;
};

export type FilterDef = {
  name: string;
  label: string;
  options?: { value: string; label: string }[];
  remote?: FieldDef['remote'];
};

export interface ResourcePageProps<T extends { id: string }> {
  title: string;
  description?: string;
  endpoint: string;
  columns: Column<T>[];
  fields?: FieldDef[];
  filters?: FilterDef[];
  perms: { create?: Permission; update?: Permission; delete?: Permission };
  searchable?: boolean;
  /** Extra fixed query params (e.g. academicYearId). */
  params?: Params;
  actions?: ReactNode;
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  storageKey?: string;
}

function RemoteOptions({ endpoint, label, params }: NonNullable<FieldDef['remote']>) {
  const { rows } = useList<Record<string, unknown>>(endpoint, params);
  return (
    <>
      {rows.map((r) => (
        <option key={String(r.id)} value={String(r.id)}>
          {label(r)}
        </option>
      ))}
    </>
  );
}

function FormFieldControl({
  f,
  control,
  error,
}: {
  f: FieldDef;
  control: ReturnType<typeof useForm>['control'];
  error?: string;
}) {
  const id = `f-${f.name}`;
  return (
    <Field id={id} label={f.label} hint={f.hint} error={error} required={f.required}>
      <Controller
        name={f.name}
        control={control}
        rules={{ required: f.required ? `${f.label} is required` : false }}
        render={({ field }) => {
          const common = {
            id,
            'aria-invalid': Boolean(error) || undefined,
            'aria-describedby': error ? `${id}-error` : undefined,
          };
          switch (f.type) {
            case 'textarea':
              return (
                <Textarea
                  {...common}
                  value={(field.value as string) ?? ''}
                  onChange={field.onChange}
                />
              );
            case 'switch':
              return (
                <Switch
                  id={id}
                  checked={Boolean(field.value)}
                  onCheckedChange={field.onChange}
                  label={f.label}
                />
              );
            case 'select':
              return (
                <NativeSelect
                  {...common}
                  value={(field.value as string) ?? ''}
                  onChange={field.onChange}
                >
                  <option value="">Select…</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              );
            case 'remote':
              return (
                <NativeSelect
                  {...common}
                  value={(field.value as string) ?? ''}
                  onChange={field.onChange}
                >
                  <option value="">Select…</option>
                  {f.remote && <RemoteOptions {...f.remote} />}
                </NativeSelect>
              );
            default:
              return (
                <Input
                  {...common}
                  type={f.type ?? 'text'}
                  value={(field.value as string | number) ?? ''}
                  onChange={field.onChange}
                />
              );
          }
        }}
      />
    </Field>
  );
}

export function ResourceForm({
  fields,
  initial,
  onSubmit,
  submitting,
  isCreate,
  formId,
}: {
  fields: FieldDef[];
  initial: Record<string, unknown>;
  onSubmit: (v: Record<string, unknown>) => void;
  submitting?: boolean;
  isCreate: boolean;
  formId: string;
}) {
  const { control, handleSubmit, reset, formState } = useForm({ defaultValues: initial });
  useEffect(() => reset(initial), [initial, reset]);
  const submit = handleSubmit((values) => {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.createOnly && !isCreate) continue;
      let v = values[f.name];
      if (v === '' && !f.required)
        v = f.type === 'select' || f.type === 'remote' ? null : undefined;
      if (f.type === 'number' && v !== undefined && v !== null && v !== '') v = Number(v);
      if (f.parse) v = f.parse(v);
      if (v !== undefined) out[f.name] = v;
    }
    onSubmit(out);
  });
  return (
    <form id={formId} onSubmit={submit} className="flex flex-col gap-4" aria-busy={submitting}>
      {fields
        .filter((f) => isCreate || !f.createOnly)
        .map((f) => (
          <FormFieldControl
            key={f.name}
            f={f}
            control={control as never}
            error={formState.errors[f.name]?.message as string | undefined}
          />
        ))}
    </form>
  );
}

/** List + search + filters + create/edit drawer + delete + CSV export for one API resource. */
export function ResourcePage<T extends { id: string }>(p: ResourcePageProps<T>) {
  const can = usePerm();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  const params = useMemo(
    () => ({ ...p.params, ...filters, q: debounced || undefined }),
    [p.params, filters, debounced],
  );
  const list = useList<T>(p.endpoint, params);

  const save = useApiMutation(
    async (v: { id?: string; body: Record<string, unknown> }) =>
      v.id ? api.patch(`${p.endpoint}/${v.id}`, v.body) : api.post(`${p.endpoint}`, v.body),
    [[p.endpoint]],
  );
  const remove = useApiMutation((id: string) => api.del(`${p.endpoint}/${id}`), [[p.endpoint]]);

  const initial = useMemo(() => {
    if (!editing || editing === 'new')
      return Object.fromEntries(
        (p.fields ?? []).map((f) => [f.name, f.default ?? (f.type === 'switch' ? false : '')]),
      );
    return Object.fromEntries(
      (p.fields ?? []).map((f) => [f.name, (editing as Record<string, unknown>)[f.name] ?? '']),
    );
  }, [editing, p.fields]);

  const columns = useMemo<Column<T>[]>(() => {
    if (!p.perms.delete || !can(p.perms.delete)) return p.columns;
    return [
      ...p.columns,
      {
        key: '_actions',
        header: '',
        width: 90,
        align: 'right',
        cell: (row) => (
          <span className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {p.rowActions?.(row)}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm('Delete this record?'))
                  remove.mutate(row.id, {
                    onSuccess: () => toast.success('Deleted'),
                    onError: (e) => toast.error(errorMessage(e)),
                  });
              }}
            >
              Delete
            </Button>
          </span>
        ),
      },
    ];
  }, [p, can, remove]);

  const canCreate = p.fields && p.perms.create && can(p.perms.create);
  const canEdit = p.fields && p.perms.update && can(p.perms.update);
  const exportHref = `${p.endpoint}/export.csv${qs(params)}`;

  return (
    <div>
      <PageHeader
        title={p.title}
        description={p.description}
        actions={
          <>
            {p.actions}
            <a
              href={exportHref}
              download
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-input)] border border-border bg-surface px-4 text-sm hover:bg-surface-2"
            >
              <Download className="h-4 w-4" /> Export
            </a>
            {canCreate && (
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>
                Add
              </Button>
            )}
          </>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {p.searchable !== false && (
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              aria-label="Search"
              placeholder="Search…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
        )}
        {p.filters?.map((f) => (
          <NativeSelect
            key={f.name}
            aria-label={f.label}
            className="w-auto min-w-40"
            value={filters[f.name] ?? ''}
            onChange={(e) => setFilters((s) => ({ ...s, [f.name]: e.target.value }))}
          >
            <option value="">{f.label}: all</option>
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
            {f.remote && <RemoteOptions {...f.remote} />}
          </NativeSelect>
        ))}
      </div>
      <DataTable
        rows={list.rows}
        columns={columns}
        rowKey={(r) => r.id}
        loading={list.isLoading || list.isFetchingNextPage}
        hasMore={list.hasNextPage}
        onEndReached={() => void list.fetchNextPage()}
        onRowClick={p.onRowClick ?? (canEdit ? (r) => setEditing(r) : undefined)}
        storageKey={p.storageKey ?? p.endpoint}
      />
      {p.fields && (
        <Drawer
          open={editing !== null}
          onOpenChange={(o) => !o && setEditing(null)}
          title={
            editing === 'new'
              ? `Add ${p.title.replace(/s$/, '').toLowerCase()}`
              : `Edit ${p.title.replace(/s$/, '').toLowerCase()}`
          }
          footer={
            <>
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" form="resource-form" loading={save.isPending}>
                Save
              </Button>
            </>
          }
        >
          <ResourceForm
            formId="resource-form"
            fields={p.fields}
            initial={initial}
            isCreate={editing === 'new'}
            submitting={save.isPending}
            onSubmit={(body) =>
              save.mutate(
                { id: editing !== 'new' ? (editing as T | null)?.id : undefined, body },
                {
                  onSuccess: () => {
                    toast.success('Saved');
                    setEditing(null);
                  },
                  onError: (e) =>
                    toast.error(
                      e instanceof ApiError && e.details
                        ? `${e.message}: check the highlighted fields`
                        : errorMessage(e),
                    ),
                },
              )
            }
          />
        </Drawer>
      )}
    </div>
  );
}
