// The river bridges of Saskatoon, from Street View and ref/photos: University (ten low concrete arches with small spandrel arches, blue iron rail), Broadway (five open arches that grow
// toward the south bank), Traffic (four rust-brown bolted trusses, walks outside the steel), Sid Buckwold (haunched girders on hammerhead piers) and the CPR railway bridge.
// The deck line (world.decks) is the drivable surface and is never moved here: everything hangs from it. s = metres along the line, h = height above it, o = metres to the right of it.
import * as THREE from 'three/webgpu';
import {uv,attribute,float,vec2,vec3,mix,smoothstep,fwidth,abs,fract,step,positionWorld,select,transformNormalToView,normalLocal,normalize,max} from 'three/tsl';
import {Geo} from '../geo.js';import {L,G,galb,gnrm} from '../tex.js';import {materials} from '../mat.js';import {U,ENV,hex} from '../env.js';
const {min,max:mx,abs:ab,sqrt,hypot,round,ceil,floor,PI}=Math,mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const UNI=hex('#cfc7b4'),UNID=hex('#b3aa96'),BRO=hex('#d6cfbd'),BROD=hex('#bcb4a1'),GREY=hex('#a9a69c'),TAN=hex('#b59f7c'),STAIN=hex('#7f7565'),RUST=hex('#3f2f27'),GALV=hex('#8d9292'),IRON=hex('#1c2b42'),BLACK=hex('#1b1c1e'),RAILG=hex('#6d7577'),WOOD=hex('#5b4a3b');
const UP=[0,1,0],DN=[0,-1,0];
/** half the road width. Nothing taller than a curb may stand inside k.half: cars drive there and only the deck edge stops them (tools/smoke-bridges.mjs checks it). So the Traffic Bridge's steel and its outer walks sit just past the edge */
const ROAD={univ:9,broadway:8.3,traffic:6.9},TRUSS=7.98,WALK=10.6;
const lens=k=>{const l=k.line,S=[0];for(let i=1;i<l.length;i++)S.push(S[i-1]+hypot(l[i].x-l[i-1].x,l[i].z-l[i-1].z));return S};
const UNSEEN=/^idy(168|56)$/;
/** where a bridge is carried: distances along the deck line, both ends of the structure included. src/g2/water.js draws foam and reflections from the same list */
export function stations(k){
  const l=k.line,S=lens(k),len=S[S.length-1],even=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  if(k.kind==='univ')return even(17,len-18,10);
  if(k.kind==='broadway')return[len-332,len-270,len-209,len-152,len-100,len-54];
  if(k.kind==='traffic')return even(24,236,4);
  if(k.kind==='rail')return len>200?[8,37.1,81.7,121.5,158.5,196.1,233.5,273,310,352]:even(3,len-3,mx(1,round(len/24)));
  if(k.kind!=='girder')return[];
  if(l[0].x<-380&&l[0].z>500){const o=[0];for(let i=1;i<l.length;i++)for(const z of(l[i].z>l[i-1].z?[812,872,942,1012,1080]:[1080,1012,942,872,812])){const a=l[i-1].z,b=l[i].z;if((a-z)*(b-z)<=0&&a!==b){const s=S[i-1]+(S[i]-S[i-1])*(z-a)/(b-a);if(s-o[o.length-1]>8)o.push(s)}}if(len-o[o.length-1]>8)o.push(len);return o}
  return even(0,len,mx(1,round(len/58)));
}
class Span{ // drawing kit bound to one deck line
  constructor(k,w){this.k=k;this.w=w;this.S=lens(k);this.len=this.S[this.S.length-1];this.hq=ENV.quality;let s=k.key.length*7919+7;this.r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
  fr(s){const l=this.k.line,S=this.S;let i=1;while(i<l.length-1&&S[i]<s)i++;const p=l[i-1],q=l[i],n=S[i]-S[i-1]||1,t=(s-S[i-1])/n;return{x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,z:p.z+(q.z-p.z)*t,dx:(q.x-p.x)/n,dz:(q.z-p.z)/n}}
  at(s,h=0,o=0){const f=this.fr(s);return[f.x-f.dz*o,f.y+h,f.z+f.dx*o]}
  // n: along (ds), up (dh), across (do)
  dir(s,a,h,o){const f=this.fr(s);return[f.dx*a-f.dz*o,h,f.dz*a+f.dx*o]}
  ground(s,o=0){const p=this.at(s,0,o);return this.w.terrain(p[0],p[2])-p[1]}
  // profile [[o,h],...] pulled along the deck; the outside is on the left when walking the list. hs(s) may bend it
  run(g,a,b,prof,step=6,ends=false){const n=mx(1,ceil((b-a)/step)),P=typeof prof==='function'?prof:()=>prof;for(let i=0;i<n;i++){const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n,p=P(s),q=P(t);let v=0;for(let j=1;j<p.length;j++){const d=hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]);if(d<1e-4)continue;const nx=-(p[j][1]-p[j-1][1])/d,ny=(p[j][0]-p[j-1][0])/d;
      g.q(this.at(s,p[j-1][1],p[j-1][0]),this.at(t,q[j-1][1],q[j-1][0]),this.at(t,q[j][1],q[j][0]),this.at(s,p[j][1],p[j][0]),this.dir((s+t)/2,0,ny,nx),s,v,t,v+d);v+=d}}
    if(ends)for(const[s,e]of[[a,-1],[b,1]]){const p=P(s);g.q(this.at(s,p[0][1],p[0][0]),this.at(s,p[1][1],p[1][0]),this.at(s,p[2][1],p[2][0]),this.at(s,p[3][1],p[3][0]),this.dir(s,e,0,0),0,0,hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]))}}
  // closed rectangle along the deck: o0..o1, h0..h1
  beam(g,a,b,o0,o1,h0,h1,step=6,ends=true){this.run(g,a,b,[[o0,h0],[o0,h1],[o1,h1],[o1,h0],[o0,h0]],step,ends)}
  block(g,s,o,h,ls,hh,lo,bev=.03){const p=this.at(s,h,o),f=this.fr(s);const y=Math.atan2(-f.dz,f.dx);bev?g.bbox(p[0],p[1],p[2],ls,hh,lo,bev,y):g.box(p[0],p[1],p[2],ls,hh,lo,y,false)}
  // steel member p -> q: two flanges lying along the side face and a web between (an H), w = depth seen from the side, d = across
  steel(g,p,q,w,d,side,solid=false){let ex=q[0]-p[0],ey=q[1]-p[1],ez=q[2]-p[2];const n=hypot(ex,ey,ez);ex/=n;ey/=n;ez/=n;let k=side[0]*ex+side[1]*ey+side[2]*ez,sx=side[0]-ex*k,sy=side[1]-ey*k,sz=side[2]-ez*k;k=hypot(sx,sy,sz)||1;sx/=k;sy/=k;sz/=k;const ux=ey*sz-ez*sy,uy=ez*sx-ex*sz,uz=ex*sy-ey*sx;
    const P=(b,u,v)=>[b[0]+ux*u+sx*v,b[1]+uy*u+sy*v,b[2]+uz*u+sz*v],bx=(u0,u1,v0,v1)=>{for(const[a,b,c,e,h]of[[u0,v1,u1,v1,[sx,sy,sz]],[u0,v0,u1,v0,[-sx,-sy,-sz]],[u1,v0,u1,v1,[ux,uy,uz]],[u0,v0,u0,v1,[-ux,-uy,-uz]]])g.q(P(p,a,b),P(q,a,b),P(q,c,e),P(p,c,e),h,0,0,n,hypot(c-a,e-b))};
    if(solid||!this.hq)return bx(-w/2,w/2,-d/2,d/2);const t=.035;bx(-w/2,w/2,d/2-t,d/2);bx(-w/2,w/2,-d/2,-d/2+t);bx(-t/2,t/2,-d/2+t,d/2-t)}
  pipe(g,a,b,h,o,r=.03,seg=5,step=14){const n=mx(1,ceil((b-a)/step)),p=[];for(let i=0;i<=n;i++)p.push(this.at(a+(b-a)*i/n,h,o));g.tube(p,[r],seg,false)}
  post(g,s,o,h0,h1,r,seg=6){g.tube([this.at(s,h0,o),this.at(s,h1,o)],[r],seg,true)}
  lampPost(g,s,o,H,kind){const p=this.at(s,0,o),f=this.fr(s);if(kind==='davit'){const S=o>0?-1:1,Q=(d,h)=>[p[0]-f.dz*d*S,p[1]+h,p[2]+f.dx*d*S];g.m(L.plain,GALV,0,.3);g.tube([Q(0,0),Q(0,H-1.5),Q(.25,H-.6),Q(.9,H-.1),Q(1.9,H)],[.1,.075,.07,.06,.05],8);g.bbox(...Q(2.2,H-.07),.3,.12,.75,.03,Math.atan2(-f.dz,f.dx));const c=Q(2.2,H-.085);g.m(L.plain,[1,.86,.62],.9,0);g.q([c[0]-.13,c[1],c[2]-.13],[c[0]+.13,c[1],c[2]-.13],[c[0]+.13,c[1],c[2]+.13],[c[0]-.13,c[1],c[2]+.13],DN);return}
    g.m(L.plain,BLACK,0,.3);const y=p[1];g.lathe(p[0],y,p[2],[[.2,0],[.2,.12],[.15,.18],[.13,.7],[.16,.76],[.08,.86],[.055,H-.62],[.1,H-.56],[.1,H-.5]],8);g.lathe(p[0],y+H,p[2],[[.24,0],[.25,.03],[.12,.2],[.04,.27],[.03,.4],[0,.42]],8);g.m(L.plain,[1,.82,.52],.85,0);g.lathe(p[0],y+H-.5,p[2],[[.11,0],[.2,.42],[.2,.5]],8)}
  // plate with bolts, lying in the side face
  gusset(g,fine,s,h,o,w,H,face){const q=[[-.5,-.28],[-.28,-.5],[.28,-.5],[.5,-.28],[.5,.28],[.28,.5],[-.28,.5],[-.5,.28]],n=this.dir(s,0,0,face),c=this.at(s,h,o),P=(a,b,e=0)=>{const d=this.dir(s,a*w,0,0);return[c[0]+d[0]+n[0]*e,c[1]+b*H,c[2]+d[2]+n[2]*e]};for(let i=0;i<4;i++){const a=q[i],b=q[i+1],d=q[7-i],e=q[(6-i)];if(i<3)g.q(P(a[0],a[1]),P(b[0],b[1]),P(e[0],e[1]),P(d[0],d[1]),n,0,0,w,H)}
    if(!fine)return;fine.m(L.plain,mul(RUST,1.35),0,.2);for(const[a,b]of[[-.4,-.22],[-.4,0],[-.4,.22],[.4,-.22],[.4,0],[.4,.22],[-.2,-.4],[0,-.4],[.2,-.4],[-.2,.4],[0,.4],[.2,.4],[-.2,0],[.2,0],[0,.2],[0,-.2]]){const t=P(a,b,.03),r=.032;const k=[P(a-r/w,b-r/H),P(a+r/w,b-r/H),P(a+r/w,b+r/H),P(a-r/w,b+r/H)];for(let i=0;i<4;i++)fine.t3(k[i],k[(i+1)%4],t,n,0,0,.05,0,.02,.05)}}
}
// pier in the river: pointed cutwaters both ways, darker below the water mark, a plinth, a band at the top
function pier(B,g,s,{top,th,half,nose=1.5,col,plinth=.5,band=.5,bat=0,stain=STAIN}){const f=B.fr(s),y0=-3.6-f.y,ring=(e,b,h)=>[[-th/2-e,-half-b],[0,-half-b-(nose&&nose+e)],[th/2+e,-half-b],[th/2+e,half+b],[0,half+b+(nose&&nose+e)],[-th/2-e,half+b]].map(([a,o])=>[f.x+f.dx*a-f.dz*o,f.y+h,f.z+f.dz*a+f.dx*o]);
  const lay=(a,b,c)=>{for(let i=0;i<6;i++){const j=(i+1)%6,p=a[i],q=a[j],m=[(p[0]+q[0])/2-f.x,0,(p[2]+q[2])/2-f.z];if(hypot(p[0]-q[0],p[2]-q[2])<.02)continue;const l=hypot(p[0]-q[0],p[2]-q[2]);g.q(p,q,b[j],b[i],m,0,0,l,ab(b[i][1]-a[i][1]))}},lid=(r,up=UP)=>{g.q(r[0],r[2],r[3],r[5],up,0,0,th,half*2);g.t3(r[0],r[1],r[2],up,0,0,1,1,2,0);g.t3(r[3],r[4],r[5],up,0,0,1,1,2,0)};
  const wl=min(1.05-f.y,top-.4),pt=min(1.9-f.y,top-.3);g.m(L.concrete,mul(stain,.8),0,0);lay(ring(plinth,plinth*.6,y0),ring(plinth,plinth*.6,wl));g.m(L.concrete,mul(col,.86),0,1);g.wear=.4;lay(ring(plinth,plinth*.6,wl),ring(plinth,plinth*.6,pt));g.wear=0;lay(ring(plinth,plinth*.6,pt),ring(bat,bat,pt+.18));
  g.m(L.concrete,col,0,1);g.wear=.75;lay(ring(bat,bat,pt+.18),ring(0,0,top-band));g.wear=0;if(band){g.m(L.concrete,mul(col,1.08),0,1);lid(ring(.22,.18,top-band),DN);lay(ring(.22,.18,top-band),ring(.22,.18,top));lid(ring(.22,.18,top))}else lid(ring(0,0,top))}
