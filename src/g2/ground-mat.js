// One material for the whole ground. Geometry says road or not, curb, iron; the distance fields say what the surface is; the scans say how it looks up close.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,property,uniform,varying,texture,float,int,vec2,vec3,vec4,mix,smoothstep,step,clamp,normalize,normalWorldGeometry,positionWorld,positionView,cameraViewMatrix,screenCoordinate,interleavedGradientNoise,dot,max,min,abs,fract,floor,sin,cos,sqrt,pow,exp,length,select,dFdx,dFdy,fwidth} from 'three/tsl';
import {T,G,GTILE} from './tex.js';
import {U} from './env.js';
import {RNG} from './ground-bake.js';
const LW=vec3(.2126,.7152,.0722);
export function groundMaterial(F,{q=2,winter=false,angle=0,pebble=null}={}){
  const m=new THREE.MeshStandardNodeMaterial({metalness:0});const pR=property('vec4','gR'),pN=property('vec3','gN'); // rough, ao, metal
  const hq=q>0,sat=v=>clamp(v,0,1),h1=n=>fract(sin(n).mul(43758.5453)),h2=p=>fract(sin(dot(p,vec2(12.9898,78.233))).mul(43758.5453));
  const rd=attribute('rd','vec4'),ex=attribute('ex','vec4');
  m.colorNode=Fn(()=>{
    const pw=positionWorld,xz=pw.xz.toVar(),dx=dFdx(xz).toVar(),dy=dFdy(xz).toVar(),dist=length(positionView).toVar(),ng=normalWorldGeometry.toVar();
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
    const avg=id=>texture(T.galb,vec2(.5)).depth(int(id)).level(12).rgb,ton=(l,id,tone,k=.8)=>({...l,c:mix(pow(max(l.c.div(max(avg(id),vec3(.004))),vec3(.02)),vec3(k)),vec3(1),even).mul(tone)});
    // noise drawn out along the street: tyre and plough marks, water runs
    const sv=vec2(rd.y.div(5.5),rd.z.div(70)).toVar(),sx=clamp(dFdx(sv),vec2(-.2),vec2(.2)).toVar(),sy=clamp(dFdy(sv),vec2(-.2),vec2(.2)).toVar();
    const vl=vec2(age.mul(7.3),rd.z.div(190)).toVar(),lng=raw(texture(T.galb,vl).depth(int(G.noise)).grad(vec2(0,sx.y.mul(.37)),vec2(0,sy.y.mul(.37)))).toVar(); // one value per stretch of street
    // where the two halves of a street meet, "metres along" jumps inside one square of the grid: 1 there
    const jump=max(step(length(dFdx(xz)).mul(1.5).add(1e-4),abs(dFdx(rd.z))),step(length(dFdy(xz)).mul(1.5).add(1e-4),abs(dFdy(rd.z)))).toVar();
    // ---- fields
    const A=vec4(-3).toVar(),B=vec4(-3).toVar(),C=vec4(-3).toVar(),D=vec4(-16).toVar(),Pt=vec4(-.5,-.5,0,-.5).toVar();
    const S1=F.S1,S0=F.S0,h0=S0*F.t0/2,hh1=S1*F.t1/2,dz=interleavedGradientNoise(screenCoordinate.xy).mul(.05);
    const q0=xz.sub(F.c0).div(h0).toVar(),q1=xz.sub(F.c1).div(hh1).toVar(),l0=max(abs(q0.x),abs(q0.y)).add(dz),l1=max(abs(q1.x),abs(q1.y)).add(dz);
    const smp=(tex,q,x,y,s,W,H,R)=>texture(tex.texture,q.mul(.5).add(.5).mul(s).add(vec2(x,y)).div(vec2(W,H))).level(0).sub(.5).mul(2*R);
    const uW=clamp(xz.sub(vec2(F.org.x,F.org.y)).div(vec2(F.ext.x,F.ext.y)),.001,.999).toVar(),city=(i)=>texture(F.W.texture,vec2(uW.x,uW.y.add(i).div(3))).level(0).sub(.5).mul(2*RNG.city);
    const four=(tex,q,s)=>{[A,B,C,D].forEach((v,i)=>v.assign(smp(tex,q,(i&1)*s,(i>>1)*s,s,s*2,s*2,RNG.near)))};
    If(l0.lessThan(.98),()=>{four(F.N,q0,S0)}).ElseIf(l1.lessThan(.98),()=>{four(F.F,q1,S1)})
    .Else(()=>{A.assign(city(0));B.assign(city(1));D.assign(city(2))});
    const s0=F.SP*F.sp0/2,s1=F.SP*F.sp1/2,r0=xz.sub(F.p0).div(s0).toVar(),r1=xz.sub(F.p1).div(s1).toVar(),m0=max(abs(r0.x),abs(r0.y)),m1=max(abs(r1.x),abs(r1.y)).toVar();
    const pt=(q,i)=>{const t=texture(F.P.texture,q.mul(.5).add(.5).add(vec2(i,0)).div(vec2(2,1))).level(0);return vec4(t.x.sub(.5),t.y.sub(.5),t.z,t.w.sub(.5))};
    If(m0.lessThan(.985),()=>{Pt.assign(pt(r0,0))}).ElseIf(m1.lessThan(.985),()=>{Pt.assign(pt(r1,1));Pt.z.assign(0)});
    const farT=step(50,rd.x).toVar(),e=mix(rd.x,A.x,farT).toVar(),us=rd.y,v=rd.z,it=mix(rd.w,float(1),farT).toVar();
    // ---- result
    const c=vec3(.3).toVar(),g=vec2(0).toVar(),ro=float(.9).toVar(),ao=float(1).toVar(),h=float(.5).toVar(),hard=float(0).toVar(),met=float(0).toVar();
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
        const shore=rd.w.mul(smoothstep(2.3,.25,pw.y.add(n1.x.sub(.5).mul(1.6)).add(n2.x.sub(.5).mul(.7)))).toVar(),bd=max(bare,shore).toVar();
        If(bd.greaterThan(.01),()=>{const d=ton(lay(G.dirt,{a:.7}),G.dirt,vec3(.150,.127,.088),.8),k=smoothstep(-.28,.28,bd.sub(.5).add(d.h.sub(h).mul(.3)).add(n3.z.sub(.5).mul(.35))).toVar();const dc=d.c.mul(mix(vec3(1),vec3(.82,.80,.74),shore)).toVar();
          const sd=ton(lay(G.sand,{a:.2}),G.sand,vec3(.29,.25,.19),.8),sw=smoothstep(.35,.7,shore.mul(.8).add(n1.w.sub(.5).mul(.8)));dc.assign(mix(dc,sd.c,sw));put(k,{...d,c:dc,g:mix(d.g,sd.g,sw)});
          const wetl=smoothstep(.55,.02,pw.y.add(n2.x.sub(.5).mul(.3))).mul(rd.w);c.mulAssign(mix(1,.45,wetl));ro.assign(mix(ro,float(.32),wetl))});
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
        const r1=h2(id),r2=h2(id.add(17.3)),fade=near(90,30);t.mulAssign(mix(1,r1.mul(.17).add(.915),fade));t.assign(mix(t,t.mul(vec3(1.16,1.14,1.12)),step(.90,r2).mul(fade)));t.assign(mix(t,t.mul(vec3(.80,.79,.77)),step(r2,.07).mul(fade)));
        const jl=joint(jd,.006),bev=smoothstep(.030,.008,jd).mul(near(22,6));
        // stains: drips by the walls, tyre-black near the curb, gum, leaves of rust
        t.mulAssign(n1.w.sub(.5).mul(.16).add(n2.x.sub(.5).mul(.16)).add(n3.z.sub(.5).mul(.12)).add(1));
        t.assign(mix(t,t.mul(vec3(.62,.57,.50)),smoothstep(.60,.80,n2.y.mul(.7).add(n3.x.mul(.3))).mul(.38)));
        const wall=smoothstep(-.55,-.02,B.w);t.mulAssign(wall.mul(n3.x.mul(.5).add(.25)).oneMinus());t.assign(mix(t,vec3(.26,.225,.175),smoothstep(-.7,-.1,e).mul(n2.z).mul(.30).mul(farT.oneMinus())));
        if(hq){const gc=xz.div(.62),gi=floor(gc),gp=fract(gc).sub(.5).sub(vec2(h2(gi),h2(gi.add(9))).sub(.5).mul(.7)),gum=smoothstep(.034,.020,length(gp).mul(.62).add(n3.w.mul(.012))).mul(step(.90,h2(gi.add(31)))).mul(core).mul(near(20,8));t.assign(mix(t,t.mul(.5),gum.mul(.6)))}
        const ck=raw(tap(T.galb,G.roadcrack,1/6.3,.7)),cr=ck.x.mul(smoothstep(.50,.68,n1.y.mul(.5).add(n2.w.mul(.5)))).mul(near(70,18)).mul(core.mul(.5).add(.5)).toVar();t.assign(mix(t,vec3(.055,.050,.044),cr.mul(.8)));
        t.assign(mix(t,vec3(.060,.054,.046),jl.mul(.86)));t.mulAssign(bev.mul(.10).oneMinus());
        put(w,{...l,c:t,g:l.g,r:sat(l.r.sub(.03)),o:l.o.mul(bev.mul(.35).oneMinus())});hard.assign(mix(hard,float(1),w))};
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
      If(cb.greaterThan(.004),()=>{const l=conc(null,.93),t=vec3(l.c).mul(n2.w.mul(.2).add(n3.x.mul(.16)).add(.82)).toVar();const j=joint(abs(fract(v.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.006);t.assign(mix(t,vec3(.06,.055,.048),j.mul(.8)));t.assign(mix(t,vec3(.085,.08,.075),smoothstep(.52,.75,n3.y.mul(.6).add(n2.x.mul(.4))).mul(smoothstep(-.1,0,e)).mul(.5)));t.assign(mix(t,vec3(.06,.055,.048),joint(abs(e.add(.17)),.005).mul(.8)));put(cb,{...l,c:t});hard.assign(mix(hard,float(1),cb))});
      hard.mulAssign(float(1))});
    ro.assign(max(ro,hard.oneMinus().mul(.93)));
    // ==================================================== the road
    If(inR.greaterThan(.5).and(kind.lessThan(.5)).and(farT.lessThan(.5)).or(farT.greaterThan(.5).and(e.greaterThan(-4))),()=>{
      const w=mix(float(1),cov(e,1),farT).toVar();If(w.greaterThan(.004),()=>{
      const cutT=farT.oneMinus(),ageF=near(300,170).mul(cutT).toVar(),fresh=smoothstep(.80,.84,age).mul(.6).mul(ageF).mul(it.oneMinus()).toVar(),worn=smoothstep(.45,.05,age).mul(ageF).toVar();
      const a=ton(lay(G.asphalt_old,{a:.5}),G.asphalt_old,vec3(1),.62),b=ton(lay(G.asphalt,{k:.83,a:1.9}),G.asphalt,vec3(1),.62),bm=smoothstep(.38,.62,n2.y.mul(.55).add(n1.x.mul(.45))).toVar();
      const rel=mix(a.c,b.c,bm).toVar(),sg=mix(a.g,b.g,bm).toVar(),sr=mix(a.r,b.r,bm).toVar(),so=mix(a.o,b.o,bm).toVar(),sh=mix(a.h,b.h,bm).toVar();
      if(hq){const f=ton(lay(G.asphalt,{k:.31,a:.8}),G.asphalt,vec3(1),.5),k=near(8,2).mul(.7);rel.mulAssign(mix(vec3(1),f.c,k));sg.addAssign(f.g.mul(k.mul(.5)))}
      // the tone of a prairie street: grey-brown, bleached, dusted with last winter's sand; an overlay is darker for a few years
      const st=it.oneMinus().toVar(),str=raw(texture(T.galb,sv).depth(int(G.noise)).grad(sx,sy)).toVar(),stk=mix(float(.5),str.x.mul(.6).add(str.y.mul(.4)),st).toVar();
      const t=mix(vec3(.122,.113,.101),vec3(.070,.068,.065),fresh).mul(mix(vec3(dot(rel,LW)),rel,.6)).toVar();
      t.mulAssign(stk.sub(.5).mul(.34).add(n1.x.sub(.5).mul(.16)).add(n2.x.sub(.5).mul(.07)).add(n0.z.sub(.5).mul(.22)).add(1));
      // lanes: two polished wheel tracks each, oil down the middle; the parking strip stays pale and sandy
      const lc=abs(fract(us.div(3.4)).sub(.5)).mul(3.4).toVar(),drv=max(smoothstep(lane.add(.7),lane.sub(.7),us.add(stk.sub(.5).mul(.9)).add(n2.x.sub(.5).mul(.6))),it).mul(smoothstep(.4,1.6,e)).mul(cutT).toVar(),trk=smoothstep(.50,.05,abs(lc.sub(.82).add(n2.y.sub(.5).mul(.22)))).mul(drv).mul(st).toVar(),oil=smoothstep(.62,.0,lc.add(str.z.sub(.5).mul(.5))).mul(drv).mul(st).toVar();
      t.mulAssign(drv.mul(.08).oneMinus());t.mulAssign(trk.mul(.09).oneMinus());t.mulAssign(oil.mul(str.y.mul(.22).add(.05)).oneMinus());sr.subAssign(trk.mul(.09));
      const pkz=drv.oneMinus().mul(cutT).toVar();t.assign(mix(t,vec3(.178,.159,.131).mul(rel),pkz.mul(n2.w.mul(.5).add(n1.x.mul(.3)).add(.05)).mul(fresh.oneMinus())));
      const spot=smoothstep(.60,.86,n3.y.mul(.5).add(n2.w.mul(.5))).mul(pkz).mul(smoothstep(.45,.62,n2.y)).toVar();t.mulAssign(spot.mul(.42).oneMinus());sr.subAssign(spot.mul(.15));
      // utility cuts: a shade newer, straight edges, sealed seam
      const pq=vec2(us.div(3.1),v.div(8.3)).toVar(),ci=floor(pq),pf=fract(pq),hp=h2(ci.add(floor(age.mul(40)))).toVar(),pe=min(min(pf.x,pf.x.oneMinus()).mul(3.1).sub(hp.mul(7.3).fract().mul(.7)),min(pf.y,pf.y.oneMinus()).mul(8.3).sub(hp.mul(3.1).fract().mul(3.2))).toVar(),pg=step(.90,hp).mul(st).mul(near(120,45)).mul(cutT).toVar(),pp=cov(pe).mul(pg);
      t.mulAssign(mix(vec3(1),mix(vec3(.72,.73,.74),vec3(1.12,1.10,1.07),step(.5,hp.mul(31).fract())),pp.mul(.8)));const rim=smoothstep(.030,.010,abs(pe.sub(.01))).mul(pg).mul(clamp(float(.05).div(aa),0,1));
      // cracks: hairline maps where the road is tired, sealed ones everywhere
      const ck=raw(tap(T.galb,G.roadcrack,1/11,.15)).toVar(),tired=smoothstep(.46,.72,n1.w.mul(.6).add(n2.y.mul(.4)).add(worn.mul(.16)).sub(fresh.mul(.5))).toVar(),cr=smoothstep(.45,.95,ck.x).mul(tired).mul(near(60,14)).mul(pp.oneMinus()).toVar();
      t.assign(mix(t,vec3(.048,.044,.040),cr.mul(.62)));so.mulAssign(cr.mul(.4).oneMinus());
      const tw=n3.x.sub(.5).mul(.016),tar=max(cov(Pt.w.add(tw)).mul(step(-.4,Pt.w)).mul(clamp(float(.05).div(aa),0,1)).mul(fresh.mul(1.6).oneMinus().max(0)),rim.mul(.6)).mul(cutT).toVar();
      t.assign(mix(t,vec3(.043,.041,.039).mul(n3.z.mul(.6).add(.75)),tar.mul(.80)));sr.assign(mix(sr,float(.5),tar.mul(.7)));sg.mulAssign(tar.mul(.7).oneMinus());
      // gutter pan, then sand and grit that washes to the edge
      const pan=smoothstep(aa,aa.negate(),e.sub(.40)).mul(farT.oneMinus()).mul(clamp(float(.4).div(aa),0,1)).mul(core.mul(.45).add(.35)).toVar();If(pan.greaterThan(.004),()=>{const k=ton(lay(G.concrete_walk,{a:-angle+1.57}),G.concrete_walk,vec3(.190,.175,.150),.75),pc=k.c.mul(n2.x.mul(.2).add(n3.x.mul(.2)).add(.8)).toVar();pc.assign(mix(pc,vec3(.05,.046,.04),max(joint(abs(fract(v.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.006),joint(abs(e.sub(.4)),.009)).mul(.85)));t.assign(mix(t,pc,pan));sg.assign(mix(sg,k.g,pan));sr.assign(mix(sr,k.r,pan));so.assign(mix(so,k.o,pan))});
      const dust=smoothstep(2.6,.05,e.add(n2.z.sub(.5).mul(1.6))).mul(n3.w.mul(.6).add(.55)).mul(farT.oneMinus()).toVar();t.assign(mix(t,vec3(.195,.168,.130).mul(n3.x.mul(.3).add(.82)),dust.mul(winter?.2:.40)));const grit=smoothstep(.34,.02,e.add(n3.y.sub(.5).mul(.3))).mul(n2.y.add(.2)).mul(farT.oneMinus());t.assign(mix(t,vec3(.150,.118,.078).mul(n3.z.mul(.7).add(.6)),sat(grit).mul(.65)));t.mulAssign(smoothstep(.10,.0,e).mul(.45).mul(farT.oneMinus()).oneMinus());
      // paint: chipped off the stones, thin in the wheel tracks
      const old=sh.sub(.5).mul(.55).add(n3.x.sub(.5).mul(.5)).add(n2.w.sub(.5).mul(.55)).toVar(),wearP=smoothstep(-.22,.12,old.add(.12).sub(trk.mul(.20)).sub(it.mul(.06)).sub(cr.mul(.6)).sub(tar.mul(.25))).toVar(),thin=clamp(float(.13).div(aa.mul(1.3)),0,1);
      const wp=cov(Pt.x.add(n3.z.sub(.5).mul(.010))).mul(step(-.4,Pt.x)).mul(mix(thin,float(1),smoothstep(.1,.2,Pt.x))).mul(wearP).toVar(),yp=cov(Pt.y.add(n3.z.sub(.5).mul(.010))).mul(step(-.4,Pt.y)).mul(thin).mul(wearP).toVar();
      t.assign(mix(t,vec3(.62,.61,.58).mul(n2.z.mul(.22).add(.80)),wp.mul(.88)));t.assign(mix(t,vec3(.62,.355,.045).mul(n2.z.mul(.22).add(.80)),yp.mul(.90)));const pk=max(wp,yp);sr.assign(mix(sr,float(.62),pk.mul(.8)));sg.mulAssign(pk.mul(.45).oneMinus());
      put(w,{c:t,g:sg,r:sr,o:so,h:sh});hard.assign(mix(hard,float(1),w))})});
    // ==================================================== curb face, iron, tactile plates
    If(kind.greaterThan(.5).and(kind.lessThan(4.5)),()=>{const y=rd.y,z=rd.z;
      If(kind.lessThan(1.5),()=>{const p=vec2(z,y.mul(1.4).add(xz.x.mul(.2))),l=ton(lay(G.concrete_walk,{p}),G.concrete_walk,vec3(.33,.31,.275),.75),t=l.c.mul(n2.w.mul(.2).add(n3.x.mul(.2)).add(.8)).toVar();
        const low=smoothstep(-.035,-.12,y);t.assign(mix(t,t.mul(vec3(.62,.56,.47)),low.mul(.8)));t.assign(mix(t,vec3(.085,.078,.070),smoothstep(.52,.78,n3.y.mul(.5).add(n2.x.mul(.5))).mul(.45)));t.assign(mix(t,vec3(.055,.05,.045),joint(abs(fract(z.div(3.05)).sub(.5)).sub(.5).abs().mul(3.05),.007).mul(.85)));put(float(1),{...l,c:t});ao.mulAssign(low.mul(.2).oneMinus());hard.assign(1)})
      .ElseIf(kind.lessThan(2.5),()=>{ // cast truncated domes, 60 mm apart
        const u=vec2(rd.x,rd.y),f=fract(u.div(.0605)).sub(.5),r=length(f).mul(.0605),k=near(14,5),dome=smoothstep(.0135,.0085,r),rm=smoothstep(.0085,.0125,r).mul(smoothstep(.0155,.0125,r));const rim=smoothstep(.292,.300,abs(u.y)).max(smoothstep(.595,.603,abs(u.x)));
        const col=vec3(.235,.105,.060).mul(n2.x.mul(.5).add(n3.x.mul(.3)).add(.65));c.assign(mix(col,vec3(.33,.30,.27),dome.mul(.45).mul(k).add(n3.y.mul(.12))));c.mulAssign(rim.mul(.5).oneMinus());const dir=f.div(max(length(f),.001));g.assign(vec2(cos(float(0)),0).mul(0).add(dir.mul(rm.mul(k).mul(-1.1))));ro.assign(.62);met.assign(.25);ao.assign(float(1).sub(k.mul(smoothstep(.02,.013,r).sub(dome)).mul(.35)));hard.assign(1)})
      .ElseIf(kind.lessThan(3.5),()=>{ // manhole: frame, lid, raised grid
        const u=vec2(rd.x,rd.y),r=length(u).toVar(),k=near(24,7),q=fract(rot(u,.785).div(.062)).sub(.5),stud=smoothstep(.36,.28,max(abs(q.x),abs(q.y))),gap=smoothstep(.012,.003,abs(r.sub(.335))),ring=smoothstep(.12,.105,r).mul(smoothstep(.085,.10,r));
        const lid=step(r,.335),col=mix(vec3(.105,.092,.080),vec3(.20,.180,.160),stud.mul(lid).mul(k).mul(.7).add(ring.mul(.4))).mul(n2.y.mul(.4).add(n3.x.mul(.35)).add(.62)).toVar();col.assign(mix(col,vec3(.18,.10,.055),smoothstep(.55,.8,n3.z).mul(.35)));col.assign(mix(col,vec3(.012),gap.mul(.9)));
        // asphalt collar around the frame
        const a=ton(lay(G.asphalt,{k:.6}),G.asphalt,vec3(.12,.113,.104),.6),out=smoothstep(.372,.380,r);c.assign(mix(col,a.c,out));g.assign(mix(q.mul(stud.oneMinus()).mul(k).mul(-1.4).mul(lid),a.g,out));ro.assign(mix(float(.48),a.r,out));met.assign(out.oneMinus().mul(.55));hard.assign(1);ao.assign(gap.mul(.5).oneMinus());If(r.greaterThan(.415),()=>{ro.assign(.9)})})
      .Else(()=>{ // storm grate in the gutter
        const u=vec2(rd.x,rd.y),k=near(30,8),s=abs(fract(u.x.div(.055)).sub(.5)),slot=smoothstep(.20,.27,s.negate().add(.5)).mul(smoothstep(.155,.145,abs(u.y))).mul(smoothstep(.355,.345,abs(u.x))),fr=max(smoothstep(.375,.385,abs(u.x)),smoothstep(.185,.195,abs(u.y)));
        const col=vec3(.12,.105,.092).mul(n3.x.mul(.5).add(.7));c.assign(mix(col,vec3(.006),mix(float(.55),slot,k).mul(fr.oneMinus())));c.assign(mix(c,vec3(.20,.18,.155),fr));ro.assign(.6);met.assign(fr.oneMinus().mul(.4));g.assign(vec2(0));ao.assign(mix(float(1),float(.35),slot.mul(k)));hard.assign(1)})});
    ro.assign(mix(ro,max(ro,float(.86)),even)); // tiny bumps too small to see still scatter the light
    If(kind.greaterThan(5.5),()=>{If(kind.lessThan(6.5),()=>{const top=smoothstep(-.004,-.0005,rd.y),rust=vec3(.125,.066,.036).mul(n3.x.mul(.7).add(.55));c.assign(mix(rust,vec3(.50,.49,.47),top.mul(smoothstep(.036,.026,abs(rd.x)))));met.assign(top.mul(.9));ro.assign(mix(float(.92),float(.30),top));g.assign(vec2(0));ao.assign(smoothstep(-.18,-.03,rd.y).mul(.5).add(.5));hard.assign(1)})
      .Else(()=>{const gr=raw(tap(T.galb,G.noise,1/.9,.4)).x.sub(.5);c.assign(vec3(.105,.088,.070).mul(n3.z.mul(.5).add(.75)).mul(gr.mul(1.3).add(1)));c.assign(mix(c,vec3(.10,.062,.038),smoothstep(.22,.05,abs(abs(rd.x).sub(.7525))).mul(.6)));ro.assign(.95);met.assign(0);g.assign(vec2(gr.mul(.5),0));ao.assign(smoothstep(-.12,0,rd.y).mul(.5).add(.5));hard.assign(.3)})});
    // ==================================================== winter
    if(winter){const sA=lay(G.snow,{a:.3}),sP=lay(G.snow_packed,{a:.9}),wr=kind.sub(5).abs().step(.5).oneMinus();
      const road=hard.mul(max(inR.mul(farT.oneMinus()),cov(e).mul(farT))).toVar(),lc=abs(fract(us.div(3.4)).sub(.5)).mul(3.4),drv=smoothstep(.5,1.8,e),st=it.oneMinus();
      const wob=n2.y.sub(.5).mul(.40).add(n1.x.sub(.5).mul(.9)),rut=smoothstep(.80,.08,abs(lc.sub(.82).add(wob.mul(.6))).add(n3.y.sub(.5).mul(.22))).mul(drv).mul(st).add(it.mul(drv).mul(n2.x.mul(.9).add(.1))).toVar();
      const plow=smoothstep(.30,.72,mix(lng.x.mul(.7).add(n2.w.mul(.3)),n1.y,max(max(it,farT),jump)).add(core.mul(.24))).toVar(); // how bare this stretch has been scraped
      const bare=sat(rut.mul(plow.mul(.55).add(.62)).add(plow.sub(.45).mul(1.1).mul(drv))).mul(mix(float(1),float(.7),farT)).toVar();
      const walk=hard.mul(road.oneMinus()).mul(is(5).oneMinus()).toVar();const kept=smoothstep(.30,.75,n1.z.mul(.55).add(n2.x.mul(.45)).add(core.mul(.24))).mul(walk);
      c.assign(mix(c,vec3(.235,.23,.225),hard.mul(.32)));const cover=sat(float(1).sub(road.mul(bare)).sub(kept.mul(.85))).toVar(),k=smoothstep(.22,.78,cover.add(n3.x.sub(.5).mul(.55)).add(n2.w.sub(.5).mul(.4)).sub(h.sub(.5).mul(.25))).mul(max(step(kind,.5),max(max(is(1).mul(.7),is(5)),is(7).mul(.55)))).mul(cov(C.z).mul(core).mul(n2.x.mul(.5).add(.1)).oneMinus()).toVar();
      const trod=sat(max(road,walk).add(smoothstep(-.6,-.1,B.z).mul(.5)).add(is(5).mul(.25))).toVar(),dirtk=sat(road.mul(.55).add(rut.mul(.3)).mul(n2.z.mul(.9).add(.3)).add(is(5).mul(n3.y.mul(.5).add(.05)).mul(.55)).add(is(5).mul(smoothstep(.0,.5,rd.x)).mul(.4))).toVar();
      const deep=n1.w.sub(.5).mul(.10).add(1),sc=mix(sA.c.mul(vec3(.90,.93,.97)),sP.c.mul(vec3(.88,.89,.91)),trod).mul(deep).toVar();sc.assign(mix(sc,vec3(.30,.27,.235).mul(n3.x.mul(.5).add(.75)),dirtk.mul(.62)));
      // straw pokes through where the lawn is thin
      const poke=smoothstep(.70,.86,n2.x.mul(.45).add(h.mul(.45)).add(ng.y.oneMinus().mul(1.3))).mul(hard.oneMinus()).mul(is(5).oneMinus());const kk=k.mul(poke.mul(.75).oneMinus()).toVar();
      const icy=smoothstep(.58,.78,n2.y.mul(.5).add(rut.mul(.28)).add(n1.x.mul(.25))).mul(trod).toVar();
      // salt-damp asphalt between the snow
      const damp=road.mul(kk.oneMinus());c.assign(mix(c,mix(c.mul(.62),vec3(.33,.325,.32),n2.w.mul(.34).add(.06)),damp));ro.assign(mix(ro,ro.mul(.62),damp.mul(plow)));
      c.assign(mix(c,sc,kk));g.assign(mix(g.mul(kk.mul(.8).oneMinus()),mix(sA.g.mul(1.1),sP.g.mul(.9),trod).mul(icy.mul(.6).oneMinus()),kk));ro.assign(mix(ro,mix(mix(sA.r,sP.r,trod),float(.26),icy.mul(.7)),kk));ao.assign(mix(ao,mix(sA.o,sP.o,trod),kk));met.mulAssign(kk.oneMinus());
      // sparkle: single grains that catch the sun
      if(hq){const gq=xz.mul(140).toVar(),gi=floor(gq).mod(4096),gf=fract(gq).sub(.5),gh=h2(gi);const gl=step(.985,gh).mul(smoothstep(.45,.2,length(gf))).mul(near(9,3)).mul(kk).mul(trod.oneMinus());g.addAssign(vec2(h2(gi.add(3)),h2(gi.add(7))).sub(.5).mul(gl.mul(1.8)));ro.assign(mix(ro,float(.2),gl))}
      hard.mulAssign(kk.mul(.9).oneMinus())}
    // ==================================================== rain: dark stone, water in the low spots and gutters
    const wet=U.wet.mul(hard.mul(.75).add(.25)).toVar(),low=n2.x.mul(.52).add(n1.x.mul(.30)).add(n3.x.mul(.18)).sub(h.sub(.5).mul(.08)).add(smoothstep(.9,.05,e).mul(inR).mul(.12)).sub(inR.oneMinus().mul(.045)).toVar();
    const pud=smoothstep(.60,.70,low.add(U.wet.sub(1).mul(.30))).mul(hard).mul(smoothstep(.985,.997,ng.y)).mul(step(kind,.5)).mul(smoothstep(.05,.5,U.wet)).toVar();
    c.mulAssign(mix(float(1),mix(float(.78),float(.50),hard),wet));c.mulAssign(pud.mul(.5).oneMinus());ro.assign(mix(ro,mix(ro.mul(.52),float(.09),pud),wet));g.mulAssign(pud.mul(wet).mul(.985).oneMinus());ao.assign(mix(ao,float(.42),pud)); // the street mirrors dark fronts more than open sky: let less of the sky in
    if(hq){const rp=sin(xz.x.mul(23).add(U.time.mul(2.1)).add(n3.x.mul(9))).add(sin(xz.y.mul(19).sub(U.time.mul(1.7)).add(n3.y.mul(9)))).mul(.006);g.addAssign(vec2(rp,rp.negate()).mul(pud))}
    g.mulAssign(smoothstep(140,25,dist).mul(.75).add(.25));
    // a little of the scan's own shade goes into sunlight too
    c.mulAssign(mix(float(1),ao,float(.45)));
    pR.assign(vec4(clamp(ro,.03,1),ao,met,0));const nn=normalize(ng.sub(vec3(g.x,0,g.y)));pN.assign(nn);
    return vec4(max(c,vec3(.003)),1)})();
  m.roughnessNode=pR.x;m.metalnessNode=pR.z;m.aoNode=pR.y;m.normalNode=pN.transformNormalByViewMatrix(cameraViewMatrix);
  return m}
