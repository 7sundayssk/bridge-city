// Heavy sums on other processor cores. fn must be self-contained: its text is sent to the worker, so no outside names. work(fn,arg,[buffers to hand over]) -> promise of its answer.
// fn may return {out, move:[buffers]} to hand big arrays back without copying. Where workers are not allowed, or lack something it needs, it simply runs here.
// milliseconds this frame has already spent on building things for later: ground, houses and props take turns instead of all landing in one frame. engine.render sets it back to 0
export const FRAME={ms:0};
const pools=new Map(),N=Math.max(1,Math.min(4,(globalThis.navigator?.hardwareConcurrency||2)-1));
export function work(fn,arg,move=[]){let P=pools.get(fn);if(!P){P={idle:[],wait:[],n:0,url:null,bad:typeof Worker==='undefined'};pools.set(fn,P);if(!P.bad)P.url=URL.createObjectURL(new Blob([`const fn=${fn.toString()};onmessage=async e=>{try{const r=await fn(e.data);postMessage({r:r&&r.move?r.out:r},r&&r.move||[])}catch(x){postMessage({x:String(x&&x.stack||x)})}}`],{type:'text/javascript'}))}
  const here=async()=>{const r=await fn(arg);return r&&r.move?r.out:r};if(P.bad)return here();
  return new Promise((ok,no)=>{P.wait.push({arg,move,ok,no,here});next(P)})}
function next(P){while(P.wait.length){let w=P.idle.pop();if(!w){if(P.n>=N)return;try{w=new Worker(P.url);P.n++}catch{P.bad=true;for(const j of P.wait.splice(0))j.here().then(j.ok,j.no);return}}
    const j=P.wait.shift();w.onmessage=e=>{clearTimeout(w.t);if(e.data.x)j.here().then(j.ok,j.no);else j.ok(e.data.r);P.idle.push(w);next(P);if(!P.wait.length)w.t=setTimeout(()=>{const i=P.idle.indexOf(w);if(i>=0){P.idle.splice(i,1);P.n--;w.terminate()}},4000)};
    w.onerror=()=>{P.bad=true;w.terminate();j.here().then(j.ok,j.no);for(const q of P.wait.splice(0))q.here().then(q.ok,q.no)};w.postMessage(j.arg,j.move)}}
