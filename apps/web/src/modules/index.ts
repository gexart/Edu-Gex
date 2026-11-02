import { adminModule } from './admin';
import { coreModule } from './core';
import type { ModuleDef } from './registry';
import { settingsModule } from './settings';
import { attendanceModule } from './attendance';
import { learningModule } from './learning';
import { examsModule } from './exams';
import { feesModule } from './fees';
import { admissionsModule } from './admissions';
import { transportModule } from './transport';
import { libraryModule } from './library';
import { commsModule } from './comms';
import { peopleModule } from './people';

/** All feature modules, in sidebar order within each group. Add new modules here. */
export const MODULES: ModuleDef[] = [
  coreModule,
  attendanceModule,
  learningModule,
  examsModule,
  feesModule,
  admissionsModule,
  transportModule,
  libraryModule,
  commsModule,
  peopleModule,
  settingsModule,
  adminModule,
];
