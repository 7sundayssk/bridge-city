// Hair, brows, beards and headwear (bake time only). Hair is grown clump by clump from the scalp and fused into one sculpted volume.
import {sin,cos,abs,hypot,max,min,atan2,PI,sqrt,cl,mix,ss,gs,smin,smax,ell,cap,rbox,noise,Field,pow} from './sdf.js';
import {FACE,face,mouthY} from './sculpt-head.js';import {B} from './rig.js';
import {fold} from './sculpt-body.js';
const C=[0,1.7340,-.0135],R=[.0755,.0810,.0970],D=PI/180;
const rnd=s=>{let q=s>>>0;return()=>{q=(q+0x6D2B79F5)>>>0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
export const scalp=(az,el,o=0)=>[C[0]+(R[0]+o)*cos(el)*sin(az),C[1]+(R[1]+o)*sin(el),C[2]+(R[2]+o)*cos(el)*cos(az)];
const nor=p=>{const x=(p[0]-C[0])/R[0]**2,y=(p[1]-C[1])/R[1]**2,z=(p[2]-C[2])/R[2]**2,l=hypot(x,y,z)||1;return[x/l,y/l,z/l]};
const skull=(x,y,z)=>ell(x-C[0],y-C[1],z-C[2],...R);
const N3=v=>{const l=hypot(...v)||1;return[v[0]/l,v[1]/l,v[2]/l]};
// distance to the face and shoulders so that long hair lies on them
const BODY=(x,y,z)=>ell(x,y-1.285,z+.004,.215,.215,.158);
// hairline: >0 where hair grows
export const hairline=(x,y,z,k=0)=>{const ax=abs(x),front=ss(-.01,.05,z);const hf=1.7860+.10*ax*ss(.02,.05,ax)*0-.0065*gs(ax,0,.022)+.0040*gs(ax,.045,.014)-ss(.052,.066,ax)*.045+k;const side=1.6720+ss(.004,.022,z)*.020,ear=z>-.034&&z<.006?1.7080-.0*z:0,back=1.6300+ss(-.075,-.035,z)*.030;
 const low=z>.004?side:z>-.036?max(side,ear):back;return y-mix(low,hf,front)};
function grow(F,rt,o){const pts=[],n=o.n||9,st=o.len/n;let p=rt.slice(),nn=nor(p),d=N3([nn[0]*o.lift+o.flow[0],nn[1]*o.lift+o.flow[1],nn[2]*o.lift+o.flow[2]]);const r=o.r,side=N3([nn[1]*d[2]-nn[2]*d[1],nn[2]*d[0]-nn[0]*d[2],nn[0]*d[1]-nn[1]*d[0]]);p=[p[0]-nn[0]*r*.4,p[1]-nn[1]*r*.4,p[2]-nn[2]*r*.4];
 for(let i=0;i<=n;i++){const t=i/n,w=o.wave||[0,1,0],a=w[2]+t*w[1]*2*PI,am=w[0]*ss(0,.35,t),rr=r*(t<.25?mix(.72,1,ss(0,.25,t)):mix(1,o.tip??.18,pow((t-.25)/.75,o.tp||1.7)));
  pts.push([p[0]+side[0]*am*sin(a)+nn[0]*am*.6*cos(a),p[1]+side[1]*am*sin(a)+nn[1]*am*.6*cos(a),p[2]+side[2]*am*sin(a)+nn[2]*am*.6*cos(a),max(.0007,rr)]);
  d[1]-=(o.grav||0)*st/.01;if(o.bend){const b=o.bend(p,t);d[0]+=b[0];d[1]+=b[1];d[2]+=b[2]}d=N3(d);p=[p[0]+d[0]*st,p[1]+d[1]*st,p[2]+d[2]*st];
  const s=skull(...p)-(o.hug??.55)*r-(o.out||0)*ss(0,.5,t);if(s<0){const q=nor(p);p=[p[0]-q[0]*s,p[1]-q[1]*s,p[2]-q[2]*s];const k=d[0]*q[0]+d[1]*q[1]+d[2]*q[2];if(k<0){d=N3([d[0]-q[0]*k,d[1]-q[1]*k,d[2]-q[2]*k])}}
  if(o.body){const b=BODY(...p)-r*.7;if(b<0){const e=.002,g=N3([BODY(p[0]+e,p[1],p[2])-BODY(p[0]-e,p[1],p[2]),BODY(p[0],p[1]+e,p[2])-BODY(p[0],p[1]-e,p[2]),BODY(p[0],p[1],p[2]+e)-BODY(p[0],p[1],p[2]-e)]);p=[p[0]-g[0]*b,p[1]-g[1]*b,p[2]-g[2]*b]}}}
 F.clump(pts,{k:o.k??.0030,seed:o.seed||0})}
// evenly spread roots
const roots=(n,seed,el0,el1)=>{const out=[],g=PI*(3-sqrt(5)),r=rnd(seed);for(let i=0;i<n*4&&out.length<n*4;i++){const y=1-(i+.5)/(n*4)*2,el=Math.asin(y);if(el<el0||el>el1)continue;let az=(i*g)%(2*PI);if(az>PI)az-=2*PI;out.push([az+(r()-.5)*.12,el+(r()-.5)*.08,r(),r(),r()])}return out};
const cap0=(F,off,k,flow,line=0,lowK=.0045)=>F.solid((x,y,z)=>smax(skull(x,y,z)-off,-hairline(x,y,z,line)*1.0,lowK),(x,y,z)=>{const n=nor([x,y,z]),f=flow(x,y,z),q=f[0]*n[0]+f[1]*n[1]+f[2]*n[2];return N3([f[0]-n[0]*q,f[1]-n[1]*q,f[2]-n[2]*q])},{k});
const box=(lo=1.60)=>new Field([-.145,lo,-.175],[.145,1.895,.135],.0030);
const down=(x,y,z)=>[x*3,-1,z<0?-.25:.15];
export const HAIR={
 buzz(){const F=box();cap0(F,.0032,.002,down,0,.003);return F},
 short(){const F=box(),r=rnd(5);const fl=(x,y,z)=>y>1.775?[.30-x*1.5,.0,.9]:[x*2,-.8,-.65];cap0(F,.0050,.004,fl);
  for(const[az,el,a,b,c]of roots(230,3,-.55,1.5)){const p=scalp(az,el),h=hairline(...p);if(h<.001)continue;const top=ss(1.752,1.790,p[1]);
   grow(F,p,{len:mix(.017,.040,top)*(.85+.4*a),r:mix(.0058,.0092,top)*(.85+.3*b),lift:mix(.05,.34,top),flow:top>.5?[.36-p[0]*3+(b-.5)*.5,.05,.85+(c-.5)*.3]:[p[0]*2.5,-.8,-.7+(a-.5)*.3],grav:mix(.06,.20,top),seed:a,wave:[.0016,.8,b*6],k:.0034,tip:.12})}
  // front edge lifted and swept to the side
  for(let i=0;i<13;i++){const u=i/12*2-1,p=scalp(u*.62,.66-.10*u*u);grow(F,p,{len:.040+.010*r(),r:.0088,lift:.55,flow:[.75,.25,.30],grav:.20,seed:r(),k:.0024,wave:[.0014,.7,r()*6]})}return F},
 fade(){const F=box(),r=rnd(9);cap0(F,.0024,.002,down,0,.0022);
  for(const[az,el,a,b,c]of roots(260,13,.45,1.55)){const p=scalp(az,el);if(p[1]<1.768+.012*ss(-.02,-.08,p[2])||hairline(...p)<.002)continue;const f=ss(-.09,.06,p[2]);
   grow(F,p,{len:mix(.026,.056,f)*(.85+.25*a),r:.0100*(.85+.3*b),lift:mix(.22,.62,f),flow:[-.22-p[0]*1.2+(b-.5)*.22,.08,-.80+(c-.5)*.2],grav:mix(.10,.17,f),seed:a,wave:[.0022,.9,b*6],k:.0040,tip:.14})}
  for(let i=0;i<12;i++){const u=i/11*2-1,p=scalp(u*.60,.68-.12*u*u);grow(F,p,{len:.064+.008*r(),r:.0102,lift:.62,flow:[-.42-u*.12,.42,-.42],grav:.17,seed:r(),k:.0046,tip:.16,bend:(q,t)=>[-.02,0,-.20*t],wave:[.0018,.8,r()*6]})}return F},
 messy(){const F=new Field([-.150,1.575,-.185],[.150,1.90,.140],.0030),r=rnd(21),pt=.018;cap0(F,.0085,.005,down);
  for(const[az,el,a,b,c]of roots(250,31,-.75,1.5)){const p=scalp(az,el),h=hairline(...p);if(h<.002)continue;const top=ss(1.700,1.800,p[1]),sd=p[0]>pt?1:-1,bk=ss(.02,-.05,p[2]),lo=ss(1.72,1.65,p[1]);
   grow(F,p,{n:11,len:mix(.056,.098,top)*(.8+.45*a),r:mix(.0100,.0116,top)*(.8+.4*b),lift:mix(.10,.36,top),flow:[mix(p[0]*2,sd*(.55+.4*b),top),mix(-.85,.05,top),mix(mix(.10,-.35,bk),mix(.35,-.55,bk)+(c-.5)*.5,top)],grav:mix(.09,.26,top),seed:a,wave:[.0050+.003*b,1.05+.5*c,a*6.28],hug:.8,out:.003,k:.0040,tip:.20,bend:(q,t)=>{const o=nor(q),k=.42*ss(.60,1,t)*(q[1]<1.70?1:.30);return[o[0]*k,.18*k,o[2]*k]}})}
  for(let i=0;i<11;i++){const u=i/10*2-1,sd=u>.2?1:-1,p=scalp(u*.60,.74-.12*u*u);grow(F,p,{n:11,len:.074+.02*r(),r:.0112,lift:.70,flow:[sd*(.80+.2*r()),.25,.34],grav:.27,seed:r(),k:.0040,wave:[.0045,1.1,r()*6],hug:1.0,tip:.2})}return F},
 cowlick(){const F=box(1.575),r=rnd(77);const fl=(x,y,z)=>[x*2,-.3,.6];cap0(F,.0075,.005,fl);
  for(const[az,el,a,b,c]of roots(230,41,-1.0,1.5)){const p=scalp(az,el),h=hairline(...p,-.004)+.030*ss(-.045,-.075,p[2]);if(h<.002)continue;const top=ss(1.71,1.795,p[1]);
   grow(F,p,{len:mix(.036,.060,top)*(.8+.45*a),r:mix(.0090,.0115,top)*(.8+.4*b),lift:mix(.12,.42,top),flow:[mix(p[0]*2,p[0]*6+(b-.5)*1.0,top),mix(-.85,.05,top),mix(-.10+(a-.5)*.4,.75+(c-.5)*.6,top)],grav:mix(.08,.24,top),seed:a,wave:[.0030,1,b*6],hug:.75,out:.002,k:.0032,tip:.10})}
  const len=[.034,.030,.044,.033,.050,.060,.052,.036,.046,.031,.034];for(let i=0;i<11;i++){const u=i/10*2-1,p=scalp(u*.62,.74-.10*u*u);grow(F,p,{len:len[i]+.022,r:.0112,lift:.62,flow:[u*.55+(i%2?.26:-.20),.15,.66],grav:.30,seed:r(),k:.0030,wave:[.0028,.9,r()*6],hug:1,tip:.08})}
  for(const[x,y,l,q]of[[.10,.55,.062,.0092],[-.12,.45,.050,.0078],[.30,.30,.046,.0070]])grow(F,scalp(2.6+x,1.25),{len:l,r:q,lift:2,flow:[x*3,.4,-.2],grav:.040,seed:q*99,k:.0024,tip:.06,bend:(p,t)=>[.10*t,0,.04]});return F},
 curls(){const F=new Field([-.165,1.60,-.19],[.165,1.915,.145],.0032),r=rnd(3);cap0(F,.0100,.006,down);
  for(const[az,el,a,b,c]of roots(330,51,-.62,1.55)){const p=scalp(az,el),h=hairline(...p,-.003);if(h<.002)continue;const top=ss(1.72,1.79,p[1]);
   grow(F,p,{n:16,len:mix(.050,.078,top)*(.8+.45*a),r:.0086*(.85+.35*b),lift:1.0,flow:[(b-.5)*1.1,(c-.5)*.5,(a-.5)*1.1],grav:.15,seed:a,wave:[.0095,2.1+c,b*6.28],hug:1.0,k:.0034,tip:.72,tp:3})}return F},
 long(){const F=new Field([-.165,1.300,-.215],[.165,1.880,.165],.0036),r=rnd(8),pt=.012;cap0(F,.0085,.005,(x,y,z)=>[x>pt?1:-1,-.6,z<0?-.6:.1]);
  const lay=(az,el,q)=>{const p=scalp(az,el),fr=ss(-.01,.05,p[2]),sd=(p[0]>pt?1:-1)*(p[2]<-.03?min(1,abs(p[0]-pt)*9):1),[a,b,c]=q;grow(F,p,{n:20,len:mix(.42,.37,fr)+.05*a-(p[1]-1.73)*.2-(1.80-p[1])*.6*0-ss(1.78,1.66,p[1])*.09,r:.0120*(.85+.3*b),lift:.10,flow:[sd*.85,.02,mix(-.60,.12,fr)],grav:.20,seed:a,wave:[.0060,2.1+.7*c,a*2.5+sd],hug:.85,out:.0045,k:.0042,tip:.30,tp:2.6,body:1,
    bend:(q2,t)=>{const o=[q2[0],0,q2[2]+.02],l=hypot(...o)||1,y=q2[1];let k=0,bz=0;if(y<1.70&&y>1.56){k=-.045*sd*(abs(q2[0])>.076?1:0);if(fr<.5)bz=-.030}if(y<1.52)k+=.018*sd*(fr>.5?-.3:1);const f=.10*ss(.80,1,t);return[k-(o[0]/l)*f*.7,0,bz+(fr>.5&&q2[2]<.075&&y<1.60?.030:0)-(o[2]/l)*f*.4]}})};
  for(const[az,el,a,b,c]of roots(210,61,-.35,1.5)){const p=scalp(az,el);if(hairline(...p)<.004)continue;if(abs(az)<.95&&el<.55&&abs(az)<.5)continue;lay(az,el,[a,b,c])}
  for(let i=0;i<7;i++)for(const s of[1,-1]){lay(s*(.10+i*.13)+.05,.80-i*.045,[r(),r(),r()])}
  for(let i=0;i<9;i++)lay(PI+(i-4)*.13,.42+.06*(i%3),[r(),r(),r()]);
  F.cut((x,y,z)=>-face(FACE.f,{ears:false})(x,y,z)-.0005,.003);return F},
 bun(){const F=new Field([-.115,1.60,-.215],[.115,1.895,.125],.0030),r=rnd(4),B=[0,1.792,-.132];cap0(F,.0060,.004,(x,y,z)=>[B[0]-x,B[1]-y,B[2]-z]);
  for(const[az,el,a,b]of roots(170,71,-.7,1.5)){const p=scalp(az,el);if(hairline(...p)<.002)continue;const to=N3([B[0]-p[0],B[1]-p[1],B[2]+.02-p[2]]),L=hypot(B[0]-p[0],B[1]-p[1],B[2]-p[2]);grow(F,p,{n:9,len:L*1.12,r:.0074*(.85+.3*b),lift:.25,flow:to,grav:0,hug:.75,seed:a,k:.0022,tip:.5,bend:q=>{const t=N3([B[0]-q[0],B[1]-q[1],B[2]-q[2]]);return[t[0]*.6,t[1]*.6,t[2]*.6]}})}
  for(let i=0;i<15;i++){const a0=i/15*2*PI,pts=[],tl=(r()-.5)*.9;for(let j=0;j<=12;j++){const a=a0+j/12*3.4,q=j/12,R2=.0265+.006*sin(q*PI),x=cos(a)*R2,y=sin(a)*R2,z=(q-.5)*.040+tl*.006;pts.push([B[0]+x,B[1]+y*.95-z*.25,B[2]+z-.004,.0098*(.55+.45*sin(q*PI))])}F.clump(pts,{k:.0024,seed:r()})}
  for(const s of[1,-1])grow(F,scalp(s*1.05,.10),{n:10,len:.075,r:.0036,lift:.5,flow:[s*.3,-1,.35],grav:.02,seed:.3,k:.002,wave:[.004,1,1],hug:1.2,tip:.1});return F},
 ponytail(){const F=new Field([-.115,1.44,-.235],[.115,1.880,.125],.0032),r=rnd(6),B=[0,1.7560,-.1300];cap0(F,.0060,.004,(x,y,z)=>[B[0]-x,B[1]-y,B[2]-z]);
  for(const[az,el,a,b]of roots(170,71,-.7,1.5)){const p=scalp(az,el);if(hairline(...p)<.002)continue;const to=N3([B[0]-p[0],B[1]-p[1],B[2]+.02-p[2]]),L=hypot(B[0]-p[0],B[1]-p[1],B[2]-p[2]);grow(F,p,{n:9,len:L*1.10,r:.0074*(.85+.3*b),lift:.25,flow:to,grav:0,hug:.75,seed:a,k:.0022,tip:.5,bend:q=>{const t=N3([B[0]-q[0],B[1]-q[1],B[2]-q[2]]);return[t[0]*.6,t[1]*.6,t[2]*.6]}})}
  for(let i=0;i<16;i++){const a=i/16*2*PI,pts=[],ph=r()*6;for(let j=0;j<=14;j++){const t=j/14,rr=(.006+.022*sin(min(1,t*1.5+.08)*PI*.62))*(1-.35*t),y=B[1]+.012*sin(t*5)*0-.26*t*(.9+.12*sin(i*7))+.022*sin(min(1,t*3)*PI)*.8,z=B[2]-.020-.050*sin(min(1,t*1.3)*PI*.62)+.022*t;pts.push([cos(a)*rr+.005*sin(t*7+ph)*t,y,z+sin(a)*rr*.85,.0098*(t<.08?.7:1)*(1-.80*pow(t,2.6))])}F.clump(pts,{k:.0030,seed:r()})}
  return F}};
// ---- brows, moustache, beard. zOn finds the skin
const skinZ=(f,x,y,z0=.125)=>{let z=z0;for(let i=0;i<60;i++){const d=f(x,y,z);if(abs(d)<.00005)break;z-=d*.8}return z};
export function brows(k){const P=FACE[k],f=face(P,{ears:false}),F=new Field([-.075,1.69,.02],[.075,1.745,.115],.0013),r=rnd(14),thick=k==='m'?.82:k==='f'?.46:.80;
 for(const s of[1,-1])for(let i=0;i<22;i++){const u=i/21,arch=k==='f'?.0052:k==='k'?.0075:.0036,x=.0130+.0405*u,y=P.browy+.0008+arch*sin(PI*min(1,u*.82+.10))-.0040*u*u+(r()-.5)*.0022*thick,th=(.0031*thick)*(.62+.55*sin(PI*min(1,u*.75+.22)))*(u>.8?mix(1,.35,(u-.8)/.2):1),L=.0085+.003*r(),pts=[];
  for(let j=0;j<=4;j++){const t=j/4,X=x+L*t*(u<.12?.35:1),Y=y+(u<.25?.0050:.0014)*t*(1-u)-.0012*u*t,z=skinZ(f,s*X,Y);pts.push([s*X,Y,z+.0008+.0006*sin(PI*t),th*(1-.6*t*t)])}F.clump(pts,{k:.0010,seed:r()})}return F}
const jawMask=(P,x,y,z)=>{const ax=abs(x),q=ss(.075,.020,z);return min(y-1.560,(1.6480+.030*q+ (ax>.062?.02:0))-y)};
export function beard(kind,k='m'){const P=FACE[k],f=face(P,{ears:false}),full=kind==='full',F=new Field([-.095,full?1.505:1.550,-.045],[.095,1.690,.140],.0021),r=rnd(33);
 if(kind!=='moustache'){
  F.solid((x,y,z)=>{const ax=abs(x),lipd=min(ell(x,y-P.my+.0012,(z-.09)*.3,.0285,.0115,.06),1),d=f(x,y,z)-(full?.0062:.0030);const line=1.6440+ss(.066,.030,z)*.030+ss(.05,.02,z)*.018-.006*gs(ax,.030,.02)*ss(.05,.07,z);let m=max(y-line,(-.020-z),1.566-(z>.0?0:.01)-y);return smax(smax(d,m,.004),-lipd,.0035)},(x,y,z)=>N3([x*2,-1,.3]),{k:.003});
  const n=full?170:120;for(let i=0;i<n;i++){const u=r()*2-1,v=r(),az=u*1.45,x=sin(az)*.0600*(1-.1*v),y=1.6320-.050*v+.022*abs(u)**2,zz=skinZ(f,x*(1-.25*v),y,.13);if(zz<-.02||f(x*(1-.25*v),y,zz)>.004||(abs(x)<.028&&y>P.my-.012))continue;const L=full?.030+.014*r():.0075,pts=[],X=x*(1-.25*v);for(let j=0;j<=6;j++){const t=j/6;pts.push([X*(1-.12*t*(full?1:0)),y-L*t*.95,zz+(full?.004+.007*sin(t*2.4):.0018)-t*(full?.004:.001),(full?.0066:.0032)*(1-.75*t*t)])}F.clump(pts,{k:full?.0026:.0016,seed:r()})}}
 // moustache: two wings over the lip
 const B=kind==='moustache'?1.12:full?1.1:.80;for(const s of[1,-1])for(let i=0;i<15;i++){const u=i/14,x=.0010+.0245*u,y=P.my+.0118-.0032*u*u,L=.0125+.0035*u,pts=[];for(let j=0;j<=5;j++){const t=j/5,X=x+L*t*(.35+.65*u),Y=y-L*t*(1-.42*u)*(.80)-.0006,z=skinZ(f,s*X,Y);pts.push([s*X,Y,max(z,.0800)+.0022*B+.0012*sin(PI*t),.0036*B*(1-.70*t*t)*(1-.25*u)])}F.clump(pts,{k:.0014,seed:r()})}
 return F}
// ---- hats
const SK=(x,y,z,o)=>ell(x,y-1.7340,z+.0135,R[0]+o,R[1]+o,R[2]+o);
export const HATS={
 // brim: +Z. rim height falls to the back
 cap(tr){const rim=(z)=>1.7480+.10*0-(z<0?.010*ss(0,-.09,z):0),f=(x,y,z)=>{const q=ss(1.80,1.845,y);let d=ell(x,y-1.7380,z+.0120,.0890,tr?.1040:.0950,.1105);d-=(tr?.0120:.0070)*gs(y,1.795,.030)*ss(.02,.075,z);d-=.0024*ss(.0075,.0045,hypot(x,z+.012))*ss(1.80,1.81,y);d-=.0011*0;const an=atan2(x,z+.012),sn=abs(((an/(PI/3)+.5)%1+1)%1-.5);d+=.0016*gs(sn,0,.035)*ss(1.755,1.765,y)*ss(.012,.03,hypot(x,z+.012));d=smax(d,rim(z)-y,.004);d=smax(d,-SK(x,y,z,.0065),.003);return d};
  const by=(x,z)=>1.7560-3.3*x*x-.10*(z-.09)-1.9*(max(0,z-.09))**2,brim=(x,y,z)=>{const t=(z-.075)/.118,w=.0850*sqrt(max(.0001,1-pow(cl(t),2.8)));return smax(abs(y-by(x,z))-.0030,max(abs(x)-w-.0,.050-z,z-.193),.0030)};
  return[{f:(x,y,z)=>f(x,y,z),mn:[-.11,1.72,-.14],mx:[.11,1.86,.12],h:.0046,cull:(x,y,z)=>SK(x,y,z,.0080)<0&&y>1.752,at:(x,y,z,nx,ny,nz,o)=>{o.ang=atan2(x,z);o.per=2*PI*.1;o.uv=[o.ang*.1,y];o.zone=nz>.0?1:2;o.p1=tr?.030-z+.10*(y-1.80):-1;o.p0=y;o.fold=.1;const an=atan2(x,z+.012);o.seam=1}},
   {name:'brim',f:brim,mn:[-.10,1.680,.045],mx:[.10,1.775,.205],h:.0034,at:(x,y,z,nx,ny,nz,o)=>{o.uv=[x,z];o.zone=0;o.p1=-1;const t=(z-.075)/.118,w=.0850*sqrt(max(.0001,1-pow(cl(t),2.8)));o.p0=min(w-abs(x),(.193-z));o.fold=.05}}]},
 toque(){const rim=z=>1.7260-ss(.03,-.08,z)*.040,cuffTop=z=>rim(z)+.050;
  const f=(x,y,z)=>{const an=atan2(x,z+.012);let d=ell(x,y-1.7480,z+.0135,.0930,.1130,.1130);const c=y-cuffTop(z);d-=.0070*ss(.0025,-.0025,c);d-=(.0012*abs(sin(an*30)))*1;d-=fold(y*1.2,an,3,9)*.0050*ss(.0,.03,c);d=smax(d,rim(z)-y,.006);return smax(d,-SK(x,y,z,.0060),.003)};
  const pom=(x,y,z)=>hypot(x,y-1.8790,z+.0140)-.0250-.0045*noise(x*110,y*110,z*110)-.003*noise(x*230,y*230,z*230);
  return[{f,mn:[-.12,1.66,-.15],mx:[.12,1.885,.12],h:.0048,cull:(x,y,z)=>SK(x,y,z,.0075)<0&&y>1.735,at:(x,y,z,nx,ny,nz,o)=>{o.ang=atan2(x,z);o.per=2*PI*.1;o.uv=[o.ang*.1,y];o.zone=nz>0?1:2;o.p1=.001-(y-cuffTop(z));o.p0=y;o.fold=.4}},
   {name:'pom',f:pom,mn:[-.035,1.84,-.05],mx:[.035,1.915,.022],h:.0034,at:(x,y,z,nx,ny,nz,o)=>{o.uv=[x,y];o.zone=0;o.p1=-1;o.p0=0;o.fold=0;o.dir=[nx,ny,nz]}}]}};
// long hair follows neck and shoulders lower down
export const hairW=(y,W)=>{const h=ss(1.44,1.61,y);W.push([B.head,h],[B.neck,(1-h)*.55],[B.chest,(1-h)*.45])};
export const GLASSES={
 frame(shades){const f=(x,y,z)=>{const ax=abs(x),u=ax-.0335,v=y-1.6895,cz=.0945-ax*ax*3.6-.0*v;let q=(abs(u/.0232)**3.2+abs(v/.0185)**3.2)**(1/3.2);const ring=hypot((q-1)*.0195,z-cz)-(shades?.0019:.0016)-(v>0?.0006:0);let d=ring;
   d=smin(d,cap(ax,y,z,0,1.6945,.0955,.0110,1.6935,.0938,.0014,.0013),.002);d=smin(d,cap(ax,y,z,.0560,1.6950,.0830,.0735,1.6930,.0520,.0016,.0014),.002);d=min(d,cap(ax,y,z,.0735,1.6930,.0520,.0800,1.6880,-.0180,.0014,.0014));return d};
   return{name:'glasses',f,mn:[-.09,1.66,-.03],mx:[.09,1.72,.105],h:.0016,at:(x,y,z,nx,ny,nz,o)=>{o.uv=[x,y];o.zone=0;o.p0=0;o.p1=-1;o.fold=0}}},
 lens(){const f=(x,y,z)=>{const ax=abs(x),u=ax-.0335,v=y-1.6895,cz=.0945-ax*ax*3.6,q=(abs(u/.0232)**3.2+abs(v/.0185)**3.2)**(1/3.2);return smax(abs(z-cz)-.0007,(q-1)*.0195,.0004)};
   return{name:'lens',f,mn:[-.06,1.665,.07],mx:[.06,1.715,.099],h:.0016,at:(x,y,z,nx,ny,nz,o)=>{o.uv=[x,y];o.zone=0;o.p0=0;o.p1=-1;o.fold=0}}}};
