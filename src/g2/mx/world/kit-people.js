// The crowd: one tiny hand-written skeleton in the vertex stage, three levels of detail, re-sorted by distance.
import * as THREE from 'three/webgpu';
import {positionPrevious,attribute,uniform,vec2,vec3,vec4,float,mix,smoothstep,sin,cos,abs,fract,step,max,min,pow,clamp,normalize,positionGeometry,normalGeometry,positionWorld,normalWorld,cameraPosition,cameraViewMatrix,mx_noise_float,Fn,varying,varyingProperty,select,sign,hash,floor,atan,fwidth} from 'three/tsl';
import {bump} from './kit-mat.js';import {rng,col,nrm,sub,cross} from './kit-geo.js';
// part ids
const SKIN=0,TOP=1,BOT=2,HAT=3,HAIR=4,SHOE=5,GLOVE=6,DARK=7,SCREEN=8,FOAM=9,FLAG=10,ACC=11;
class Body{constructor(){this.p=[];this.n=[];this.w=[];this.q=[];this.i=[];this.v=0;this.acc=0}
 vert(p,n,w,part,ao,hd){this.p.push(...p);this.n.push(...n);this.w.push(...w);this.q.push(part,this.acc,ao,hd);return this.v++}
 // loft through rings {c:[x,y,z],r:[rx,rz],w:[sh,el,hip,kn],ao,hd,e} ; k sides
 loft(R,k,part,{cap0=false,cap1=false,sq=2,fn=null}={}){const o=this.v,P=[];for(const r of R)for(let i=0;i<=k;i++){const A=i/k*Math.PI*2,s=Math.sin(A),c=Math.cos(A),e=2/(r.sq||sq),x=Math.sign(s)*Math.pow(Math.abs(s),e)*r.r[0],z=Math.sign(c)*Math.pow(Math.abs(c),e)*r.r[1];let p=[r.c[0]+x,r.c[1]+(r.t||0)*z,r.c[2]+z];if(fn)p=fn(p,A,r)||p;P.push(p)}
  const K=k+1;R.forEach((r,j)=>{for(let i=0;i<=k;i++){const a=P[j*K+(i%k)+ (i===k?0:0)],il=(i-1+k)%k,ir=(i+1)%k,l=P[j*K+il],q=P[j*K+ir],d=P[Math.max(0,j-1)*K+i],u=P[Math.min(R.length-1,j+1)*K+i];let n=cross(sub(q,l),sub(u,d));if(R[0].c[1]>R[R.length-1].c[1])n=n.map(v=>-v);n=nrm(n);if(!isFinite(n[0])||Math.hypot(...n)<.5)n=[0,1,0];this.vert(P[j*K+i],n,r.w||[0,0,0,0],part,r.ao??1,r.hd||0)}});
  const dn=R[0].c[1]>R[R.length-1].c[1];for(let j=0;j<R.length-1;j++)for(let i=0;i<k;i++){const a=o+j*K+i,b=a+1,c=a+K,d=c+1;dn?this.i.push(a,c,b,b,c,d):this.i.push(a,b,c,b,d,c)}
  for(const[on,j]of[[cap0,0],[cap1,R.length-1]])if(on){const r=R[j],top=(j===0)===dn,n=[0,top?1:-1,0],m=this.vert([...r.c],n,r.w||[0,0,0,0],part,r.ao??1,r.hd||0),b=this.v;for(let i=0;i<=k;i++)this.vert(P[j*K+i],n,r.w||[0,0,0,0],part,r.ao??1,r.hd||0);for(let i=0;i<k;i++)top?this.i.push(m,b+i,b+i+1):this.i.push(m,b+i+1,b+i)}}
 geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aW',new THREE.Float32BufferAttribute(this.w,4));g.setAttribute('aP',new THREE.Float32BufferAttribute(this.q,4));g.setIndex(this.i);return g}
 quad(a,b,c,d,w,part,ao=1){for(const f of[0,1]){let n=nrm(cross(sub(b,a),sub(d,a)));if(f)n=n.map(v=>-v);const o=this.vert(a,n,w,part,ao,0);this.vert(b,n,w,part,ao,0);this.vert(c,n,w,part,ao,0);this.vert(d,n,w,part,ao,0);f?this.i.push(o,o+2,o+1,o,o+3,o+2):this.i.push(o,o+1,o+2,o,o+2,o+3)}}
 // n rounds of an ellipsoid
 ball(c,r,k,m,part,w=[0,0,0,0],ao=1,hd=0,t0=0,t1=1){const R=[];for(let j=0;j<=m;j++){const a=lerp(t0,t1,j/m)*Math.PI,s=Math.max(.02,Math.sin(a));R.push({c:[c[0],c[1]-Math.cos(a)*r[1],c[2]],r:[r[0]*s,r[2]*s],w,ao,hd})}this.loft(R,k,part)}
}
const lerp=(a,b,t)=>a+(b-a)*t;
// level 3: about 40 triangles, still a head, a hat, a body and two arms that can go up
function far(variant,winter){const B=new Body(),b=winter?1.12:1,W=[0,0,0,0],fem=variant===1;B.loft([{c:[0,0,0],r:[.15,.10],ao:.6},{c:[0,.86,0],r:[.17,.12],ao:.8}],3,BOT);B.loft([{c:[0,.80,0],r:[.20*b,.15*b],ao:.85},{c:[0,1.42,0],r:[.215*b,.14*b],ao:1}],4,TOP,{sq:1.6});B.loft([{c:[0,1.45,0],r:[.075,.085],hd:1,ao:.8},{c:[0,1.67,0],r:[.095,.11],hd:1}],3,SKIN);B.loft([{c:[0,1.66,-.005],r:[.105,.12],hd:1},{c:[0,1.80,-.01],r:[.055,.06],hd:1}],3,fem?HAIR:(winter||variant===0)?HAT:HAIR,{cap1:false});for(const s of[-1,1])B.loft([{c:[s*.19,1.42,0],r:[.075*b,.08*b],w:[1,0,0,0]},{c:[s*.215,1.12,0],r:[.066*b,.07*b],w:[1,.5,0,0]},{c:[s*.24,.78,0],r:[.035,.04],w:[1,1,0,0],ao:.9}].filter((_,i)=>i!==1),3,TOP);return B.geo()}
function person(lod,variant,winter){if(lod===3)return far(variant,winter);const B=new Body(),r=rng(3+variant*7),hi=lod===0,fem=variant===1;const K=hi?12:lod===1?6:4,kA=hi?6:lod===1?4:3,O=[0,0,0,0];const puff=winter?1.13:1;
 // ---- torso
 const hem=winter?(fem?.72:.80):.86,shW=fem?.93:1;const prof=[[hem,.178,.138,.62],[hem+.02,.186,.142,.8],[.97,fem?.180:.176,.134,.92],[1.08,fem?.150:.166,.118,.95],[1.20,fem?.160:.170,fem?.136:.128,1],[1.31,.180*shW,fem?.138:.130,1],[1.395,.182*shW,.112,1],[1.445,.158*shW,.096,1],[1.485,.108,.082,.9],[1.51,.074,.070,.75]];
 let T=prof.map(([y,a,b,ao])=>({c:[0,y,y>1.3?-.008:0],r:[a*(y<1.45?puff:1),b*(y<1.45?puff:1)],ao}));if(lod===1)T=[0,3,5,7,9].map(i=>T[i]);if(lod===2)T=[0,5,8].map(i=>T[i]);
 B.loft(T,K,TOP,{sq:2.25,fn:hi?(p,A)=>{const f=Math.sin(A*5+p[1]*17)*.004+Math.sin(A*3-p[1]*31)*.0035*(winter?1.6:1);const l=Math.hypot(p[0],p[2])||1;return[p[0]*(1+f/l),p[1],p[2]*(1+f/l)]}:null});
 // collar, hood or scarf / neck
 if(winter){if(lod<1||lod===1&&variant!==1){B.loft([{c:[0,1.465,-.008],r:[.118,.096],ao:.8},...(hi?[{c:[0,1.505,-.004],r:[.096,.092],ao:.95}]:[]),{c:[0,1.552,.002],r:[.086,.092],ao:.85},...(hi?[{c:[0,1.545,.002],r:[.064,.068],ao:.35}]:[])],hi?10:5,variant===2?ACC:TOP);if(hi&&variant!==1)B.loft([{c:[0,1.42,-.095],r:[.12,.045],ao:.7},{c:[0,1.475,-.112],r:[.128,.058],ao:1},{c:[0,1.53,-.098],r:[.108,.048],ao:.9},{c:[0,1.535,-.075],r:[.06,.02],ao:.4}],8,TOP)}}
 if(hi||(!winter&&lod===1))B.loft([{c:[0,1.43,-.01],r:[.062,.060],ao:.5},{c:[0,1.56,.0],r:[.054,.058],ao:.55,hd:.6}],hi?10:lod===1?6:4,SKIN);
 // ---- head: sculpted loft, chin to crown, +Z face
 const H=[[1.525,.030,.036,.030],[1.538,.050,.058,.018],[1.560,.063,.074,.010],[1.585,.069,.082,.006],[1.610,.073,.087,.003],[1.635,.075,.090,0],[1.660,.0765,.092,-.002],[1.690,.077,.094,-.004],[1.720,.072,.088,-.006],[1.745,.055,.068,-.008],[1.760,.026,.034,-.010]];
 let HR=H.map(([y,a,b,z])=>({c:[0,y,z],r:[a,b],hd:1,ao:y<1.55?.7:1}));if(lod===1)HR=[0,3,7,10].map(i=>HR[i]);if(lod===2)HR=[1,6,9].map(i=>HR[i]);
 B.loft(HR,hi?13:lod===1?6:4,SKIN,{sq:2.15,fn:hi?(p,A)=>{const f=Math.max(0,Math.cos(A)),y=p[1];const g=(c,w)=>Math.exp(-(((y-c)/w)**2));const nose=Math.exp(-((p[0]/.013)**2))*f*(g(1.615,.014)*.020+g(1.638,.022)*.010);const eye=(Math.exp(-(((Math.abs(p[0])-.030)/.016)**2)))*f*g(1.650,.012)*.007;const brow=f*g(1.672,.010)*.004;const chk=Math.exp(-(((Math.abs(p[0])-.040)/.02)**2))*f*g(1.612,.018)*.004;const lip=Math.exp(-((p[0]/.024)**2))*f*g(1.578,.009)*.005;return[p[0],y,p[2]+nose-eye+brow+chk+lip]}:null});
 if(hi)for(const s of[-1,1])if(!winter||variant!==0)B.ball([s*.077,1.635,-.008],[.010,.030,.018],6,4,SKIN,O,.85,1);
 // ---- headwear and hair
 const hk=hi?12:lod===1?6:4,hd=1;const hat=(winter&&variant!==1)||(!winter&&variant===0);
 if(hat&&winter){const b=variant===2?.004:0;B.loft((lod===2?[[1.66,.088,.104],[1.80,.045,.052]]:lod===1?[[1.665,.087,.104],[1.735,.084,.100],[1.80,.022,.026]]:[[1.660,.078,.094],[1.658,.086,.104],[1.680,.0895,.1075],[1.703,.088,.106],[1.706,.083,.101],[1.735,.083,.100],[1.762,.074,.089],[1.785,.054,.065],[1.800,.028,.034],[1.804,.004,.005]]).map(([y,a,c])=>({c:[0,y+b,-.006-(y>1.7?(y-1.7)*.18:0)],r:[a,c],hd,ao:1})),hk,HAT);
  if(variant===0&&hi)B.ball([0,1.826,-.024],[.036,.034,.036],8,5,ACC,O,1,1)}
 else if(hat){B.loft((lod===2?[[1.685,.084,.10],[1.775,.045,.05]]:lod===1?[[1.68,.083,.10],[1.735,.079,.095],[1.776,.02,.024]]:[[1.678,.080,.097],[1.70,.084,.101],[1.735,.079,.095],[1.762,.056,.068],[1.775,.02,.024],[1.776,.003,.003]]).map(([y,a,c])=>({c:[0,y,-.006],r:[a,c],hd})),hk,HAT);
  // brim
  const m=hi?8:lod===1?3:0;if(m)for(const f of[0,1]){const q=B.v;for(let i=0;i<=m;i++){const A=(i/m-.5)*2.2,x=Math.sin(A),z=Math.cos(A);B.vert([x*.078,1.690-.004*f,-.006+z*.094],[0,f?-1:1,0],O,HAT,f?.5:1,1);B.vert([x*.072,1.680-.02*x*x-.004*f,.010+z*.155],[0,f?-1:1,.2],O,HAT,f?.5:1,1)}for(let i=0;i<m;i++){const a=q+i*2;f?B.i.push(a,a+2,a+1,a+1,a+2,a+3):B.i.push(a,a+1,a+2,a+1,a+3,a+2)}}}
 // hair shell
 const back=(p,A,rr)=>{const f=Math.max(0,Math.cos(A));const y=p[1];const line=1.722-.030*Math.min(1,Math.abs(p[0]+(variant===1?.012:.03))/.06);if(f>.25&&y<line){const k=(f-.25)/.75;return[p[0]*(1-.25*k),y+Math.min(line-y,.12)*Math.min(1,k*2.2),p[2]-.022*k*2]}return p};
 if(variant===1||!hat){const long=variant===1;const L=long?[[1.40,.070,.030,-.085],[1.47,.090,.052,-.066],[1.54,.092,.074,-.036],[1.60,.090,.090,-.022],[1.66,.090,.102,-.012],[1.71,.0885,.106,-.008],[1.745,.074,.090,-.010],[1.772,.045,.055,-.012],[1.780,.004,.005,-.012]]:[[1.57,.074,.070,-.030],[1.62,.0815,.088,-.018],[1.66,.0845,.097,-.012],[1.71,.0845,.102,-.008],[1.745,.070,.086,-.010],[1.772,.044,.052,-.012],[1.780,.004,.005,-.012]];const RR=(lod===2?(long?[0,4,7]:[0,3,5]).map(i=>L[i]):lod===1?(long?[0,3,5,7]:[0,2,4,6]).map(i=>L[Math.min(i,L.length-1)]):L).map(([y,a,b,z])=>({c:[0,y,z],r:[a,b],hd:y>1.5?1:.5,ao:y<1.6?.7:1}));B.loft(RR,hk,HAIR,{fn:(p,A,rr)=>{let q=back(p,A,rr);if(hi){const f=1+Math.sin(A*9+p[1]*9)*.022;q=[q[0]*f,q[1],q[2]*f]}return q}})}
 else if(hi)B.loft([{c:[0,1.575,-.022],r:[.072,.070],hd:1,ao:.6},{c:[0,1.63,-.016],r:[.0795,.086],hd:1},{c:[0,1.685,-.010],r:[.081,.093],hd:1}],14,HAIR,{fn:back});
 // ---- arms, hands
 for(const s of[-1,1]){const S=(e,k=1)=>[1,e,0,0],x0=s*.176*shW*(winter?1.07:1),R0=winter?1.24:1;const a=[[1.462,.012,.014,0,1],[1.450,.040,.046,0,1],[1.405,.062,.066,0,1],[1.30,.058,.062,0,1],[1.20,.050,.054,.0,1],[1.155,.047,.052,.2,1],[1.13,.046,.052,.5,1],[1.105,.045,.050,.8,1],[1.06,.044,.046,1,1],[.97,.038,.040,1,1],[.90,.034,.036,1,1]];
  const cut=winter?a.length:5;const mk=(L,m)=>L.map(([y,rx,rz,e])=>({c:[x0+s*(1.42-y)*.10,y,0],r:[rx*m,rz*m],w:S(e),ao:y>1.36?1:.95}));
  const sl=a.slice(0,cut);if(!winter)sl[4]=[1.215,.060,.062,0];
  let A1=mk(sl,R0);if(lod===1)A1=winter?[1,3,6,10].map(i=>A1[i]):[1,3,4].map(i=>A1[i]);if(lod===2)A1=winter?[2,6,10].map(i=>A1[i]):[1,4].map(i=>A1[i]);
  B.loft(A1,kA,TOP,{cap0:hi,fn:hi&&winter?(p,A,rr)=>{const f=1+Math.sin(p[1]*95+A)*.035;return[rr.c[0]+(p[0]-rr.c[0])*f,p[1],rr.c[2]+(p[2]-rr.c[2])*f]}:null});
  if(!winter){let A2=mk([[1.24,.040,.043,0],...a.slice(5)].map(q=>[q[0],q[1]*.84,q[2]*.84,q[3]]),1);if(lod>0)A2=[0,3,6].map(i=>A2[i]);B.loft(A2,kA,SKIN)}
  const hx=x0+s*.055,wH=S(1),gp=winter?GLOVE:SKIN,hs=winter?1.18:1;
  if(hi){B.loft([[.905,.024,.026],[.880,.030,.036],[.850,.026,.045],[.815,.022,.044],[.785,.018,.038],[.757,.021,.034],[.738,.013,.022]].map(([y,a,b])=>({c:[hx,y,.006],r:[a*hs,b*hs],w:wH})),6,gp,{cap1:true});B.loft([[.865,.012,.014,.034],[.840,.013,.014,.050],[.815,.010,.012,.058],[.80,.003,.004,.060]].map(([y,a,b,z])=>({c:[hx,y,z],r:[a*hs,b*hs],w:wH})),4,gp)}
  else if(lod===1)B.loft([[.90,.034,.040],[.745,.018,.032]].map(([y,a,b])=>({c:[hx,y,.006],r:[a*hs,b*hs],w:wH})),4,gp,{cap1:false});else if(0)B.loft([[.90,.03,.034],[.75,.02,.03]].map(([y,a,b])=>({c:[hx,y,0],r:[a,b],w:wH})),3,gp)}
 // ---- legs, boots
 for(const s of[-1,1]){const x=s*.092,Lg=(L,m)=>L.map(([y,rx,rz,k,ao])=>({c:[x+s*(.95-y)*.012,y,-.004],r:[rx*m,rz*m],w:[0,0,1,k],ao}));const m=winter?1.16:1,short=!winter&&variant!==2;
  const a=[[.99,.070,.085,0,.4],[.93,.090,.104,0,.6],[.82,.086,.098,0,.8],[.68,.074,.084,0,.9],[.56,.064,.071,.15,.95],[.50,.061,.069,.5,.95],[.44,.058,.066,.85,.95],[.34,.057,.068,1,.95],[.22,.050,.058,1,.9],[.12,.049,.058,1,.8],[.075,.052,.062,1,.6]];
  if(short){let P=Lg([...a.slice(0,4),[.56,.083,.092,.12,.95],[.545,.070,.078,.14,.4]],1.04);if(lod)P=[1,4].map(i=>P[i]);B.loft(P,lod===2?3:kA,BOT);let Q=Lg([[.60,.054,.058,.06,.6],...a.slice(4,10)].map(q=>[q[0],q[1]*.78,q[2]*.80,q[3],q[4]]),1);if(lod===1)Q=[0,6].map(i=>Q[i]);if(lod===2)Q=[0,6].map(i=>Q[i]);B.loft(Q,lod===2?3:kA,SKIN)}
  else{let P=Lg(a,m);if(lod===1)P=[1,5,10].map(i=>P[i]);if(lod===2)P=[1,10].map(i=>P[i]);B.loft(P,lod===2?3:kA,BOT,{fn:hi?(p,A,rr)=>{const f=1+Math.sin(p[1]*42+A*2+s)*.03*(p[1]<.6?1:.4);return[rr.c[0]+(p[0]-rr.c[0])*f,p[1],rr.c[2]+(p[2]-rr.c[2])*f]}:null})}
  const w=[0,0,1,1],q=winter?1.14:1,ft=(L)=>B.loft(L.map(([y,a,b,z,ao=1])=>({c:[x+s*.012,y,z],r:[a*q,b*q],w,ao,sq:2.6})),hi?7:lod===1?4:3,SHOE,{cap1:hi});
  if(hi)ft([[0,.046,.128,.040,.5],[.022,.050,.134,.040,.8],[.045,.048,.126,.036],[.075,.044,.092,.016],[.105,.045,.066,-.002],[winter?.17:.12,.048,.062,-.004]]);else if(lod===1)ft([[0,.050,.128,.040,.6],[.12,.046,.066,.002]])}
 // ---- things people hold, right hand (x<0). Built hanging along -Y, posed by the arm chain.
 if(lod<2){const w=[1,1,0,0],hx=-(.176*shW*(winter?1.07:1)+.056);
  B.acc=1;{const th=2.35,c=Math.cos(th),s=Math.sin(th),C=[hx,.80,.0];const tr=(x,y,z)=>{const Y=y*c-z*s,Z=y*s+z*c;return[C[0]+x,C[1]+Y,C[2]+Z]};const a=.038,b=.077,d=.005;const wF=w;B.quad(tr(-a,-b,d),tr(a,-b,d),tr(a,b,d),tr(-a,b,d),wF,DARK);B.quad(tr(a*.92,-b*.95,-d),tr(-a*.92,-b*.95,-d),tr(-a*.92,b*.95,-d),tr(a*.92,b*.95,-d),wF,SCREEN)}
  B.acc=2;{const L=[[.86,.05,.04],[.80,.085,.035],[.70,.105,.036],[.62,.105,.036],[.60,.05,.034],[.52,.034,.032],[.42,.032,.030],[.385,.012,.012]];B.loft((hi?L:[1,3,6].map(i=>L[i])).map(([y,a,b])=>({c:[hx+(y<.61?.03:0),y,0],r:[a,b],w,sq:3})),hi?7:4,FOAM)}
  B.acc=3;{B.loft([{c:[hx,.90,0],r:[.007,.007],w},{c:[hx,.20,0],r:[.006,.006],w}],3,DARK);const n=hi?5:2;for(let i=0;i<n;i++){const X=t=>hx-.01-t*.46,Z=t=>Math.sin(t*7)*.035*t;const t=i/n,u=(i+1)/n;B.quad([X(t),.22,Z(t)],[X(u),.22,Z(u)],[X(u),.52,Z(u)],[X(t),.52,Z(t)],w,FLAG,.9+.1*Math.cos(t*7))}}B.acc=0}
 return B.geo()}

