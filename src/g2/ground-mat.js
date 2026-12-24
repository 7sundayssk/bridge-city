// One material for the whole ground. Geometry says road or not, curb, iron; the distance fields say what the surface is; the scans say how it looks up close.
import * as THREE from 'three/webgpu';
import {Fn,If,Loop,Break,ivec2,reflect,cameraPosition,attribute,property,uniform,varying,texture,float,int,vec2,vec3,vec4,mix,smoothstep,step,clamp,normalize,normalWorldGeometry,positionWorld,positionView,cameraViewMatrix,screenCoordinate,interleavedGradientNoise,dot,max,min,abs,fract,floor,sin,cos,sqrt,pow,exp,length,select,dFdx,dFdy,fwidth} from 'three/tsl';
import {T,G,GTILE} from './tex.js';
import {U} from './env.js';
import {RNG} from './ground-bake.js';
// the average colour of each scan, taken once from the pictures while they are still in memory: saves a read for every scan in the shader
let AVG=null;const means=()=>{if(AVG)return AVG;const im=T.galb.image,n=GTILE.length,L=im.width*im.height;if(!im.data||im.width<8)return null;const f=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},lut=Array.from({length:256},(_,i)=>f(i));AVG=[];for(let i=0;i<n;i++){const s=[0,0,0];let k=0;for(let j=0;j<L;j+=37,k++)for(let c=0;c<3;c++)s[c]+=lut[im.data[(i*L+j)*4+c]];AVG.push(s.map(v=>Math.max(.004,v/k)))}return AVG};
const LW=vec3(.2126,.7152,.0722);
// what a puddle sees: the last finished frame, found by walking along the mirrored line of sight through its depth. rgb, a = found
function lastFrame(E){const V=E?.main,rep=V?.taa?.rep,C=V?.small?.renderTarget?.texture;if(!rep||!C)return null;const D=texture(rep.previousDepthNode.value),K=texture(C),near=float(V.camera.near),steps=16;
  const seen=q=>near.div(max(float(1).sub(D.load(ivec2(q.mul(vec2(D.size(0))))).r),1e-6));
  return Fn(([pw,n])=>{const out=vec4(0).toVar(),d=normalize(pw.sub(cameraPosition)).toVar(),r=reflect(d,n).toVar(),a=rep.previousCameraViewMatrix.mul(vec4(pw.add(vec3(0,.02,0)),1)).toVar(),rv=rep.previousCameraViewMatrix.mul(vec4(r,0)).toVar(),L=float(70).toVar();
    If(rv.z.greaterThan(0),()=>{L.assign(min(L,a.z.negate().sub(.2).div(rv.z).max(.01)))});const h0=rep.previousCameraProjectionMatrix.mul(a).toVar(),h1=rep.previousCameraProjectionMatrix.mul(vec4(a.xyz.add(rv.xyz.mul(L)),1)).toVar(),k0=float(1).div(h0.w).toVar(),k1=float(1).div(h1.w).toVar();
    const s0=h0.xy.mul(k0).mul(vec2(.5,-.5)).add(.5).toVar(),ds=h1.xy.mul(k1).mul(vec2(.5,-.5)).add(.5).sub(s0).toVar(),edge=step(0,ds).sub(s0).div(select(abs(ds).lessThan(1e-5),vec2(1e-5),ds)).toVar(),far=min(float(1),min(edge.x,edge.y)).toVar();
    const j=interleavedGradientNoise(screenCoordinate.xy.add(U.time.mul(60).mod(64).floor().mul(5.588))),t0=float(0).toVar(),t=float(0).toVar(),hit=float(0).toVar();
    Loop({start:int(0),end:int(steps),type:'int',condition:'<'},({i})=>{t.assign(float(i).add(j).add(.3).div(steps).mul(far));const w=float(1).div(mix(k0,k1,t)),z=seen(s0.add(ds.mul(t)));If(w.greaterThan(z.add(.05)).and(w.sub(z).lessThan(w.mul(.12).add(1.2))),()=>{hit.assign(1);Break()});t0.assign(t)});
    If(hit.greaterThan(.5),()=>{Loop({start:int(0),end:int(4),type:'int',condition:'<'},()=>{const m=t0.add(t).mul(.5).toVar(),w=float(1).div(mix(k0,k1,m)),z=seen(s0.add(ds.mul(m)));If(w.greaterThan(z.add(.03)),()=>{t.assign(m)}).Else(()=>{t0.assign(m)})});
      const q=s0.add(ds.mul(t)).toVar(),b=min(min(q.x,q.x.oneMinus()),q.y).toVar(),fr=pow(clamp(float(1).sub(abs(dot(d,n))),0,1),5).mul(.98).add(.02);out.assign(vec4(min(K.sample(q).level(0).rgb,vec3(12)).mul(fr),smoothstep(0,.06,b)))});
    return out})}
