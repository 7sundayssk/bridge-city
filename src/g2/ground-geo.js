// Ground geometry: the terrain grid cut along the curb line. Roads sink a hand's width at the gutter and rise to the old
// terrain height in the driving lanes; walks and lawns lie exactly on world.terrain, so feet and wheels stay where physics puts them.
import {Grid,inRing,ringBox,hash} from '../core/data.js';
import {CORE} from '../world/world.js';
import {noise2} from './math.js';
const FR=4,FAR=7.5,{min,max,abs,sqrt,hypot,floor,ceil}=Math;
const sm=(a,b,v)=>{v=(v-a)/(b-a);v=v<0?0:v>1?1:v;return v*v*(3-2*v)};
export const prof=e=>{const t=e<0?1:e>2.6?0:1-e/2.6;return .014+.119*t*t}; // how far the road lies under the terrain, e = metres in from the curb
const EDGE=prof(0),CB=ringBox(CORE);
// 24th and Spadina: Knox, St John's, McNaughton Place and the Riverfront stand on lawn behind a grass boulevard, not on downtown paving
const LEAFY=[[446,-225],[760,-200],[660,50],[575,125],[505,115],[440,60],[446,-20]];
export const leafy=(x,z)=>x>440&&x<760&&z>-225&&z<125&&inRing(x,z,LEAFY);
// Broadway: shop walks, the plaza at Five Corners and the walk by the school are paved like downtown, wall to curb
const BWY=[[324,1133],[346,1111],[359,1129],[375,1138],[375,1290],[336,1290],[336,1143]];
export const bwy=(x,z)=>x>320&&x<376&&z>1110&&inRing(x,z,BWY);
export const inCore=(x,z)=>x>CB[0]&&x<CB[1]&&z>CB[2]&&z<CB[3]?inRing(x,z,CORE)&&!leafy(x,z):bwy(x,z);
export const MID=6.2; // half length of a mid-block bulb
// corners that step out into the parking strip: the road is narrow near the crossing, wide between. d = metres inside the full width, v = metres along
function bulb(q,d,v){const n=d-q.d,r=1.5;let t=min(q.A?v-q.A:99,q.B?q.L-q.B-v:99);if(q.M)for(const m of q.M)t=min(t,abs(v-m)-MID);let w=min(d,t);if(d<r&&t<r)w=max(r,w)-hypot(r-d,r-t);const R=2.4,A=R+n,B=R+w;let e=max(n,w);if(A>0&&B>0){const f=sqrt(A*A+B*B)-max(R,min(-n,-w));if(f>e)e=f}return e}
// ---------------------------------------------------------------- where the roads are
export class RoadField{
  constructor(w){this.w=w;this.g=new Grid(32);this.seg=[];
    const nd=w.graph?.nodes||[],stop=(n,tr)=>{const q=nd[n];return tr&&q&&(q.signal||q.stop)?[tr+3.1+(q.bar||0),q.signal?15:5]:null};
    w.streets.forEach((s,k)=>{if(s.ys)return;let L=0;const tf=s.cls>=7?1:s.cls>=4||s.core?.72:s.lanes>2?.55:.28,wB=stop(s.b,s.tB),wA=s.oneway?null:stop(s.a,s.tA);const par=s.oneway?(s.lanes%2?1.7:0):0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const n=this.seg.length;
      this.seg.push({pave:(s.pave||0)/4,age:s.age??.5,park:Math.min(1,(max(1.6,s.half-(s.park??2.2))+par)/16),b:s.bulb?{...s.bulb,L:s.len}:null,tf,wA,wB:wB&&[s.len-wB[0],wB[1]],one:!!s.oneway,ax:a[0],az:a[1],dx:(b[0]-a[0])/l,dz:(b[1]-a[1])/l,l,h:s.half,k,v:L,par,par0:s.oneway?Math.ceil((s.lanes||1)/2)*3.4-.2:0});L+=l;const p=s.half+FAR;this.g.add(n,min(a[0],b[0])-p,max(a[0],b[0])+p,min(a[1],b[1])-p,max(a[1],b[1])+p)}});
    this.D=new Float64Array(64);this.S=new Array(64);this.V=new Float64Array(64);this.U=new Float64Array(64);this.X=new Float64Array(64);this.Y=new Float64Array(64);this.Z=new Float64Array(64);this.W=new Float64Array(64);
    this.o={e:0,u:0,v:0,x:0,l:0,s:null};this.cg=new Map();this.cuts=[];this._cb=[]}
  list(x0,x1,z0,z1){return this.g.box(x0,x1,z0,z1).sort((a,b)=>a-b).map(i=>this.seg[i])}
  near(l,x0,x1,z0,z1){const cx=(x0+x1)/2,cz=(z0+z1)/2,r=hypot(x1-x0,z1-z0)/2+FAR,o=[];for(const s of l){let t=(cx-s.ax)*s.dx+(cz-s.az)*s.dz;t=t<0?0:t>s.l?s.l:t;if(hypot(cx-s.ax-s.dx*t,cz-s.az-s.dz*t)<r+s.h)o.push(s)}return o}
  // signed metres inside the paved road (rounded curb returns at corners), lane offset, metres along, 1 inside a crossing, l = metres right of the centre line
  at(l,x,z){const{D,S,V,U,X,Y,Z,W,o}=this;let n=0,cur=-1,b=-1e9,bs=null,bt=0,bu=0,bx=0,bz=0;
    const L=l.length;for(let i=0;i<=L;i++){const s=i<L?l[i]:null;if(!s||s.k!==cur){if(bs&&b>-FAR&&n<64){D[n]=bs.b?bulb(bs.b,b,bs.v+bt):b;S[n]=bs;V[n]=bs.v+bt;U[n]=abs(bu);Y[n]=bu;W[n]=b;X[n]=bx;Z[n]=bz;n++}if(!s)break;cur=s.k;b=-1e9;bs=null}
      const rx=x-s.ax,rz=z-s.az;let t=rx*s.dx+rz*s.dz;t=t<0?0:t>s.l?s.l:t;const ex=rx-s.dx*t,ez=rz-s.dz*t,d=s.h-sqrt(ex*ex+ez*ez);if(d>b){b=d;bs=s;bt=t;bu=rz*s.dx-rx*s.dz;bx=ex;bz=ez}}
    if(!n){o.e=-FAR;o.u=o.v=o.x=o.l=0;o.s=null;return o}
    let m=0;for(let i=1;i<n;i++)if(D[i]>D[m])m=i;let e=D[m],c=0,cap=99;const q=S[m];
    if(n>1)for(let i=0;i<n;i++){const a=S[i],da=D[i];if(i!==m&&da>-2.5&&abs(a.dx*q.dz-a.dz*q.dx)>.35)c=max(c,min(1,(da+2.5)/2.5));if(da<-FR)continue;
      for(let j=i+1;j<n;j++){const db=D[j];if(db<-FR)continue;const g=S[j],s=abs(a.dx*g.dz-a.dz*g.dx);
        // the two halves of one street that touch: no curb between them, whatever the corners do
        if(a.par0&&g.par0&&s<.35&&X[i]*X[j]+Z[i]*Z[j]<0&&W[i]+W[j]>-.2){e=max(e,min(2.6,(W[i]+W[j]+.2)*8));cap=q.par0} // nobody drives between the two centre lines: the wheel tracks end at the lane edge
        if(s<.25)continue;const R=FR*min(1,s*1.15),A=R+da,B=R+db;if(A<=0||B<=0)continue;const f=sqrt(A*A+B*B)-max(R,min(-da,-db));if(f>e)e=f}}
    o.e=max(e,-FAR);o.u=min(U[m]+q.par,cap);o.v=V[m];o.x=c;o.l=Y[m];o.s=q;return o}
  e(x,z){return this.at(this.g.at(x,z).map(i=>this.seg[i]).sort((a,b)=>a.k-b.k),x,z).e}
  grad(x,z){const h=.12,a=this.e(x+h,z)-this.e(x-h,z),b=this.e(x,z+h)-this.e(x,z-h),l=hypot(a,b)||1;return[a/l,b/l]}
  // lowered curbs: pedestrian ramps at crossings, aprons where lanes and driveways meet the street
  cross(p,w,kind){let k=1,t=0,x=p[0][0],z=p[0][1],e=this.e(x,z),acc=0;const n=p.length;
    const put=(x0,z0,x1,z1)=>{for(let i=0;i<9;i++){const mx=(x0+x1)/2,mz=(z0+z1)/2;if(this.e(mx,mz)<0){x0=mx;z0=mz}else{x1=mx;z1=mz}}const g=this.grad(x1,z1);if(g[0]===0&&g[1]===0)return;this.cuts.push({x:x1,z:z1,nx:-g[0],nz:-g[1],w,kind})};
    for(let i=1;i<n;i++){const a=p[i-1],b=p[i],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;let s=0;while(s<l){const st=max(.35,min(abs(e)*.85,6));s=min(l,s+st);const X=a[0]+dx*s,Z=a[1]+dz*s,E=this.e(X,Z);if(E>0!==e>0)e>0?put(X,Z,x,z):put(x,z,X,Z);x=X;z=Z;e=E}}}
  cutsIn(x0,x1,z0,z1){ // built block by block as the player gets there
    const w=this.w,d=w.d,C=96,o=[];for(let a=floor(x0/C);a<=floor(x1/C);a++)for(let b=floor(z0/C);b<=floor(z1/C);b++){const key=a+','+b;let l=this.cg.get(key);if(!l){l=[];const X0=a*C,Z0=b*C,own=(x,z)=>x>=X0&&x<X0+C&&z>=Z0&&z<Z0+C;const n0=this.cuts.length;
        const ext=p=>{const f=(q,r)=>{const l=hypot(q[0]-r[0],q[1]-r[1])||1;return[q[0]+(q[0]-r[0])/l*2.5,q[1]+(q[1]-r[1])/l*2.5]};return[f(p[0],p[1]),...p,f(p[p.length-1],p[p.length-2])]};
        for(const i of w.gC.box(X0,X0+C,Z0,Z0+C)){const c=d.cross[i];if(c.pts.length>1)this.cross(ext(c.pts),c.zebra?1.5:1.05,0)}
        for(const i of w.gV.box(X0,X0+C,Z0,Z0+C)){const s=d.svc[i];this.cross(s.pts,max(1.7,s.half),1)}
        for(const i of w.bgrid.box(X0,X0+C,Z0,Z0+C)){const q=d.bld[i].drv;if(!q)continue;const L=hypot(q[2]-q[0],q[3]-q[1])||1,ux=(q[2]-q[0])/L,uz=(q[3]-q[1])/L;this.cross([[q[2]-ux*1.5,q[3]-uz*1.5],[q[2]+ux*3,q[3]+uz*3]],q[4]/2,1)}
        for(let i=n0;i<this.cuts.length;i++)if(own(this.cuts[i].x,this.cuts[i].z))l.push(this.cuts[i]);this.cuts.length=n0;
        for(let i=0;i<l.length;i++)for(let j=0;j<i;j++)if(l[i]&&l[j]&&hypot(l[i].x-l[j].x,l[i].z-l[j].z)<.9&&l[i].kind===l[j].kind){l[j].w=max(l[j].w,l[i].w);l[i]=null;break}
        this.cg.set(key,l=l.filter(Boolean))}
      for(const c of l)if(c.x>x0&&c.x<x1&&c.z>z0&&c.z<z1)o.push(c)}return o}
  // metres the walk is lowered here
  drop(cuts,x,z){let m=0;for(const c of cuts){const rx=x-c.x,rz=z-c.z,o=rx*c.nx+rz*c.nz;if(o<-1||o>2.6)continue;const l=abs(rx*c.nz-rz*c.nx);if(l>c.w+1)continue;const k=(1-sm(c.w,c.w+.95,l))*(1-sm(.05,c.kind?2.1:1.65,o))*(c.kind?EDGE-.028:EDGE-.008);if(k>m)m=k}return m}
  offset(x,z){const e=this.e(x,z);if(e>=0)return-prof(e);if(e<-2.8)return 0;return-this.drop(this.cutsIn(x-4,x+4,z-4,z+4),x,z)}
}
// ---------------------------------------------------------------- one square of ground
const PO=[0,.010,.022,.029,.040],PY=[0,-.0025,-.013,-.030,-.139],PN=[[0,1],[.42,.91],[.87,.5],[1,.10],[1,.06]]; // curb nose: metres in, metres down, normal
const WO=[-1.45,-1.12,-.78,-.42,-.08,.22,.5],WY=[-.03,.42,.86,1,.82,.42,-.06];
export function buildTile(F,size,ox,oz,winter,N=64){
  const w=F.w,d=w.d,B=w.bounds,c=size/N,cut=c<=4.01,M=N+3,A=M*M;const T=w.terrain.bind(w);
  const cx=i=>min(ox+i*c,B.maxX),cz=j=>min(oz+j*c,B.maxZ);
  const W=new Float32Array(A),PK=new Float32Array(A),PV=new Float32Array(A),E=new Float32Array(A),U=new Float32Array(A),V=new Float32Array(A),I=new Float32Array(A),Y=new Float32Array(A),D=new Float32Array(A),SD=new Uint8Array(A).fill(128),TF=new Uint8Array(A),WT=new Uint8Array(A);
  let any=false,cuts=[];
  if(cut){const all=F.list(ox-c-1,ox+size+c+1,oz-c-1,oz+size+c+1);
    if(all.length){const q=8;for(let bj=0;bj<M;bj+=q)for(let bi=0;bi<M;bi+=q){const i1=min(M,bi+q),j1=min(M,bj+q);const l=all.length>4?F.near(all,cx(bi-1),cx(i1-2),cz(bj-1),cz(j1-2)):all;
        for(let j=bj;j<j1;j++)for(let i=bi;i<i1;i++){const k=j*M+i,o=F.at(l,cx(i-1),cz(j-1));let e=o.e;if(abs(e)<2e-3)e=e<0?-2e-3:2e-3;E[k]=e;U[k]=o.u;V[k]=o.v;I[k]=o.x;if(o.s){const q=o.s,right=q.one||o.l>0,p=right?q.wB:q.wA,d=p?right?p[0]-o.v:o.v-p[0]:-9;W[k]=q.age;PK[k]=q.park;PV[k]=q.pave;SD[k]=128+max(-1,min(1,o.l/4))*127;TF[k]=q.tf*255;WT[k]=d<-3?0:255*(d<0?1+d/3:Math.exp(-d/p[1]))}if(e>0)any=true}}}
    else E.fill(-FAR);
    if(any&&c<=2.01)cuts=F.cutsIn(ox-4,ox+size+4,oz-4,oz+size+4)}
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const k=j*M+i;Y[k]=T(cx(i-1),cz(j-1));if(cut){if(E[k]>0)D[k]=prof(E[k]);else if(cuts.length&&E[k]>-2.8)D[k]=F.drop(cuts,cx(i-1),cz(j-1))}}
  // kS: the grid point whose side, traffic and waiting the next road vertices take
  const P=[],Nn=[],R=[],S=[],X=[],Ix=[];let kS=-1;const crest=d.crest,cs=d.cs,cb=ox<CB[1]&&ox+size>CB[0]&&oz<CB[3]&&oz+size>CB[2];
  const push=(x,y,z,nx,ny,nz,e,u,v,it,kind,ct,co,cr)=>{P.push(x-ox,y,z-oz);const l=1/sqrt(nx*nx+ny*ny+nz*nz);Nn.push(nx*l,ny*l,nz*l);R.push(e,u,v);S.push(it*255,kS<0?128:SD[kS],kS<0?0:TF[kS],kS<0?0:WT[kS]);X.push(kind*28,128+cr*127,ct*255,co*128);return P.length/3-1};
  // slope of the land, taken over 16 m so the survey grid never shows
  const gT=(x,z)=>{const h=max(4,c);return[(T(x+h,z)-T(x-h,z)+T(x+2*h,z)-T(x-2*h,z))/(6*h),(T(x,z+h)-T(x,z-h)+T(x,z+2*h)-T(x,z-2*h))/(6*h)]};
  const crestAt=(x,z)=>{if(!crest)return 0;const i=min(d.nx-1,max(0,Math.round((x-B.minX)/cs))),j=min(d.nz-1,max(0,Math.round((z-B.minZ)/cs)));return crest[j*d.nx+i]/127};
  const G=(k,A2)=>[(A2[k+1]-A2[k-1])/(2*c),(A2[k+M]-A2[k-M])/(2*c)];
  const wetAt=(x,z,y)=>{if(y<-.3)return 1;if(y>2.7)return 0;for(let r=5;r<16;r+=5)for(let a=0;a<6.2;a+=1.05)if(w.isWater(x+Math.cos(a)*r,z+Math.sin(a)*r))return 1;return 0};
  const vid=new Int32Array(A).fill(-1),SL=new Float32Array(A*2);
  for(let j=1;j<=N+1;j++)for(let i=1;i<=N+1;i++){const k=j*M+i,x=cx(i-1),z=cz(j-1),g=gT(x,z);SL[k*2]=g[0];SL[k*2+1]=g[1];let gx=g[0],gz=g[1];
    if(cut){if(E[k]>0){const t=E[k]>2.6?0:1-E[k]/2.6,q=G(k,E);gx+=.0915*t*q[0];gz+=.0915*t*q[1]}else if(D[k]>0){const q=G(k,D);gx-=max(-.12,min(.12,q[0]));gz-=max(-.12,min(.12,q[1]))}}
    kS=cut&&E[k]>0?k:-1;vid[k]=push(x,Y[k]-D[k],z,-gx,1,-gz,cut?E[k]:99,U[k],V[k],cut&&E[k]>0?I[k]:wetAt(x,z,Y[k]),0,D[k]>0&&E[k]<0?D[k]/EDGE:0,(cb&&inCore(x,z)?1:0)+W[k]*.98,cut&&E[k]>0?PK[k]:cb&&inCore(x,z)?PV[k]:crestAt(x,z))}
  const iso=new Map(),near=c<=1.01,KS=near?5:c<=2.01?3:2,sel=KS===5?[0,1,2,3,4]:KS===3?[0,2,4]:[0,4];
  kS=-1;const isoAt=(a,b)=>{const key=a<b?a*A+b:b*A+a;let q=iso.get(key);if(q)return q;const f=E[a]/(E[a]-E[b]),L=(S,s=1,o=0)=>S[a*s+o]+(S[b*s+o]-S[a*s+o])*f;const ia=a%M-1,ja=floor(a/M)-1,ib=b%M-1,jb=floor(b/M)-1;
    const x=cx(ia)+(cx(ib)-cx(ia))*f,z=cz(ja)+(cz(jb)-cz(ja))*f,y=L(Y);const ga=G(a,E),gb=G(b,E);let gx=ga[0]+(gb[0]-ga[0])*f,gz=ga[1]+(gb[1]-ga[1])*f;const gl=hypot(gx,gz)||1;gx/=gl;gz/=gl;
    const sx=L(SL,2,0),sz=L(SL,2,1),dr=cuts.length?F.drop(cuts,x,z):0,v=abs(V[a]-V[b])<c*3?L(V):V[a],it=L(I),ic=cb&&inCore(x,z),cr=ic?PV[a]:crestAt(x,z),co=(ic?1:0)+W[a]*.98;
    const o=push(x,y-dr,z,-sx,1,-sz,0,0,v,it,0,dr/EDGE,co,cr);kS=E[a]>0?a:b;const n=push(x,y-EDGE,z,-sx-.0915*gx,1,-sz-.0915*gz,0,abs(U[a]-U[b])<c*3?L(U):U[a],v,it,0,0,co,PK[kS]);kS=-1;
    const s=P.length/3,kk=(EDGE-dr)/EDGE;for(const m of sel){const[na,nb]=PN[m];push(x+gx*PO[m],y-dr+PY[m]*kk,z+gz*PO[m],gx*na-sx*nb,nb,gz*na-sz*nb,-PO[m],PY[m]*kk+dr,v,it,1,dr/EDGE,co,cr)}
    q={o,n,s,x,z,gx,gz,y,dr,v,it,sx,sz,co,w:-1};iso.set(key,q);return q};
  const tri=(a,b,e)=>Ix.push(a,b,e);
  const windrow=(q)=>{if(q.w>=0)return q.w;const n=noise2(q.x*.31+7,q.z*.31),n2=noise2(q.x*1.3,q.z*1.3+9),base=q.co>=1?.10:.21;let h=base*(.35+1.25*n)*(.75+.5*n2)*(1-sm(.02,.09,q.dr))*(1-.75*q.it);q.h=h;q.w=P.length/3;
    for(let m=0;m<WO.length;m++){const wob=1+.5*(noise2(q.x*2.1+m*7.7,q.z*2.1)-.5),wd=(.55+h*1.9)*min(1,.12+h/.1),o=WO[m]*wd*(m&&m<6?wob:1),y=q.y-(o>0?prof(o):0)+WY[m]*h*(m&&m<6?.7+.6*noise2(q.x*3.3+m*3.1,q.z*3.3+m*5):1),sl=(WY[min(6,m+1)]-WY[max(0,m-1)])*h/((WO[min(6,m+1)]-WO[max(0,m-1)])*wd)*(m&&m<6?1:.25);push(q.x+q.gx*o,y,q.z+q.gz*o,-sl*q.gx-q.sx,1,-sl*q.gz-q.sz,o,h,q.v,q.it,5,0,q.co,0)}return q.w};
  const strip=(a,b)=>{const fl=(b.z-a.z)*a.gx-(b.x-a.x)*a.gz>0;for(let k=0;k<KS-1;k++){const p=a.s+k,q=b.s+k;fl?(tri(p,q,q+1),tri(p,q+1,p+1)):(tri(p,q+1,q),tri(p,p+1,q+1))}
    if(winter&&c<=2.01){const p0=windrow(a),q0=windrow(b);if(a.h+b.h>.05)for(let k=0;k<WO.length-1;k++){const p=p0+k,q=q0+k;fl?(tri(p,q,q+1),tri(p,q+1,p+1)):(tri(p,q+1,q),tri(p,p+1,q+1))}}};
  const clip=(a,b,e)=>{const s=(E[a]>0?1:0)+(E[b]>0?1:0)+(E[e]>0?1:0);if(s===0||s===3){tri(vid[a],vid[b],vid[e]);return}
    // turn so that a is the odd one out
    const oa=E[a]>0,ob=E[b]>0,oe=E[e]>0;if(oa===oe){const t=a;a=b;b=e;e=t}else if(oa===ob){const t=a;a=e;e=b;b=t}const p=isoAt(a,b),q=isoAt(a,e),ins=E[a]>0,k=ins?'n':'o',m=ins?'o':'n';tri(vid[a],p[k],q[k]);tri(p[m],vid[b],vid[e]);tri(p[m],vid[e],q[m]);strip(p,q)};
  for(let j=1;j<=N;j++)for(let i=1;i<=N;i++){const a=j*M+i,b=a+1,e=a+M,f=e+1;if(cut&&any){clip(a,f,b);clip(a,e,f)}else{tri(vid[a],vid[f],vid[b]);tri(vid[a],vid[e],vid[f])}}
  // skirts: hide the hairline where squares of different detail meet
  const deep=cut?.3+c*.1:c*.35,low=new Map(),dn=i=>{let q=low.get(i);if(q===undefined){q=P.length/3;for(let k=0;k<3;k++){P.push(P[i*3+k]-(k===1?deep:0));Nn.push(Nn[i*3+k])}for(let k=0;k<3;k++)R.push(R[i*3+k]);for(let k=0;k<4;k++){S.push(S[i*4+k]);X.push(X[i*4+k])}low.set(i,q)}return q};
  const sk=(a,b)=>{const p=dn(a),q=dn(b);tri(a,b,q);tri(a,q,p)};const edge=(a,b)=>{if(cut&&any&&E[a]>0!==E[b]>0){const q=isoAt(a,b),ia=E[a]>0;sk(vid[a],ia?q.n:q.o);sk(ia?q.o:q.n,vid[b])}else sk(vid[a],vid[b])};
  for(let i=1;i<=N;i++){edge(M+i+1,M+i);edge((N+1)*M+i,(N+1)*M+i+1);edge(i*M+1,(i+1)*M+1);edge((i+1)*M+N+1,i*M+N+1)}
  if(near)track(F,{ox,oz,size,push,tri,T});
  if(near&&any)details(F,{ox,oz,size,cuts,push,tri,T,winter,P,Ix,X});
  return{P:new Float32Array(P),N:new Float32Array(Nn),R:new Float32Array(R),S:new Uint8Array(S),X:new Uint8Array(X),I:P.length/3>65535?new Uint32Array(Ix):new Uint16Array(Ix)}}