function crowdMaterial(kit,detail,winter){const m=new THREE.MeshStandardNodeMaterial();const iP=attribute('iP','vec4'),iS=attribute('iS','vec4'),iT=attribute('iT','vec4'),iB=attribute('iB','vec4'),iH=attribute('iH','vec4'),iK=attribute('iK','vec4'),aW=attribute('aW','vec4'),aP=attribute('aP','vec4');
 const vN=varyingProperty('vec3','vCrN'),vC=varyingProperty('vec3','vCrC'),vR=varyingProperty('vec3','vCrR'),vI=varyingProperty('vec4','vCrI'),vS=varyingProperty('vec3','vCrS');
 const rx=(p,a)=>{const c=cos(a),s=sin(a);return vec3(p.x,p.y.mul(c).sub(p.z.mul(s)),p.y.mul(s).add(p.z.mul(c)))},rz=(p,a)=>{const c=cos(a),s=sin(a);return vec3(p.x.mul(c).sub(p.y.mul(s)),p.x.mul(s).add(p.y.mul(c)),p.z)},ry=(p,a)=>{const c=cos(a),s=sin(a);return vec3(p.x.mul(c).add(p.z.mul(s)),p.y,p.z.mul(c).sub(p.x.mul(s)))};
 m.positionNode=Fn(()=>{const p=positionGeometry.toVar(),n=normalGeometry.toVar();const ph=iS.x,sd=iS.w,e=kit.uExcite,T=kit.uTime,part=aP.x,acc=aP.y,ia=iB.w,side=sign(p.x);
  const ex=smoothstep(sd.mul(.55),sd.mul(.55).add(.3),e).toVar();const t=T.add(ph.mul(37)).toVar();
  const gate=smoothstep(-.25,.35,sin(t.mul(.63+.0)).add(e.mul(1.1)).sub(.35)).mul(ex).toVar();
  const hop=abs(sin(t.mul(float(5.6).add(ph.mul(1.6))))).toVar(),jp=ex.mul(smoothstep(.45,.9,e)).mul(step(.25,fract(sd.mul(7.3)))).toVar();
  const sit=iH.w.mul(float(1).sub(smoothstep(.22,.40,e.add(sd.mul(.15))))).toVar();const cr=float(1).sub(hop).mul(jp).mul(.42).add(sin(t.mul(.9)).mul(.02).add(.02)).toVar();
  const Hp=sit.mul(1.5).add(cr).toVar(),Kn=sit.mul(1.5).add(cr.mul(2)).toVar();
  const isR=step(side,0.),hold=step(.5,ia).mul(isR).toVar();
  // arm angles: flex forward, abduct, elbow
  const ty=fract(sd.mul(13.7));const pocket=step(.55,ty),cross_=step(.84,ty);
  let fl=mix(mix(float(.10),float(-.22),pocket),float(.55),cross_).add(sin(t.mul(1.1)).mul(.05)),ab=mix(mix(float(.05),float(.20),pocket),float(-.12),cross_),el=mix(mix(float(.30),float(.95),pocket),float(1.75),cross_);
  fl=mix(fl,float(.55),sit);el=mix(el,float(.75),sit);
  const clap=sin(t.mul(13)).mul(.13);const cF=float(.72),cA=float(-.20).add(clap),cE=float(1.35);
  const uF=float(2.72).add(sin(t.mul(6.1).add(side)).mul(.16)).add(fract(sd.mul(5.1)).mul(.25)),uA=float(.18).add(fract(sd.mul(3.3)).mul(.35)).add(sin(t.mul(5)).mul(.08)),uE=float(.22).add(fract(sd.mul(9.1)).mul(.75)).add(sin(t.mul(6.1)).mul(.15));
  const one=step(.72,fract(sd.mul(17.1))).mul(step(0.,side)); // some people raise only one fist
  const up=gate.mul(float(1).sub(one.mul(.85)));
  const a1=smoothstep(.0,.6,ex);fl=mix(mix(fl,cF,a1),uF,up);ab=mix(mix(ab,cA,a1),uA,up);el=mix(mix(el,cE,a1),uE,up);
  const isP=step(.5,ia).mul(step(ia,1.5)),isF=step(1.5,ia).mul(step(ia,2.5)),isG=step(2.5,ia);
  const hF=isP.mul(1.42).add(isF.mul(2.75)).add(isG.mul(2.15)),hA=isP.mul(-.22).add(isF.mul(.12)).add(isG.mul(.25)).add(isF.add(isG).mul(sin(t.mul(3.4)).mul(float(.12).add(e.mul(.25))))),hE=isP.mul(.93).add(isF.mul(.18)).add(isG.mul(.45));
  fl=mix(fl,hF,hold).toVar();ab=mix(ab,hA,hold).toVar();el=mix(el,hE,hold).toVar();
  // optional props collapse into the hand when not held
  const shown=float(1).sub(step(.5,acc).mul(step(.5,abs(acc.sub(ia))))).toVar();p.assign(mix(vec3(-.25,.84,0),p,shown));
  // elbow, shoulder
  const eP=vec3(side.mul(.206),1.13,0),sP=vec3(side.mul(.178),1.405,0);const aE=el.negate().mul(aW.y),aF=fl.negate().mul(aW.x),aA=side.mul(ab).mul(aW.x);
  p.assign(rx(p.sub(eP),aE).add(eP));n.assign(rx(n,aE));p.assign(rx(rz(p.sub(sP),aA),aF).add(sP));n.assign(rx(rz(n,aA),aF));
  // knee, hip
  const kP=vec3(0,.50,0),hP=vec3(0,.93,0);p.assign(rx(p.sub(kP),Kn.mul(aW.w)).add(kP));n.assign(rx(n,Kn.mul(aW.w)));p.assign(rx(p.sub(hP),Hp.negate().mul(aW.z)).add(hP));n.assign(rx(n,Hp.negate().mul(aW.z)));
  // head turns to the action
  const toF=kit.uFocus.sub(iP.xyz),fy=atan(toF.x,toF.z).sub(iP.w),wr=atan(sin(fy),cos(fy));const hy=mix(sin(t.mul(.31)).mul(.55).add(sin(t.mul(.83)).mul(.2)),clamp(wr,-1.1,1.1),kit.uFocusW).add(sd.sub(.5).mul(.3)).mul(aP.w);const nP=vec3(0,1.53,-.01);
  const nod=sin(t.mul(1.7)).mul(.06).sub(isP.mul(.03)).mul(aP.w);p.assign(rx(ry(p.sub(nP),hy),nod).add(nP));n.assign(rx(ry(n,hy),nod));
  // weight shift, breathing, lean
  const uy=smoothstep(.75,1.5,p.y),sw=sin(t.mul(1.15)).mul(.022).add(sin(t.mul(5.6)).mul(ex).mul(.03));p.x.addAssign(uy.mul(sw).mul(1.6));p.z.addAssign(uy.mul(sin(t.mul(.7)).mul(.018).add(ex.mul(.03))));
  // body shape: girth widest at the belly
  const g=iS.z.sub(1),belly=smoothstep(.35,0.,abs(p.y.sub(1.05))).mul(float(1).sub(aW.x));p.x.mulAssign(g.mul(.55).add(1));p.z.addAssign(belly.mul(max(g,0.)).mul(.32).mul(step(0.,p.z)));p.z.mulAssign(g.mul(.4).add(1));
  p.mulAssign(iS.y);const drop=float(.43).mul(float(1).sub(cos(Hp))).add(float(.47).mul(float(1).sub(cos(Kn.sub(Hp))))).mul(iS.y);p.y.addAssign(hop.mul(jp).mul(.20).sub(drop));p.z.subAssign(sit.mul(.16));
  // colours
  const w=part;const k=x=>step(x-.5,w).mul(step(w,x+.5));const hairC=mix(mix(vec3(.012,.009,.007),vec3(.085,.040,.018),smoothstep(.15,.5,iK.w)),mix(vec3(.36,.22,.09),vec3(.38,.37,.36),step(.88,iK.w)),smoothstep(.62,.72,iK.w));
  const flagC=vec3(1);
  let c=iK.xyz.mul(k(SKIN)).add(iT.xyz.mul(k(TOP))).add(iB.xyz.mul(k(BOT))).add(iH.xyz.mul(k(HAT))).add(hairC.mul(k(HAIR))).add(mix(vec3(.025,.022,.02),winter?vec3(.16,.09,.045):vec3(.62,.62,.60),step(.6,fract(sd.mul(23)))).mul(k(SHOE))).add(mix(vec3(.018,.018,.02),iH.xyz.mul(.6),step(.7,fract(sd.mul(31)))).mul(k(GLOVE))).add(vec3(.012).mul(k(DARK))).add(vec3(.35,.5,.7).mul(k(SCREEN))).add(vec3(.86,.10,.02).mul(k(FOAM))).add(flagC.mul(k(FLAG))).add(mix(iH.xyz,vec3(.7,.68,.64),step(.5,fract(sd.mul(41)))).mul(k(ACC)));
  vC.assign(c);vR.assign(positionGeometry);vI.assign(vec4(part,iT.w,sd,ph));vS.assign(vec3(aP.z.mul(mix(.62,1.,smoothstep(0.,1.05,positionGeometry.y))),k(SCREEN),iH.x));
  n.assign(ry(n,iP.w));vN.assign(n);const P=ry(p,iP.w).add(iP.xyz).toVar();positionPrevious.assign(P);return P})(); // without positionPrevious TRAA smears the crowd see-through
 const N0=normalize(cameraViewMatrix.transformDirection(normalize(vN)));const R=vR,sd=vI.z,part=vI.x,is=k=>step(k-.5,part).mul(step(part,k+.5));const top=is(TOP),skin=is(SKIN),bot=is(BOT),hat=is(HAT);const st=vI.y;
 let c=vC,h=float(0),rough=mix(float(.86),float(.52),skin);const front=step(0.,R.z);
 const fu=R.x.negate().sub(.242).div(.46),fv=R.y.sub(.22).div(.30),fa=abs(fu.sub(.5)),fb=abs(fv.sub(.5));const leafS=smoothstep(.02,-.02,fa.mul(1.5).add(fb).sub(.30).sub(sin(atan(fu.sub(.5).mul(1.5),fv.sub(.5)).mul(5)).mul(.05)));const maple=mix(vec3(.84,.85,.86),vec3(.62,.015,.02),max(step(.25,fa),leafS)),evf=mix(winter?vec3(.02,.05,.09):vec3(.08,.03,.07),mix(vec3(.9,.12,.02),winter?vec3(.5,.8,1):vec3(.95,.62,.05),step(0,fu.sub(.5))),smoothstep(.09,.07,abs(fa.sub(fb.mul(.55)))).mul(step(fb,.38)));c=mix(c,mix(maple,evf,step(.55,fract(sd.mul(71)))),is(FLAG));
 // clothing styles chosen by st: 0 plain, .3 quilted, .5 plaid, .65 colour block, .8 stripe / graphic
 const alt=mix(vec3(.72,.70,.66),vec3(.02,.022,.028),step(.5,fract(sd.mul(19.3))));
 const inR=(a,b)=>step(a,st).mul(step(st,b));
 const plx=sin(R.x.mul(95)).mul(.5).add(.5),ply=sin(R.y.mul(80)).mul(.5).add(.5);
 if(winter){c=mix(c,mix(c.mul(.18),c.mul(1.5),plx.mul(.5).add(ply.mul(.5))),top.mul(inR(.46,.58)));c=mix(c,alt,top.mul(inR(.60,.78)).mul(smoothstep(1.262,1.268,R.y)))}
 else{c=mix(c,alt,top.mul(inR(.45,.60)).mul(smoothstep(-.1,.1,sin(R.y.mul(120)))));c=mix(c,alt,top.mul(inR(.62,1.01)).mul(front).mul(smoothstep(.088,.080,abs(R.x))).mul(smoothstep(.055,.048,abs(R.y.sub(1.24)))).mul(step(-.2,mx_noise_float(vec3(R.x.mul(34),R.y.mul(26),sd.mul(50))))))}
 if(detail){const f1=mx_noise_float(vec3(R.x.mul(9),R.y.mul(6),R.z.mul(9)).add(sd.mul(30))),f2=mx_noise_float(vec3(R.x.mul(26),R.y.mul(15),R.z.mul(26)).add(sd.mul(60)));
  const near=smoothstep(.0045,.0015,fwidth(R.y).add(fwidth(R.x))),qf=smoothstep(.020,.007,fwidth(R.y));const quilt=winter?pow(abs(sin(R.y.mul(3.14159/.072))),.55).mul(top).mul(inR(.18,.44)).mul(qf):float(0);const cloth=max(top,bot);
  h=h.add(cloth.mul(f1.mul(.011).add(f2.mul(.0028)))).add(quilt.mul(.022)).add(hat.mul(winter?sin(atan(R.x,R.z).mul(46)).mul(.0010).mul(near):float(0))).add(is(HAIR).mul(sin(atan(R.x,R.z).mul(44).add(f2.mul(5)).add(R.y.mul(20))).mul(.0012).mul(near)));
  c=c.mul(float(1).add(f1.mul(.05).mul(cloth)));
  // zip and pockets
  if(winter)c=mix(c,vec3(.03),top.mul(front).mul(smoothstep(.0065,.004,abs(R.x))).mul(step(1.0,R.y.add(.2))).mul(step(abs(R.x),.05)).mul(.8));
  // beanie patch
  c=mix(c,vec3(.75,.72,.66),hat.mul(front).mul(step(.0,R.z)).mul(smoothstep(.024,.021,abs(R.x))).mul(smoothstep(.013,.011,abs(R.y.sub(winter?1.682:1.727)))).mul(step(.45,fract(sd.mul(29)))))}
 // ---- face
 const face=skin.mul(step(1.52,R.y)).mul(smoothstep(.02,.05,R.z)).toVar(),ax=abs(R.x);
 const eD=vec2(ax.sub(.030).div(.0135),R.y.sub(1.648).div(.0062)).length(),iD=vec2(ax.sub(.030),R.y.sub(1.648)).length();
 const glasses=step(.66,fract(sd.mul(37.7)));
 const brow=smoothstep(1.3,.7,vec2(ax.sub(.031).div(.019),R.y.sub(1.669).sub(ax.mul(.05)).div(.0042)).length());
 const mouth=smoothstep(1.25,.7,vec2(R.x.div(.023),R.y.sub(1.578).div(mix(float(.0055),float(.013),smoothstep(.35,.7,kit.uExcite).mul(step(.3,fract(sd.mul(3.9))))))).length());
 const open=smoothstep(.35,.7,kit.uExcite).mul(step(.3,fract(sd.mul(3.9))));
 let fc=c.mul(float(1).add(smoothstep(.03,.0,vec2(ax.sub(.044),R.y.sub(1.612)).length()).mul(.18)));fc=mix(fc,fc.mul(vec3(1.25,.82,.78)),smoothstep(.026,.008,vec2(ax.sub(.046),R.y.sub(1.610)).length()).mul(winter?.7:.35));
 fc=fc.mul(mix(float(1),float(.60),smoothstep(1.9,.9,eD)));fc=mix(fc,vec3(.62,.60,.57),smoothstep(1.05,.85,eD));fc=mix(fc,vec3(.02,.014,.01),smoothstep(.0062,.0048,iD));
 fc=mix(fc,fc.mul(.16),brow.mul(.85));fc=mix(fc,mix(fc.mul(vec3(.62,.34,.32)),vec3(.05,.012,.012),open),mouth);fc=mix(fc,vec3(.75,.73,.70),open.mul(smoothstep(.0035,.0025,abs(R.y.sub(1.586)))).mul(smoothstep(.016,.013,ax)));
 const beard=step(.68,fract(sd.mul(53.1))).mul(smoothstep(1.592,1.575,R.y.sub(ax.mul(.55)))).mul(smoothstep(1.52,1.53,R.y));fc=mix(fc,fc.mul(vec3(.22,.17,.14)),beard.mul(float(1).sub(mouth)).mul(.85));
 const lens=smoothstep(1.08,.92,vec2(ax.sub(.032).div(.027),R.y.sub(1.648).div(.0165)).length()),bridge=smoothstep(.0035,.002,abs(R.y.sub(1.655))).mul(step(ax,.075));const gl=max(lens,bridge).mul(glasses).mul(face);
 c=mix(c,fc,face);c=mix(c,vec3(.012,.012,.016),gl);rough=mix(rough,float(.12),gl);
 const V=normalize(cameraPosition.sub(positionWorld)),rim=pow(float(1).sub(clamp(normalize(vN).dot(V),0,1)),3);
 c=c.mul(vS.x);c=c.add(c.mul(rim).mul(max(top,max(bot,hat))).mul(.9));
 m.colorNode=c;m.roughnessNode=rough;m.metalnessNode=float(0);m.normalNode=detail?bump(h,1,N0):N0;
 m.emissiveNode=vec3(.5,.7,1).mul(vS.y).mul(.6).add(c.mul(skin).mul(vec3(.10,.035,.02)));
 return m}