export function groundMaterial(F,{q=2,winter=false,angle=0,pebble=null,engine=null}={}){
  const m=new THREE.MeshStandardNodeMaterial({metalness:0});const mirror=q>1&&!winter?lastFrame(engine):null;const pR=property('vec4','gR'),pN=property('vec3','gN'),pE=property('vec3','gE'); // rough, ao, metal
  const hq=q>0,sat=v=>clamp(v,0,1),h1=n=>fract(sin(n).mul(43758.5453)),h2=p=>fract(sin(dot(p,vec2(12.9898,78.233))).mul(43758.5453));
  const rd=attribute('rd','vec3'),ex=attribute('ex','vec4'),ST=attribute('st','vec4'),M=means(); // ST: inside a crossing (off the road: near water), side of the centre line, traffic, cars waiting
  m.colorNode=Fn(()=>{
    if(mirror)pE.assign(vec3(0));const pw=positionWorld,xz=pw.xz.toVar(),dx=dFdx(xz).toVar(),dy=dFdy(xz).toVar(),dist=length(positionView).toVar(),ng=normalWorldGeometry.toVar();
    const kind=floor(ex.x.mul(255/28).add(.5)).toVar(),is=k=>step(abs(kind.sub(k)),.5),crest=ex.y.mul(255/127).sub(128/127).toVar(),cut=ex.z,core=step(.497,ex.w).toVar(),age=fract(ex.w.mul(255/128).add(.0005)).toVar(),lane=crest.mul(16).toVar();
    const px=max(length(dx),length(dy)).toVar(),pn=min(length(dx),length(dy)).toVar(),aa=clamp(px.mul(.6),.003,4).toVar(); // metres per pixel, long and short way
    const near=(a,b)=>smoothstep(a,b,dist),cov=(d,s=1)=>smoothstep(aa.negate().mul(s),aa.mul(s),d);
    // ---- noise: big shapes, middle, hand size
    const raw=t=>vec4(pow(max(t.rgb,vec3(1e-5)),vec3(.4545)),t.a),rot=(v,a)=>{if(!a)return v;const c=Math.cos(a),s=Math.sin(a);return vec2(v.x.mul(c).sub(v.y.mul(s)),v.x.mul(s).add(v.y.mul(c)))};
    const tap=(A,id,k,a=0,pp)=>{const p=pp||xz;return texture(A,rot(p,a).mul(k)).depth(int(id)).grad(rot(dx,a).mul(k),rot(dy,a).mul(k))};
    const nz=(metres,a)=>raw(tap(T.galb,G.noise,1/metres,a));
    const fl=(n,a,b)=>mix(n,vec4(.5),smoothstep(a,b,px)).toVar(),n0=nz(410,.5).toVar(),n1=nz(63,1.1).toVar(),n2=fl(nz(9.1,.3),.10,.55),n3=fl(nz(1.7,2),.03,.16);
    // one scan: colour, height, slope in world space, roughness, shadow. k = size, a = turn
    const lay=(id,{k=1,a=0,p}={})=>{const s=1/GTILE[id]/k,c=tap(T.galb,id,s,a,p),n=tap(T.gnrm,id,s,a,p),e=n.xy.sub(.5).mul(-2);return{c:c.rgb,h:c.a,g:rot(e,-a),r:n.z,o:n.w}};
    const even=smoothstep(.02,.22,px).mul(.9).toVar(); // from the air no repeat may show
    // a scan in our own tone: its average colour is taken out, tone goes in, k = how much of its contrast stays
    const avg=id=>M?vec3(...M[id]):max(texture(T.galb,vec2(.5)).depth(int(id)).level(12).rgb,vec3(.004)),ton=(l,id,tone,k=.8)=>({...l,c:mix(pow(max(l.c.div(avg(id)),vec3(.02)),vec3(k)),vec3(1),even).mul(tone)});
    // noise drawn out along the street, its own on each side: tyre and plough marks, water runs
    const side=step(.5,ST.y).toVar(),sx=clamp(vec2(dFdx(rd.y).div(9.7),dFdx(rd.z).div(96)),vec2(-.2),vec2(.2)).toVar(),sy=clamp(vec2(dFdy(rd.y).div(9.7),dFdy(rd.z).div(96)),vec2(-.2),vec2(.2)).toVar(),sv=vec2(rd.y.div(9.7).add(side.mul(.43)).add(age.mul(5.1)),rd.z.div(96).add(side.mul(.29)).add(age.mul(7.3)));
    const lng=winter?raw(texture(T.galb,vec2(age.mul(7.3),rd.z.div(190))).depth(int(G.noise)).grad(vec2(0,sx.y.mul(.5)),vec2(0,sy.y.mul(.5)))).toVar():null; // one value per stretch of street
    // where the two halves of a street meet, "metres along" jumps inside one square of the grid: 1 there
    const jump=max(step(length(dFdx(xz)).mul(1.5).add(1e-4),abs(dFdx(rd.z))),step(length(dFdy(xz)).mul(1.5).add(1e-4),abs(dFdy(rd.z)))).toVar();
    // ---- fields
    const A=vec4(-3).toVar(),B=vec4(-3).toVar(),C=vec4(-3).toVar(),D=vec4(-16).toVar(),Pt=vec4(-.5,-.5,0,-.5).toVar();
    const S1=F.S1,S0=F.S0,h0=S0*F.t0/2,hh1=S1*F.t1/2,dz=interleavedGradientNoise(screenCoordinate.xy).mul(.05);
    const q0=xz.sub(F.c0).div(h0).toVar(),q1=xz.sub(F.c1).div(hh1).toVar(),l0=max(abs(q0.x),abs(q0.y)).add(dz),l1=max(abs(q1.x),abs(q1.y)).add(dz);
    const smp=(tex,q,x,y,s,W,H,R)=>texture(tex.texture,q.mul(.5).add(.5).mul(s).add(vec2(x,y)).div(vec2(W,H))).level(0).sub(.5).mul(2*R);
    const uW=clamp(xz.sub(vec2(F.org.x,F.org.y)).div(vec2(F.ext.x,F.ext.y)),.001,.999).toVar(),city=(i)=>texture(F.W.texture,vec2(uW.x,uW.y.add(i).div(3))).level(0).sub(.5).mul(2*RNG.city);
    const four=(tex,q,s)=>{[A,B,C,D].forEach((v,i)=>v.assign(smp(tex,q,(i&1)*s,(i>>1)*s,s,s*2,s*2,RNG.near)))};
    const field=()=>{If(l0.lessThan(.98),()=>{four(F.N,q0,S0)}).ElseIf(l1.lessThan(.98),()=>{four(F.F,q1,S1)})
    .Else(()=>{A.assign(city(0));B.assign(city(1));D.assign(city(2))})};if(winter)field();else If(rd.x.lessThanEqual(0).or(rd.x.greaterThan(50)),field); // open road needs none of it
    const s0=F.SP*F.sp0/2,s1=F.SP*F.sp1/2,r0=xz.sub(F.p0).div(s0).toVar(),r1=xz.sub(F.p1).div(s1).toVar(),m0=max(abs(r0.x),abs(r0.y)),m1=max(abs(r1.x),abs(r1.y)).toVar();
    const pt=(q,i)=>{const t=texture(F.P.texture,q.mul(.5).add(.5).add(vec2(i,0)).div(vec2(2,1))).level(0);return vec4(t.x.sub(.5),t.y.sub(.5),t.z,t.w.sub(.5))};
    const mk=float(0).toVar();If(m0.lessThan(.985),()=>{Pt.assign(pt(r0,0));mk.assign(Pt.z)}).ElseIf(m1.lessThan(.985),()=>{Pt.assign(pt(r1,1));mk.assign(Pt.z.mul(smoothstep(.985,.86,m1)));Pt.z.assign(0)});
    const farT=step(50,rd.x).toVar(),e=mix(rd.x,A.x,farT).toVar(),us=rd.y,v=rd.z,it=mix(ST.x,float(1),farT).toVar();
    // ---- result
    const c=vec3(.3).toVar(),g=vec2(0).toVar(),ro=float(.9).toVar(),ao=float(1).toVar(),h=float(.5).toVar(),hard=float(0).toVar(),met=float(0).toVar(),shine=float(0).toVar(),pool=float(0).toVar(); // shine: polished by tyres, pool: how low it lies
    const put=(w,l)=>{c.assign(mix(c,l.c,w));g.assign(mix(g,l.g,w));ro.assign(mix(ro,l.r,w));ao.assign(mix(ao,l.o??1,w));h.assign(mix(h,l.h??.5,w))};
    const joint=(d,w)=>smoothstep(aa.add(w),w,d).mul(clamp(float(w*2.2).div(aa),0,1)); // thin line that fades instead of flickering
    const inR=step(0,e).toVar(),flat=is(0).toVar();
    // ==================================================== walks, lawns, lanes
    If(inR.lessThan(.5).and(kind.lessThan(.5)).or(farT.greaterThan(.5)),()=>{
      // grass: two scans at different turns, dry straw on the crests, bare earth where it is thin
      const soft=max(max(D.x,D.y),D.z).toVar(),lawn=cov(soft).oneMinus().toVar(),apr=cov(A.w).toVar();
      // downtown: poured walks near the street, patched asphalt yards and lanes behind the buildings
      const al=cov(A.z.add(n2.x.sub(.5).mul(.55)).add(n3.x.sub(.5).mul(.25))).toVar(),byS=core.mul(cov(e.add(6.35))).toVar(),lot=max(cov(A.y.add(n2.x.sub(.5).mul(.12))),core.mul(max(al,lawn.mul(apr.oneMinus())))).mul(byS.oneMinus()).toVar(),area=max(apr,byS).mul(lawn).toVar();al.mulAssign(core.oneMinus());
      const strip=cov(B.z.add(n3.x.sub(.5).mul(.03))).toVar();
      const green=max(max(lot,area),strip).toVar();
      If(green.lessThan(.995),()=>{
        const wood=smoothstep(-2.5,2.5,D.y),park=smoothstep(-3,3,D.x),field=smoothstep(-3,3,D.z),pitch=smoothstep(-1,1.5,D.w);
        const dry=sat(n0.x.sub(.42).mul(1.7).add(n1.y.sub(.45).mul(1.5)).add(n2.z.sub(.5).mul(.55)).add(crest.mul(.55)).mul(field.mul(.55).add(.45)).sub(.08).sub(pitch.mul(.12)).add(field.mul(1.08))).toVar();
        const a=ton(lay(G.grass,{a:.4}),G.grass,vec3(.080,.094,.034),.95),ga=vec3(a.c).toVar(),gh=float(a.h).toVar(),gg=vec2(a.g).toVar(),gr=float(a.r).toVar(),go=float(a.o).toVar();
        const pick=smoothstep(.42,.58,n2.w.add(gh.sub(.5).mul(.2)));if(hq){const b=ton(lay(G.grass,{k:1.31,a:2.1}),G.grass,vec3(.092,.098,.038),.95);ga.assign(mix(ga,b.c,pick));gh.assign(mix(gh,b.h,pick));gg.assign(mix(gg,b.g,pick))}
        const s=ton(lay(G.grass_dry,{k:1.1,a:1.2}),G.grass_dry,vec3(.215,.178,.098),.8),wd=smoothstep(-.30,.30,dry.sub(.66).add(s.h.sub(gh).mul(.4)).add(n3.w.sub(.5).mul(.3)));
        ga.mulAssign(mix(vec3(.80,.97,.72),vec3(1.22,1.06,.86),n1.x.mul(.6).add(n2.y.mul(.4))).mul(n2.x.mul(.35).add(.82)));
        const tone=mix(vec3(1),vec3(1.10,1.02,.95),dry);c.assign(mix(ga,s.c,wd.mul(.85)).mul(tone));g.assign(mix(gg,s.g,wd));ro.assign(mix(gr,s.r,wd));ao.assign(mix(go,s.o,wd));h.assign(mix(gh,s.h,wd));
        // mown stripes on playing fields, faint
        c.mulAssign(pitch.mul(step(.5,fract(rot(xz,.7).x.div(7))).sub(.5)).mul(.10).add(1));
        // woods: leaf litter
        const ww=smoothstep(.25,.7,wood.mul(.8).add(n2.x.sub(.5).mul(.7)).add(n1.z.sub(.5).mul(.5))).toVar();If(ww.greaterThan(.01),()=>{const f=ton(lay(G.forest_floor,{a:.9}),G.forest_floor,vec3(.118,.088,.055),.85);put(ww,f)});
        // bare ground: scuffed lawns, along walks and curbs, on steep banks, and at the river
        const slope=ng.y.oneMinus(),edge=max(smoothstep(-.42,-.02,B.z),smoothstep(-.5,-.02,B.x)).mul(.8),verge=smoothstep(-1.1,-.15,e).mul(.45),wear=smoothstep(.66,.90,n1.z.mul(.45).add(n2.z.mul(.55)));
        const bare=sat(max(edge,verge).mul(n2.x.mul(1.1).add(n3.y.mul(.5)).sub(.25)).add(wear.mul(.45)).add(smoothstep(.06,.24,slope.add(n2.y.sub(.5).mul(.12))).mul(.8))).toVar();
        const shore=ST.x.mul(smoothstep(2.3,.25,pw.y.add(n1.x.sub(.5).mul(1.6)).add(n2.x.sub(.5).mul(.7)))).toVar(),bd=max(bare,shore).toVar();
        If(bd.greaterThan(.01),()=>{const d=ton(lay(G.dirt,{a:.7}),G.dirt,vec3(.150,.127,.088),.8),k=smoothstep(-.28,.28,bd.sub(.5).add(d.h.sub(h).mul(.3)).add(n3.z.sub(.5).mul(.35))).toVar();const dc=d.c.mul(mix(vec3(1),vec3(.82,.80,.74),shore)).toVar();
          const sd=ton(lay(G.sand,{a:.2}),G.sand,vec3(.29,.25,.19),.8),sw=smoothstep(.35,.7,shore.mul(.8).add(n1.w.sub(.5).mul(.8)));dc.assign(mix(dc,sd.c,sw));put(k,{...d,c:dc,g:mix(d.g,sd.g,sw)});
          const wetl=smoothstep(.55,.02,pw.y.add(n2.x.sub(.5).mul(.3))).mul(ST.x);c.mulAssign(mix(1,.45,wetl));ro.assign(mix(ro,float(.32),wetl))});
        // soil line and shade against walls and slabs
        const wall=smoothstep(-.75,-.05,B.w);c.mulAssign(wall.mul(.42).oneMinus());ao.mulAssign(wall.mul(.35).oneMinus());c.mulAssign(smoothstep(-.09,0,max(B.z,min(A.w,soft.negate()))).mul(.45).oneMinus())});
      // ---- concrete: broom finish, joints that follow the street, slabs of different age
      const conc=(p,tone=1)=>{const a=ton(lay(G.concrete_walk,{a:-angle,p}),G.concrete_walk,vec3(.275,.260,.232),.75);const col=a.c.mul(tone);return{c:col,g:a.g.mul(.8),r:a.r,o:a.o,h:a.h}};
      const cw=area.mul(lot.oneMinus()).toVar();
      const slabs=(w,mode)=>{ // mode 1 = beside a street downtown, 0 = strip with its own joints
        const l=conc(),t=vec3(l.c).toVar();
        const jd=float(9).toVar(),id=vec2(0).toVar();
        const saw=float(.98).sub(Pt.z).div(1.9).mul(1.5).toVar(),strp=step(.004,Pt.z).mul(core.oneMinus()).toVar();
        const gq=rot(xz,-angle).div(1.52).toVar(),ge=abs(fract(gq).sub(.5)).sub(.5).abs().mul(1.52);
        jd.assign(min(ge.x,ge.y));id.assign(floor(gq));
        jd.assign(mix(jd,max(saw.sub(.022),0),strp));id.assign(mix(id,vec2(floor(Pt.x.add(.5).mul(200)),3),strp));
        jd.addAssign(step(core.add(strp),.5).mul(9));
        const r1=h2(id),r2=h2(id.add(17.3)),fade=near(90,30);t.mulAssign(mix(1,r1.mul(.27).add(.865),fade));t.assign(mix(t,t.mul(vec3(1.16,1.14,1.12)),step(.90,r2).mul(fade)));t.assign(mix(t,t.mul(vec3(.80,.79,.77)),step(r2,.07).mul(fade)));
        const jl=joint(jd,.006),bev=smoothstep(.030,.008,jd).mul(near(22,6));
        t.mulAssign(smoothstep(.16,.0,jd.add(n3.y.sub(.5).mul(.14))).mul(n2.w.mul(.9).add(.1)).mul(near(45,18)).mul(.34).oneMinus()); // dirt that sits along the joints
        // stains: drips by the walls, tyre-black near the curb, gum, leaves of rust
        t.mulAssign(n1.w.sub(.5).mul(.16).add(n2.x.sub(.5).mul(.16)).add(n3.z.sub(.5).mul(.12)).add(1));
        t.assign(mix(t,t.mul(vec3(.62,.57,.50)),smoothstep(.60,.80,n2.y.mul(.7).add(n3.x.mul(.3))).mul(.38)));
        const wall=smoothstep(-.55,-.02,B.w);t.mulAssign(wall.mul(n3.x.mul(.5).add(.25)).oneMinus());t.assign(mix(t,vec3(.26,.225,.175),smoothstep(-.7,-.1,e).mul(n2.z).mul(.30).mul(farT.oneMinus())));
        if(hq){const gc=xz.div(.62),gi=floor(gc),gp=fract(gc).sub(.5).sub(vec2(h2(gi),h2(gi.add(9))).sub(.5).mul(.7)),gum=smoothstep(.034,.020,length(gp).mul(.62).add(n3.w.mul(.012))).mul(step(.90,h2(gi.add(31)))).mul(core).mul(near(20,8));t.assign(mix(t,t.mul(.5),gum.mul(.6)))}
        const ck=raw(tap(T.galb,G.roadcrack,1/6.3,.7)),cr=ck.x.mul(smoothstep(.50,.68,n1.y.mul(.5).add(n2.w.mul(.5)))).mul(near(70,18)).mul(core.mul(.5).add(.5)).toVar();t.assign(mix(t,vec3(.055,.050,.044),cr.mul(.8)));
        t.assign(mix(t,vec3(.375,.360,.335),smoothstep(.55,.72,n2.z.mul(.45).add(n3.z.mul(.35)).add(smoothstep(-1.5,-.2,e).mul(.14))).mul(farT.oneMinus()).mul(.42))); // road salt dried white
        t.assign(mix(t,mix(vec3(.060,.054,.046),vec3(.052,.080,.024),winter?float(0):smoothstep(.54,.62,n2.y.mul(.7).add(n3.w.mul(.3))).mul(core.oneMinus())),jl.mul(.86)));t.mulAssign(bev.mul(.10).oneMinus());
        put(w,{...l,c:t,g:l.g.add(vec2(r1,r2).sub(.5).mul(.055).mul(near(60,25))),r:sat(l.r.sub(.03).sub(r2.mul(.08))),o:l.o.mul(bev.mul(.35).oneMinus())});hard.assign(mix(hard,float(1),w))};
      If(cw.greaterThan(.004),()=>{slabs(cw,1)});
      if(pebble){const[ax,az,ux,uz,L]=pebble,r=xz.sub(vec2(ax,az)),s=dot(r,vec2(ux,uz)),o=dot(r,vec2(uz,-ux)),d=min(min(s,float(L).sub(s)),min(o.add(.3),float(1.35).sub(o))).toVar(),inside=step(0,d);If(d.greaterThan(-.02),()=>{const p=ton(lay(G.gravel,{k:.42,a:.6}),G.gravel,vec3(.225,.200,.165),.9),k=cov(d.sub(.13)).mul(cw);put(k,{...p,g:p.g.mul(.7)});c.mulAssign(joint(abs(d),.006).max(joint(abs(d.sub(.13)),.004).mul(.5)).mul(.7).oneMinus())})}
      // ---- parking lots and paved service roads
      const asph=(old)=>{const a=ton(lay(G.asphalt_old,{a:.3}),G.asphalt_old,vec3(.120,.113,.102),.6),b=ton(lay(G.asphalt,{k:.62,a:1.4}),G.asphalt,vec3(1),.35);const t=a.c.mul(b.c).toVar();return{c:t,g:a.g.mul(.8).add(b.g.mul(.5)),r:a.r,o:a.o,h:a.h}};
      If(lot.greaterThan(.004),()=>{const l=asph(),t=vec3(l.c).toVar();t.mulAssign(n1.x.sub(.5).mul(.30).add(n2.x.sub(.5).mul(.16)).add(n0.y.sub(.5).mul(.5)).add(1));
        const ck=raw(tap(T.galb,G.roadcrack,1/11,.2)).toVar(),bad=smoothstep(.38,.62,n1.y);t.assign(mix(t,vec3(.030,.028,.026),ck.x.mul(bad.mul(.7).add(.2)).mul(near(110,30))));t.assign(mix(t,vec3(.040,.039,.038),ck.y.mul(near(90,25)).mul(smoothstep(.45,.6,n1.z)).mul(.8)));
        t.assign(mix(t,t.mul(.55),smoothstep(.66,.86,n2.z.mul(.5).add(n3.y.mul(.5))).mul(.6)));t.assign(mix(t,vec3(.27,.235,.18),smoothstep(.55,.0,A.y).mul(n2.w).mul(.75)));
        const w=cov(Pt.x).mul(step(-.35,Pt.x)).mul(clamp(float(.12).div(aa.mul(1.4)),0,1)).mul(smoothstep(.30,.62,n2.y.mul(.5).add(l.h.mul(.4)).add(n3.x.mul(.25)))).mul(.8);t.assign(mix(t,vec3(.56,.55,.52),w));
        put(lot,{...l,c:t,r:sat(l.r.sub(ck.y.mul(.35)))});hard.assign(mix(hard,float(1),lot))});
      // ---- playground sand, mulch, ballast, gravel lanes, park paths
      const dk=cov(B.y.add(n2.x.sub(.5).mul(.5)).add(h.sub(.5).mul(.1)),1.5).toVar();If(dk.greaterThan(.004),()=>{const d=ton(lay(G.dirt,{k:.8,a:.2}),G.dirt,vec3(.225,.187,.135),.8);put(dk,{...d,c:d.c.mul(n2.y.mul(.4).add(.8))});hard.assign(mix(hard,float(.2),dk))});
      const bl=cov(C.w.add(n2.x.sub(.5).mul(.7)),1.5).toVar(),gv=max(bl,al).toVar();
      If(gv.greaterThan(.004),()=>{const a=ton(lay(G.gravel,{a:.5}),G.gravel,vec3(.245,.222,.190),.85),d=ton(lay(G.dirt,{k:1.3,a:1.7}),G.dirt,vec3(.235,.203,.158),.7);const lane=A.z.toVar(),rut=smoothstep(.55,.15,abs(lane.sub(1.15))).mul(.9).toVar(),k=smoothstep(.35,.65,n2.z.mul(.5).add(rut.mul(.45)).add(d.h.sub(a.h).mul(.4)).add(.05)).mul(al).toVar();
        const t=mix(a.c,d.c,k).mul(n1.x.mul(.35).add(.82)).mul(rut.mul(al).mul(.12).oneMinus());put(gv,{c:mix(t,a.c.mul(mix(vec3(.72,.67,.63),vec3(1.0,.95,.86).mul(n1.y.mul(.4).add(n2.z.mul(.3)).add(.65)),core)),bl),g:mix(a.g,d.g,k),r:mix(a.r,d.r,k),o:mix(a.o,d.o,k),h:mix(a.h,d.h,k)});hard.assign(mix(hard,float(.35),gv))});
      const pa=cov(B.x.add(n3.x.sub(.5).mul(.05))).toVar();If(pa.greaterThan(.004),()=>{const l=asph(),t=vec3(l.c).mul(vec3(1.36,1.33,1.26)).mul(n1.x.mul(.2).add(n2.x.mul(.16)).add(.82)).toVar();const ck=raw(tap(T.galb,G.roadcrack,1/7,1.1));t.assign(mix(t,vec3(.035),ck.x.mul(.75).mul(near(60,15))));t.assign(mix(t,vec3(.24,.21,.155),smoothstep(.35,0,B.x).mul(n2.z).mul(.7)));put(pa,{...l,c:t});hard.assign(mix(hard,float(1),pa))});
      const ch=cov(Pt.x).mul(step(-.35,Pt.x)).mul(lot.oneMinus()).mul(area.oneMinus()).mul(strip.oneMinus()).mul(clamp(float(.11).div(aa.mul(1.4)),0,1)).mul(smoothstep(.25,.55,n2.x.mul(.4).add(h.mul(.4)).add(n3.y.mul(.25)))).toVar();c.assign(mix(c,vec3(.60,.60,.56),ch.mul(.72)));
      // lane mouths get a concrete apron between walk and curb
      const ap=smoothstep(-3.3,-3.2,e).mul(max(al,lot)).mul(core.oneMinus()).mul(farT.oneMinus()).toVar(),sw=max(strip,ap).toVar();
      If(sw.greaterThan(.004),()=>{slabs(sw,0)});
      const pv=cov(C.x).mul(farT.oneMinus()).toVar(),sty=floor(crest.mul(4).add(.5)).toVar(),s1=step(abs(sty.sub(1)),.4),s3=step(2.5,sty);If(pv.greaterThan(.004),()=>{const a=lay(G.brick_paver,{a:-angle}),b=lay(G.pavers,{k:.55,a:-angle});const pc=rot(xz,-angle).div(vec2(.23,.115)).toVar(),pi=vec2(floor(pc.x.add(step(1,pc.y.mod(2)).mul(.5))),floor(pc.y)),r=h2(pi).toVar();
        const px2=abs(fract(vec2(pc.x.add(step(1,pc.y.mod(2)).mul(.5)),pc.y)).sub(.5)).sub(.5).abs().mul(vec2(.23,.115)),jd=min(px2.x,px2.y),j=joint(jd,.0025);const warm=select(r.lessThan(.58),vec3(.128,.124,.120),select(r.lessThan(.80),vec3(.215,.208,.198),vec3(.290,.150,.088))),tan=select(r.lessThan(.12),vec3(.225,.150,.110),mix(vec3(.150,.138,.122),vec3(.225,.208,.184),h2(pi.add(11)))),grey=mix(vec3(.185,.180,.172),vec3(.265,.258,.245),h2(pi.add(11)));
        const col=mix(mix(warm,tan,s1),grey,s3).mul(h2(pi.add(5)).mul(.26).add(.87)),mean=mix(mix(vec3(.172,.144,.127),vec3(.187,.170,.149),s1),vec3(.225,.219,.208),s3);
        const t=mix(mix(mean,col,near(60,22)),vec3(.10,.09,.075),j.mul(.8)).mul(dot(a.c.div(avg(G.brick_paver)),LW).mul(.45).add(.55)).mul(n2.x.mul(.35).add(.82)).toVar();t.assign(mix(t,vec3(.20,.175,.135),n2.w.mul(n3.y).mul(.55)));put(pv,{c:t,g:b.g.mul(.25).add(a.g.mul(.25)),r:float(.86),o:float(1).sub(smoothstep(.012,.002,jd).mul(.4).mul(near(20,6))),h:a.h});hard.assign(mix(hard,float(1),pv))});
      const ml=cov(C.z.add(n3.x.sub(.5).mul(.05))).toVar();If(ml.greaterThan(.004),()=>{const a=ton(lay(G.mulch,{a:.3}),G.mulch,vec3(.098,.066,.043),.85),d=ton(lay(G.dirt,{k:.7,a:.8}),G.dirt,vec3(.128,.100,.070),.8),k=smoothstep(.4,.6,n2.y.mul(.6).add(a.h.mul(.4)));put(ml,{c:mix(d.c,a.c,k),g:mix(d.g,a.g,k),r:mix(d.r,a.r,k),o:mix(d.o,a.o,k).mul(smoothstep(0,.12,C.z).mul(.4).add(.6)),h:a.h});hard.assign(mix(hard,float(0),ml))});
      const pl=cov(C.y).toVar();If(pl.greaterThan(.004),()=>{const a=lay(G.concrete_smooth,{a:.2});const ct=step(0,A.y),ln=cov(Pt.x).mul(step(-.35,Pt.x)).mul(clamp(float(.08).div(aa.mul(1.4)),0,1)).mul(ct),col=mix(winter?vec3(.62,.70,.78):vec3(.20,.36,.44),mix(vec3(.040,.095,.062),vec3(.045,.085,.14),step(.5,h2(floor(xz.div(160))))),ct),t=mix(a.c.div(avg(G.concrete_smooth)).mul(col).mul(n1.x.mul(.3).add(.85)),vec3(.62,.62,.60),ln.mul(.85));put(pl,{...a,c:t});hard.assign(mix(hard,float(1),pl))});
      // curb: its own pour of concrete, 17 cm wide, with a tooled line behind it
      const cb=smoothstep(aa.negate(),aa,e.add(.17)).mul(farT.oneMinus()).mul(clamp(float(.17).div(aa),0,1)).toVar();
      If(cb.greaterThan(.004),()=>{const l=conc(null,.93),t=vec3(l.c).mul(n2.w.mul(.2).add(n3.x.mul(.16)).add(.82)).toVar();const j=joint(abs(fract(v.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.006);t.assign(mix(t,vec3(.06,.055,.048),j.mul(.8)));t.assign(mix(t,vec3(.085,.08,.075),smoothstep(.52,.75,n3.y.mul(.6).add(n2.x.mul(.4))).mul(smoothstep(-.1,0,e)).mul(.5)));t.assign(mix(t,vec3(.150,.125,.098),smoothstep(.57,.63,n3.w.mul(.7).add(n3.z.mul(.3)).add(smoothstep(-.10,0,e).mul(.10))).mul(smoothstep(-.10,-.02,e)).mul(near(60,25)).mul(.8)));t.assign(mix(t,vec3(.06,.055,.048),joint(abs(e.add(.17)),.005).mul(.8)));put(cb,{...l,c:t});hard.assign(mix(hard,float(1),cb))});
      hard.mulAssign(float(1))});
    ro.assign(max(ro,hard.oneMinus().mul(.93)));
    // ==================================================== the road
    If(inR.greaterThan(.5).and(kind.lessThan(.5)).and(farT.lessThan(.5)).or(farT.greaterThan(.5).and(e.greaterThan(-4))),()=>{
      const w=mix(float(1),cov(e,1),farT).toVar();If(w.greaterThan(.004),()=>{
      const cutT=farT.oneMinus().toVar(),ageF=near(300,170).mul(cutT).toVar(),st=it.oneMinus().mul(cutT).toVar(),tf=ST.z,wait=ST.w;
      const uw=clamp(length(vec2(dFdx(us),dFdy(us))),0,4).toVar(); // metres across the lane in one pixel
      const str=mix(vec4(.5),raw(texture(T.galb,sv).depth(int(G.noise)).grad(sx,sy)),st).toVar();
      // each side of each stretch was paved in its own year
      const SL=age.mul(37).fract().mul(46).add(38),sq=v.div(SL).add(age.mul(13)).toVar(),sec=h1(floor(sq).add(side.mul(17.3)).add(floor(age.mul(100)))).toVar(),sj=min(fract(sq),fract(sq).oneMinus()).mul(SL).toVar();
      const fresh=max(smoothstep(.80,.84,age).mul(.75),step(.83,sec)).mul(ageF).mul(st).toVar(),worn=max(smoothstep(.45,.05,age).mul(.7),smoothstep(.36,.10,sec)).mul(ageF).toVar();
      // ---- lanes: d from the middle of the lane, the band that is driven on, two wheel tracks, the strip that drips
      const lc=abs(fract(us.div(3.4)).sub(.5)).mul(3.4).toVar(),wander=n2.y.sub(.5).mul(.34),drv=max(smoothstep(lane.add(.55),lane.sub(.55),us.add(str.x.sub(.5).mul(1.3)).add(n2.x.sub(.5).mul(.5))),it).mul(smoothstep(.35,1.5,e)).mul(cutT).toVar(),pkz=drv.oneMinus().mul(cutT).toVar();
      const busy=tf.mul(.65).add(.35).toVar(),trk=mix(smoothstep(.62,.10,abs(lc.sub(.80).add(wander))),float(.42),smoothstep(.30,1.3,uw)).mul(drv).mul(st).mul(busy).mul(str.y.mul(.7).add(.62)).toVar();
      const pol=smoothstep(.0,.28,mk).mul(step(mk,.49)).mul(cutT).toVar(),wheel=max(trk,pol.mul(.85)).toVar(); // tyres, straight on or round the corner
      const oil=smoothstep(.60,.0,lc.add(str.z.sub(.5).mul(.7))).mul(drv).mul(st).mul(str.w.mul(.5).add(.12).add(wait.mul(1.1))).mul(busy).toVar(),drops=smoothstep(.56,.70,n3.w.mul(.6).add(n2.w.mul(.4)).add(wait.mul(.06))).mul(smoothstep(.95,.25,lc)).mul(drv).mul(wait).toVar();
      const gap=smoothstep(1.10,1.62,lc).mul(drv).mul(st).toVar(); // nobody drives on the line between two lanes: dust stays
      // ---- the scan: one of two, chosen by the spot, blended by the noise of the picture where they meet
      const old1=step(interleavedGradientNoise(screenCoordinate.xy).mul(.06).sub(.03),n2.y.mul(.55).add(n1.x.mul(.45)).sub(.5)).toVar();
      const ks=mix(float(1/GTILE[G.asphalt]/.83),float(1/GTILE[G.asphalt_old]),old1).toVar(),R2=(p)=>{const a=rot(p,.5),b=rot(p,1.9);return mix(b,a,old1).mul(ks)},id=int(mix(float(G.asphalt),float(G.asphalt_old),old1).add(.5)).toVar(),uv2=R2(xz).toVar(),gx=R2(dx).toVar(),gy=R2(dy).toVar();
      const C1=texture(T.galb,uv2).depth(id).grad(gx,gy).toVar(),N1=texture(T.gnrm,uv2).depth(id).grad(gx,gy).toVar(),eN=N1.xy.sub(.5).mul(-2),rel=mix(pow(max(C1.rgb.div(mix(avg(G.asphalt),avg(G.asphalt_old),old1)),vec3(.02)),vec3(.70)),vec3(1),even).toVar(),sg=mix(rot(eN,-1.9),rot(eN,-.5),old1).toVar(),sr=float(N1.z).toVar(),so=float(N1.w).toVar(),sh=float(C1.a).toVar();
      if(hq){const k=near(13,2.2).toVar();If(k.greaterThan(.01),()=>{const f=ton(lay(G.asphalt,{k:.37,a:.8}),G.asphalt,vec3(1),.85);rel.mulAssign(mix(vec3(1),f.c,k.mul(.75)));sg.addAssign(f.g.mul(k.mul(.75)));sh.assign(mix(sh,f.h,k.mul(.4)))})}
      // ---- the tone of a prairie street: grey-brown, bleached, dusted with last winter's sand; darker where it was paved lately
      const t=mix(vec3(.131,.122,.109),vec3(.066,.065,.064),fresh).mul(mix(vec3(dot(rel,LW)),rel,.55)).toVar();
      t.mulAssign(mix(float(1),sec.mul(7.31).fract().mul(.34).add(.83),st.mul(ageF)));
      t.mulAssign(str.x.sub(.5).mul(.46).add(n1.x.sub(.5).mul(.20)).add(n2.x.sub(.5).mul(.16)).add(n0.z.sub(.5).mul(.24)).add(1));
      const dst=vec3(.205,.182,.149).mul(rel).toVar();
      t.assign(mix(t,dst,max(pkz.mul(n2.w.mul(.55).add(n1.x.mul(.35)).add(str.y.mul(.25))),gap.mul(str.z.mul(.55).add(.06))).mul(fresh.mul(.7).oneMinus()).clamp(0,.8)));
      t.mulAssign(drv.mul(.10).oneMinus());t.mulAssign(wheel.mul(.25).oneMinus());t.mulAssign(clamp(oil.mul(.42),0,.55).oneMinus());t.assign(mix(t,vec3(.030,.028,.026),drops.mul(.62)));
      sr.subAssign(wheel.mul(.20).add(oil.mul(.16)).add(drops.mul(.30)));sr.addAssign(pkz.mul(.06));sg.mulAssign(wheel.mul(.35).oneMinus());shine.assign(sat(wheel.mul(1.1).add(oil.mul(.4))));
      // ---- repairs, tar and rubber
      const md=mk.sub(.5).mul(cutT).toVar(),pat=cov(md.add(n3.z.sub(.5).mul(.012))).mul(step(.485,mk)).toVar(),rub=smoothstep(.355,.405,mk.add(n3.z.sub(.5).mul(.03))).mul(smoothstep(.515,.475,mk)).mul(clamp(float(.10).div(aa),0,1)).toVar(),pk1=smoothstep(.40,.60,n1.z).toVar();
      t.assign(mix(t,mix(vec3(.064,.063,.062),vec3(.176,.166,.148),pk1).mul(mix(vec3(1),rel,.75)).mul(n2.w.mul(.3).add(.85)),pat.mul(.80)));sr.addAssign(pat.mul(.05));shine.mulAssign(pat.mul(.6).oneMinus());
      // cracks: long ones where the road is tired; along the seam of the driving lane and in the ruts it goes to pieces like a dry pond
      const seam=smoothstep(1.1,.1,abs(us.sub(lane))).mul(st),zz=n1.w.mul(.50).add(n2.y.mul(.34)).add(str.w.sub(.5).mul(.22)).add(seam.mul(.10)).add(wheel.mul(.05)).add(worn.mul(.12)).sub(fresh.mul(.4)).add(.045).toVar(),fine=smoothstep(.62,.70,zz).toVar(),crk=pat.oneMinus().toVar(),cr=float(0).toVar();
      If(fine.mul(crk).mul(near(42,18)).greaterThan(.02),()=>{const p=xz.div(.24).add(vec2(n3.x,n3.y).sub(.5).mul(2.6)).toVar(),i=floor(p).toVar(),f=fract(p).toVar(),a1=float(9).toVar(),a2=float(9).toVar();
        for(let y=-1;y<2;y++)for(let x=-1;x<2;x++){const q=i.add(vec2(x,y)),k=h2(q.mod(512)),d=length(vec2(x,y).add(vec2(k,k.mul(17.13).fract()).mul(.86)).sub(f));a2.assign(min(a2,max(a1,d)));a1.assign(min(a1,d))}
        cr.assign(joint(a2.sub(a1).mul(.12),.0055).mul(fine).mul(near(42,18)).mul(n3.w.mul(.9).add(.45)).clamp(0,1))})
      .ElseIf(zz.greaterThan(.46).and(dist.lessThan(75)),()=>{const ck=raw(texture(T.galb,rot(xz,.15).div(11)).depth(int(G.roadcrack)).grad(rot(dx,.15).div(11),rot(dy,.15).div(11)));cr.assign(smoothstep(.40,.95,ck.x).mul(smoothstep(.46,.54,zz)).mul(near(75,16)).mul(crk))});
      const broke=fine.mul(pat.oneMinus()).mul(cutT).toVar();t.mulAssign(broke.mul(.14).oneMinus());t.assign(mix(t,vec3(.036,.033,.030),cr.mul(.80)));so.mulAssign(cr.mul(.45).oneMinus());sr.addAssign(broke.mul(.06));shine.mulAssign(broke.mul(.6).oneMinus());
      const tw=n3.x.sub(.5).mul(.022),tar=max(cov(Pt.w.add(tw)).mul(step(-.4,Pt.w)).mul(clamp(float(.05).div(aa),0,1)).mul(fresh.mul(1.2).oneMinus().max(0)),max(joint(sj.add(n3.y.sub(.5).mul(.05)),.028).mul(st).mul(near(170,70)),rub.mul(n3.w.mul(.75).add(.30)).mul(str.w.mul(.4).add(.7)))).clamp(0,1).mul(cutT).toVar();
      t.assign(mix(t,vec3(.036,.034,.032).mul(n3.z.mul(.6).add(.75)),tar.mul(.80)));sr.assign(mix(sr,float(.46),tar.mul(.75)));sg.mulAssign(tar.mul(.7).oneMinus());
      // ---- gutter pan, then sand and grit that washes to the edge and lies in the corners
      const pan=smoothstep(aa,aa.negate(),e.sub(.40)).mul(farT.oneMinus()).mul(clamp(float(.4).div(aa),0,1)).mul(core.mul(.45).add(.35)).toVar();If(pan.greaterThan(.004),()=>{const k=ton(lay(G.concrete_walk,{a:-angle+1.57}),G.concrete_walk,vec3(.190,.175,.150),.75),pc=k.c.mul(n2.x.mul(.2).add(n3.x.mul(.2)).add(.8)).toVar();pc.assign(mix(pc,vec3(.05,.046,.04),max(joint(abs(fract(v.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.006),joint(abs(e.sub(.4)),.009)).mul(.85)));t.assign(mix(t,pc,pan));sg.assign(mix(sg,k.g,pan));sr.assign(mix(sr,k.r,pan));so.assign(mix(so,k.o,pan))});
      const corner=smoothstep(.05,.6,it).mul(smoothstep(3.6,.3,e.add(n2.z.sub(.5).mul(2.4)))).mul(pol.oneMinus()).mul(cutT).toVar(),dust=max(smoothstep(2.6,.05,e.add(n2.z.sub(.5).mul(1.8)).add(str.y.sub(.5).mul(1.4))),corner).mul(n3.w.mul(.6).add(.55)).mul(farT.oneMinus()).toVar();t.assign(mix(t,vec3(.212,.183,.142).mul(n3.x.mul(.3).add(.82)).mul(mix(vec3(1),rel,.5)),sat(dust.mul(winter?.24:.56))));
      const grit=smoothstep(.42,.02,e.add(n3.y.sub(.5).mul(.42)).add(str.x.sub(.5).mul(.3))).mul(n2.y.mul(1.1).add(.25)).mul(farT.oneMinus()).toVar();t.assign(mix(t,vec3(.150,.118,.078).mul(n3.z.mul(.7).add(.6)).mul(rel),sat(grit).mul(.80)));t.mulAssign(smoothstep(.10,.0,e).mul(.45).mul(farT.oneMinus()).oneMinus());sr.assign(mix(sr,float(.96),sat(dust.mul(.5).add(grit.mul(.5)))));shine.mulAssign(sat(dust.add(grit)).oneMinus());
      // weeds in the seam between curb and road, where no wheel comes
      if(!winter){const wd=smoothstep(.16,.02,e.add(n3.w.sub(.5).mul(.22))).mul(smoothstep(.56,.68,n2.z.mul(.6).add(str.z.mul(.4)))).mul(core.mul(-.55).add(1)).mul(near(90,40)).mul(cutT);t.assign(mix(t,mix(vec3(.050,.072,.022),vec3(.150,.130,.060),n3.x).mul(sh.add(.45)),wd.mul(.85)))}
      // ---- paint: chipped off the stones, gone in the wheel tracks, dirty with rubber; the white goes grey, the yellow goes to straw
      const lost=sec.mul(3.7).fract().sub(.42).mul(.30).mul(st),wearP=smoothstep(-.20,.13,sh.sub(.5).mul(.55).add(n3.x.sub(.5).mul(.62)).add(n2.w.sub(.5).mul(.60)).add(.15).sub(wheel.mul(.42)).sub(lost).sub(cr.mul(.8)).sub(tar.mul(.5)).sub(pat.mul(.3))).toVar(),thin=clamp(float(.13).div(aa.mul(1.3)),0,1).toVar(),rag=n3.z.sub(.5).mul(.024).add(sh.sub(.5).mul(.016)).toVar();
      const wp=cov(Pt.x.add(rag)).mul(step(-.4,Pt.x)).mul(mix(thin,float(1),smoothstep(.1,.2,Pt.x))).mul(wearP).toVar(),yp=cov(Pt.y.add(rag)).mul(step(-.4,Pt.y)).mul(thin).mul(wearP).toVar(),gh=vec2(smoothstep(-.115,-.055,Pt.x),smoothstep(-.115,-.055,Pt.y)).mul(smoothstep(.35,.68,n3.y.mul(.5).add(sh.mul(.3)).add(n2.z.mul(.25)))).mul(near(45,15)).mul(.30).toVar(),pv=n2.z.mul(.20).add(.80).mul(mix(vec3(1),rel,.35)).toVar();
      t.assign(mix(t,vec3(.40,.38,.34).mul(pv),gh.x.mul(wp.oneMinus())));t.assign(mix(t,vec3(.36,.27,.12).mul(pv),gh.y.mul(yp.oneMinus())));
      const soot=wheel.mul(.30).oneMinus();t.assign(mix(t,mix(vec3(.60,.59,.56),vec3(.44,.43,.40),sec).mul(pv).mul(soot),wp.mul(.92)));t.assign(mix(t,mix(vec3(.57,.345,.055),vec3(.46,.33,.115),sec).mul(pv).mul(soot),yp.mul(.92)));const pk=max(wp,yp).toVar();sr.assign(mix(sr,float(.58),pk.mul(.8)));sg.mulAssign(pk.mul(.45).oneMinus());
      // ---- where rain stands: along the curb, in the ruts, on sunken repairs
      pool.assign(smoothstep(1.5,.10,e.add(str.x.sub(.5).mul(1.1))).mul(.135).add(trk.mul(.055)).add(pat.mul(.03)).add(broke.mul(.03)).sub(gap.mul(.03)).add(str.y.sub(.5).mul(.10)).mul(cutT));
      put(w,{c:t,g:sg,r:sr,o:so,h:sh});hard.assign(mix(hard,float(1),w))})});
    // ==================================================== curb face, iron, tactile plates
    If(kind.greaterThan(.5).and(kind.lessThan(4.5)),()=>{const y=rd.y,z=rd.z;
      If(kind.lessThan(1.5),()=>{const p=vec2(z,y.mul(1.4).add(xz.x.mul(.2))),l=ton(lay(G.concrete_walk,{p}),G.concrete_walk,vec3(.33,.31,.275),.75),t=l.c.mul(n2.w.mul(.2).add(n3.x.mul(.2)).add(.8)).toVar();
        const low=smoothstep(-.035,-.12,y);t.assign(mix(t,t.mul(vec3(.62,.56,.47)),low.mul(.8)));t.assign(mix(t,vec3(.085,.078,.070),smoothstep(.52,.78,n3.y.mul(.5).add(n2.x.mul(.5))).mul(.45)));t.assign(mix(t,vec3(.055,.05,.045),joint(abs(fract(z.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.007).mul(.85)));
        // broken corners show the stones; tyres leave black streaks along the face
        If(dist.lessThan(60),()=>{const nt=(u,k)=>raw(texture(T.galb,u).depth(int(G.noise)).grad(vec2(dFdx(z),dFdx(y)).mul(k),vec2(dFdy(z),dFdy(y)).mul(k))),a=nt(vec2(z.div(1.9),y.div(1.9)),vec2(1/1.9)),b=nt(vec2(z.div(7),y.div(.55)),vec2(1/7,1/.55)),k=near(60,25);
          const chip=smoothstep(.55,.60,a.x.mul(.7).add(a.y.mul(.3)).add(smoothstep(-.075,-.005,y).mul(.17)).sub(.09)).mul(smoothstep(-.085,-.03,y)).mul(k);t.assign(mix(t,vec3(.155,.128,.100).mul(a.z.mul(.9).add(.55)),chip.mul(.85)));
          const scuff=smoothstep(.56,.70,b.x.mul(.6).add(b.z.mul(.4))).mul(smoothstep(-.13,-.09,y)).mul(smoothstep(-.005,-.03,y)).mul(smoothstep(.42,.58,n2.z)).mul(k);t.assign(mix(t,vec3(.040,.038,.036),scuff.mul(.75)))});
        t.assign(mix(t,vec3(.150,.120,.082),smoothstep(-.095,-.135,y.add(n3.x.sub(.5).mul(.05))).mul(.6)));put(float(1),{...l,c:t});ao.mulAssign(low.mul(.2).oneMinus());hard.assign(1)})
      .ElseIf(kind.lessThan(2.5),()=>{ // cast truncated domes, 60 mm apart
        const u=vec2(rd.x,rd.y),f=fract(u.div(.0605)).sub(.5),r=length(f).mul(.0605),k=near(14,5),dome=smoothstep(.0135,.0085,r),rm=smoothstep(.0085,.0125,r).mul(smoothstep(.0155,.0125,r));const rim=smoothstep(.292,.300,abs(u.y)).max(smoothstep(.595,.603,abs(u.x)));
        const col=vec3(.235,.105,.060).mul(n2.x.mul(.5).add(n3.x.mul(.3)).add(.65));c.assign(mix(col,vec3(.33,.30,.27),dome.mul(.45).mul(k).add(n3.y.mul(.12))));c.mulAssign(rim.mul(.5).oneMinus());const dir=f.div(max(length(f),.001));g.assign(vec2(cos(float(0)),0).mul(0).add(dir.mul(rm.mul(k).mul(-1.1))));ro.assign(.62);met.assign(.25);ao.assign(float(1).sub(k.mul(smoothstep(.02,.013,r).sub(dome)).mul(.35)));hard.assign(1)})
      .ElseIf(kind.lessThan(3.5),()=>{ // manhole: frame, lid, raised grid
        const u=vec2(rd.x,rd.y),r=length(u).toVar(),k=near(24,7),q=fract(rot(u,.785).div(.062)).sub(.5),stud=smoothstep(.36,.28,max(abs(q.x),abs(q.y))),gap=smoothstep(.012,.003,abs(r.sub(.335))),ring=smoothstep(.12,.105,r).mul(smoothstep(.085,.10,r));
        const lid=step(r,.335),col=mix(vec3(.105,.092,.080),vec3(.20,.180,.160),stud.mul(lid).mul(k).mul(.7).add(ring.mul(.4))).mul(n2.y.mul(.4).add(n3.x.mul(.35)).add(.62)).toVar();col.assign(mix(col,vec3(.18,.10,.055),smoothstep(.55,.8,n3.z).mul(.35)));col.assign(mix(col,vec3(.012),gap.mul(.9)));
        // asphalt collar around the frame
        const a=ton(lay(G.asphalt,{k:.6}),G.asphalt,mix(vec3(.066,.065,.064),vec3(.165,.156,.140),smoothstep(.40,.60,n1.z)).mul(n2.w.mul(.3).add(.85)),.6),out=smoothstep(.372,.380,r);c.assign(mix(col,a.c,out));g.assign(mix(q.mul(stud.oneMinus()).mul(k).mul(-1.4).mul(lid),a.g,out));ro.assign(mix(float(.48),a.r,out));met.assign(out.oneMinus().mul(.55));hard.assign(1);ao.assign(gap.mul(.5).oneMinus());If(r.greaterThan(.415),()=>{ro.assign(.9)})})
      .Else(()=>{ // storm grate in the gutter
        const u=vec2(rd.x,rd.y),k=near(30,8),s=abs(fract(u.x.div(.055)).sub(.5)),slot=smoothstep(.20,.27,s.negate().add(.5)).mul(smoothstep(.155,.145,abs(u.y))).mul(smoothstep(.355,.345,abs(u.x))),fr=max(smoothstep(.375,.385,abs(u.x)),smoothstep(.185,.195,abs(u.y)));
        const col=vec3(.12,.105,.092).mul(n3.x.mul(.5).add(.7));c.assign(mix(col,vec3(.006),mix(float(.55),slot,k).mul(fr.oneMinus())));c.assign(mix(c,vec3(.20,.18,.155),fr));ro.assign(.6);met.assign(fr.oneMinus().mul(.4));g.assign(vec2(0));ao.assign(mix(float(1),float(.35),slot.mul(k)));hard.assign(1)})});
    ro.assign(mix(ro,max(ro,mix(float(.90),float(.58),shine)),even)); // tiny bumps too small to see still scatter the light
    If(kind.greaterThan(5.5),()=>{If(kind.lessThan(6.5),()=>{const top=smoothstep(-.004,-.0005,rd.y),rust=vec3(.125,.066,.036).mul(n3.x.mul(.7).add(.55));c.assign(mix(rust,vec3(.50,.49,.47),top.mul(smoothstep(.036,.026,abs(rd.x)))));met.assign(top.mul(.9));ro.assign(mix(float(.92),float(.30),top));g.assign(vec2(0));ao.assign(smoothstep(-.18,-.03,rd.y).mul(.5).add(.5));hard.assign(1)})
      .Else(()=>{const gr=raw(tap(T.galb,G.noise,1/.9,.4)).x.sub(.5);c.assign(vec3(.105,.088,.070).mul(n3.z.mul(.5).add(.75)).mul(gr.mul(1.3).add(1)));c.assign(mix(c,vec3(.10,.062,.038),smoothstep(.22,.05,abs(abs(rd.x).sub(.7525))).mul(.6)));ro.assign(.95);met.assign(0);g.assign(vec2(gr.mul(.5),0));ao.assign(smoothstep(-.12,0,rd.y).mul(.5).add(.5));hard.assign(.3)})});
    // ==================================================== winter
    if(winter){const sA=lay(G.snow,{a:.3}),sP=lay(G.snow_packed,{a:.9}),wr=kind.sub(5).abs().step(.5).oneMinus();
      const road=hard.mul(max(inR.mul(farT.oneMinus()),cov(e).mul(farT))).toVar(),lc=abs(fract(us.div(3.4)).sub(.5)).mul(3.4),drv=smoothstep(.5,1.8,e),st=it.oneMinus();
      const wob=n2.y.sub(.5).mul(.40).add(n1.x.sub(.5).mul(.9)),rut=smoothstep(.80,.08,abs(lc.sub(.82).add(wob.mul(.6))).add(n3.y.sub(.5).mul(.22))).mul(drv).mul(st).add(it.mul(drv).mul(n2.x.mul(.9).add(.1))).toVar();
      const plow=smoothstep(.30,.72,mix(lng.x.mul(.7).add(n2.w.mul(.3)),n1.y,max(max(it,farT),jump)).add(core.mul(.24)).add(ST.z.sub(.45).mul(.30).mul(farT.oneMinus()))).toVar(); // how bare this stretch has been scraped
      const bare=sat(rut.mul(plow.mul(.55).add(.62)).add(plow.sub(.45).mul(1.1).mul(drv))).mul(mix(float(1),float(.7),farT)).toVar();
      const walk=hard.mul(road.oneMinus()).mul(is(5).oneMinus()).toVar();const kept=smoothstep(.30,.75,n1.z.mul(.55).add(n2.x.mul(.45)).add(core.mul(.24))).mul(walk);
      c.assign(mix(c,vec3(.235,.23,.225),hard.mul(.32)));const cover=sat(float(1).sub(road.mul(bare)).sub(kept.mul(.85))).toVar(),k=smoothstep(.22,.78,cover.add(n3.x.sub(.5).mul(.55)).add(n2.w.sub(.5).mul(.4)).sub(h.sub(.5).mul(.25))).mul(max(step(kind,.5),max(max(is(1).mul(.7),is(5)),max(is(7).mul(.55),is(3).mul(step(.378,length(rd.xy))))))).mul(cov(C.z).mul(core).mul(n2.x.mul(.5).add(.1)).oneMinus()).toVar();
      const trod=sat(max(road,walk).add(smoothstep(-.6,-.1,B.z).mul(.5)).add(is(5).mul(.25))).toVar(),dirtk=sat(road.mul(.55).add(rut.mul(.3)).mul(n2.z.mul(.9).add(.3)).add(is(5).mul(n3.y.mul(.5).add(.05)).mul(.55)).add(is(5).mul(smoothstep(.0,.5,rd.x)).mul(.4))).toVar();
      const deep=n1.w.sub(.5).mul(.10).add(1),sc=mix(sA.c.mul(vec3(.90,.93,.97)),sP.c.mul(vec3(.88,.89,.91)),trod).mul(deep).toVar();sc.assign(mix(sc,vec3(.30,.27,.235).mul(n3.x.mul(.5).add(.75)),dirtk.mul(.62)));sc.mulAssign(rut.mul(road).mul(.26).oneMinus()); // pressed grey and smooth where the wheels run
      // straw pokes through where the lawn is thin
      const poke=smoothstep(.70,.86,n2.x.mul(.45).add(h.mul(.45)).add(ng.y.oneMinus().mul(1.3))).mul(hard.oneMinus()).mul(is(5).oneMinus());const kk=k.mul(poke.mul(.75).oneMinus()).toVar();
      const icy=smoothstep(.58,.78,n2.y.mul(.5).add(rut.mul(.42)).add(n1.x.mul(.25))).mul(trod).toVar();
      // salt-damp asphalt between the snow
      const damp=road.mul(kk.oneMinus());c.assign(mix(c,mix(c.mul(.62),vec3(.33,.325,.32),n2.w.mul(.34).add(.06)),damp));ro.assign(mix(ro,ro.mul(.62),damp.mul(plow)));
      c.assign(mix(c,sc,kk));g.assign(mix(g.mul(kk.mul(.8).oneMinus()),mix(sA.g.mul(1.1),sP.g.mul(.9),trod).mul(icy.mul(.6).oneMinus()),kk));ro.assign(mix(ro,mix(mix(sA.r,sP.r,trod),float(.26),icy.mul(.7)),kk));ao.assign(mix(ao,mix(sA.o,sP.o,trod),kk));met.mulAssign(kk.oneMinus());
      // sand from the city truck at crossings and stop lines
      const sand=road.mul(farT.oneMinus()).mul(max(smoothstep(.05,.7,it),ST.w)).mul(smoothstep(.40,.66,n3.y.mul(.55).add(n2.x.mul(.45)))).mul(.62).toVar();c.assign(mix(c,vec3(.185,.142,.094).mul(n3.z.mul(.6).add(.7)),sand));ro.assign(mix(ro,float(.94),sand));
      // sparkle: single grains that catch the sun
      if(hq){const gq=xz.mul(140).toVar(),gi=floor(gq).mod(4096),gf=fract(gq).sub(.5),gh=h2(gi);const gl=step(.985,gh).mul(smoothstep(.45,.2,length(gf))).mul(near(9,3)).mul(kk).mul(trod.oneMinus());g.addAssign(vec2(h2(gi.add(3)),h2(gi.add(7))).sub(.5).mul(gl.mul(1.8)));ro.assign(mix(ro,float(.2),gl))}
      hard.mulAssign(kk.mul(.9).oneMinus())}
    // ==================================================== rain: dark stone, then a damp margin, then standing water along the curb, in the ruts and on sunken repairs
    const wet=U.wet.mul(hard.mul(.75).add(.25)).toVar(),low=n2.x.mul(.46).add(n1.x.mul(.28)).add(n3.x.mul(.26)).sub(h.sub(.5).mul(.06)).add(pool).sub(inR.oneMinus().mul(.045)).sub(.625).add(U.wet.sub(1).mul(.14)).toVar();
    const lies=hard.mul(smoothstep(.985,.997,ng.y)).mul(step(kind,.5)).mul(smoothstep(.05,.5,U.wet)).toVar(),damp=smoothstep(-.10,.0,low).mul(lies).toVar(),pud=smoothstep(.0,.035,low).mul(lies).toVar();
    c.mulAssign(mix(float(1),mix(float(.78),float(.52),hard),wet));c.mulAssign(damp.mul(.26).oneMinus());c.mulAssign(pud.mul(.35).oneMinus());
    ro.assign(mix(ro,mix(mix(ro.mul(.60),ro.mul(.40),damp),float(.06),pud),wet));g.mulAssign(pud.mul(wet).mul(.985).oneMinus());g.mulAssign(damp.mul(wet).mul(.35).oneMinus());
    if(hq){const rp=sin(xz.x.mul(23).add(U.time.mul(2.1)).add(n3.x.mul(9))).add(sin(xz.y.mul(19).sub(U.time.mul(1.7)).add(n3.y.mul(9)))).mul(.004);g.addAssign(vec2(rp,rp.negate()).mul(pud))}
    if(mirror){const got=vec4(0).toVar();If(pud.mul(wet).greaterThan(.03).and(dist.lessThan(80)),()=>{got.assign(mirror(pw,normalize(vec3(g.x.negate(),1,g.y.negate())))).mulAssign(near(80,50))});
      const f=pud.mul(wet).mul(got.w).toVar();pE.assign(got.xyz.mul(f));ao.assign(mix(ao,mix(float(.80),float(0),got.w),pud.mul(wet)))}
    else ao.assign(mix(ao,float(.42),pud)); // the street mirrors dark fronts more than open sky: let less of the sky in
    g.mulAssign(smoothstep(140,25,dist).mul(.75).add(.25));
    // a little of the scan's own shade goes into sunlight too
    c.mulAssign(mix(float(1),ao,float(.45)));
    pR.assign(vec4(clamp(ro,.03,1),ao,met,0));const nn=normalize(ng.sub(vec3(g.x,0,g.y)));pN.assign(nn);
    return vec4(max(c,vec3(.003)),1)})();
  m.roughnessNode=pR.x;m.metalnessNode=pR.z;m.aoNode=pR.y;m.normalNode=pN.transformNormalByViewMatrix(cameraViewMatrix);
  if(mirror)m.emissiveNode=pE;return m}