// arch between two springing points: returns inner and outer line as depth below the deck
const archLine=(a,b,da,db,crown,t0,t1,p)=>{const m=(a+b)/2,H=(b-a)/2;return[s=>{const v=mx(-1,min(1,(s-m)/H)),D=v<0?da:db,e=1-((1-p)*sqrt(mx(0,1-v*v))+p*(1-v*v));return-crown-(D-crown)*e},s=>{const v=mx(-1,min(1,(s-m)/H)),D=v<0?da:db,e=1-((1-p)*sqrt(mx(0,1-v*v*.93))+p*(1-v*v));return-crown+t0+(t0<0?0:0)-(D-crown-(t1-t0)*.35)*e}]};
function ribs(B,g,a,b,lo,hi,os,col,n=26){for(const[o0,o1]of os){g.m(L.concrete,col,0,.6);for(let i=0;i<n;i++){const u=x=>a+(b-a)*(.5-.5*Math.cos(PI*x/n)),s=u(i),t=u(i+1),P=(x,h,o)=>B.at(x,h,o);
    for(const[o,e]of[[o0,-1],[o1,1]])g.q(P(s,lo(s),o),P(t,lo(t),o),P(t,hi(t),o),P(s,hi(s),o),B.dir(s,0,0,e),s,0,t,mx(.3,hi(s)-lo(s)));g.col=mul(col,.9);g.q(P(s,lo(s),o0),P(t,lo(t),o0),P(t,lo(t),o1),P(s,lo(s),o1),DN,s,0,t,o1-o0);g.col=col;g.q(P(s,hi(s),o0),P(t,hi(t),o0),P(t,hi(t),o1),P(s,hi(s),o1),UP,s,0,t,o1-o0)}}}
