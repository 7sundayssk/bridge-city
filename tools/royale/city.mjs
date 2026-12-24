// The real city without a browser: import {world,arena} from './city.mjs'
import { readFileSync } from 'fs'; import { gunzipSync } from 'zlib'
import { decodeFile } from '../../src/core/data.js'; import { World } from '../../src/world/world.js'; import { Arena } from '../../src/royale/arena.js'
export const world = new World(decodeFile(gunzipSync(readFileSync(new URL('../../data/city.bin.gz', import.meta.url)))))
export const arena = new Arena(world)
