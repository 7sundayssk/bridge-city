import { midtownGroup, towerGroup } from '../g2/landmarks/midtown.js';

export { bess } from './landmarks-bess.js';
import { riverGroup } from '../g2/landmarks/riverlanding.js';

export function remai(b,site){b.group=riverGroup('remai',site)}

// Midtown Plaza, its tower and TCU Place are modelled in src/g2/landmarks/midtown.js
export function midtown(b){b.group=midtownGroup}
export function midtownTower(b){b.group=towerGroup}