function university(B,g,part){const{k,hq}=B,H=k.half,P=stations(k),F=9.35,dp=s=>mx(2.2,min(11,B.fr(s).y*.79)),deck=-.5,under=-1.12;
  for(let i=0;i<P.length;i++){const s=P[i],d=dp(s),end=i===0||i===P.length-1;if(end)B.beam(g.m(L.concrete,UNI,0,1),s-(i?0:2.4),s+(i?2.4:0),-F-.3,F+.3,min(-d-2,B.ground(s)-1.5),deck,9);else pier(B,g,s,{top:-d,th:3.3,half:F-.1,nose:1.7,col:UNI});
    if(!end){g.m(L.concrete,mul(UNI,.96),0,1);B.beam(g,s-1.5,s+1.5,-F+.6,F-.6,-d,deck,9)}
    for(const e of[-1,1]){g.m(L.concrete,UNI,0,1);g.wear=.6;for(const u of[-1.28,1.28])B.block(g,s+u,e*(F+.12),-d,.72,d+under-.05,.62,.05);g.wear=.35;B.block(g,s,e*(F-.12),-d,2.1,d+under-.6,.4,.02);g.wear=0;g.m(L.concrete,mul(UNI,1.06),0,1);B.block(g,s,e*(F+.2),under-.62,3.5,.5,.9,.06);B.block(g,s,e*(H+.24),-.3,1.5,1.95,.72,.06);B.block(g,s,e*(H+.24),1.65,1.75,.2,.94,.05)}}
  for(let i=0;i<P.length-1;i++){const a=P[i]+1.6,b=P[i+1]-1.6,m=(a+b)/2,D=(b-a)/2,[lo,hi]=archLine(a,b,dp(P[i]),dp(P[i+1]),1.95,.62,1.2,.42);ribs(B,g,a,b,lo,hi,[[-F,-3.6],[3.6,F]],UNI,hq?30:14);
    // spandrel wall: pale skin with small round-headed openings that shrink toward the crown
    const ow=[];{let x=1.15;for(const w of[3.5,3,2.5,2,1.6]){const c=x+w/2;ow.push([a+x,a+x+w],[b-x-w,b-x]);x+=w+.95;if(x>D*.72)break}}const lowTop=(s)=>{for(const[p,q]of ow)if(s>p+1e-6&&s<q-1e-6){const c=(p+q)/2,r=(q-p)/2;return under-.55-r+sqrt(mx(0,r*r-(s-c)**2))*1}return null};
    const xs=new Set([a,b]);for(const[p,q]of ow){xs.add(p);xs.add(q);for(let j=1;j<(hq?10:4);j++)xs.add((p+q)/2-Math.cos(PI*j/(hq?10:4))*(q-p)/2)}for(let x=a;x<b;x+=1.6)xs.add(x);const X=[...xs].sort((p,q)=>p-q),wall=(s,mid)=>{const t=mid!==undefined&&ow.some(([p,q])=>mid>p&&mid<q)?(lowTop(s)??under-.55-(ow.find(([p,q])=>mid>p&&mid<q)[1]-ow.find(([p,q])=>mid>p&&mid<q)[0])/2):-99;return mx(hi(s)-.05,t)};
    for(const e of[-1,1]){g.m(L.concrete,UNI,0,.5);for(let j=0;j<X.length-1;j++){const s=X[j],t=X[j+1],c=(s+t)/2;if(t-s<.01)continue;const y0=wall(s,c),y1=wall(t,c),op=ow.find(([p,q])=>c>p&&c<q);if(y0>=under&&y1>=under)continue;for(const[o,n]of[[F-.16,1],[F-.75,-1]])g.q(B.at(s,y0,e*o),B.at(t,y1,e*o),B.at(t,under,e*o),B.at(s,under,e*o),B.dir(c,0,0,e*n),s,y0+20,t,under+20);if(op)g.q(B.at(s,y0,e*(F-.75)),B.at(t,y1,e*(F-.75)),B.at(t,y1,e*(F-.16)),B.at(s,y0,e*(F-.16)),DN,s,0,t,.6)}
      for(const[p,q]of ow)for(const[x,n]of[[p,1],[q,-1]]){const h=hi(x),t=under-.55-(q-p)/2;if(t>h)g.q(B.at(x,h,e*(F-.75)),B.at(x,h,e*(F-.16)),B.at(x,t,e*(F-.16)),B.at(x,t,e*(F-.75)),B.dir(x,n,0,0),0,h,.6,t)}
      // raised rim on the arch face
      g.m(L.concrete,mul(UNI,1.07),0,1);const n=hq?26:12;for(let j=0;j<n;j++){const s=a+(b-a)*j/n,t=a+(b-a)*(j+1)/n;for(const[p,q,h]of[[F+.1,F-.05,UP]])g.q(B.at(s,hi(s)+.02,e*p),B.at(t,hi(t)+.02,e*p),B.at(t,hi(t)+.02,e*q),B.at(s,hi(s)+.02,e*q),h,s,0,t,.2);g.q(B.at(s,hi(s)-.3,e*(F+.1)),B.at(t,hi(t)-.3,e*(F+.1)),B.at(t,hi(t)+.02,e*(F+.1)),B.at(s,hi(s)+.02,e*(F+.1)),B.dir(s,0,0,e),s,0,t,.32);g.q(B.at(s,hi(s)-.3,e*F),B.at(t,hi(t)-.3,e*F),B.at(t,hi(t)-.3,e*(F+.1)),B.at(s,hi(s)-.3,e*(F+.1)),DN,s,0,t,.1)}}
    // slab on cross beams, brackets under the walks
    const A=P[i],C=P[i+1],nb=round((C-A)/3.3);g.m(L.concrete,mul(UNID,.9),0,0);B.beam(g,A,C,-H-.1,H+.1,deck,-.06,8,false);if(hq)for(let j=1;j<nb;j++)B.beam(g,A+(C-A)*j/nb-.22,A+(C-A)*j/nb+.22,-F+.7,F-.7,under,deck,9,false);
    for(const e of[-1,1]){g.m(L.concrete,UNI,0,.6);B.beam(g,A,C,e>0?F-.8:-F-.02,e>0?F+.02:-F+.8,under,deck,8,false);g.m(L.concrete,mul(UNI,1.05),0,1);g.wear=.5;B.run(g,A,C,e>0?[[H-.1,-.62],[H+.34,-.62],[H+.34,-.2],[H+.42,-.2],[H+.42,.06],[H-.1,.06]].reverse():[[-H+.1,-.62],[-H-.34,-.62],[-H-.34,-.2],[-H-.42,-.2],[-H-.42,.06],[-H+.1,.06]],8);g.wear=0;
      g.m(L.concrete,mul(UNI,.97),0,.4);for(let j=0;j<nb;j++){const s=A+(C-A)*(j+.5)/nb,w=.21,q=(x,h,o)=>B.at(s+x,h,e*o),T=[[F-.1,-.6],[H+.26,-.6],[H+.26,-.86],[F-.1,-2.15]];for(const x of[-w,w])g.q(q(x,T[3][1],T[3][0]),q(x,T[2][1],T[2][0]),q(x,T[1][1],T[1][0]),q(x,T[0][1],T[0][0]),B.dir(s,ab(x)/x,0,0),0,0,2,1.2);g.q(q(-w,T[3][1],T[3][0]),q(w,T[3][1],T[3][0]),q(w,T[2][1],T[2][0]),q(-w,T[2][1],T[2][0]),B.dir(s,0,-1,.6*e),0,0,.42,2.3);g.q(q(-w,T[2][1],T[2][0]),q(w,T[2][1],T[2][0]),q(w,T[1][1],T[1][0]),q(-w,T[1][1],T[1][0]),B.dir(s,0,0,e),0,0,.42,.3)}
      // parapet: concrete posts, blue iron with rings
      const np=nb,O=e*(H+.12),pg=part(A,C);g.m(L.concrete,mul(UNI,1.08),0,1);for(let j=0;j<np;j++){const s=A+(C-A)*j/np;if(j){B.block(g,s,O,.06,.44,1.12,.44,.035);B.block(g,s,O,1.18,.56,.13,.56,.05)}}B.beam(g,A,C,O-.17,O+.17,.06,.24,8,false);
      g.m(L.plain,IRON,0,.3);B.beam(g,A,C,O-.03,O+.03,1.02,1.09,8,false);B.beam(g,A,C,O-.025,O+.025,.32,.37,8,false);
      if(hq){const w=pg;w.m(L.plain,IRON,0,.3);for(let j=0;j<np;j++){const c=A+(C-A)*(j+.5)/np,W=(C-A)/np/2-.24,ring=(x,y,r,t,n=14)=>{const p=[];for(let q=0;q<=n;q++)p.push(B.at(c+x+Math.cos(q/n*6.2832)*r,y+Math.sin(q/n*6.2832)*r,O));w.tube(p,[t],4,false)};ring(0,.695,.31,.02);ring(0,.695,.19,.014,10);for(const x of[-1,1]){ring(x*(W-.27),.695,.25,.012,10);const p=[];for(let q=0;q<=8;q++){const u=q/8;p.push(B.at(c+x*(.31+(W-.31)*u),.695+.31*Math.cos(u*PI)*x*(1-u*.1),O))}w.tube(p,[.014],4,false)}for(let x=-W;x<=W;x+=.17)if(ab(x)>.3)w.tube([B.at(c+x,.36,O),B.at(c+x,1.03,O)],[.008],3,false)}}
      g.m(L.concrete,mul(UNID,1.02),0,1);B.beam(g,A,C,e*ROAD.univ-.12,e*ROAD.univ+.12,-.02,.15,8,false);
      if(((i+(e>0))&1)||hq)B.lampPost(g,m+e*4,e*(H+.13),6.6)}}
}
function broadway(B,g,part){const{k,hq}=B,H=k.half,P=stations(k),F=H-.75,dp=s=>mx(1.9,min(14.2,(B.fr(s).y-1.1)*.86)),under=-1.25;
  for(let i=0;i<P.length;i++){const s=P[i],d=dp(s),end=i===0||i===P.length-1,w=end?5:4.1;if(!end)pier(B,g,s,{top:-d,th:4.3,half:F-.3,nose:1.5,col:BRO,plinth:.6});else B.beam(g.m(L.concrete,BRO,0,1),s-2.6,s+2.6,-F-.1,F+.1,min(-d-1.5,B.ground(s)-1.5),-d,9);
    g.m(L.concrete,mul(BRO,.97),0,1);B.beam(g,s-w/2+.35,s+w/2-.35,-F+.5,F-.5,-d,-.5,9);for(const e of[-1,1]){g.wear=.7;for(const u of[-1,1])B.block(g,s+u*(w/2-.5),e*(F-.02),-d,1,d-.5,1.0,.08);g.wear=.4;B.block(g,s,e*(F-.12),-d,w-1.9,d-.6,.85,.03);g.wear=0;g.m(L.concrete,mul(BRO,1.07),0,1);B.block(g,s,e*(F+.08),-d,w+.35,.62,1.45,.07);B.block(g,s,e*(F+.12),-1.75,w+.3,.5,1.4,.06);
      // art deco pedestal: three steps and a lamp
      B.block(g,s,e*(H+.22),-1.3,2.9,2.75,.85,.06);B.block(g,s,e*(H+.22),1.45,2.2,.3,.7,.05);B.block(g,s,e*(H+.22),1.75,1.3,.28,.56,.05);if(hq)for(const u of[-.8,-.4,0,.4,.8]){g.m(L.concrete,mul(BROD,.8),0,0);B.block(g,s+u,e*(H+.62),-.9,.1,1.9,.08,0)}g.m(L.concrete,BRO,0,1);B.lampPost(g,s,e*(H+.22),7.2)}}
  // solid approaches on both banks
  for(const[a,b]of[[mx(0,P[0]-60),P[0]],[P[P.length-1],B.len-14]])if(b-a>4)for(const e of[-1,1]){g.m(L.concrete,BRO,0,1);g.wear=.6;B.run(g,a,b,s=>{const y=min(-1,B.ground(s,e*F)-1);return e>0?[[F,-.5],[F,y]]:[[-F,y],[-F,-.5]]},5);g.wear=0}
  const A0=mx(0,P[0]-60),B0=B.len-14;
  for(let i=0;i<P.length-1;i++){const a=P[i]+1.9,b=P[i+1]-1.9,[lo,hi]=archLine(a,b,dp(P[i]),dp(P[i+1]),2.35,.8,1.5,.72);ribs(B,g,a,b,lo,hi,[[-F,-F+1.75],[-3.4,-1.8],[1.8,3.4],[F-1.75,F]],BRO,hq?30:14);const n=2*round((b-a)/2/4.6);
    for(let j=1;j<n;j++){const s=a+(b-a)*j/n,h=hi(s),t=under-.42;g.m(L.concrete,BRO,0,.4);if(t-h>.12)for(const o of[-F+.87,-2.6,2.6,F-.87]){g.wear=.5;B.block(g,s,o,h-.12,.52,t-h+.14,ab(o)>5?1.05:.8,.04);g.wear=0}g.m(L.concrete,mul(BRO,.95),0,0);if(under-hi(s)>.05)B.beam(g,s-.3,s+.3,-F-.12,F+.12,mx(t,hi(s)-.2),under+.02,9);
      }g.m(L.concrete,mul(BRO,1.05),0,1);for(const e of[-1,1])for(let j=0;j<n;j++){const s=a+(b-a)*(j+.5)/n;B.block(g,s,e*(F+.12),-1.18,.4,.62,.75,.04)}}
  for(let s=A0;s<B0-1;s+=20){const t=min(B0,s+20),pg=part(s,t);g.m(L.concrete,mul(BROD,.9),0,0);if(s+10>P[0]-5)B.beam(g,s,t,-F-.05,F+.05,-1.25,-.06,8,false);
    for(const e of[-1,1]){const O=e*(H+.1),fl=q=>e>0?q.map(([o,h])=>[H+o,h]).reverse():q.map(([o,h])=>[-H-o,h]);g.m(L.concrete,mul(BRO,1.04),0,1);g.wear=.55;B.run(g,s,t,fl([[-.85,-1.2],[-.55,-.85],[-.1,-.7],[.22,-.62],[.22,-.36],[.16,-.33],[.16,-.12],[.34,-.08],[.34,.12],[-.14,.12]]),8);g.wear=0;
      // balustrade: posts, rail, slots
      const n=8,D=(t-s)/n;B.beam(g,s,t,O-.15,O+.15,.12,.3,8,false);B.beam(g,s,t,O-.19,O+.19,.93,1.13,8,false);for(let j=0;j<n;j++){B.block(g,s+D*j,O,.12,.46,1.04,.46,.03);if(!hq){B.beam(g,s+D*j+.5,s+D*j+D-.3,O-.05,O+.05,.3,.93,9);continue}pg.m(L.concrete,mul(BRO,1.02),0,.5);for(let q=1;q<7;q++)B.block(pg,s+D*(j+q/7),O,.3,.15,.63,.17,0)}
      g.m(L.concrete,mul(BROD,1.05),0,1);B.beam(g,s,t,e*ROAD.broadway-.12,e*ROAD.broadway+.12,-.02,.15,8,false)}}
  for(let i=0;i<P.length-1;i++)for(const e of[-1,1])B.lampPost(g,(P[i]+P[i+1])/2,e*(H+.12),6.9)
}
function traffic(B,g,part){const{k,hq}=B,H=k.half,P=stations(k),n=8,T=TRUSS,SD=e=>B.dir(60,0,0,e),low=-.32,colr=()=>mul(RUST,.82+.4*B.r());
  for(let i=0;i<P.length;i++){const s=P[i],end=i===0||i===P.length-1;if(end){g.m(L.concrete,GREY,0,1);g.wear=.6;B.beam(g,i?s-.4:s-3,i?s+3:s+.4,-H-.4,H+.4,min(-3,B.ground(s)-2),-1.75,9);g.wear=0}else{pier(B,g,s,{top:-2.55,th:2.5,half:T+.4,nose:1.25,col:GREY,plinth:.55,band:.7});g.m(L.concrete,mul(GREY,1.05),0,1);for(const e of[-1,1])B.block(g,s,e*T,-2.55,1.1,.55,1,.05);
      // lookouts over the piers
      for(const e of[-1,1]){g.m(L.concrete,mul(GREY,.95),0,1);B.beam(g,s-2.4,s+2.4,e>0?WALK:-WALK-1.15,e>0?WALK+1.15:-WALK,-.4,-.05,9);B.block(g,s,e*(WALK-1),-2.55,1.1,2.1,3.6,.08)}}}
  for(let i=0;i<P.length-1;i++){const a=P[i]+.55,b=P[i+1]-.55,D=(b-a)/n,f=part(a,b),X=j=>a+D*j,top=j=>j<=0||j>=n?low:6.5+2.1*Math.sin(PI*(j-1)/(n-2)),N=(j,e,t)=>B.at(X(j),t?top(j):low,e*T);
    for(const e of[-1,1]){const sd=SD(e),M=(p,q,w,d)=>{g.m(L.plain,colr(),0,.6);B.steel(g,p,q,w,d,sd)};
      for(let j=0;j<n;j++){M(N(j,e),N(j+1,e),.5,.42);if(j>0&&j<n-1)M(N(j,e,1),N(j+1,e,1),.46,.44)}M(N(0,e),N(1,e,1),.5,.46);M(N(n,e),N(n-1,e,1),.5,.46);
      for(let j=1;j<n;j++)M(N(j,e),N(j,e,1),.34,.36);
      for(let j=1;j<n-1;j++){const L2=j<n/2;M(L2?N(j,e,1):N(j,e),L2?N(j+1,e):N(j+1,e,1),.32,.34);if(j>=2&&j<n-2)M(L2?N(j,e):N(j,e,1),L2?N(j+1,e,1):N(j+1,e),.28,.3)}
      for(let j=0;j<=n;j++)for(const t of j%n?[0,1]:[0])for(const q of[-1,1]){g.m(L.plain,mul(RUST,.95),0,.4);B.gusset(g,hq>1?f:null,X(j),(t?top(j):low)+(t?-.12:.18),e*T+q*.235,t?1.15:1.25,t?.95:1.05,q)}
      for(let j=2;j<n-2;j++)for(const q of[-1,1]){const y=(top(j)+top(j+1))/4+low/2;g.m(L.plain,mul(RUST,.95),0,.4);B.gusset(g,hq>1?f:null,X(j+.5),y,e*T+q*.2,.8,.8,q)}
      // clamp lamps on the posts
      if(i%1===0)for(const j of[2,6]){g.m(L.plain,BLACK,0,.2);const p=B.at(X(j),5.4,e*(T+.2)),q=B.at(X(j),5.5,e*(T+1.15));g.tube([p,q],[.03],5,false);g.bbox(q[0],q[1]-.12,q[2],.34,.13,.34,.03);g.m(L.plain,[1,.86,.6],.9,0);g.q([q[0]-.12,q[1]-.125,q[2]-.12],[q[0]+.12,q[1]-.125,q[2]-.12],[q[0]+.12,q[1]-.125,q[2]+.12],[q[0]-.12,q[1]-.125,q[2]+.12],DN)}}
    // overhead: struts, a second strut below at the portals, crossed laterals
    const al=B.dir((a+b)/2,1,0,0);for(let j=1;j<n;j++){g.m(L.plain,colr(),0,.6);B.steel(g,N(j,-1,1),N(j,1,1),.3,.3,al);const y=top(j)-1.25,q=(o,h)=>B.at(X(j),h,o*T);g.m(L.plain,colr(),0,.6);B.steel(g,q(-1,y),q(1,y),.24,.24,al);for(const[u,v]of[[-1,-.5],[-.5,0],[0,.5],[.5,1]])B.steel(g,q(u,(round(u*2)&1)?y:top(j)),q(v,(round(v*2)&1)?y:top(j)),.13,.13,al,true);if(j<n-1){g.m(L.plain,colr(),0,.4);B.steel(g,N(j,-1,1),N(j+1,1,1),.17,.17,UP,true);B.steel(g,N(j,1,1),N(j+1,-1,1),.17,.17,UP,true)}}
    // floor: cross beams, stringers, brackets that carry the walks
    for(let j=0;j<=n;j++){g.m(L.plain,mul(RUST,.8),0,0);const s=X(j);B.beam(g,s-.17,s+.17,-T,T,-1.3,-.42,20);for(const e of[-1,1]){const p=B.at(s,-.4,e*T),q=B.at(s,-.4,e*(WALK+.05)),r=B.at(s,-1.25,e*T);B.steel(g,p,q,.24,.2,al,true);B.steel(g,r,B.at(s,-.5,e*(WALK-.2)),.16,.16,al,true)}}for(const o of[-5.6,-3.4,-1.2,1.2,3.4,5.6])B.beam(g,a-.5,b+.5,o-.14,o+.14,-.95,-.3,20,false)}
  const E0=8,E1=B.len-22;
  // south approach: girders over the trail, then walls into the bank
  {const s0=P[n/2|0],a=P[P.length-1],b=a+32;g.m(L.plain,mul(RUST,.9),0,0);for(const o of[-5.6,-2.8,0,2.8,5.6])B.beam(g,a,b,o-.2,o+.2,-1.7,-.3,16);g.m(L.concrete,GREY,0,1);for(const e of[-1,1])B.run(g,b,E1,s=>{const y=min(-.6,B.ground(s,e*H)-1.2);return e>0?[[H+.1,-.3],[H+.1,y]]:[[-H-.1,y],[-H-.1,-.3]]},4);B.beam(g,b,b+1,-H-.1,H+.1,min(-3,B.ground(b)-3),-.3,20)}
  for(let s=E0;s<E1-1;s+=26.5){const t=min(E1,s+26.5),pg=part(s,t);g.m(L.concrete,mul(GREY,.8),0,0);B.beam(g,s,t,-H-.05,H+.05,-.32,-.05,9,false);g.m(L.concrete,mul(GREY,1.02),0,1);for(const e of[-1,1])B.beam(g,s,t,min(e*(TRUSS+.33),e*WALK),mx(e*(TRUSS+.33),e*WALK),-.3,-.03,9,false);
    for(const e of[-1,1]){// two-rail steel guard on concrete curb, mesh rails of the walk
      const Q=e*(H+.13),R=e*(TRUSS+.4),O=e*(WALK-.05);g.m(L.concrete,mul(GREY,1.02),0,1);B.beam(g,s,t,Q-.16,Q+.16,-.03,.2,8,false);g.m(L.plain,GALV,0,.3);for(const h of[.46,.78])B.beam(g,s,t,Q-.05,Q+.05,h-.09,h+.09,8,false);
      for(const q of[R,O]){B.beam(g,s,t,q-.03,q+.03,1.09,1.15,8,false);B.beam(g,s,t,q-.022,q+.022,.12,.16,8,false);if(q===O)B.beam(g,s,t,q-.022,q+.022,.86,.9,8,false)}
      if(!hq)continue;pg.m(L.plain,GALV,0,.3);for(let x=s+.6;x<t;x+=2){B.beam(pg,x-.05,x+.05,Q+e*.09-.05,Q+e*.09+.05,.15,.88,9);B.beam(pg,x-.035,x+.035,R-.035,R+.035,-.02,1.1,9);B.beam(pg,x-.035,x+.035,O-.035,O+.035,-.02,1.1,9)}
      pg.m(L.plain,mul(GALV,.8),0,0);for(const q of[R,O]){for(let h=.24;h<.86;h+=.1)B.beam(pg,s,t,q-.006,q+.006,h-.005,h+.005,30,false);for(let x=s;x<t;x+=.14)pg.q(B.at(x-.005,.14,q),B.at(x+.005,.14,q),B.at(x+.005,.88,q),B.at(x-.005,.88,q),B.dir(x,0,0,e),0,0,.01,.7)}}}
}
function railway(B,g,part){const{k,hq}=B,P=stations(k),long=B.len>200,W=2.45,top=-.62,al=B.dir(B.len/2,1,0,0),SD=e=>B.dir(B.len/2,0,0,e),deep=s=>-min(5.3,mx(2.4,B.fr(s).y-3.6)),gc=()=>mul(RAILG,.78+.3*B.r());
  for(let i=0;i<P.length;i++){const s=P[i],end=i===0||i===P.length-1,truss=long&&i>=2&&i<=8,d=truss||long&&i===1?-deep(s)+.35:long&&!i?1:2.75;if(end){g.m(L.concrete,mul(TAN,.95),0,1);g.wear=.7;B.beam(g,i?s-.4:s-4,i?s+4:s+.4,-3.6,3.6,min(-d-1,B.ground(s)-1.6),-d,9);g.wear=0;continue}
    const f=B.fr(s),mid=min(-d-1.2,2.6-f.y+mx(0,B.ground(s)+f.y));pier(B,g,s,{top:mid,th:3.5,half:3.5,nose:1.5,col:hex('#a7a59b'),plinth:.35,band:.28,bat:.1});g.m(L.concrete,TAN,0,1);const r=(e,b,h)=>[[-1.45-e,-3.2-b],[1.45+e,-3.2-b],[1.45+e,3.2+b],[-1.45-e,3.2+b]].map(([a,o])=>B.at(s+a,h,o)),A=r(.12,.15,mid),C=r(-.12,-.15,-d-.95);g.wear=.9;for(let j=0;j<4;j++){const q=(j+1)%4;g.q(A[j],A[q],C[q],C[j],[(A[j][0]+A[q][0])/2-f.x,0,(A[j][2]+A[q][2])/2-f.z],0,0,j%2?6.5:2.9,-d-.95-mid)}g.wear=0;g.m(L.concrete,mul(TAN,1.1),0,1);B.block(g,s,0,-d-.98,3.4,.3,6.9,.08);B.block(g,s,0,-d-.68,3.8,.66,7.3,.1)}
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],truss=long&&i>=1&&i<=7,f=part(a,b);if(!truss){const low=long&&!i,D=low?.62:2.45,top=low?1.35:-.62,W=low?3.45:2.45;for(const e of[-1,1]){g.m(L.plain,gc(),0,.4);B.beam(g,a,b,e*W-.02,e*W+.02,-D-.2,top,12);for(const h of[-D-.24,top-.06])B.beam(g,a,b,e*W-.24,e*W+.24,h,h+.07,12);for(let s=a+.4;s<b;s+=1.55)B.beam(g,s-.05,s+.05,e*W-.17,e*W+.17,-D-.17,top-.06,9)}for(let s=a+1;s<b-3&&!low;s+=3.1){g.m(L.plain,gc(),0,.2);B.steel(g,B.at(s,-D,-W),B.at(s+3.1,-D,W),.12,.12,UP,true);B.steel(g,B.at(s,top-.3,-W),B.at(s,-D,W),.12,.12,al,true);B.steel(g,B.at(s,top-.3,W),B.at(s,-D,-W),.12,.12,al,true)}continue}
    const n=2*round((b-a)/2/4.7),X=j=>a+.35+(b-a-.7)*j/n,bot=deep((a+b)/2),N=(j,e,t)=>B.at(X(j),t?top-.2:bot,e*W);for(const e of[-1,1]){const M=(p,q,w,d,c)=>{g.m(L.plain,gc(),0,.5);B.steel(g,p,q,w,d,SD(e),c)};for(let j=0;j<n;j++){M(N(j,e,1),N(j+1,e,1),.55,.42);if(j>0&&j<n-1)M(N(j,e),N(j+1,e),.4,.36);M(j%2?N(j,e):N(j,e,1),j%2?N(j+1,e,1):N(j+1,e),.34,.32);if(j)M(N(j,e),N(j,e,1),.2,.24)}for(const j of[0,n])M(N(j,e),N(j,e,1),.4,.36);M(N(0,e),N(1,e),.24,.24);M(N(n-1,e),N(n,e),.24,.24);
        for(let j=0;j<=n;j++)for(const t of[0,1])for(const q of[-1,1]){g.m(L.plain,mul(RAILG,.86),0,.3);B.gusset(g,null,X(j),(t?top-.2:bot)+(t?-.2:.2),e*W+q*.225,.95,.8,q)}}
    for(let j=0;j<=n;j++){g.m(L.plain,gc(),0,.2);B.steel(g,N(j,-1),N(j,1),.22,.2,al,true);B.steel(g,N(j,-1,1),N(j,1),.12,.12,al,true);B.steel(g,N(j,1,1),N(j,-1),.12,.12,al,true);if(j<n)B.steel(g,N(j,j%2?1:-1),N(j+1,j%2?-1:1),.13,.13,UP,true)}}
  // ties whose ends stand out in a row, rails, the walk on the south side
  const a=long?P[0]-24:0,b=long?P[P.length-1]+16:B.len;for(let s=a;s<b-1;s+=22){const t=min(b,s+22),pg=part(s,t),c=hq?.62:2.5;g.m(L.wood,WOOD,0,.8);for(let x=s;x<t-.1;x+=c)B.beam(g,x,x+(hq?.27:1.4),-3.35,long?3.35:3.1,-.52,-.2,9);g.m(L.plain,hex('#6b5a4c'),0,0);for(const o of[-.755,.755])B.beam(g,s,t,o-.045,o+.045,.02,.17,12,false);g.m(L.plain,mul(hex('#b9b6b0'),1),0,0);for(const o of[-.755,.755])B.beam(g,s,t,o-.035,o+.035,.17,.185,12,false);
    if(long){g.m(L.wood,mul(WOOD,1.25),0,1);B.beam(g,s,t,3.62,5.2,-.24,-.16,11,false);g.m(L.plain,mul(RAILG,.9),0,.4);B.beam(g,s,t,3.55,3.62,-.42,-.08,11,false);B.beam(g,s,t,5.18,5.26,-.42,-.08,11,false);for(const o of[3.66,5.2])for(const h of[.45,.95])B.beam(g,s,t,o-.03,o+.03,h-.03,h+.03,11,false);for(let x=s+1;x<t;x+=2.4){B.steel(g,B.at(x,-.45,2.6),B.at(x,-.45,5.2),.16,.14,al,true);B.steel(g,B.at(x,-1.6,2.6),B.at(x,-.5,4.9),.1,.1,al,true);for(const o of[3.66,5.2])B.beam(pg,x-.035,x+.035,o-.035,o+.035,-.2,.96,9)}if(hq){pg.m(L.plain,mul(RAILG,.8),0,0);for(let x=s;x<t;x+=.16)pg.q(B.at(x-.006,-.1,5.2),B.at(x+.006,-.1,5.2),B.at(x+.006,.92,5.2),B.at(x-.006,.92,5.2),B.dir(x,0,0,1),0,0,.01,1)}}}
  if(long){// rust-brown stair tower at the west bank
    const s0=47,W0=5.35,y0=B.ground(s0,8)-.4,H=-.2-y0,nf=mx(2,round(H/2.7)),h=H/nf,l=6.2,R=hex('#4a352b');for(const x of[-l/2-1.2,-l/2,l/2,l/2+1.2])for(const o of[W0,W0+3.1]){g.m(L.plain,R,0,.4);B.beam(g,s0+x-.09,s0+x+.09,o-.09,o+.09,y0-.6,1,9)}
    for(let i=0;i<nf;i++){const e=i&1?-1:1,o=W0+.75+(i&1)*1.6,ya=y0+h*i,yb=ya+h,p=x=>s0+e*x;for(const w of[-.68,.68]){g.m(L.plain,R,0,.4);B.steel(g,B.at(p(-l/2),ya,o+w),B.at(p(l/2),yb,o+w),.28,.08,B.dir(s0,0,0,1),true);B.steel(g,B.at(p(-l/2),ya+1.05,o+w),B.at(p(l/2),yb+1.05,o+w),.07,.05,B.dir(s0,0,0,1),true);if(hq)for(let q=0;q<=8;q++){const u=-l/2+l*q/8,y=ya+h*q/8;B.steel(g,B.at(p(u),y,o+w),B.at(p(u),y+1.05,o+w),.045,.045,B.dir(s0,0,0,1),true)}}const nt=hq?15:6;for(let q=0;q<nt;q++){const u=-l/2+l*(q+.5)/nt,y=ya+h*(q+.7)/nt;g.m(L.plain,mul(R,1.3),0,1);B.beam(g,p(u)-.17,p(u)+.17,o-.66,o+.66,y,y+.05,9)}
      const c=p(l/2+.6);g.m(L.plain,mul(R,1.2),0,1);B.beam(g,c-.62,c+.62,W0,W0+3.1,yb-.08,yb,9);for(const q of[W0+3.1]){B.beam(g,c-.62,c+.62,q-.03,q+.03,yb+1,yb+1.07,9)}B.beam(g,p(l/2+1.2)-.03,p(l/2+1.2)+.03,W0,W0+3.1,yb+1,yb+1.07,9)}}
}
function girders(B,g,part){const{k,hq}=B,H=k.half,P=stations(k),N=P.length-1,live=(s)=>B.ground(s)<-1.5,dep=s=>{let q=1e9;for(let i=1;i<N;i++)q=min(q,ab(s-P[i]));const v=mx(0,1-q/34);return 1.45+1.75*v*v},onRoad=(x,z)=>{const w=B.w;for(const i of w.rgrid.box(x-3,x+3,z-3,z+3)){const s=w.rseg[i];if(s.kind==='road'&&!s.ref.ys&&w.segDist(s,x,z)<s.half+1)return true}return false};
  let a=0,b=B.len;while(a<b&&!live(a))a+=3;while(b>a&&!live(b))b-=3;if(b-a<8)return;
  g.m(L.concrete,GREY,0,1);for(const s of[a,b])if((s===a?a>2:b<B.len-2))B.beam(g,s-(s===a?1.6:0),s+(s===a?0:1.6),-H,H,B.ground(s)-2,-.3,9);
  for(let i=1;i<N;i++){const s=P[i];if(s<a+6||s>b-6)continue;const p=B.at(s),wet=B.w.terrain(p[0],p[2])<-.5;if(!wet&&onRoad(p[0],p[2]))continue;const d=dep(s)+.32,f=B.fr(s),w=mx(1.6,H*.56),c=-d-1.9;if(wet)pier(B,g,s,{top:c,th:1.9,half:w-.6,nose:.95,col:GREY,plinth:.5,band:0});else B.beam(g.m(L.concrete,GREY,0,1),s-.95,s+.95,-w,w,B.ground(s)-1.5,c,9);
    // hammerhead
    g.m(L.concrete,mul(GREY,1.04),0,1);g.wear=.5;const t=H*.86,q=(x,h,o)=>B.at(s+x,h,o),F=[[-w,c-.4],[w,c-.4],[t,-d-.55],[t,-d],[-t,-d],[-t,-d-.55]];for(const e of[-1,1]){const x=e*1.02,n=B.dir(s,e,0,0);g.q(q(x,F[0][1],F[0][0]),q(x,F[1][1],F[1][0]),q(x,F[2][1],F[2][0]),q(x,F[5][1],F[5][0]),n,0,0,w*2,1.8);g.q(q(x,F[5][1],F[5][0]),q(x,F[2][1],F[2][0]),q(x,F[3][1],F[3][0]),q(x,F[4][1],F[4][0]),n,0,2,t*2,2.6);g.q(q(-1.02,F[1][1],e*w),q(1.02,F[1][1],e*w),q(1.02,F[2][1],e*t),q(-1.02,F[2][1],e*t),B.dir(s,0,-.7,e),0,0,2,2.6);g.q(q(-1.02,F[2][1],e*t),q(1.02,F[2][1],e*t),q(1.02,-d,e*t),q(-1.02,-d,e*t),B.dir(s,0,0,e),0,0,2,.6)}g.wear=0;for(const o of[-t*.6,t*.6]){g.m(L.plain,[.03,.03,.03],0,0);B.block(g,s,o,-d,.7,.32,.7,0)}}
  for(let s=a;s<b-.5;s+=24){const t=min(b,s+24),pg=part(s,t);
    // box with leaning webs under a thin slab
    g.m(L.concrete,mul(GREY,.93),0,0);g.wear=.35;B.run(g,s,t,x=>{const d=dep(x);return[[H-1.35,-.34],[H-1.9,-d],[-H+1.9,-d],[-H+1.35,-.34]]},4);g.wear=0;g.m(L.concrete,mul(GREY,.88),0,0);B.run(g,s,t,[[H+.12,-.3],[H-1.35,-.4],[-H+1.35,-.4],[-H-.12,-.3]],12);
    for(const e of[-1,1]){const O=e*H,q=[[.14,-.3],[.14,.0],[.1,.84],[-.14,.84],[-.2,.3],[-.32,0]];g.m(L.concrete,mul(GREY,1.08),0,1);g.wear=.6;B.run(g,s,t,e>0?q.map(([o,h])=>[H+o,h]).reverse():q.map(([o,h])=>[-H-o,h]),8);g.wear=0;g.m(L.plain,GALV,0,.3);B.beam(g,s,t,O-.045,O+.045,1.12,1.22,12,false);if(hq){pg.m(L.plain,GALV,0,.3);for(let x=s+1;x<t;x+=2.4)B.beam(pg,x-.045,x+.045,O-.05,O+.05,.82,1.13,9)}}
    if(s+12<b)B.lampPost(g,s+12,(floor(s/24)&1?1:-1)*H,10,'davit')}
}
const KINDS={univ:university,broadway,traffic,rail:railway,girder:girders};
/** the structure of one deck, or null when that deck only lies on the ground */
export function buildBridge(k,world,mat=null){if(!KINDS[k.kind]||UNSEEN.test(k.key))return null;const arch=mat||materials().arch,B=new Span(k,world),grp=new THREE.Group();grp.name=k.key+' bridge';grp.userData.keep=true; // keep: cull.js would weld the near parts together and undo their ranges
 
  const near=new Map(),part=(a,b)=>{const m=(a+b)/2,c=B.at(m),id=m.toFixed(1);let e=near.get(id);if(!e)near.set(id,e={c,g:new Geo(4096)}),e.g.gy=-90;return e.g};
  // everything big, cut into lengths so what is off screen costs nothing
  const g=new Geo(1<<16);g.gy=-90;KINDS[k.kind](B,g,part);
  const add=(geo,par)=>{const m=new THREE.Mesh(geo,arch);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;par.add(m);return m};if(g.v)add(g.build(),grp);
  const reach=k.kind==='traffic'?110:150;for(const{c,g:q}of near.values()){if(!q.v)continue;for(let i=0;i<q.v;i++){q.P[i*3]-=c[0];q.P[i*3+1]-=c[1];q.P[i*3+2]-=c[2]}const l=new THREE.LOD();l.position.set(...c);const m=add(q.build(),l);l.remove(m);l.addLevel(m,0);l.addLevel(new THREE.Object3D(),reach);l.updateMatrixWorld(true);grp.add(l)}
  return grp}
