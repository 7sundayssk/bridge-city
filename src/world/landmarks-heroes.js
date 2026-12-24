import { edges, rect, shade } from './landmarks-geometry.js';
import { stone, pale, slate, bronze, ink, glass, letters, slab, panel, band, windows, curtain, roof, plant, archWindow } from './landmarks-facades.js';

import { midtownGroup, towerGroup } from '../g2/landmarks/midtown.js';

export { bess } from './landmarks-bess.js';
import { riverGroup } from '../g2/landmarks/riverlanding.js';

export function remai(b,site){b.group=riverGroup('remai',site)}

// Midtown Plaza, its tower and TCU Place are modelled in src/g2/landmarks/midtown.js
export function midtown(b){b.group=midtownGroup}
export function midtownTower(b){b.group=towerGroup}
