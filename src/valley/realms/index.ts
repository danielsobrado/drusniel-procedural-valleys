import type { ValleyDefinition } from '../sketch';
import { ELENORIA } from './elenoria';
import { FROSTGARD } from './frostgard';
import { GRUKMAR } from './grukmar';
import { LUMESHIRE } from './lumeshire';
import { UMBRAKOR } from './umbrakor';
import { WYRMREACH } from './wyrmreach';

export const REALM_VALLEYS: readonly ValleyDefinition[] = [...ELENORIA, ...FROSTGARD, ...WYRMREACH, ...GRUKMAR, ...LUMESHIRE, ...UMBRAKOR];
