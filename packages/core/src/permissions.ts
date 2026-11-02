/**
 * Permission catalogue: the single source for API guards, UI guards and the role editor.
 * A permission is `module.action`. A grant pairs a permission with a scope.
 */

export const MODULES = {
  settings: ['view', 'update'],
  users: ['view', 'create', 'update', 'delete', 'impersonate'],
  roles: ['view', 'manage'],
  audit: ['view', 'export'],
  admissions: ['view', 'create', 'update', 'delete', 'approve', 'export'],
  students: ['view', 'create', 'update', 'delete', 'export', 'import', 'promote', 'tc'],
  guardians: ['view', 'create', 'update'],
  staff: ['view', 'create', 'update', 'delete', 'export', 'import'],
  leave: ['view', 'request', 'approve'],
  payroll: ['view', 'run', 'approve', 'export'],
  academics: ['view', 'manage'],
  timetable: ['view', 'manage', 'publish'],
  lessonplans: ['view', 'create', 'review'],
  homework: ['view', 'create', 'grade', 'submit'],
  materials: ['view', 'create'],
  tests: ['view', 'create', 'attempt'],
  attendance: ['view', 'mark', 'edit', 'export'],
  staff_attendance: ['view', 'mark', 'import'],
  exams: ['view', 'manage', 'schedule', 'seating', 'admit_cards'],
  marks: ['view', 'enter', 'lock', 'unlock', 'moderate'],
  results: ['view', 'compute', 'publish', 'reevaluate'],
  report_cards: ['view', 'generate', 'templates', 'remarks'],
  fees: ['view', 'configure', 'collect', 'concession', 'refund', 'export', 'pay'],
  finance: ['view', 'ledger', 'expenses', 'reconcile', 'export'],
  notices: ['view', 'create', 'publish', 'emergency'],
  messaging: ['view', 'templates', 'budget'],
  chat: ['view', 'send', 'moderate'],
  ptm: ['view', 'schedule', 'book'],
  events: ['view', 'manage'],
  transport: ['view', 'manage', 'track'],
  hostel: ['view', 'manage', 'outpass_approve'],
  library: ['view', 'manage', 'circulate'],
  inventory: ['view', 'manage', 'issue', 'sell'],
  health: ['view', 'manage', 'counseling', 'break_glass'],
  frontoffice: ['view', 'visitors', 'gatepass', 'complaints'],
  gate: ['view', 'scan'],
  alumni: ['view', 'manage'],
  reports: ['view', 'build', 'schedule'],
  jobs: ['view', 'retry'],
  platform: ['tenants', 'plans', 'flags', 'announcements', 'support', 'health'],
} as const;

export type Module = keyof typeof MODULES;
export type Permission = { [M in Module]: `${M}.${(typeof MODULES)[M][number]}` }[Module];

/** Breadth of a grant, narrowest last. `platform` crosses tenants (Super Admin only). */
export const SCOPES = ['platform', 'school', 'branch', 'section', 'children', 'self'] as const;
export type Scope = (typeof SCOPES)[number];

export const ALL_PERMISSIONS: readonly Permission[] = Object.entries(MODULES).flatMap(
  ([m, actions]) => actions.map((a) => `${m}.${a}` as Permission),
);

const PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);
export const isPermission = (p: string): p is Permission => PERMISSION_SET.has(p);

export const scopeRank = (s: Scope) => SCOPES.indexOf(s);
/** True when scope `a` is at least as broad as `b`. */
export const scopeCovers = (a: Scope, b: Scope) => scopeRank(a) <= scopeRank(b);

export type Grant = { perm: Permission; scope: Scope };
/** Effective permissions for a user: the widest scope wins per permission. */
export type PermissionSet = Partial<Record<Permission, Scope>>;

export function mergeGrants(
  grants: Iterable<Grant>,
  denies: Iterable<Permission> = [],
): PermissionSet {
  const out: PermissionSet = {};
  for (const g of grants) {
    const cur = out[g.perm];
    if (!cur || scopeRank(g.scope) < scopeRank(cur)) out[g.perm] = g.scope;
  }
  for (const d of denies) delete out[d];
  return out;
}

export function can(set: PermissionSet, perm: Permission, atLeast: Scope = 'self'): boolean {
  const s = set[perm];
  return s !== undefined && scopeCovers(s, atLeast);
}

/** Helper to expand `module.*` style shorthand in role definitions. */
export function expand(spec: string, scope: Scope): Grant[] {
  const [mod, action] = spec.split('.') as [string, string];
  const actions = (MODULES as Record<string, readonly string[]>)[mod];
  if (!actions) throw new Error(`Unknown module ${mod}`);
  const list = action === '*' ? actions : [action];
  return list.map((a) => {
    const perm = `${mod}.${a}`;
    if (!isPermission(perm)) throw new Error(`Unknown permission ${perm}`);
    return { perm, scope };
  });
}
