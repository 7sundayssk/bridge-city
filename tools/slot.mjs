// DigiMini: one test browser at a time on the whole Mac (8 GB studio rule), shared queue with every other worktree
import {mkdirSync} from 'fs';import {shotlock} from './shotlock.mjs';mkdirSync('.slots',{recursive:true});
export async function slot(name){await shotlock(30,name)}
