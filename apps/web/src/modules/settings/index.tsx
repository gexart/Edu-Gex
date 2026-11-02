import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  NativeSelect,
  PageHeader,
  Switch,
  toast,
} from '@edugex/ui';
import {
  Building2,
  CalendarDays,
  Hash,
  Layers,
  Library,
  Palette,
  Settings2,
  Shapes,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ResourcePage } from '../../components/ResourcePage';
import { api, errorMessage, useApiMutation, useGet } from '../../lib/api';
import { defineModule } from '../registry';

type Row = { id: string } & Record<string, unknown>;
const s = (k: string) => (r: Row) => String(r[k] ?? '—');
const yearRemote = {
  endpoint: '/api/settings/academic-years',
  label: (r: Record<string, unknown>) => String(r.name),
};
const branchRemote = {
  endpoint: '/api/settings/branches',
  label: (r: Record<string, unknown>) => String(r.name),
};
const classRemote = {
  endpoint: '/api/settings/classes',
  label: (r: Record<string, unknown>) => String(r.name),
};

const MODULE_LABELS: Record<string, string> = {
  admissions: 'Admissions CRM',
  academics: 'Academics',
  attendance: 'Attendance',
  exams: 'Exams & results',
  fees: 'Fees & finance',
  payroll: 'Payroll',
  communication: 'Notices & messaging',
  chat: 'Parent–teacher chat',
  transport: 'Transport',
  hostel: 'Hostel',
  library: 'Library',
  inventory: 'Inventory & store',
  health: 'Health & wellbeing',
  frontoffice: 'Front office & gate',
  events: 'Events & activities',
  alumni: 'Alumni',
  reports: 'Reports & analytics',
};

type School = {
  name: string;
  shortName: string | null;
  board: string;
  locale: string;
  branding: { accent?: string };
  modules: Record<string, boolean>;
};