let DM=null;
/** the road surface of every deck: worn asphalt, painted lines, concrete walks; attribute dk = half width, half road, lines (1 one yellow, 2 double yellow and dashes, 3 one-way lanes), number of lanes */
export function deckMaterial(){if(DM)return DM;const m=DM=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),d=attribute('dk','vec4'),x=uv().x,y=uv().y,ax=abs(x),aw=max(fwidth(x),.004),w2=vec2(x,y);
  const a=galb(w2.div(3.1),float(G.asphalt)).rgb,a2=galb(w2.yx.div(4.3),float(G.asphalt_old)).rgb,big=galb(w2.div(vec2(9,41)),float(G.noise)).r,mid=galb(w2.div(vec2(6.3,7.9)),float(G.noise)).g,cw=galb(w2.div(2.1),float(G.concrete_walk)).rgb,crack=galb(w2.div(8.7),float(G.roadcrack)).r;
  const walk=smoothstep(d.y.sub(aw),d.y.add(aw),ax),one=step(2.5,d.z),two=step(1.5,d.z).mul(one.oneMinus()),sgl=step(1.5,d.z).oneMinus(),line=(c,w)=>smoothstep(float(w).mul(.5).add(aw),float(w).mul(.5).sub(aw).max(0),abs(x.sub(c))).mul(float(w).div(aw).min(1)),dash=step(fract(y.div(9)),.36);
  const lw=select(one.greaterThan(.5),d.y.mul(2).sub(1.2).div(d.w.max(1)),float(3.75)),tr=abs(fract(x.div(lw).add(one.mul(d.w.mul(.5)))).sub(.5)).mul(lw),track=smoothstep(.55,.1,abs(tr.sub(.85)));
  const road=mix(a,a2,smoothstep(.35,.7,big)).mul(mix(float(.82),float(1.16),mid)).mul(track.mul(.16).oneMinus()).mul(1.12),yellow=line(0,.13).mul(sgl).add(line(.15,.11).add(line(-.15,.11)).mul(two)).add(line(d.y.sub(.35).negate(),.12).mul(one)),lane=(k)=>line(lw.mul(k),.12).mul(dash);
  const even=step(1.5,d.w).mul(step(d.w,2.5)),white=lane(1).add(lane(-1)).mul(two.mul(step(3,d.w)).add(one.mul(step(2.5,d.w)))).add(line(0,.12).mul(dash).mul(one).mul(even)).add(line(d.y.sub(.35),.12).mul(one)),worn=mix(float(.45),float(1),smoothstep(.25,.62,mid.mul(.6).add(big.mul(.5))));
  let c=mix(road,vec3(.62,.36,.045),yellow.clamp(0,1).mul(worn));c=mix(c,vec3(.62,.62,.6),white.clamp(0,1).mul(worn));const joint=smoothstep(.03,.012,abs(fract(y.div(1.8)).sub(.5)).mul(1.8)).mul(.35);c=mix(c,cw.mul(vec3(1.02,1,.95)).mul(joint.oneMinus()).mul(mix(float(.85),float(1.1),big)),walk);
  const damp=U.wet.mul(mix(float(.75),float(1),mid)),sn=U.snow.mul(mix(smoothstep(.2,.65,big.mul(.6).add(mid.mul(.5)).sub(track.mul(.4))).mul(.45).add(smoothstep(d.y.sub(1.1),d.y,ax).mul(.5)),float(.86),walk)).clamp(0,1);
  m.colorNode=mix(c.mul(damp.mul(.42).oneMinus()),vec3(.8,.83,.88),sn);m.roughnessNode=mix(mix(float(.9),float(.24),damp.mul(mix(float(.6),float(1),big))),float(.8),sn);const n=gnrm(w2.div(3.1),float(G.asphalt)),k=sn.oneMinus().mul(.55);m.normalNode=transformNormalToView(normalize(normalLocal.add(vec3(n.x.mul(2).sub(1).mul(k),0,n.y.mul(2).sub(1).mul(k)))));m.metalness=0;return m}
export const deckStyle=k=>[k.half,k.rail?k.half+9:ROAD[k.kind]??k.half-(k.oneway?.55:1.6),k.kind==='traffic'?1:k.oneway?3:2,k.lanes||2];
