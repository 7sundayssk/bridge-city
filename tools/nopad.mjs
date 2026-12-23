// node --import ./tools/nopad.mjs tools/<test>.mjs : tests ignore a real game controller plugged into this Mac
import {chromium} from 'playwright-core';
const run=chromium.launch.bind(chromium),script='navigator.getGamepads=()=>[]';
chromium.launch=async o=>{const b=await run(o),nc=b.newContext.bind(b);b.newContext=async q=>{const c=await nc(q);await c.addInitScript(script);return c};b.newPage=async q=>(await b.newContext(q)).newPage();return b};
