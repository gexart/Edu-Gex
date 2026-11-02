import type { Permission, Scope } from '@edugex/core';
import type { ComponentType, ReactNode } from 'react';

export interface NavItem {
  /** URL path, e.g. /settings/classes */
  to: string;
  label: string;
  /** Sidebar group (also the command-palette group). */
  group:
    | 'Overview'
    | 'People'
    | 'Academics'
    | 'Exams'
    | 'Finance'
    | 'Communication'
    | 'Operations'
    | 'Insights'
    | 'Administration'
    | 'Platform';
  icon?: ReactNode;
  perm?: Permission;
  scope?: Scope;
  /** School module toggle key; hidden when the school disabled the module. */
  module?: string;
  keywords?: string[];
}

export interface PageDef {
  path: string;
  component: ComponentType;
  perm?: Permission;
  scope?: Scope;
  module?: string;
}

export interface ModuleDef {
  key: string;
  nav: NavItem[];
  pages: PageDef[];
}

/**
 * Feature modules register here. Each module lives in src/modules/<name>/index.tsx and
 * exports a ModuleDef; add it to the list in src/modules/index.ts.
 */
export const defineModule = (m: ModuleDef) => m;