// ---------------------------------------------------------------- railway: ties and two steel rails on the ballast
function track(F,{ox,oz,size,push,tri,T}){const w=F.w;if(!w.gR)return;const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};
  for(const i of w.gR.box(ox,ox+size,oz,oz+size)){const p=w.gRl[i].pts;let L=0,nt=.3;for(let j=1;j<p.length;j++){const a=p[j-1],b=p[j],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,own=(x,z)=>x>=ox&&x<ox+size&&z>=oz&&z<oz+size;
      if(max(a[0],b[0])<ox-2||min(a[0],b[0])>ox+size+2||max(a[1],b[1])<oz-2||min(a[1],b[1])>oz+size+2){L+=l;while(nt<L)nt+=.61;continue}
      const at=(t,o,y,nx,ny,nz,u,v,k)=>push(a[0]+dx*t-dz*o,y,a[1]+dz*t+dx*o,nx,ny,nz,u,v,L+t,0,k,0,0,0);
      // rails sink flush where a street or a walk crosses
      const flush=t=>{const x=a[0]+dx*t,z=a[1]+dz*t;let k=F.e(x,z)+.9;for(const q of w.gP.at(x,z)){const s=w.d.paths[q];for(let m=1;m<s.pts.length;m++){const f=s.pts[m-1],g=s.pts[m],X=g[0]-f[0],Z=g[1]-f[1],D=X*X+Z*Z||1,u=max(0,min(1,((x-f[0])*X+(z-f[1])*Z)/D));k=max(k,s.half+.5-hypot(x-f[0]-X*u,z-f[1]-Z*u))}}return k},lift=t=>.012+.178*sm(0,2.2,-flush(t)),e=t=>flush(t)>-1.7;
      for(;nt<L+l;nt+=.61){const t=nt-L,x=a[0]+dx*t,z=a[1]+dz*t;if(!own(x,z)||e(t))continue;const y=T(x,z)+.045,k=(hash(nt*7.1+i)-.5)*.05,h=.115,H=1.3+k;const q=(s,o,yy,n)=>at(t+s*h,o+k,yy,n===1?dx*s:0,n===2?1:.15,n===1?dz*s:0,o,n===2?0:-.1,7);quad(q(-1,-H,y,2),q(-1,H,y,2),q(1,H,y,2),q(1,-H,y,2));for(const s of[-1,1]){const A=q(s,-H,y,1),B=q(s,H,y,1),C=q(s,H,y-.12,1),D=q(s,-H,y-.12,1);s>0?quad(A,B,C,D):quad(A,D,C,B)}}
      const st=max(1,ceil(l/2)),Y=t=>T(a[0]+dx*t,a[1]+dz*t);for(let k=0;k<st;k++){const t0=l*k/st,t1=l*(k+1)/st,tm=(t0+t1)/2;if(!own(a[0]+dx*tm,a[1]+dz*tm))continue;const l0=lift(t0),l1=lift(t1),lo=l0,y0=Y(t0),y1=Y(t1)+l1-l0;
        for(const g of[-.7525,.7525]){const r=(o0,h0,o1,h1,nx,ny)=>{const n=[-dz*nx,ny,dx*nx],A=at(t0,g+o0,y0+h0,...n,o0,h0-lo,6),B=at(t1,g+o0,y1+h0,...n,o0,h0-lo,6),C=at(t1,g+o1,y1+h1,...n,o1,h1-lo,6),D=at(t0,g+o1,y0+h1,...n,o1,h1-lo,6);quad(A,D,C,B)};
          r(-.036,lo,.036,lo,0,1);r(.036,lo,.036,lo-.045,1,.1);r(-.036,lo-.045,-.036,lo,-1,.1);r(.036,lo-.045,.012,lo-.06,.6,-.2);r(-.012,lo-.06,-.036,lo-.045,-.6,-.2);r(.012,lo-.06,.012,lo-.15,1,0);r(-.012,lo-.15,-.012,lo-.06,-1,0);r(.012,lo-.15,.07,lo-.175,.4,.9);r(-.07,lo-.175,-.012,lo-.15,-.4,.9)}}
      L+=l}}}
