import { adminModule } from './admin';
import { coreModule } from './core';
import type { ModuleDef } from './registry';
import { settingsModule } from './settings';

/** All feature modules, in sidebar order within each group. Add new modules here. */
export const MODULES: ModuleDef[] = [coreModule, settingsModule, adminModule];
