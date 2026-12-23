// BUILDINGS, graphics 2. Streams every footprint of the real map: full detail near, medium to 650 m, the far city beyond.
//
// Builders: commercial(g,b,S,lod,ctx) in commercial.js, house|garage|apartment(g,b,S,lod,ctx) in houses.js. g = this chunk's Geo, b = map footprint, S = spec (photographed, or invented by autospec.js).
//   ctx = {F: frameOf(world,b), world, season, rand, clear: Geo for M.glassClear (near only), sign(o): one placed sign -> signs.js, plant(o): greenery in a box}.
//   A builder that throws is caught: that one building falls back to the plain stand-in at the bottom of this file and the error is printed once.
import * as THREE from 'three/webgpu';
import {hash,inRing,ringArea} from '../../core/data.js';
import {Geo} from '../geo.js';import {materials} from '../mat.js';import {L} from '../tex.js';import {hex,ENV} from '../env.js';import {rng} from '../math.js';
import {frameOf} from './walls.js';import {decide,autospec} from './autospec.js';import {SignSet} from './signs.js';import {Far,CELL} from './far.js';
import * as Shops from './commercial.js';import * as Homes from './houses.js';import {church,lid} from './civic.js';
import SPEC from '../../../data/spec.json';
export {facadeUniforms} from './compat.js';
const PITCHED=new Set(['gable','hip','chateau','gambrel','shed','mansard']);
const NOSIGN=new Set(['school','university','college','hospital','place_of_worship','library','office','hotel','apartment','viewpoint','information','social_facility','social_centre','community_centre','police','fire_station','courthouse','townhall','monument','camp_site','kindergarten','childcare','parking_space','shelter','grave_yard','recycling','prison','fountain','zoo','yes','building']);
const HOME={house:1,garage:1,apartment:1};
export const RANGE=[[90,300,2200],[140,520,5200],[170,650,7600]]; // lod0, lod1, far city, by quality
export class Buildings{
  constructor(world,opt,heroIds){
    this.w=world;const q=this.q=typeof opt.quality==='number'?opt.quality:opt.quality==='low'?0:opt.quality==='high'?2:1;[this.R0,this.R1,this.R2]=RANGE[q];this.M=materials();this.group=new THREE.Group();this.group.name='buildings';this.chunks=new Map();this.todo=true;this.at=[1e9,1e9];this.night=0;this.job=null;this.errs=new Map();this.ms=[0,0];this.count=[0,0];heroIds=heroIds||new Set();
    const D=world.d.bld;
    // the map draws some towers twice (outline and part): keep the taller one or the two walls flicker through each other
    const twin=new Map();for(const b of D){if(heroIds.has(b.id)||b.skip)continue;const a=ringArea(b.ring),k=Math.round((b.box[0]+b.box[1])/3)+','+Math.round((b.box[2]+b.box[3])/3)+','+Math.round(a/8),o=twin.get(k);if(!o){twin.set(k,b);continue}const[hi,lo]=b.h>o.h?[b,o]:[o,b];lo.skip=true;if(SPEC[lo.id]&&!SPEC[hi.id])SPEC[hi.id]=SPEC[lo.id];twin.set(k,hi)}
    for(const b of D){if(b.k===0&&b.er>=2&&!b.bung&&!SPEC[b.id]){const a=ringArea(b.ring);b.bung=1;if(a>165&&a<420&&hash(b.i*53+7)<.42)b.h=3.25+hash(b.i*61)*.35} // bungalows are common out east
      const s=SPEC[b.id];if(s&&!b.hero){const h=wallHeight(s,b);if(h){b.h=h;b.top=b.y0+h}}}
    this.far=new Far(world,b=>farStyle(world,b));
    for(const b of D){if(heroIds.has(b.id)){b.hero=true;continue}if(b.skip||world.hidden?.has(b.id)||world.hidden?.has(b.i))continue;this.chunk((b.box[0]+b.box[1])/2,(b.box[2]+b.box[3])/2).list.push(b)}
    for(const c of this.chunks.values()){c.farList=c.list;const t=this.far.tileOf(c.i,c.j);t.cells.push(c);c.tile=t}
    this.group.add(this.far.group);this.shops()}
  chunk(x,z,make=true){const i=Math.floor(x/CELL),j=Math.floor(z/CELL),k=i+','+j;let c=this.chunks.get(k);if(!c&&make)this.chunks.set(k,c={i,j,x:i*CELL,z:j*CELL,list:[],near:null,far:null,sign:null,signs:null,tile:null});return c}
  shops(){ // real business names from OpenStreetMap, given to the building they are in
    const w=this.w;this.ads=new Map();for(const p of w.pois||w.d.poi){if(NOSIGN.has(p.kind)||p.name.length>30||p.name==='Seven Sundays')continue;let bb=null,bd=14;for(const i of w.bgrid.box(p.x-14,p.x+14,p.z-14,p.z+14)){const b=w.d.bld[i];if(b.k===0||b.k===1||b.skip)continue;let m=inRing(p.x,p.z,b.ring)?0:1e9;if(m)for(const q of b.ring)m=Math.min(m,Math.hypot(q[0]-p.x,q[1]-p.z));if(m<bd){bd=m;bb=b}}
      if(!bb||bb.hero)continue;const l=this.ads.get(bb.i)||[];if(l.some(q=>q.name===p.name))continue;l.push(p);this.ads.set(bb.i,l)}}
  place(F){ // which wall each business shows its face on
    const l=this.ads.get(F.i);if(!l)return[];const out=[],w=this.w;F.walls.forEach((W,i)=>W.i=i);for(const p of l){let e=null,ed=1e9;for(const W of F.walls){if(W.L<3.2||W.party>.6)continue;const pub=W===F.front||(W.street&&W.sd<26)||w.surfaceAt(W.x(W.L/2,8),W.z(W.L/2,8))==='parking';let s=(p.x-W.ox)*W.rx+(p.z-W.oz)*W.rz;s=Math.max(0,Math.min(W.L,s));const d=Math.hypot(W.x(s)-p.x,W.z(s)-p.z)+(pub?0:14)+(W.alley?8:0);if(d<ed){ed=d;e=[W,s]}}if(e)out.push({wi:e[0].i,s:e[1],name:p.name,kind:p.kind,L:e[0].L})}
    const by={};for(const a of out)(by[a.wi]??=[]).push(a);for(const k in by){const q=by[k].sort((a,b)=>a.s-b.s),L=q[0].L,m=Math.max(1,Math.floor(L/2.6));q.splice(m);const step=L/q.length;q.forEach((a,i)=>{a.s=Math.max(step*(i+.2),Math.min(step*(i+.8),a.s))});if(q.length===1&&L<14)q[0].s=L/2}return out.filter(a=>by[a.wi].includes(a))}
  spec(b,F){const s=SPEC[b.id];if(s&&(s.faces?.length||s.wall)){if(!s.kind)s.kind=kindOf(s,b);if(!s.faces?.length){const a=autospec(this.w,F,this.place(F));return{...a,...s,faces:a.faces.map(f=>s.wall?{...f,upper:f.upper.map(u=>({...u,mat:s.wall.mat,col:s.wall.col})),ground:{...f.ground,mat:s.wall.mat,col:s.wall.col}}:f),roof:{...a.roof,...s.roof}}}return s}
    const a=autospec(this.w,F,this.place(F));return s?{...a,...s,faces:a.faces,wall:a.wall,roof:{...a.roof,...s.roof}}:a}
  // ---- building one chunk, a building at a time so a frame never stalls
  begin(c,lod){return{c,lod,n:0,list:c.list,parts:[],lamps:[],clear:new Geo(256),g:new Geo(lod?20000:60000),done:false}}
  step(J){const b=J.list[J.n++];if(b){this.make(J,b);if(J.g.v>58000){this.part(J,J.g,this.M.arch);J.g=new Geo(60000)}return}
    if(J.g.v)this.part(J,J.g,this.M.arch);if(J.clear.v&&this.M.glassClear)this.part(J,J.clear,this.M.glassClear,false);const s=J.c.signs,q=s?.panelGeo(J.lod);if(q){const m=new THREE.Mesh(q,s.mat);m.userData.sign=true;this.add(J,m,false)}J.done=true;J.wait=1}
  add(J,m,cast){m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;m.geometry.setDrawRange(0,0);J.parts.push(m);this.group.add(m)} // zero-length draw: the graphics card gets the data now, one part a frame, and shows it later
  part(J,g,mat,cast=true){this.add(J,new THREE.Mesh(g.build(),mat),cast)}
  finish(J){const c=J.c,G={isSet:true,parts:J.parts,lod:J.lod};for(const m of J.parts){m.geometry.setDrawRange(0,Infinity)}const old=J.lod?c.far:c.near;if(J.lod)c.far=G;else c.near=G;if(old)this.free(old);this.show(c)}
  show(c){const n=c.near,f=c.far;if(f)for(const m of f.parts)m.visible=!n;this.far.show(c.i,c.j,!n&&!f)}
  free(G){if(!G)return null;for(const m of G.parts||[]){this.group.remove(m);m.geometry.dispose()}return null}
  make(J,b){const w=this.w,lod=J.lod,g=J.g,F=frameOf(w,b),S=this.spec(b,F),clear=J.clear;g.gy=clear.gy=b.y0;g.seed=clear.seed=F.seed;const v=g.v,i=g.i,cv=clear.v,ci=clear.i,t0=performance.now(),signs=[];
    const ctx={F,world:w,season:ENV.season,rand:rng(b.i*7919+13),clear:lod?null:clear,sign:o=>signs.push(o),plant:o=>plant(g,o,ENV.season,lod)};
    const top=S.roof?.type,cap=!(S.kind in HOME)&&b.k!==5&&(top==='gable'||top==='hip'),fn=S.kind in HOME?Homes[S.kind]:b.k===5?church:Shops.commercial;try{if(cap)S.roof.units??=[];const o=fn(g,b,S,lod,ctx);if(cap)lid(g,F,S,lod);if(o?.lamps)J.lamps.push(...o.lamps)}catch(e){g.v=v;g.i=i;clear.v=cv;clear.i=ci;signs.length=0;const k=(e.stack||''+e).split('\n').slice(0,3).join(' ');if(!this.errs.has(k)){this.errs.set(k,b.id||b.i);console.error('building',b.id||b.i,S.kind,k)}standin(g,F,S,lod)}
    if(signs.length){const q=J.c.signs||(J.c.signs=new SignSet([80,110,128][this.q]));for(const o of signs)q.place(g,o,lod)}
    this.ms[lod]+=performance.now()-t0;this.count[lod]++}
  stream(x,z,burst=1){
    if(!this.todo&&!this.job&&Math.hypot(x-this.at[0],z-this.at[1])<8)return;const all=burst>4,T=performance.now(),lim=all?1e9:4;this.at=[x,z];const{R0,R1,R2}=this;
    if(this.job?.done&&(all||--this.job.wait<0)){this.finish(this.job);this.job=null}
    const Q=[];for(const c of this.chunks.values()){if(c.farList!==c.list){c.farList=c.list;this.far.drop(c.tile);if(c.near)c.near=this.free(c.near);if(c.far)c.far=this.free(c.far);this.show(c)} // someone took a building out
      const D=Math.hypot(Math.max(c.x-x,0,x-c.x-CELL),Math.max(c.z-z,0,z-c.z-CELL));c.D=D;if(D<R0){if(!c.near)Q.push([D-(c.far?0:400),c,0])}else if(D<R1){if(!c.far)Q.push([D+(c.near?-50:200),c,1])}
      if(c.near&&D>R0+36&&(c.far||D>R1)){c.near=this.free(c.near);this.show(c)}if(c.far&&!c.near&&D>R1+70){c.far=this.free(c.far);this.show(c)}if(!c.near&&!c.far&&c.signs&&D>R1+70&&this.job?.c!==c){c.signs.dispose();c.signs=null}}
    let ft=null,fd=1e9;for(const t of this.far.tiles.values()){const D=Math.hypot(Math.max(t.x-x,0,x-t.x-896),Math.max(t.z-z,0,z-t.z-896));if(!t.mesh&&D<R2){if(all)this.far.build(t);else if(D<fd){fd=D;ft=t}}else if(t.mesh&&D>R2+900)this.far.drop(t)}
    Q.sort((a,b)=>a[0]-b[0]);let k=0;
    for(;;){if(!this.job){const n=Q[k++];if(!n)break;this.job=this.begin(n[1],n[2])}const J=this.job;while(!J.done&&performance.now()-T<lim)this.step(J);if(!J.done||(!all))break;this.finish(J);this.job=null}
    if(ft&&!this.job&&performance.now()-T<lim)this.far.build(ft);
    this.todo=!!this.job||k<Q.length||!!ft}
  link(){}
  update(night){this.night=night}
  dispose(){for(const c of this.chunks.values()){this.free(c.near);this.free(c.far);c.signs?.dispose()}if(this.job)for(const m of this.job.parts){this.group.remove(m);m.geometry.dispose()}this.far.dispose();this.chunks.clear()}
}
// a planter's worth of leaves and flowers: o = {x,y,z (soil),w,d,yaw}
const LEAF={summer:['#3c6a2c','#4c7d33','#2f5a2a'],spring:['#5d8f3a','#4c7d33','#6f9a48'],fall:['#8a5a24','#9c7a2c','#6a5a2a']},BLOOM=['#c8323c','#e8b33a','#e6e0ea','#c65a9a','#7a4fb0'];
function plant(g,o,season,lod){const P=LEAF[season];if(!P||lod)return;const r=rng((o.x*131+o.z*977)|0),c=Math.cos(o.yaw),s=Math.sin(o.yaw),W=o.w/2,D=o.d/2,bl=hex(BLOOM[r()*BLOOM.length|0]),n=Math.round(70*o.w);for(let i=0;i<n;i++){const u=(r()*2-1)*W,v=(r()*2-1)*D,h=.06+r()*.34*(1-.5*Math.abs(u/W)),a=r()*6.283,l=.07+r()*.09,t=.35+r()*.5,bx=o.x+u*c+v*s,bz=o.z-u*s+v*c,ca=Math.cos(a),sa=Math.sin(a),flower=season!=='fall'&&r()<.2&&h>.16;g.m(L.plain,flower?bl:hex(P[r()*3|0]),0,.6);const q=(m,k)=>[bx+ca*l*k-sa*m*l*.3,o.y+h+l*k*t,bz+sa*l*k+ca*m*l*.3];if(flower){for(let k=0;k<2;k++){const p=k*1.57+a,x=Math.cos(p)*.035,z=Math.sin(p)*.035,y=o.y+h+.05;g.q([bx-x,y,bz-z],[bx+z,y,bz-x],[bx+x,y+.02,bz+z],[bx-z,y+.02,bz+x],[0,1,0],0,0,.05,.05)}}else g.q(q(-1,0),q(1,0),q(.7,1),q(-.7,1),[-ca*t,1,-sa*t],0,0,l,l)}}
// how high the walls go: true height for flat roofs, the eaves for pitched ones
function wallHeight(s,b){if(s.eave)return s.eave;const st=Math.max(1,Math.floor(s.storeys||1)),t=s.roof?.type;if(PITCHED.has(t)&&t!=='mansard'){if(s.faces?.[0]?.ground?.h){let h=s.faces[0].ground.h;for(const u of s.faces[0].upper||[])if(!u.gable)h+=(u.h||2.8)*Math.floor(u.storeys||1);if(h>2&&h<(s.height||99)+.5)return h}return s.height?Math.min(s.height*.8,st*2.9+.5):0}return s.height||0}
function kindOf(s,b){const t=s.roof?.type;if(b.k===0)return'house';if(b.k===1&&b.h<5)return'garage';if(b.k===2)return'apartment';if(b.k===3&&ringArea(b.ring)<260&&(t==='gable'||t==='hip')&&!(s.faces||[]).some(f=>(f.ground?.bays||[]).some(q=>q.type==='shop')))return'house';return'commercial'}
const K1={sash:1,casement:1,fixed:1,slider:1,picture:1,punched:1,arched:1,balcony:1,bay:1,ribbon:2,curtain:3,none:0,louvre:1,glassblock:1};
function farStyle(world,b){const s=SPEC[b.id],a=ringArea(b.ring),D=decide(world,b,a),W=s?.wall||D.wall,R={...D.roof,...(s?.roof||{})};let w=D.win;const u=s?.faces?.[0]?.upper?.find(q=>q.win&&q.win.type!=='none');if(u){const L=9;w={type:u.win.type,w:(u.win.w||1.2)*(u.win.group||1),h:u.win.h||1.4,every:Math.max(1.4,Math.min(9,12/(u.win.n||4)*(u.win.group||1)))}}
  const fh=D.storeys>1||b.h>4.6?Math.max(2.6,b.h/Math.max(1,D.storeys)):b.h,g=u?1:(w.group||1),every=w.type==='curtain'?1.6:w.every*(g>1?g*.72:1),kind=w.type in K1?K1[w.type]:1;const hc=hex(W.col||'#b0a89a'),pitched=R.type==='gable'||R.type==='hip'||R.type==='chateau';
  if(b.k===5&&!s){const old=D.style!=='modernchurch';return{wall:hc,kind:1,fh:6,every:3.5,ww:.3,wh:.5,shop:false,h:old?5.6:4.2,roof:1,pitch:old?1.1:.42,roofCol:hex('#5a5653'),seed:hash(b.i*7+3)}}
  return{wall:W.mat==='glass'?hc.map(v=>v*.6):hc,kind,fh,every,ww:Math.min(.86,w.w*g/every),wh:Math.min(.8,(w.h||1.4)/fh),shop:b.k===3&&D.zone!=='ind'||(b.k===4),roof:pitched&&a<1600?(R.type==='gable'?1:2):0,pitch:Math.tan((R.pitch||28)*Math.PI/180),roofCol:hex(R.col||(R.mat==='membrane'?'#6d6e70':'#837f77')),seed:hash(b.i*7+3)}}