const SK=['#f0c8a8','#e8b893','#d9a27a','#c98d63','#a86f47','#7d4e30','#5a3622','#edc3a4','#e2ae8a','#3f2618'];
const PALW={top:['#15171b','#1b2230','#23303f','#0f2a44','#3a3f45','#2d3a2c','#4b4a3a','#6a1720','#9c1f24','#c4481c','#c98a1e','#1f5f6b','#2b4f8c','#7a7f86','#b9bcbd','#5c3b28','#101113','#1c1d22','#34254a','#e0572a','#0e1013','#16202c','#2a2d31','#1a2a24','#3c4148','#22262e'],bot:['#14161b','#1b2231','#20283a','#26292e','#0f1013','#3b352c','#243048','#4a4238'],hat:['#b51f26','#16181c','#e4e1da','#1d3f73','#d0661c','#2f5d43','#77808a','#d8b13a','#5e2a5e','#1f8a8a']};
const PALS={top:['#e9e8e3','#1a1b1f','#c9312b','#2a5fa8','#e3b52e','#3d7f58','#d9d2c3','#7d8790','#e4793a','#152a4a','#7fb3c9','#5a2740','#f0efe9','#2b2d33','#c65f7c','#8fae6b'],bot:['#23385c','#31496f','#1b1d22','#8a7b5f','#a7987a','#50565d','#2a3a2d','#c5bda9'],hat:['#16181c','#b51f26','#e4e1da','#1d3f73','#4a4d42','#d0661c','#2f5d43']};
export class Crowd{
 constructor(kit){this.kit=kit;this.list=[];this.r=rng(77);this.meshes=[];this.built=false;const w=kit.season==='winter';this.geos=[0,1,2,3].map(l=>[0,1,2].map(v=>person(l,v,w)));this.mats=[crowdMaterial(kit,true,w),crowdMaterial(kit,false,w)];this.shMat=new THREE.MeshBasicNodeMaterial({colorWrite:false,depthWrite:false});this.shMat.positionNode=this.mats[1].positionNode;this.lc=new THREE.Vector3(1e9,0,0);this.ld=new THREE.Vector3();this.d=new THREE.Vector3()}
 // opts: sit 0..1 chance, acc 0..3 forced, staff vest
 add(x,y,z,yaw,o={}){const r=this.r,w=this.kit.season==='winter',P=w?PALW:PALS,pick=a=>col(a[r()*a.length|0]);const v=o.v??(r()<.40?1:r()<.6?0:2),fem=v===1;const kid=!o.staff&&r()<.10;const h=(kid?.66+r()*.16:fem?.93+r()*.06:.985+r()*.075),g=.93+Math.pow(r(),2)*.42;let acc=o.acc??(r()<.16?1:r()<.05?2:r()<.09?3:0);const mute=a=>{const l=a[0]*.3+a[1]*.6+a[2]*.1,k=.84;return a.map(v=>(l+(v-l)*k)*.92)};const T=o.staff?col(o.staff):mute(pick(P.top)),B=pick(P.bot),H=pick(P.hat),S=col(SK[r()*SK.length|0]);
  this.list.push({x,y,z,v,d:[x,y,z,yaw+(r()-.5)*(o.staff?.1:.5),r(),h,g,o.staff?3+r():r(),...T,o.staff?.1:r(),...B,acc,...H,r()<(o.sit??0)?1:0,...S,r()]})}
 // levels by distance: 0 sculpted (nearest, capped), 1 under 250 tris, 2 under 100, 3 about 40. Shadows come from one cheap proxy round the camera.
 build(){this.free();const L=this.list;if(!L.length)return;this.lc.set(1e9,0,0);const q=this.kit.q;const cap=[[30,60,110][q],[150,300,500][q],[400,900,1500][q],1e9];this.far=[[5,8,11][q],[16,22,30][q],[34,42,52][q]];
  const mk=(geo,mat,n,name)=>{const g=new THREE.InstancedBufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(geo.index);const b=new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(1,n)*24),24,1);b.setUsage(THREE.DynamicDrawUsage);['iP','iS','iT','iB','iH','iK'].forEach((k,i)=>g.setAttribute(k,new THREE.InterleavedBufferAttribute(b,4,i*4)));g.instanceCount=0;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;m.visible=false;m.name=name;this.kit.group.add(m);return{m,g,b,n,c:0}};
  for(let l=0;l<4;l++)this.meshes[l]=[0,1,2].map(v=>mk(this.geos[l][v],this.mats[l?1:0],Math.min(cap[l],L.filter(p=>p.v===v).length),'crowd'+l+v));
  if(q>0){const s=this.sh=mk(this.geos[2][2],this.shMat,Math.min(L.length,[0,220,420][q]),'crowd-shadow');s.m.castShadow=true;s.m.receiveShadow=false;this.meshes[4]=[s]}else this.sh=null}
 update(cam){if(!this.meshes.length)return;cam.getWorldDirection(this.d);const mv=this.lc.distanceToSquared(cam.position);if(mv<2.2&&this.ld.dot(this.d)>.992)return;this.lc.copy(cam.position);this.ld.copy(this.d);
  const{x,y,z}=cam.position,d=this.d,M=this.meshes,S=this.sh,[f0,f1,f2]=this.far;for(const a of M)for(const o of a)o.c=0;const cs=Math.cos(Math.min(1.5,Math.atan(Math.tan((cam.fov||50)*.00873)*Math.hypot(1,cam.aspect||1.8))+.16));
  for(const p of this.list){const dx=p.x-x,dy=p.y+1-y,dz=p.z-z,D=Math.sqrt(dx*dx+dy*dy+dz*dz);if(S&&D<34&&S.c<S.n)S.b.array.set(p.d,S.c++*24);if(D>5&&(dx*d.x+dy*d.y+dz*d.z)<D*cs-1.5)continue;let l=D<f0?0:D<f1?1:D<f2?2:3;let o=M[l][p.v];while(o.c>=o.n&&l<3)o=M[++l][p.v];if(o.c>=o.n)continue;o.b.array.set(p.d,o.c*24);o.c++}
  for(const a of M)for(const o of a){o.g.instanceCount=o.c;o.m.visible=o.c>0;if(o.c){o.b.clearUpdateRanges();o.b.addUpdateRange(0,o.c*24);o.b.needsUpdate=true}}}
 free(){for(const a of this.meshes)for(const o of a){this.kit.group.remove(o.m);const g=o.g;g.dispose()}this.meshes=[]}
 clear(){this.free();this.list.length=0}
 dispose(){this.clear();this.geos.flat().forEach(g=>g.dispose());this.mats.forEach(m=>m.dispose())}
}
