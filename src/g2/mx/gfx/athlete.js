// createAthlete: see docs/CONTRACT.md. lean > 0 leans to the rider's right (-X), same sign as rotation.z. look = world point.
// moto, sled, driver: the group origin is the seat (vehicle.seat.add(athlete.group)); opts.mount {bar:[x,y,z],peg:[x,y,z]} (left side, seat space) overrides the contact points.
import * as THREE from 'three/webgpu';
import {Builder} from './athlete-mesh.js';
import {buildBody} from './athlete-body.js';
import {buildGear} from './athlete-gear.js';
import {makeMaterial} from './athlete-mat.js';
import {BONES,B,DX,DY,SH,UA,FA,HIP,TH,SN,WR,EL,KN,AN} from './athlete-rig.js';
import {POSE,GRAB,TRICK,EXTRA,NCH,I,mixp} from './athlete-pose.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),{sin,cos,PI,abs,max,min,exp}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ez=t=>t*t*(3-2*t);
const cache=new Map();
function geometry(sport,lod,variant,o){const k=[sport,lod,variant,o.bareLeg?1:0].join();let r=cache.get(k);if(r)return r;const bl=new Builder(),stats=o.stats;buildBody(sport,lod,bl,{variant,bld:bl,stats});const body=bl.i.length/3,gear=buildGear(sport,lod,bl,{});r={geo:bl.build(),gear,body,tris:bl.i.length/3};r.geo.boundingSphere=new THREE.Sphere(V(0,.9,0),2.2);r.geo.boundingBox=new THREE.Box3(V(-1.2,-.6,-1.6),V(1.2,2.4,1.6));cache.set(k,r);return r}
// contact points measured on vehicles.js (relative to vehicle.seat)
const MOUNT={moto:{bar:[.335,.224,.445],peg:[.2,-.53,.13]},sled:{bar:[.316,.344,.196],peg:[.3,-.47,.3]},driver:{bar:[.165,.43,.51],peg:[.1,-.12,.8]}};
// bind bases
const m4=new THREE.Matrix4(),b0=V(),b1=V(),b2=V();
const basis=(q,d,n)=>{b0.copy(d).normalize();b1.copy(n).addScaledVector(b0,-n.dot(b0)).normalize();b2.crossVectors(b0,b1);m4.makeBasis(b0,b1,b2);return q.setFromRotationMatrix(m4)};
const BI={};for(const[c,s]of[['L',1],['R',-1]]){const d=V(s*DX,DY,0),n=V().crossVectors(d,V(0,0,-1)),l=V(s*(KN[0]-HIP[0]),KN[1]-HIP[1],0).normalize(),l2=V(s*(AN[0]-KN[0]),AN[1]-KN[1],0).normalize(),pn=V(s*DY,-DX,0);
 BI[c]={s,arm:basis(Q(),d,n).invert(),th:basis(Q(),l,V().crossVectors(l,V(0,0,1))).invert(),sh:basis(Q(),l2,V().crossVectors(l2,V(0,0,1))).invert(),hand:basis(Q(),d,pn).invert(),d:d.clone(),grip:V(s*DX*.083+pn.x*.028,DY*.083+pn.y*.028,0),ax:V(0,0,-s),sho:V(s*(SH[0]-.03),SH[1]-1.44,SH[2]),cla:V(s*.03,1.44-1.32,.01),hip:V(s*HIP[0],HIP[1]-.97,0)}}
const e=new THREE.Euler(),q0=Q(),q1=Q(),q2=Q(),q3=Q(),v0=V(),v1=V(),v2=V(),v3=V(),v4=V(),v5=V(),v6=V(),IDQ=Q();
const eul=(q,y,p,r)=>q.setFromEuler(e.set(p,y,r,'YXZ'));
const nz=(t,s)=>sin(t*1.7+s*4.1)*.5+sin(t*3.1+s*1.7)*.3+sin(t*5.3+s*7.7)*.2;

