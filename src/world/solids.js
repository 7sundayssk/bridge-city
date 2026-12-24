// Solid spots for things that were only drawn: hedges and low walls, statues, fins, bollards, signal poles.
// Same upright cylinders as trunks and poles (world.addProp). Called once, after the scatter has placed everything.
// A cylinder is left out wherever it would touch a road, a crossing or the line people walk along. Clipped hedges and low walls are entered lower than drawn (0.5 m; a jump peaks at 0.85) so a running jump clears them.
import {Grid} from '../core/data.js';
import {sites} from './landmarks-data.js';
const {hypot,sin,cos,min,max,round,ceil}=Math,JUMP=.5;
const frame=k=>{const s=sites[k],c=cos(s.a),n=sin(s.a);return(x,z)=>[s.x+x*c-z*n,s.z+x*n+z*c]};
// wall from a to b, left to right seen from outside: at(s along, o out)
const W=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1]),x=(b[0]-a[0])/l,z=(b[1]-a[1])/l;return{l,at:(s,o=0)=>[a[0]+x*s-z*o,a[1]+z*s+x*o]}};
export function addSolids(w,S){
  const steps=new Grid(16);w.walks.edges.forEach((e,i)=>{for(let k=1;k<e.pts.length;k++){const a=e.pts[k-1],b=e.pts[k];steps.add([a[0],a[1],b[0],b[1]],min(a[0],b[0])-1,max(a[0],b[0])+1,min(a[1],b[1])-1,max(a[1],b[1])+1)}});
  const walked=(x,z,r)=>{for(const[ax,az,bx,bz]of steps.box(x-r,x+r,z-r,z+r)){const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz||1e-9;let t=((x-ax)*dx+(z-az)*dz)/L;t=t<0?0:t>1?1:t;if(hypot(x-ax-dx*t,z-az-dz*t)<r)return true}return false};
  const list=w.solids=[],paved=(x,z,r)=>{for(let k=0;k<8;k++)if(/road|lane/.test(w.surfaceAt(x+cos(k*.785)*r,z+sin(k*.785)*r)))return true;return false},dot=(name,x,z,r,h)=>{if(S.onRoad(x,z,r+.05)||paved(x,z,r)||walked(x,z,r+.36))return;const p=w.props[w.addProp(x,z,r,h)];p.type='solid';p.name=name;list.push(p)};
  const row=(name,a,b,r,h,step=r*2+.35)=>{const l=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,ceil((l-2*r)/step));for(let i=0;i<=n;i++){const t=l<2*r?.5:(r+(l-2*r)*i/n)/l,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;dot(name,x,z,r,typeof h==='function'?h(x,z,t):h)}};
  // ---- hedges: clipped ones, and lilac or caragana planted in a row
  const L=S.plants.filter(p=>p.kind==='lilac'&&!p.dead),lg=new Grid(8);L.forEach(p=>lg.add(p,p.x,p.x,p.z,p.z));
  for(const p of S.plants)if(p.kind==='hedge'&&!p.dead&&!S.crowd(p.x,p.z,.3))dot('hedge',p.x,p.z,.4,JUMP);
  for(const p of L)if(lg.box(p.x-1.7,p.x+1.7,p.z-1.7,p.z+1.7).some(q=>q!==p&&hypot(q.x-p.x,q.z-p.z)<1.65))dot('lilac hedge',p.x,p.z,p.s<.76?.4:.55,1.6);
  // ---- low walls in front of City Park houses: the house reports its wall when it is built, gate gap already left out
  const seen=new Set();w.yardWall=(id,parts,top)=>{if(seen.has(id))return;seen.add(id);for(const[a,b]of parts)row('yard wall',a,b,.2,(x,z)=>max(.3,min(JUMP,top-w.terrain(x,z))))};
  // ---- Bessborough: brick walls along both wings, terrace rail with its steps open, bollards, urns
  {const at=frame('bess'),base=w.d.bld.find(b=>sites.bess.osm.includes(b.id)).y0+1.08,p=(f,s,o)=>at(...f.at(s,o)),low=(x,z)=>max(.4,min(JUMP,base+.45-w.terrain(x,z)));
    const N=W([10.38,-51.24],[-12.75,-29]),T=W([-13.1,29.15],[8.98,51.24]),n1=T.l-.4,n0=T.l-26.4;
    row('hotel wall',p(N,.4,2.7),p(N,26.4,2.7),.22,low);row('hotel wall',p(N,.4,.4),p(N,.4,2.7),.22,low);row('hotel wall',p(T,n0,2.7),p(T,n1,2.7),.22,low);row('hotel wall',p(T,n1,.4),p(T,n1,2.7),.22,low);
    const G=W([25.6,1.6],[25.6,-26]);row('terrace rail',p(G,0,-.15),p(G,2.2,-.15),.24,1.3);row('terrace rail',p(G,5.4,-.15),p(G,G.l,-.15),.24,1.3);
    const F=W([-25.95,-12.2],[-26.15,9.5]);for(let i=0;i<8;i++)dot('hotel bollard',...p(F,.2+i*(F.l-.4)/7,4.9),.16,.95);for(const d of[-2.42,2.42])dot('hotel urn',...p(F,F.l/2+d,1.17),.34,1.7)}
  // ---- the hotel garden's river gate: two posts and the open leaves
  for(const g of S.types.igate?.items||[]){const c=cos(g.h),n=sin(g.h),q=(u,v)=>[g.x+u*c-v*n,g.z+u*n+v*c];for(const s of[-1,1])row('garden gate',q(s*1.95,0),q(s*1.25,-1.4),.1,2.4,.5)}
  // ---- 24th and Spadina: Knox's signs, the bronze, the park's name board
  {const line=(name,x,z,yaw,half,r,h)=>row(name,[x-cos(yaw)*half,z+sin(yaw)*half],[x+cos(yaw)*half,z-sin(yaw)*half],r,h);
    line('knox sign',550.5,-25.2,-Math.PI/2+.3,1.2,.26,1.7);line('knox board',553.8,-20.4,-Math.PI/2+.15,.85,.2,2);dot('bronze',577,-12.4,.72,3);line('park board',579.4,-8.6,.35,2.35,.16,.9);}
  // ---- traffic lights: a pole that took a bollard's place has only that bollard's breakable spot
  for(const o of S.types.signal?.items||[]){if(hypot(o.x-583,o.z+33)>30)continue;const h=o.h-Math.PI,x=o.x+cos(h)*3.65,z=o.z+sin(h)*3.65;let ok=false;for(const i of w.pgrid.box(x-.7,x+.7,z-.7,z+.7)){const q=w.props[i];if(hypot(q.x-x,q.z-z)>.7)continue;if(q.type==='signal'&&!q.dead)ok=true;else if(q.type==='bollard')q.dead=true}if(!ok){const q=w.props[w.addProp(x,z,.16,7)];q.type='signal';q.name='24th signal pole';list.push(q)}}
  // ---- Midtown Plaza: bollards on 1st Avenue, the pairs of fins on the north block; TCU Place: fins and carved stones
  {const at=frame('midtown'),r=sites.midtown.p,p=(f,s,o)=>at(...f.at(s,o)),st=W(r[40],[74.6,-33.29]);for(let i=0;i<13;i++)dot('midtown bollard',...p(st,5+i*4,5.2),.14,.95);
    for(const[i,c]of[[34,6.6],[31,2.6],[29,2.4]]){const f=W(r[i+1],r[i]);for(let k=0;k<4;k++)dot('midtown fin',...p(f,c-1.5+k,.27),.25,11)}}
  {const at=frame('tcu'),r=sites.tcu.p,p=(f,s,o)=>at(...f.at(s,o)),E=i=>W(r[i],r[(i+1)%r.length]),fin=(f,s,o0,o1,t)=>row('tcu fin',p(f,s,o0),p(f,s,o1),t/2,14,t);
    const a=E(18),b=E(19),c=E(6);for(let i=0;i<9;i++)fin(a,.4+i*(a.l-.8)/8,2.5,3.7,.62);for(let i=0;i<20;i++)fin(b,.4+i*(b.l-.8)/19,0,1.7,.6);for(const s of[.3,8.3])fin(c,s,0,1.2,.45);
    row('tcu stones',at(-34.8,-46.1),at(-31.2,-46.1),.7,2.6,.9);}
  return list}