function SchoolProfile() {
  const school = useGet<School>(['school'], '/api/settings/school');
  const [form, setForm] = useState<School | null>(null);
  useEffect(() => {
    if (school.data) setForm(school.data);
  }, [school.data]);
  const save = useApiMutation(
    (b: Partial<School>) => api.patch('/api/settings/school', b),
    [['school'], ['me']],
  );
  if (!form) return null;
  const submit = (b: Partial<School>) =>
    save.mutate(b, {
      onSuccess: () => toast.success('Saved'),
      onError: (e) => toast.error(errorMessage(e)),
    });
  return (
    <div className="grid gap-6">
      <PageHeader title="School profile" description="Name, board, branding and enabled modules" />
      <Card>
        <CardHeader title="Profile" />
        <form
          className="grid gap-4 p-5 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit({
              name: form.name,
              shortName: form.shortName,
              board: form.board,
              locale: form.locale,
              branding: form.branding,
            });
          }}
        >
          <Field id="sname" label="School name" required>
            <Input
              id="sname"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field id="sshort" label="Short name">
            <Input
              id="sshort"
              value={form.shortName ?? ''}
              onChange={(e) => setForm({ ...form, shortName: e.target.value || null })}
            />
          </Field>
          <Field id="sboard" label="Board">
            <NativeSelect
              id="sboard"
              value={form.board}
              onChange={(e) => setForm({ ...form, board: e.target.value })}
            >
              {['CBSE', 'WBBSE', 'ICSE', 'STATE', 'IB', 'OTHER'].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="saccent" label="Accent colour" hint="Used in your school header and on PDFs">
            <div className="flex items-center gap-2">
              <input
                id="saccent"
                type="color"
                className="h-10 w-14 rounded border border-border"
                value={form.branding.accent ?? '#F47B20'}
                onChange={(e) =>
                  setForm({ ...form, branding: { ...form.branding, accent: e.target.value } })
                }
              />
              <Badge tone="neutral">{form.branding.accent ?? 'default'}</Badge>
            </div>
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" loading={save.isPending}>
              Save profile
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader
          title="Modules"
          description="Switch off what your school doesn't use. Disabled modules disappear from menus."
        />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(MODULE_LABELS).map(([k, label]) => (
            <Switch
              key={k}
              id={`m-${k}`}
              label={label}
              checked={form.modules[k] !== false}
              onCheckedChange={(v) => {
                setForm({ ...form, modules: { ...form.modules, [k]: v } });
                submit({ modules: { [k]: v } });
              }}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

const P = {
  create: 'settings.update',
  update: 'settings.update',
  delete: 'settings.update',
} as const;

export const settingsModule = defineModule({
  key: 'settings',
  nav: [
    {
      to: '/settings/school',
      label: 'School profile',
      group: 'Administration',
      icon: <Palette />,
      perm: 'settings.view',
      scope: 'school',
      keywords: ['branding', 'modules', 'board'],
    },
    {
      to: '/settings/branches',
      label: 'Branches',
      group: 'Administration',
      icon: <Building2 />,
      perm: 'settings.view',
      scope: 'school',
    },
    {
      to: '/settings/academic-years',
      label: 'Academic years & terms',
      group: 'Administration',
      icon: <CalendarDays />,
      perm: 'settings.view',
      scope: 'school',
    },
    {
      to: '/settings/classes',
      label: 'Classes & sections',
      group: 'Academics',
      icon: <Layers />,
      perm: 'academics.view',
      scope: 'school',
    },
    {
      to: '/settings/subjects',
      label: 'Subjects',
      group: 'Academics',
      icon: <Library />,
      perm: 'academics.view',
      scope: 'school',
    },
    {
      to: '/settings/grading',
      label: 'Grading schemes',
      group: 'Exams',
      icon: <Trophy />,
      perm: 'academics.view',
      scope: 'school',
    },
    {
      to: '/settings/holidays',
      label: 'Holidays & calendar',
      group: 'Administration',
      icon: <CalendarDays />,
      perm: 'events.view',
      scope: 'school',
    },
    {
      to: '/settings/houses',
      label: 'Houses',
      group: 'Administration',
      icon: <Shapes />,
      perm: 'settings.view',
      scope: 'school',
    },
    {
      to: '/settings/number-series',
      label: 'Number series',
      group: 'Administration',
      icon: <Hash />,
      perm: 'settings.view',
      scope: 'school',
      keywords: ['receipt', 'prefix'],
    },
  ],
  pages: [
    { path: '/settings/school', component: SchoolProfile, perm: 'settings.view' },
    {
      path: '/settings/branches',
      component: () => (
        <ResourcePage<Row>
          title="Branches"
          endpoint="/api/settings/branches"
          perms={P}
          columns={[
            { key: 'code', header: 'Code', cell: s('code'), width: 120 },
            { key: 'name', header: 'Name', cell: s('name') },
            {
              key: 'isMain',
              header: 'Main',
              cell: (r) => (r.isMain ? <Badge tone="brand">Main</Badge> : ''),
              width: 100,
            },
          ]}
          fields={[
            { name: 'code', label: 'Code', required: true, createOnly: true },
            { name: 'name', label: 'Name', required: true },
            { name: 'isMain', label: 'Main campus', type: 'switch' },
          ]}
        />
      ),
    },
    {
      path: '/settings/academic-years',
      component: () => (
        <div className="grid gap-10">
          <ResourcePage<Row>
            title="Academic years"
            endpoint="/api/settings/academic-years"
            perms={P}
            searchable={false}
            columns={[
              { key: 'name', header: 'Year', cell: s('name') },
              { key: 'startsOn', header: 'Starts', cell: s('startsOn') },
              { key: 'endsOn', header: 'Ends', cell: s('endsOn') },
              {
                key: 'isCurrent',
                header: 'Current',
                cell: (r) => (r.isCurrent ? <Badge tone="success">Current</Badge> : ''),
                width: 110,
              },
              { key: 'status', header: 'Status', cell: s('status'), width: 110 },
            ]}
            fields={[
              { name: 'name', label: 'Name (e.g. 2026-27)', required: true },
              { name: 'startsOn', label: 'Starts on', type: 'date', required: true },
              { name: 'endsOn', label: 'Ends on', type: 'date', required: true },
              { name: 'isCurrent', label: 'Current year', type: 'switch' },
              {
                name: 'status',
                label: 'Status',
                type: 'select',
                options: ['planned', 'open', 'closed'].map((v) => ({ value: v, label: v })),
                default: 'open',
              },
            ]}
          />
          <ResourcePage<Row>
            title="Terms"
            endpoint="/api/settings/terms"
            perms={P}
            searchable={false}
            filters={[{ name: 'academicYearId', label: 'Year', remote: yearRemote }]}
            columns={[
              { key: 'name', header: 'Term', cell: s('name') },
              { key: 'startsOn', header: 'Starts', cell: s('startsOn') },
              { key: 'endsOn', header: 'Ends', cell: s('endsOn') },
            ]}
            fields={[
              {
                name: 'academicYearId',
                label: 'Academic year',
                type: 'remote',
                remote: yearRemote,
                required: true,
                createOnly: true,
              },
              { name: 'name', label: 'Name', required: true },
              { name: 'startsOn', label: 'Starts on', type: 'date', required: true },
              { name: 'endsOn', label: 'Ends on', type: 'date', required: true },
              { name: 'sort', label: 'Order', type: 'number', default: 0 },
            ]}
          />
        </div>
      ),
    },
    {
      path: '/settings/classes',
      component: () => (
        <div className="grid gap-10">
          <ResourcePage<Row>
            title="Classes"
            endpoint="/api/settings/classes"
            perms={P}
            filters={[{ name: 'branchId', label: 'Branch', remote: branchRemote }]}
            columns={[
              { key: 'name', header: 'Class', cell: s('name') },
              {
                key: 'gradeLevel',
                header: 'Grade',
                cell: s('gradeLevel'),
                width: 100,
                align: 'right',
              },
              { key: 'stream', header: 'Stream', cell: s('stream') },
            ]}
            fields={[
              {
                name: 'branchId',
                label: 'Branch',
                type: 'remote',
                remote: branchRemote,
                required: true,
                createOnly: true,
              },
              { name: 'name', label: 'Name', required: true },
              {
                name: 'gradeLevel',
                label: 'Grade level (Nursery = -2, LKG = -1, UKG = 0)',
                type: 'number',
                required: true,
              },
              { name: 'stream', label: 'Stream (XI–XII)' },
              { name: 'sort', label: 'Order', type: 'number', default: 0 },
            ]}
          />
          <ResourcePage<Row>
            title="Sections"
            endpoint="/api/settings/sections"
            perms={P}
            filters={[
              { name: 'classId', label: 'Class', remote: classRemote },
              { name: 'academicYearId', label: 'Year', remote: yearRemote },
            ]}
            columns={[
              { key: 'name', header: 'Section', cell: s('name') },
              {
                key: 'capacity',
                header: 'Capacity',
                cell: s('capacity'),
                align: 'right',
                width: 110,
              },
              { key: 'room', header: 'Room', cell: s('room') },
              {
                key: 'periodsPerDay',
                header: 'Periods/day',
                cell: s('periodsPerDay'),
                align: 'right',
                width: 130,
              },
            ]}
            fields={[
              {
                name: 'branchId',
                label: 'Branch',
                type: 'remote',
                remote: branchRemote,
                required: true,
                createOnly: true,
              },
              {
                name: 'classId',
                label: 'Class',
                type: 'remote',
                remote: classRemote,
                required: true,
                createOnly: true,
              },
              {
                name: 'academicYearId',
                label: 'Academic year',
                type: 'remote',
                remote: yearRemote,
                required: true,
                createOnly: true,
              },
              { name: 'name', label: 'Name', required: true },
              { name: 'capacity', label: 'Capacity', type: 'number', default: 40 },
              { name: 'room', label: 'Room' },
              { name: 'periodsPerDay', label: 'Periods per day', type: 'number', default: 8 },
            ]}
          />
        </div>
      ),
    },
    {
      path: '/settings/subjects',
      component: () => (
        <ResourcePage<Row>
          title="Subjects"
          endpoint="/api/settings/subjects"
          perms={P}
          columns={[
            { key: 'code', header: 'Code', cell: s('code'), width: 120 },
            { key: 'name', header: 'Name', cell: s('name') },
            { key: 'kind', header: 'Kind', cell: s('kind') },
            {
              key: 'isElective',
              header: 'Elective',
              cell: (r) => (r.isElective ? 'Yes' : ''),
              width: 100,
            },
          ]}
          fields={[
            { name: 'code', label: 'Code', required: true, createOnly: true },
            { name: 'name', label: 'Name', required: true },
            {
              name: 'kind',
              label: 'Kind',
              type: 'select',
              options: [
                { value: 'scholastic', label: 'Scholastic' },
                { value: 'co_scholastic', label: 'Co-scholastic' },
                { value: 'activity', label: 'Activity' },
              ],
              default: 'scholastic',
            },
            { name: 'isElective', label: 'Elective', type: 'switch' },
          ]}
        />
      ),
    },
    {
      path: '/settings/grading',
      component: () => (
        <ResourcePage<Row>
          title="Grading schemes"
          endpoint="/api/settings/grading-schemes"
          perms={P}
          description="Board presets for CBSE, WBBSE and ICSE are created with the school"
          columns={[
            { key: 'name', header: 'Name', cell: s('name') },
            { key: 'board', header: 'Board', cell: s('board'), width: 120 },
            {
              key: 'bands',
              header: 'Grades',
              cell: (r) => (r.bands as { grade: string }[]).map((b) => b.grade).join(' · '),
            },
          ]}
        />
      ),
    },
    {
      path: '/settings/holidays',
      component: () => (
        <ResourcePage<Row>
          title="Holidays"
          endpoint="/api/settings/holidays"
          perms={P}
          filters={[
            {
              name: 'kind',
              label: 'Kind',
              options: ['holiday', 'event', 'exam', 'vacation'].map((v) => ({
                value: v,
                label: v,
              })),
            },
          ]}
          columns={[
            { key: 'onDate', header: 'Date', cell: s('onDate'), width: 140 },
            { key: 'name', header: 'Name', cell: s('name') },
            { key: 'kind', header: 'Kind', cell: s('kind'), width: 120 },
          ]}
          fields={[
            { name: 'onDate', label: 'Date', type: 'date', required: true },
            { name: 'name', label: 'Name', required: true },
            {
              name: 'kind',
              label: 'Kind',
              type: 'select',
              options: ['holiday', 'event', 'exam', 'vacation'].map((v) => ({
                value: v,
                label: v,
              })),
              default: 'holiday',
            },
          ]}
        />
      ),
    },
    {
      path: '/settings/houses',
      component: () => (
        <ResourcePage<Row>
          title="Houses"
          endpoint="/api/settings/houses"
          perms={P}
          columns={[
            { key: 'name', header: 'House', cell: s('name') },
            { key: 'color', header: 'Colour', cell: s('color') },
          ]}
          fields={[
            { name: 'name', label: 'Name', required: true },
            { name: 'color', label: 'Colour' },
          ]}
        />
      ),
    },
    {
      path: '/settings/number-series',
      component: function NumberSeries() {
        const q = useGet<{ items: Row[] }>(['number-series'], '/api/settings/number-series');
        return (
          <div>
            <PageHeader
              title="Number series"
              description="Receipt, admission and TC numbers are gapless and allocated inside each transaction"
            />
            <Card>
              <CardHeader title="Series" />
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-xs uppercase text-muted">
                  <tr>
                    <th className="px-4 py-2">Series</th>
                    <th className="px-4 py-2">Financial year</th>
                    <th className="px-4 py-2">Prefix</th>
                    <th className="px-4 py-2 text-right">Next</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data?.items.map((r) => (
                    <tr
                      key={`${r.series}${r.fiscalYear}${r.counterPrefix}`}
                      className="border-t border-border"
                    >
                      <td className="px-4 py-2">{String(r.series)}</td>
                      <td className="px-4 py-2">{String(r.fiscalYear)}</td>
                      <td className="px-4 py-2 font-mono">
                        {String(r.prefix)}
                        {String(r.counterPrefix)}
                      </td>
                      <td className="tabular px-4 py-2 text-right">{String(r.nextValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        );
      },
    },
  ],
});

export const settingsIcon = <Settings2 />;