export function createAthlete(opts={}){
 let{sport='foot',kit={},number=7,name='',lod=0}=opts;if(!POSE[sport])sport='foot';lod=lod?1:0;
 const seed=(number*31+String(name).length*7)>>>0,variant=opts.variant??number%3,G=geometry(sport,lod,variant,opts),PS=POSE[sport],K=G.gear,side=sport==='snowboard'||sport==='skate'||sport==='wake',ride=sport==='moto'||sport==='sled'||sport==='driver',mount={...MOUNT[sport],...opts.mount};
 const group=new THREE.Group();group.name='athlete-'+sport;const inner=new THREE.Group();group.add(inner);
 const bones=BONES.map(([n,p])=>{const b=new THREE.Bone();b.name=n;b.position.set(...p);return b});K.piv.forEach((p,i)=>bones[B.g0+i].position.set(...p));for(const b of bones){inner.add(b);b.updateMatrixWorld(true)}
 const mat=makeMaterial({kit,number,name,sport,season:opts.season,lod,seed}),mesh=new THREE.SkinnedMesh(G.geo,mat);mesh.castShadow=mesh.receiveShadow=true;mesh.boundingSphere=new THREE.Sphere(V(0,.9,0),2.4);inner.add(mesh);inner.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones),new THREE.Matrix4());
 const b=n=>bones[B[n]],P=new Float32Array(NCH),X=new Float32Array(NCH),U=new Float32Array(NCH),W0=new Float32Array(NCH),ZE=new Float32Array(NCH);
 for(const k in I){const hand=/^[LR][XYZxyz]$/.test(k),lk=/k$/.test(k)&&k.length===2;W0[I[k]]=hand?13:lk?20:k[0]==='g'?17:k[0]==='k'?11:14;ZE[I[k]]=hand?.72:lk?1:.9}
 const st={mode:'idle',speed:0,lean:0,crouch:0,tuck:0,grab:null,trickT:0,spin:0,flip:0,steer:0,phase:undefined,look:null},E={lean:0,crouch:0,tuck:0,speed:0,steer:0,spin:0,flip:0,air:0,grind:0};
 let t=(seed%50)*.37,mt=0,mode='idle',land=0,popT=9,crank=0,walk=0,roll=0,grabNow=null,gw=0,first=true,whip=0,bar=0,flipR=0,crashSpin=0;
 const lastP=V(),lastV=V(),acc=V(),hemQ=V(),hemV=V();
 const limb={L:{sh:V(),el:V(),wr:V(),ha:Q(),lockP:V(),lockQ:Q()},R:{sh:V(),el:V(),wr:V(),ha:Q(),lockP:V(),lockQ:Q()}},gear=b('g0');
 const place=(n,p,q)=>{const o=b(n);o.position.copy(p);o.quaternion.copy(q)};
 const hipP=V(),qH=Q(),qC=Q(),qS=[Q(),Q(),Q()],pS=[V(),V(),V()],qHd=Q(),OFF=[V(0,.09,-.01),V(0,.13,0),V(0,.13,0),V(0,.18,-.005),V(0,.08,.01)];
 function upper(){eul(qH,X[I.ha],X[I.hp],X[I.hr]);eul(qC,X[I.ca],X[I.cp],X[I.cr]);let p=hipP,q=qH;for(let i=0;i<3;i++){pS[i].copy(OFF[i]).applyQuaternion(q).add(p);qS[i].copy(IDQ).slerp(qC,[.3,.65,1][i]).premultiply(qH);p=pS[i];q=qS[i]}}
 function shoulder(c,tgt){const S=BI[c],L=limb[c];v0.copy(S.cla).applyQuaternion(qS[2]).add(pS[2]);v1.copy(S.sho).applyQuaternion(qS[2]).add(v0);v2.copy(tgt).sub(v1).normalize();v3.set(0,1,0).applyQuaternion(qS[2]);const up=cl(v2.dot(v3)*.55+.12,-.05,.5);v4.set(0,0,1).applyQuaternion(qS[2]);const fw=v2.dot(v4)*.28;q1.setFromAxisAngle(v4,S.s*up);q2.setFromAxisAngle(v3,-S.s*fw);q0.copy(qS[2]).premultiply(q1).premultiply(q2);place('clav'+c,v0,q0);L.sh.copy(S.sho).applyQuaternion(q0).add(v0);L.cq=(L.cq||Q()).copy(q0)}
 function ik(a,tg,l1,l2,pole,mid,d1,d2,n,end){v0.copy(tg).sub(a);const D=cl(v0.length(),abs(l1-l2)+.03,l1+l2-.0015);v0.normalize();v1.copy(pole).addScaledVector(v0,-pole.dot(v0));if(v1.lengthSq()<1e-5)v1.set(0,.01,1);v1.normalize();const ca=cl((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1),sa=Math.sqrt(1-ca*ca);mid.copy(a).addScaledVector(v0,l1*ca).addScaledVector(v1,l1*sa);end.copy(a).addScaledVector(v0,D);d1.copy(mid).sub(a).normalize();d2.copy(end).sub(mid).normalize();n.crossVectors(v0,v1)}
 const gP=V(),gQ=Q(),g1Q=Q(),tq=Q(),ftP=V(),ftQ=Q(),nn=V(),d1=V(),d2=V(),pole=V(),mid=V(),end=V(),T1=V(),fL=Q(),SA=V(),SP=V(),qa=Q(),qb=Q(),brQ=Q();
 // hand target frame from finger direction + palm normal in a gear frame
 const handAim=(c,p,f,n,fq,fp,piv)=>{const L=limb[c],S=BI[c];v5.set(f[0],f[1],f[2]).applyQuaternion(fq);v6.set(n[0],n[1],n[2]).applyQuaternion(fq);basis(L.lockQ,v5,v6).multiply(S.hand);v5.set(p[0]-piv[0],p[1]-piv[1],p[2]-piv[2]).applyQuaternion(fq).add(fp);L.lockP.copy(v5).sub(v6.copy(S.grip).applyQuaternion(L.lockQ))};
 const Z3=[0,0,0];
 function update(dt){dt=min(dt||0,.06);t+=dt;mt+=dt;
  // inertia from the real motion of the rider
  group.updateWorldMatrix(true,false);v0.setFromMatrixPosition(group.matrixWorld);if(first||v0.distanceToSquared(lastP)>25){lastP.copy(v0);lastV.set(0,0,0)}if(dt>0){v1.copy(v0).sub(lastP).divideScalar(dt);v2.copy(v1).sub(lastV).divideScalar(dt);v2.y+=mode==='air'?9.8:0;v2.clampLength(0,40);group.getWorldQuaternion(q0).invert();v2.applyQuaternion(q0);acc.lerp(v2,1-exp(-dt*12));lastV.copy(v1);lastP.copy(v0)}
  const m=st.mode||'ride';if(m!==mode){if(m==='air'&&(mode==='ride'||mode==='push'||mode==='grind'))popT=0;if(mode==='air'&&(m==='ride'||m==='grind'))land=1;if(m==='crash')crashSpin=1;mode=m;mt=0}
  const f=1-exp(-dt*9),fast=first?1:f;E.lean+=(st.lean-E.lean)*fast;E.crouch+=((st.crouch||0)-E.crouch)*(first?1:1-exp(-dt*14));E.tuck+=((st.tuck||0)-E.tuck)*fast;E.speed+=((st.speed||0)-E.speed)*fast;E.steer+=((st.steer||0)-E.steer)*fast;E.spin+=((st.spin||0)-E.spin)*fast;E.flip+=((st.flip||0)-E.flip)*fast;popT+=dt;land=max(0,land-dt*2.6);
  const air=mode==='air',ground=mode==='ride'||mode==='push'||mode==='idle'||mode==='celebrate',sp=abs(E.speed);
  // ---- target pose
  mixp(P,PS.base,1);mixp(P,PS.idle,1);
  if(mode==='idle'){P[I.hx]+=nz(t*.5,1)*.012;P[I.ka]+=nz(t*.35,2)*.16;P[I.kp]+=nz(t*.4,3)*.05;mixp(P,PS.crouch,(st.crouch||0)>.3?E.crouch*.8:0)}
  else if(mode==='ride'||mode==='push'||mode==='grind'){mixp(P,PS.ride,1);mixp(P,PS.crouch,E.crouch);if(mode==='grind')mixp(P,PS.grind,.9);else mixp(P,PS.tuck,E.tuck*cl(sp/8+.3))}
  else if(air){mixp(P,PS.ride,1);mixp(P,PS.air,1);mixp(P,PS.airtuck,max(E.tuck,E.crouch*.55,cl(abs(E.flip)/6)*.9));mixp(P,PS.pop,cl(1-popT/.24)*(1-.3*E.tuck));if(st.spot)mixp(P,PS.spot,st.spot)}
  if(land>0&&mode!=='crash'){mixp(P,PS.crouch,min(1,ez(land)*1.25));P[I.LY]+=.18*land;P[I.RY]+=.18*land}
  const L=E.lean;
  if(mode!=='crash'){if(side){P[I.hx]-=L*.1;P[I.hp]+=L*(L>0?.12:.32);P[I.cp]+=L*(L>0?.05:.16);P[I.hr]+=0;P[I.gr]+=L*.14;P[I.LY]+=abs(L)*.06;P[I.RY]+=abs(L)*.12;P[I.hy]-=abs(L)*.09}
   else if(sport==='ski'){P[I.hx]-=L*.1;P[I.hr]+=L*.1;P[I.cr]-=L*.34;P[I.kr]-=L*.2;P[I.ka]-=L*.2;P[I.gr]+=L*.2;P[I.hy]-=abs(L)*.07;P[I.LY]+=L*.12;P[I.RY]-=L*.12;P[I.ha]+=L*.12}
   else if(sport==='bmx'||sport==='moto'||sport==='sled'){P[I.hx]+=L*(sport==='sled'?-.16:.07);P[I.cr]-=L*(sport==='sled'?-.1:.2);P[I.kr]-=L*.3;P[I.ka]-=L*.25}
   else if(sport==='luge'){P[I.kr]-=L*.2;P[I.hx]-=L*.06;P[I.gr]+=L*.1}else if(sport==='driver'){P[I.kr]+=L*.1;P[I.ka]-=E.steer*.3}
   if(ground&&sp>1){const c=min(1,sp/22)*.011*(sport==='driver'?.6:1);P[I.hy]+=nz(t*9,1)*c;P[I.cp]+=nz(t*8,5)*c*2;P[I.LY]+=nz(t*6,3)*c*2.5;P[I.RY]+=nz(t*6.5,8)*c*2.5}
   if(!air){P[I.cp]+=sin(t*1.9)*.012;P[I.LY]+=sin(t*1.9)*.004;P[I.RY]+=sin(t*1.9)*.004}
   // wind-up of spins: head and shoulders lead, arms follow
   if(air){const s=cl(E.spin/7,-1,1),fl=cl(E.flip/6,-1,1);P[I.ca]+=s*.32;P[I.ka]+=s*.62;P[I.LX]-=abs(s)*.14;P[I.RX]-=abs(s)*.14;P[I.LZ]+=s*(side?.05:-.08);P[I.RZ]+=s*(side?.05:.08);P[I.kp]+=fl<0?fl*.75:fl*.3;P[I.cp]+=fl*.15}}
  // grabs + tricks
  const gr=st.grab||null,tr=cl(st.trickT||0);if(gr!==grabNow&&gr)grabNow=gr;gw+=((gr&&(air||mode==='grind')?1:0)-gw)*(1-exp(-dt*(gr?15:11)));if(gw<.01&&!gr)grabNow=null;
  const ga=grabNow&&GRAB[sport]?.[grabNow],tk=grabNow&&TRICK[sport]?.[grabNow];if(ga){mixp(P,ga.c,gw);const h=ga.hand==='L'?'Lk':'Rk';if(sport==='wake')P[I[h==='Lk'?'Rk':'Lk']]=1;P[I[h]]=gr?1:0;P[I[ga.hand+'c']]=.7}
  let wt=0,bt=0,ft=0;if(tk){let w=gw;if(grabNow==='tailwhip'||grabNow==='barspin'){const c=sin(min(1,tr)*PI);w=gr?max(c,tr<1?.5:0):0;if(grabNow==='tailwhip')wt=ez(tr)*2*PI*(gr?1:0);else bt=ez(tr)*2*PI*(gr?1:0)}mixp(P,tk,w);if(grabNow==='superman'||grabNow==='nac'){P[I.aZ]+=sin(t*7)*.03;P[I.bY]+=sin(t*6)*.03}}
  if(grabNow==='kickflip'&&side){const c=gr?sin(tr*PI):0;ft=gr?ez(tr)*2*PI:0;P[I.gy]+=c*.12;if(gr&&tr<1){P[I.ak]=P[I.bk]=0;const gy=P[I.gy];P[I.aX]=.02;P[I.aY]=gy+.33;P[I.aZ]=.24;P[I.aa]=-1.1;P[I.ap]=-.25;P[I.bX]=.03;P[I.bY]=gy+.3;P[I.bZ]=-.24;P[I.ba]=-1.6;P[I.hy]+=.05}P[I.kp]=.65}
  whip=wt;bar=bt;flipR=ft;
  if(mode==='celebrate'){const c=(t*.45)%2,k=c<1?0:1;if(!ride&&sport!=='luge'&&sport!=='bmx')mixp(P,EXTRA.cele[k],1);else{mixp(P,EXTRA.cele[1],1);P[I.Lk]=sport==='luge'?0:1}const b2=abs(sin(t*6.2));P[I.LY]+=b2*.07;P[I.RY]+=b2*(k?.16:.07);P[I.RZ]+=(1-b2)*.12*k;P[I.hy]-=(1-b2)*.05;P[I.ka]+=nz(t*.6,4)*.3;if(sport==='climb')P[I.RY]+=.1}
  if(sport==='skate'&&mode==='push'){const w=(t*1.15)%1,k=w<.45?ez(w/.45):w<.7?1:1-ez((w-.7)/.3);mixp(P,EXTRA.pushA,1);mixp(P,EXTRA.pushB,k);if(w>.7)P[I.bY]+=sin((w-.7)/.3*PI)*.16}
  if(sport==='bmx'){const pd=(mode==='push'||mode==='ride'&&E.crouch<.3&&sp>.5&&sp<9);if(pd){crank+=dt*(2.5+sp*.75);P[I.hr]+=sin(crank)*.05;P[I.hx]+=sin(crank)*.025;P[I.gr]-=sin(crank)*.05}else{const c=crank%(2*PI);crank+=((c>PI?2*PI:0)-c)*(1-exp(-dt*8))}}
  if(sport==='foot'||(sport==='climb'&&mode==='push')){if(mode==='ride'||mode==='push'){const run=cl((sp-1.6)/2.5),am=.24+.2*run,cad=(1.75+run*1.1)*PI*(.55+.45*cl(sp/1.2));walk=st.phase!==undefined?st.phase:walk+dt*cad*(sp>.05?1:0);const k=cl(sp/.8);
     for(const[c,o,s]of[['a',0,1],['b',PI,-1]]){const w=walk+o,sw=max(0,cos(w)),fz=sin(w)*am;P[I[c+'Z']]=fz*k-.02;P[I[c+'Y']]=.085+k*(sw*(.09+.22*run)+(sin(w)<-.6?(-.6-sin(w))*.16:0));P[I[c+'p']]=k*(sin(w)>.5?-.35*(sin(w)-.5):sin(w)<0?-sin(w)*(.55+.5*run)*(.4+.6*sw+.3):0);P[I[c+'X']]=s*.085;const H=c==='a'?'L':'R',a=-sin(w)*k;P[I[H+'Z']]=.1+a*(.2+.14*run);P[I[H+'Y']]=-.36+run*.2+max(0,a)*.1;P[I[H+'X']]=.27-.03*run}
     P[I.hy]=.925-run*.05-abs(sin(walk))*.03*k+.02*k;P[I.hp]=.05+.16*run;P[I.ha]=sin(walk)*.12*k;P[I.ca]=-sin(walk)*.22*k;P[I.hr]=cos(walk)*.03*k;P[I.hx]=cos(walk)*.018*k}}
  if(sport==='climb'&&mode!=='crash'&&mode!=='air'&&mode!=='celebrate'){walk=st.phase!==undefined?st.phase:walk+dt*(mode==='climb'?2.4:0);const s=sin(walk),r=s>0?ez(s):-ez(-s);P[I.hx]=-r*.07;P[I.hy]=.98+abs(cos(walk))*.03;P[I.hr]=r*.1;P[I.cr]=-r*.16;P[I.ka]=r*.35;P[I.kp]=-.4;P[I.aX]=.24;P[I.aY]=.3-r*.17;P[I.aZ]=.27;P[I.aa]=.7;P[I.ap]=-.15;P[I.bX]=-.24;P[I.bY]=.3+r*.17;P[I.bZ]=.27;P[I.ba]=-.7;P[I.bp]=-.15;P[I.hz]=.02-abs(cos(walk))*.03;const re=max(0,cos(walk));P[I.Lk]=P[I.Rk]=1;roll=r;SP.set(re,r,0)}
  if(mode==='crash'){const w=cl(mt*6),fl=exp(-mt*1.3);mixp(P,EXTRA.crash,w);if(sport!=='ski'&&sport!=='snowboard'&&sport!=='wake'){P[I.ak]=P[I.bk]=0}const F=fl*1.0+.06*cl(sp/4);for(const[c,o]of[['L',0],['R',3]]){P[I[c+'X']]+=nz(t*3.2,o+1)*.3*F;P[I[c+'Y']]+=nz(t*3.7,o+2)*.55*F;P[I[c+'Z']]+=nz(t*3.4,o+3)*.4*F}for(const[c,o]of[['a',5],['b',8]]){P[I[c+'X']]+=nz(t*2.8,o)*.2*F;P[I[c+'Y']]+=(nz(t*3,o+1)*.5+.25)*F*.6;P[I[c+'Z']]+=nz(t*2.6,o+2)*.25*F}P[I.hy]+=fl*.35*abs(sin(mt*5));P[I.cp]+=nz(t*3,9)*.4*F;P[I.ka]+=nz(t*4,11)*.5*F;P[I.gp]+=nz(t*2.6,12)*.5*F;P[I.ga]+=nz(t*2.2,13)*.5*F;P[I.gy]+=fl*.2;if(ride){P[I.hy]-=.1}}
  // inertia on loose limbs
  const a=acc;P[I.LY]-=cl(a.y*.006,-.12,.12);P[I.RY]-=cl(a.y*.006,-.12,.12);P[I.LZ]-=cl(a.z*.006,-.1,.1)*(side?0:1);P[I.RZ]-=cl(a.z*.006,-.1,.1)*(side?0:1);if(ground)P[I.hy]-=cl((a.y-0)*.004,-.03,.08);
  if(st.look&&mode!=='crash'){v0.copy(st.look);group.worldToLocal(v0);v0.y-=1.5;const y=cl(Math.atan2(v0.x,v0.z),-1.3,1.3),p=cl(-Math.atan2(v0.y,Math.hypot(v0.x,v0.z)),-.6,.7);P[I.ka]+=(y-P[I.ka])*.8;P[I.kp]+=(p-P[I.kp])*.8}
  // ---- springs
  const n=dt>.02?3:2,h=dt/n;if(first){X.set(P);U.fill(0)}else for(let s=0;s<n;s++)for(let i=0;i<NCH;i++){const w=W0[i]*(air&&popT<.25?1.35:1);U[i]+=(w*w*(P[i]-X[i])-2*ZE[i]*w*U[i])*h;X[i]+=U[i]*h}
  // ---- gear frames
  const G0=K.piv[0];hipP.set(X[I.hx],X[I.hy],X[I.hz]);upper();
  gP.set(X[I.gx]+(sport==='ski'?0:G0[0]),X[I.gy]+G0[1],X[I.gz]+G0[2]);eul(gQ,X[I.ga],X[I.gp],X[I.gr]);
  if(sport==='bmx'){SA.set(...K.steer.a);SP.set(...K.steer.p).sub(v0.set(...G0)).applyQuaternion(gQ).add(gP);v1.copy(SA).applyQuaternion(gQ);qa.setFromAxisAngle(v1,whip);qb.setFromAxisAngle(v1,bar-E.steer*.3*(air?.2:1)).multiply(gQ);
   place('g1',SP,qb);place('g2',v2.set(...K.piv[2]).sub(v3.set(...K.steer.p)).applyQuaternion(qb).add(SP),q1.copy(qb).multiply(q2.setFromAxisAngle(v4.set(1,0,0),roll)));brQ.copy(qb);const fq=q3.copy(gQ).premultiply(qa),fr=(p,o)=>o.set(p[0],p[1],p[2]).sub(v3.set(...K.steer.p)).applyQuaternion(fq).add(SP);roll=(roll+E.speed*dt/.255)%(2*PI);
   place('g0',fr(G0,v2),fq);place('g3',fr(K.piv[3],v2),q1.copy(fq).multiply(q2.setFromAxisAngle(v4.set(1,0,0),roll)));q2.setFromAxisAngle(v4.set(1,0,0),crank);place('g4',fr(K.piv[4],v2),q1.copy(fq).multiply(q2));for(const[k,s]of[['g5',1],['g6',-1]]){const y=-sin(crank)*.175*s,z=cos(crank)*.175*s;place(k,fr([K.piv[5][0]*s,K.piv[4][1]+y,K.piv[4][2]+z],v2),fq)}}
  else if(sport==='ski'){for(let i=0;i<2;i++){const s=i?-1:1;v0.set(s*.125*(1-X[I.sc]*2.2),i?X[I.sc]*.09:0,0).applyQuaternion(gQ).add(gP);q1.setFromAxisAngle(v4.set(0,1,0),-s*X[I.sc]).premultiply(gQ);if(ground||mode==='idle')v0.z+=s*E.lean*.07;place('g'+i,v0,q1)}}
  else{q1.copy(gQ);if(flipR)q1.multiply(q2.setFromAxisAngle(v4.set(0,0,1),flipR));place('g0',gP,q1);if(sport==='skate'||sport==='luge'){roll=(roll+E.speed*dt/.03)%(2*PI);for(const k of[2,3])place('g'+k,v2.set(...K.piv[k]).sub(v3.set(...G0)).applyQuaternion(q1).add(gP),q3.copy(q1).multiply(q2.setFromAxisAngle(v4.set(1,0,0),roll)))}}
  // ---- hand targets
  const HP=(c,o)=>o.set(BI[c].s*X[I[c+'X']],X[I[c+'Y']],X[I[c+'Z']]).applyQuaternion(qS[2]).add(pS[2]);
  const grabH=ga?ga.hand:null;
  if(sport==='wake'){const hk=b('g7');v0.set(-.2,-.12-.03*E.crouch,.44).applyQuaternion(q1.copy(qH).slerp(IDQ,.35)).add(pS[1]);v0.lerp(v1.set(hipP.x-.2,hipP.y+.16,hipP.z+.46),.6);q1.setFromAxisAngle(v4.set(0,1,0),-.35);place('g7',v0,q1);for(const[c,s]of[['L',1],['R',-1]])if(grabH!==c)handAim(c,[s*.075,1,.5],[0,-.15,1],[0,-1,-.1],q1,v0,K.piv[7]);if(grabH){v2.set(0,0,0)}}
  if(sport==='bmx')for(const[c,s]of[['L',1],['R',-1]])handAim(c,K.grip[s>0?0:1],[s*-.12,-.25,1],[0,-1,-.3],brQ,b('g1').position,K.piv[1]);
  if(sport==='luge')for(const[c,s]of[['L',1],['R',-1]])handAim(c,K.grip[s>0?0:1],[0,-.45,1],[-s*.9,-.5,-.2],gQ,gP,G0);
  if(ride){const br=mount.bar,s0=sport==='driver';for(const[c,s]of[['L',1],['R',-1]]){if(s0){const th=-E.steer*1.5+(s>0?0:PI),r=br[0];v0.set(cos(th)*r,br[1]+sin(th)*r*.9,br[2]-sin(th)*r*.42);handAim(c,[v0.x,v0.y,v0.z],[-s*.35,.35,1],[-s*.9,-.1,-.1],IDQ,v1.set(0,0,0),Z3)}else{q1.setFromAxisAngle(v4.set(0,.93,-.36).normalize(),-E.steer*.35);v0.set(0,br[1],br[2]+.06);handAim(c,[s*br[0],br[1],br[2]],[s*-.1,-.22,1],[0,-1,-.28],q1,v0,[0,br[1],br[2]+.06])}}}
  if(sport==='climb'&&mode!=='crash'&&mode!=='air')for(const[c,s]of[['L',1],['R',-1]]){const u=SP.y*s;handAim(c,[s*(.21+.05*u),1.76+u*.2,.4-.1*cl(SP.x*(s>0?1:0)+0)],[0,.92,.4],[0,-.3,1],IDQ,v1.set(0,0,0),Z3)}
  if(sport==='ski'&&mode!=='crash')for(const[c,s]of[['L',1],['R',-1]]){const L=limb[c],k=E.tuck*(ground?1:.3);v5.set(-s*(.3-.25*k),-.55-.7*k+(air?.25:0),.85-.4*k);v6.set(-s,-.15,-.1);basis(L.poleQ=L.poleQ||Q(),v5,v6).multiply(BI[c].hand);q1.setFromAxisAngle(v4.set(0,1,0),X[I.ha]+X[I.ca]);L.poleQ.premultiply(q1)}
  if(ga){const gb=b(ga.b?'g1':'g0');handAim(ga.hand,ga.p,ga.f,ga.n,gb.quaternion,gb.position,sport==='ski'?Z3:Z3)}
  // reach assist: bring the body to the contact point instead of floating hands
  for(let it=0;it<2;it++){let any=0;for(const c of['L','R']){const k=X[I[c+'k']];if(k<.4)continue;const Lm=limb[c];shoulder(c,Lm.lockP);v0.copy(Lm.lockP).sub(Lm.sh);const d=v0.length()-(UA+FA)*.985;if(d>0){hipP.addScaledVector(v0.normalize(),d*k*(ga&&!ride?.9:.6));any=1}}if(!any)break;upper()}
  // ---- write the spine
  place('hips',hipP,qH);place('sp1',pS[0],qS[0]);place('sp2',pS[1],qS[1]);place('sp3',pS[2],qS[2]);eul(qHd,X[I.ka],X[I.kp],X[I.kr]);const an=qHd.angleTo(qS[2]);if(an>1.25)qHd.slerp(qS[2],(an-1.25)/an);q0.copy(qS[2]).slerp(qHd,.45);v0.copy(OFF[3]).applyQuaternion(qS[2]).add(pS[2]);place('neck',v0,q0);v1.copy(OFF[4]).applyQuaternion(q0).add(v0);place('head',v1,qHd);
  hemV.x+=((-a.z*.012-hemQ.x)*160-hemV.x*11)*dt;hemV.z+=((a.x*.012-hemQ.z)*160-hemV.z*11)*dt;hemQ.x=cl(hemQ.x+hemV.x*dt,-.35,.35);hemQ.z=cl(hemQ.z+hemV.z*dt,-.35,.35);const fl=cl(sp/25)*.05;eul(q1,0,hemQ.x*.6+(ground?-fl:0)+sin(t*17)*fl*.35,hemQ.z*.6+sin(t*13)*fl*.3);q0.copy(qH).multiply(q1);place('hem',v0.set(0,.05,0).applyQuaternion(qH).add(hipP),q0);
  // ---- arms
  for(const c of['L','R']){const S=BI[c],Lm=limb[c],k=ez(cl(X[I[c+'k']]));HP(c,T1);if(k>0)T1.lerp(Lm.lockP,k);if(!first&&dt>0){v0.copy(T1).sub(Lm.wr);const s=v0.length(),mx=11*dt;if(s>mx)T1.copy(Lm.wr).addScaledVector(v0,mx/s)}Lm.wr.copy(T1);shoulder(c,T1);pole.set(S.s*X[I[c+'x']],X[I[c+'y']],X[I[c+'z']]).applyQuaternion(qS[2]);ik(Lm.sh,T1,UA,FA,pole,mid,d1,d2,nn,end);basis(qa,d1,nn).multiply(S.arm);basis(qb,d2,nn).multiply(S.arm);
   Lm.ha.copy(qb);if(Lm.poleQ&&mode!=='crash')Lm.ha.slerp(Lm.poleQ,.85);if(k>0)Lm.ha.slerp(Lm.lockQ,k);
   // half of the wrist twist goes in the forearm
   q1.copy(qb).invert().multiply(Lm.ha);const dt2=q1.x*S.d.x+q1.y*S.d.y+q1.z*S.d.z;q2.set(S.d.x*dt2,S.d.y*dt2,S.d.z*dt2,q1.w);if(q2.lengthSq()>1e-6){q2.normalize();if(q2.w<0)q2.set(-q2.x,-q2.y,-q2.z,-q2.w);q1.copy(IDQ).slerp(q2,.5);qb.multiply(q1)}
   place('ua'+c,Lm.sh,qa);q1.copy(Lm.cq).slerp(qa,.5);place('shH'+c,Lm.sh,q1);place('fa'+c,mid,qb);q1.copy(qa).slerp(qb,.5);place('elH'+c,mid,q1);place('hand'+c,end,Lm.ha);q1.setFromAxisAngle(S.ax,cl(X[I[c+'c']],-.6,1)*.62);q2.copy(Lm.ha).multiply(q1);v0.copy(S.d).multiplyScalar(.092).applyQuaternion(Lm.ha).add(end);place('fin'+c,v0,q2)}
  // ---- legs
  for(const[c,o]of[['L','a'],['R','b']]){const S=BI[c],k=cl(X[I[o+'k']]);ftP.set(X[I[o+'X']],X[I[o+'Y']],X[I[o+'Z']]);eul(ftQ,X[I[o+'a']],X[I[o+'p']],X[I[o+'r']]);
   if(k>0){if(sport==='bmx'){const pb=b(c==='L'?'g5':'g6');q1.setFromAxisAngle(v4.set(0,1,0),S.s*.12).premultiply(pb.quaternion);q1.multiply(q2.setFromAxisAngle(v4.set(1,0,0),.06+max(0,-sin(crank)*S.s)*.2));v0.set(-S.s*.018,.094,-.085).applyQuaternion(q1).add(pb.position)}
    else if(ride){q1.setFromAxisAngle(v4.set(0,1,0),S.s*(sport==='driver'?.05:.16));if(sport==='driver')q1.multiply(q2.setFromAxisAngle(v4.set(1,0,0),-.75));else q1.multiply(q2.setFromAxisAngle(v4.set(1,0,0),.05));v0.set(S.s*mount.peg[0],mount.peg[1]+.09,mount.peg[2]-(sport==='moto'?.07:0))}
    else if(K.feet){const gb=b(K.feet.own&&c==='R'?'g1':'g0'),F=K.feet[c],pv=K.feet.own?0:G0[1];q1.setFromAxisAngle(v4.set(0,1,0),F[3]).premultiply(gQ);if(K.feet.own)q1.copy(gb.quaternion);v0.set(F[0],K.feet.y+F[1]-pv,F[2]).applyQuaternion(flipR?gQ:gb.quaternion).add(gb.position);if(sport==='skate'&&c==='R')q1.multiply(q2.setFromAxisAngle(v4.set(1,0,0),0))}
    else{v0.copy(ftP);q1.copy(ftQ)}
    const e2=ez(k);ftP.lerp(v0,e2);ftQ.slerp(q1,e2)}
   v5.copy(S.hip).applyQuaternion(qH).add(hipP);pole.set(0,.25,1).applyQuaternion(ftQ).multiplyScalar(.8);v6.set(S.s*X[I['n'+c]],.05,.55).applyQuaternion(qH);pole.add(v6);ik(v5,ftP,TH,SN,pole,mid,d1,d2,nn,end);basis(qa,d1,nn).multiply(S.th);basis(qb,d2,nn).multiply(S.sh);place('th'+c,v5,qa);q1.copy(qH).slerp(qa,.5);place('hipH'+c,v5,q1);place('sh'+c,mid,qb);q1.copy(qa).slerp(qb,.5);place('knH'+c,mid,q1);place('foot'+c,end,ftQ);limb[c].ft=end.distanceTo(ftP);
   const tb=k<.5&&(sport==='foot'||sport==='skate')?-cl(X[I[o+'p']],0,.7)*.9:0;q1.copy(ftQ).multiply(q2.setFromAxisAngle(v4.set(1,0,0),tb));v0.set(S.s*.005,-.05,.125).applyQuaternion(ftQ).add(end);place('toe'+c,v0,q1)}
  first=false}
 function set(s){for(const k in s)if(s[k]!==undefined)st[k]=s[k];return api}
 const api={group,gear:K.piv&&['ski','snowboard','skate','bmx','wake','luge'].includes(sport)?gear:null,mesh,set,update,tris:G.tris,bodyTris:G.body,
  attach:{head:b('head'),handL:b('handL'),handR:b('handR'),handle:sport==='wake'?b('g7'):null},reset(){first=true;mode=st.mode;land=0;popT=9},
  // distance of a locked hand from its contact point (tests)
  miss(c){const L=limb[c];return b('hand'+c).position.distanceTo(L.lockP)},footMiss:c=>limb[c].ft,
  dispose(){group.removeFromParent();mat.userData.atlas.dispose();mat.dispose();mesh.skeleton.dispose()}};
 update(0);first=true;return api}