// ---- plain but honest stand-in: right colours, glass set back in frames, coping, roof. Only seen when a builder is missing or fails.
const MATL={brick:'brick_red',brick_smooth:'brick_buff',brick_glazed:'brick_dark',stone:'ashlar',tyndall:'tyndall',stone_rough:'stone_rough',stucco:'stucco',concrete:'concrete',precast:'precast',panel:'panel',ribbed:'ribbed',siding:'siding',shake:'shake',batten:'batten',tile:'tile',granite:'granite',marble:'marble',wood:'wood',cedar:'wood',glass:'panel',metal:'panel',block:'cmu',shingle:'shingle'};
export function standin(g,F,S,lod){const y0=F.y0,H=F.H,top=y0+H,wm=S.wall||{mat:'stucco',col:'#b8ae9c'};const pq=(w,s0,s1,a,b,o,m,c,gl=0,uv1=false)=>{g.m(L[m]??L.plain,c,gl,m==='glass'?0:1);uv1?g.q(w.p(s0,a,o),w.p(s1,a,o),w.p(s1,b,o),w.p(s0,b,o),w.n,0,0,1,1):g.q(w.p(s0,a,o),w.p(s1,a,o),w.p(s1,b,o),w.p(s0,b,o),w.n,s0,a-y0,s1,b-y0)};const wc=hex(wm.col||'#b8ae9c'),wl=MATL[wm.mat]||'stucco';
  for(const w of F.walls){const L0=w.L;if(w.gap){const[a,b,h]=w.gap;pq(w,0,a,F.lo-1,top,0,wl,wc);pq(w,b,L0,F.lo-1,top,0,wl,wc);pq(w,a,b,y0+h,top,0,wl,wc)}else pq(w,0,L0,F.lo-1,top,0,wl,wc);if(w.party>.6)continue;
    const f=S.faces?.find(f=>f.wi===w.i&&f.wi!==undefined)||S.faces?.find(f=>f.dir===w.dir);if(!f)continue;const G=f.ground;let y=y0;const win=(s0,s1,a,b)=>{pq(w,s0-.07,s1+.07,a-.07,b+.07,.03,'plain',[.5,.5,.48]);pq(w,s0,s1,a,b,.04,'glass',[1,1,1],.4,true)};
    if(G&&!w.gap){const h=Math.min(G.h||4,H),B=G.bays||[],W=B.reduce((s,q)=>s+(q.w||1),0)||1,k=L0/W;let s=0;for(const q of B){const u=(q.w||1)*k,a=s+.06,b=s+u-.06;if(q.type==='shop'||q.type==='recess'||q.type==='arcade'||q.type==='doors2')win(a,b,y0+(q.knee||.1),y0+Math.max(2.3,h-.9));else if(q.type==='window'||q.type==='patio')win(a,b,y0+.95,y0+Math.min(h-.3,.95+(q.h||1.3)));else if(q.type==='door')pq(w,a,b,y0+.05,y0+2.15,.03,'door',hex(q.col||'#5a4334'),0,true);else if(q.type==='garage'||q.type==='loading')pq(w,a,b,y0+.03,y0+Math.min(h-.3,2.4),.03,'garage',hex(q.col||'#ddd9ce'),0,true);s+=u}y+=h}
    for(const u of f.upper||[]){const n=u.win?.type==='none'?0:u.win?.n||0;for(let k=0;k<Math.floor(u.storeys||1);k++){if(y+1.5>top)break;for(let j=0;j<n;j++){const ww=Math.min(L0/n-.3,(u.win.w||1.2)*(u.win.group||1)),c=L0*(j+.5)/n;win(c-ww/2,c+ww/2,y+(u.win.sill||.9),Math.min(top-.3,y+(u.win.sill||.9)+(u.win.h||1.4)))}y+=u.h||3.4}}}
  const R=S.roof||{},o=F.obb,rc=hex(R.col||'#7d7a74');if((R.type==='gable'||R.type==='hip')&&o){const p=Math.tan((R.pitch||28)*Math.PI/180),ov=.45,W=o.w/2+ov,D=o.d/2+ov,e=top-ov*p,Y=top+o.d/2*p,hip=R.type==='hip'?Math.min(W-.2,D):0,X=(m,n,y)=>[o.cx+o.ax*m-o.az*n,y,o.cz+o.az*m+o.ax*n];g.m(L.shingle,rc,0,1);for(const k of[-1,1])g.q(X(-W,D*k,e),X(W,D*k,e),X(W-hip,0,Y),X(-W+hip,0,Y),[-o.az*k,1,o.ax*k],0,0,2*W,D*1.2);for(const k of[-1,1])if(hip)g.t3(X(W*k,-D,e),X(W*k,D,e),X((W-hip)*k,0,Y),[o.ax*k,1,o.az*k],0,0,2*D,0,D,D);else{g.m(L[wl],wc,0,1);g.t3(X(o.w/2*k,-o.d/2,top),X(o.w/2*k,o.d/2,top),X(o.w/2*k,0,Y-.05),[o.ax*k,0,o.az*k],0,0,o.d,0,o.d/2,o.d/2*p);g.m(L.shingle,rc,0,1)}}
  else{const r=F.ring,y=top-(R.parapet??.5)*.8,b0=g.v,lay=R.mat==='membrane'?L.membrane:L.gravel;g.m(lay,rc,0,1);let t=[];try{t=THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(p[0],p[1])),[])}catch{}for(const p of r)g.vert(p[0],y,p[1],0,1,0,p[0]/3,p[1]/3);for(const q of t){const[A,B,C]=q,z=(r[B][0]-r[A][0])*(r[C][1]-r[A][1])-(r[B][1]-r[A][1])*(r[C][0]-r[A][0]);z>0?g.tri(b0+A,b0+C,b0+B):g.tri(b0+A,b0+B,b0+C)}
    for(const w of F.walls){g.m(L.plain,hex(R.corniceCol||'#4a4a4a'),0,1);g.q(w.p(-.03,top-.14,.05),w.p(w.L+.03,top-.14,.05),w.p(w.L+.03,top+.02,.05),w.p(-.03,top+.02,.05),w.n,0,0,w.L,.16);g.q(w.p(-.03,top+.02,.05),w.p(w.L+.03,top+.02,.05),w.p(w.L,top+.02,-.22),w.p(0,top+.02,-.22),[0,1,0],0,0,w.L,.27);g.q(w.p(0,y,-.2),w.p(w.L,y,-.2),w.p(w.L,top+.02,-.2),w.p(0,top+.02,-.2),[-w.nx,0,-w.nz],0,0,w.L,.4)}}}
