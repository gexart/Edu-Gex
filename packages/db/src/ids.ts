import { uuidv7 } from 'uuidv7';

/** Time-ordered UUIDv7 for primary keys. */
export const newId = (): string => uuidv7();