// where a street has its manholes and storm drains: [metres along, metres right of the centre line]
export function irons(s){if(s.iron)return s.iron;const o=s.iron={holes:[],drains:[]};if(s.ys||s.cls>=8)return o;const A=(s.tA||0)+2.5,B=(s.tB||0)+2.5;
  for(let t=A+6+hash(s.id)*18;t<s.len-B-4;t+=34+hash(s.id*3+t|0)*34)o.holes.push([t,(hash(s.id*31+t|0)-.5)*min(s.half,5.2)]);
  if(s.len>A+B+8)for(const[t,sd]of[[A+1.2,1],[A+1.2,-1],[s.len-B-1.2,1],[s.len-B-1.2,-1]])if(hash(s.id*7+(t|0)+sd)>=.35)o.drains.push([t,sd*(s.half-.30)]);return o}
// ---------------------------------------------------------------- iron and tactile plates, laid on the finished surface
function details(F,t){const{ox,oz,size,cuts,push,tri,T,winter,P,Ix,X}=t,w=F.w,own=(x,z)=>x>=ox&&x<ox+size&&z>=oz&&z<oz+size;
  // height of the finished mesh at a point (triangles sorted into 2 m boxes once)
  let bins=null;const q=ceil(size/2);const surf=(x,z)=>{x-=ox;z-=oz;if(!bins){bins=Array.from({length:q*q},()=>[]);for(let i=0;i<Ix.length;i+=3){const a=Ix[i],b=Ix[i+1],c=Ix[i+2];if(X[a*4]||X[b*4]||X[c*4])continue;const f=v=>max(0,min(q-1,floor(v/2)));const x0=f(min(P[a*3],P[b*3],P[c*3])),x1=f(max(P[a*3],P[b*3],P[c*3])),z0=f(min(P[a*3+2],P[b*3+2],P[c*3+2])),z1=f(max(P[a*3+2],P[b*3+2],P[c*3+2]));for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++)bins[j*q+k].push(a,b,c)}}
    let y=-1e9;const l=bins[max(0,min(q-1,floor(z/2)))*q+max(0,min(q-1,floor(x/2)))];for(let i=0;i<l.length;i+=3){const a=l[i]*3,b=l[i+1]*3,c=l[i+2]*3,ax=P[a],az=P[a+2],bx=P[b]-ax,bz=P[b+2]-az,cx=P[c]-ax,cz=P[c+2]-az,D=bx*cz-bz*cx;if(abs(D)<1e-7)continue;const u=((x-ax)*cz-(z-az)*cx)/D,v=(bx*(z-az)-bz*(x-ax))/D;if(u<-.002||v<-.002||u+v>1.002)continue;y=max(y,P[a+1]+(P[b+1]-P[a+1])*u+(P[c+1]-P[a+1])*v)}
    if(y>-1e8)return y;const e=F.e(x+ox,z+oz);return T(x+ox,z+oz)-(e>=0?prof(e):F.drop(cuts,x+ox,z+oz))};
  const plate=(x,z,ux,uz,hu,hv,nu,nv,kind,up,round)=>{const b=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=(i/nu*2-1)*hu,v=(j/nv*2-1)*hv,X=x+ux*u-uz*v,Z=z+uz*u+ux*v;const g=.05,sx=(surf(X+g,Z)-surf(X-g,Z))/(2*g),sz=(surf(X,Z+g)-surf(X,Z-g))/(2*g);b.push(push(X,surf(X,Z)+up,Z,-max(-.2,min(.2,sx)),1,-max(-.2,min(.2,sz)),u,v,0,0,kind,0,1,0))}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=b[j*(nu+1)+i],c=b[j*(nu+1)+i+1],d=b[(j+1)*(nu+1)+i],e=b[(j+1)*(nu+1)+i+1];tri(a,e,c);tri(a,d,e)}};
  if(!winter)for(const c of cuts)if(!c.kind&&own(c.x,c.z)&&inCore(c.x,c.z))plate(c.x+c.nx*.52,c.z+c.nz*.52,-c.nz,c.nx,.61,.305,8,5,2,.006);
  const S=new Set();for(const i of w.gS.box(ox,ox+size,oz,oz+size))S.add(w.streets[i]);
  for(const s of S){const I=irons(s);
    const at=(t,o,f)=>{let acc=0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],k=hypot(b[0]-a[0],b[1]-a[1]);if(acc+k>=t){const q=(t-acc)/k,dx=(b[0]-a[0])/k,dz=(b[1]-a[1])/k;const x=a[0]+(b[0]-a[0])*q-dz*o,z=a[1]+(b[1]-a[1])*q+dx*o;if(own(x,z))f(x,z,dx,dz);return}acc+=k}};
    for(const[t,o]of I.holes)at(t,o,(x,z,dx,dz)=>plate(x,z,dx,dz,.42,.42,3,3,3,.004));
    for(const[t,o]of I.drains){const sd=Math.sign(o);at(t,o,(x,z,dx,dz)=>{if(F.e(x,z)>.2&&F.e(x,z)<.5&&F.drop(cuts,x+dz*sd*-.6,z-dx*sd*-.6)<.02)plate(x,z,dx,dz,.42,.23,3,2,4,.004)})}}
}
