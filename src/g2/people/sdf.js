// Sculpting tools used by tools/bake-people.mjs (never shipped): distance functions, surface nets, quadric simplification, a grid field for hair.
export const {sin,cos,abs,hypot,max,min,atan2,PI,sqrt,exp,pow,sign,floor}=Math;
export const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
export const gs=(x,m,s)=>exp(-(((x-m)/s)**2));
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
export const ell=(x,y,z,a,b,c)=>{const k0=hypot(x/a,y/b,z/c),k1=hypot(x/(a*a),y/(b*b),z/(c*c));return k1<1e-6?-min(a,b,c):k0*(k0-1)/k1};
export const cap=(x,y,z,ax,ay,az,bx,by,bz,r0,r1=r0)=>{const dx=bx-ax,dy=by-ay,dz=bz-az,h=cl(((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/(dx*dx+dy*dy+dz*dz));return hypot(x-ax-dx*h,y-ay-dy*h,z-az-dz*h)-mix(r0,r1,h)};
export const rbox=(x,y,z,a,b,c,r)=>{const qx=abs(x)-a+r,qy=abs(y)-b+r,qz=abs(z)-c+r;return hypot(max(qx,0),max(qy,0),max(qz,0))+min(max(qx,qy,qz),0)-r};
// smooth table lookup; keys [t,a,b,c..]
export function tab(T,t,out){let i=0;const n=T.length,W=T[0].length;if(t<=T[0][0]){for(let k=1;k<W;k++)out[k-1]=T[0][k];return out}if(t>=T[n-1][0]){for(let k=1;k<W;k++)out[k-1]=T[n-1][k];return out}
 while(t>T[i+1][0])i++;const A=T[i],B=T[i+1],f=(t-A[0])/(B[0]-A[0]),Z=T[i-1]||A,C=T[i+2]||B,h=B[0]-A[0],f2=f*f,f3=f2*f;
 for(let k=1;k<W;k++){const m0=i>0?(B[k]-Z[k])/(B[0]-Z[0])*h:B[k]-A[k],m1=i<n-2?(C[k]-A[k])/(C[0]-A[0])*h:B[k]-A[k];out[k-1]=(2*f3-3*f2+1)*A[k]+(f3-2*f2+f)*m0+(-2*f3+3*f2)*B[k]+(f3-f2)*m1}return out}
// periodic-free value noise
const hsh=(x,y,z)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,2147483647-1274126177);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296*2-1};
export const noise=(x,y,z=0)=>{const X=floor(x),Y=floor(y),Z=floor(z);let u=x-X,v=y-Y,w=z-Z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 return mix(mix(mix(hsh(X,Y,Z),hsh(X+1,Y,Z),u),mix(hsh(X,Y+1,Z),hsh(X+1,Y+1,Z),u),v),mix(mix(hsh(X,Y,Z+1),hsh(X+1,Y,Z+1),u),mix(hsh(X,Y+1,Z+1),hsh(X+1,Y+1,Z+1),u),v),w)};

// surface nets over a sampled grid with (possibly uneven) axis coordinates
function nets(F,xs,ys,zs){const nx=xs.length,ny=ys.length,nz=zs.length;
 const V=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[],sx=1,sy=nx,sz=nx*ny,E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[4,5],[4,6],[3,7],[5,7],[6,7]],v=new Float64Array(8);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o=i+nx*(j+ny*k);let m=0;for(let c=0;c<8;c++){v[c]=F[o+(c&1)*sx+(c>>1&1)*sy+(c>>2)*sz];if(v[c]<0)m|=1<<c}if(m===0||m===255)continue;
  let x=0,y=0,z=0,n=0;for(const[a,b]of E){if((v[a]<0)===(v[b]<0))continue;const t=v[a]/(v[a]-v[b]);x+=mix(a&1,b&1,t);y+=mix(a>>1&1,b>>1&1,t);z+=mix(a>>2,b>>2,t);n++}V[o]=pos.length/3;pos.push(mix(xs[i],xs[i+1],x/n),mix(ys[j],ys[j+1],y/n),mix(zs[k],zs[k+1],z/n))}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;const D=(p,q)=>(pos[p*3]-pos[q*3])**2+(pos[p*3+1]-pos[q*3+1])**2+(pos[p*3+2]-pos[q*3+2])**2;if(fl){const t=b;b=d;d=t}if(D(a,c)<D(b,d))idx.push(a,b,c,a,c,d);else idx.push(a,b,d,b,c,d)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=i+nx*(j+ny*k),s=F[o]<0;
  if(s!==F[o+sx]<0)quad(V[o-sy-sz],V[o-sz],V[o],V[o-sy],!s);if(s!==F[o+sy]<0)quad(V[o-sx-sz],V[o-sx],V[o],V[o-sz],!s);if(s!==F[o+sz]<0)quad(V[o-sx-sy],V[o-sy],V[o],V[o-sx],!s)}
 return{pos:Float64Array.from(pos),idx:Int32Array.from(idx)}}
export const gradOf=(f,e)=>{const g=[0,0,0];return(x,y,z)=>{const a=f(x+e,y-e,z-e),b=f(x-e,y-e,z+e),c=f(x-e,y+e,z-e),d=f(x+e,y+e,z+e);g[0]=(a-b-c+d)/(4*e);g[1]=(-a-b+c+d)/(4*e);g[2]=(-a+b-c+d)/(4*e);return g}};
export function project(f,pos,h,it=3){const G=gradOf(f,h*.35);for(let i=0;i<pos.length;i+=3){let x=pos[i],y=pos[i+1],z=pos[i+2];for(let q=0;q<it;q++){const d=f(x,y,z),g=G(x,y,z),l=g[0]**2+g[1]**2+g[2]**2+1e-6,s=cl(d/l,-h*.5,h*.5);x-=g[0]*s;y-=g[1]*s;z-=g[2]*s}pos[i]=x;pos[i+1]=y;pos[i+2]=z}}
// axis coordinates: step h, made finer by k around m within +-r: dense=[[m,r,k],..]
export const axis=(a,b,h,dense=[])=>{const o=[a];let x=a;while(x<b){let k=1;for(const[m,r,q]of dense)k=max(k,mix(1,q,ss(r*1.7,r*.85,abs(x-m))));x+=h/k;o.push(x)}o.push(x+h);return o};
export function polygonize(f,mn,mx,h,dense=null){
 const xs=axis(mn[0],mx[0],h,dense?.[0]),ys=axis(mn[1],mx[1],h,dense?.[1]),zs=axis(mn[2],mx[2],h,dense?.[2]),nx=xs.length,ny=ys.length,nz=zs.length,F=new Float32Array(nx*ny*nz),B=6;
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const i2=min(i+B,nx)-1,j2=min(j+B,ny)-1,k2=min(k+B,nz)-1,c=f((xs[i]+xs[i2])/2,(ys[j]+ys[j2])/2,(zs[k]+zs[k2])/2),R=hypot(xs[i2]-xs[i]+h,ys[j2]-ys[j]+h,zs[k2]-zs[k]+h)/2,skip=abs(c)>R*1.8;
  for(let c3=k;c3<=k2;c3++)for(let b=j;b<=j2;b++)for(let a=i;a<=i2;a++)F[a+nx*(b+ny*c3)]=skip?c:f(xs[a],ys[b],zs[c3])}
 const m=nets(F,xs,ys,zs);project(f,m.pos,h/(dense?2:1));return m}

// Fast quadric mesh simplification (after S. Forstmann's method). w(x,y,z): importance, larger keeps more detail. keep(x,y,z)=1 locks a vertex.
export function simplify(m,target,{w=null,agg=7,lock=null}={}){
 const nv=m.pos.length/3;let P=Float64Array.from(m.pos),T=[],Q=new Float64Array(nv*10),bd=new Uint8Array(nv),lk=new Uint8Array(nv),W=new Float64Array(nv).fill(1),ts=new Int32Array(nv),tc=new Int32Array(nv),refs=[];
 if(w)for(let i=0;i<nv;i++)W[i]=w(P[i*3],P[i*3+1],P[i*3+2]);if(lock)for(let i=0;i<nv;i++)lk[i]=lock(P[i*3],P[i*3+1],P[i*3+2])?1:0;
 for(let i=0;i<m.idx.length;i+=3)T.push({v:[m.idx[i],m.idx[i+1],m.idx[i+2]],n:[0,0,0],e:[0,0,0,0],d:false,y:false});
 const nrm=t=>{const[a,b,c]=t.v,ax=P[b*3]-P[a*3],ay=P[b*3+1]-P[a*3+1],az=P[b*3+2]-P[a*3+2],bx=P[c*3]-P[a*3],by=P[c*3+1]-P[a*3+1],bz=P[c*3+2]-P[a*3+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const l=hypot(x,y,z)||1;t.n[0]=x/l;t.n[1]=y/l;t.n[2]=z/l};
 const qe=(q,o,x,y,z)=>q[o]*x*x+2*q[o+1]*x*y+2*q[o+2]*x*z+2*q[o+3]*x+q[o+4]*y*y+2*q[o+5]*y*z+2*q[o+6]*y+q[o+7]*z*z+2*q[o+8]*z+q[o+9];
 const S=new Float64Array(10),R=[0,0,0];
 const err=(a,b)=>{for(let k=0;k<10;k++)S[k]=Q[a*10+k]+Q[b*10+k];const wt=max(W[a],W[b]);if(lk[a]&&lk[b])return 1e9;if(lk[a]||lk[b]){const q=lk[a]?a:b;R[0]=P[q*3];R[1]=P[q*3+1];R[2]=P[q*3+2];return qe(S,0,...R)*wt+1e-12}
  const d=S[0]*(S[4]*S[7]-S[5]*S[5])-S[1]*(S[1]*S[7]-S[5]*S[2])+S[2]*(S[1]*S[5]-S[4]*S[2]);const ax=P[a*3],ay=P[a*3+1],az=P[a*3+2],bx=P[b*3],by=P[b*3+1],bz=P[b*3+2],L=(ax-bx)**2+(ay-by)**2+(az-bz)**2;
  if(abs(d)>1e-9&&!(bd[a]||bd[b])){const X=-(S[3]*(S[4]*S[7]-S[5]*S[5])-S[1]*(S[6]*S[7]-S[5]*S[8])+S[2]*(S[6]*S[5]-S[4]*S[8]))/d,Y=-(S[0]*(S[6]*S[7]-S[8]*S[5])-S[3]*(S[1]*S[7]-S[5]*S[2])+S[2]*(S[1]*S[8]-S[6]*S[2]))/d,Z=-(S[0]*(S[4]*S[8]-S[5]*S[6])-S[1]*(S[1]*S[8]-S[6]*S[2])+S[3]*(S[1]*S[5]-S[4]*S[2]))/d;
   const mx=(ax+bx)/2,my=(ay+by)/2,mz=(az+bz)/2;if((X-mx)**2+(Y-my)**2+(Z-mz)**2<L){R[0]=X;R[1]=Y;R[2]=Z;return max(0,qe(S,0,X,Y,Z))*wt+L*1e-9}}
  const mx=(ax+bx)/2,my=(ay+by)/2,mz=(az+bz)/2,e1=qe(S,0,ax,ay,az),e2=qe(S,0,bx,by,bz),e3=qe(S,0,mx,my,mz),e=min(e1,e2,e3);if(e===e3){R[0]=mx;R[1]=my;R[2]=mz}else if(e===e1){R[0]=ax;R[1]=ay;R[2]=az}else{R[0]=bx;R[1]=by;R[2]=bz}return max(0,e)*wt+L*1e-9};
 const upd=t=>{t.e[0]=err(t.v[0],t.v[1]);t.e[1]=err(t.v[1],t.v[2]);t.e[2]=err(t.v[2],t.v[0]);t.e[3]=min(t.e[0],t.e[1],t.e[2])};
 const mesh=it=>{if(it>0)T=T.filter(t=>!t.d);tc.fill(0);for(const t of T)for(const v of t.v)tc[v]++;let s=0;for(let i=0;i<nv;i++){ts[i]=s;s+=tc[i];tc[i]=0}refs=new Array(s);T.forEach((t,i)=>{for(let j=0;j<3;j++){const v=t.v[j];refs[ts[v]+tc[v]++]=i*4+j}});
  if(it===0){for(let i=0;i<nv;i++){const cn=new Map();for(let j=0;j<tc[i];j++)for(const v of T[refs[ts[i]+j]>>2].v)cn.set(v,(cn.get(v)||0)+1);for(const[v,c]of cn)if(c===1)bd[v]=1}
   for(const t of T){nrm(t);const[x,y,z]=t.n,p=t.v[0]*3,d=-(x*P[p]+y*P[p+1]+z*P[p+2]),K=[x*x,x*y,x*z,x*d,y*y,y*z,y*d,z*z,z*d,d*d];for(const v of t.v)for(let k=0;k<10;k++)Q[v*10+k]+=K[k]}for(const t of T)upd(t)}};
 const flip=(px,py,pz,i0,i1,del)=>{for(let k=0;k<tc[i0];k++){const r=refs[ts[i0]+k],t=T[r>>2];if(t.d)continue;const s=r&3,a=t.v[(s+1)%3],b=t.v[(s+2)%3];if(a===i1||b===i1){del[k]=1;continue}
   let x1=P[a*3]-px,y1=P[a*3+1]-py,z1=P[a*3+2]-pz,x2=P[b*3]-px,y2=P[b*3+1]-py,z2=P[b*3+2]-pz;let l=hypot(x1,y1,z1)||1;x1/=l;y1/=l;z1/=l;l=hypot(x2,y2,z2)||1;x2/=l;y2/=l;z2/=l;if(abs(x1*x2+y1*y2+z1*z2)>.9985)return true;const x=y1*z2-z1*y2,y=z1*x2-x1*z2,z=x1*y2-y1*x2;l=hypot(x,y,z)||1;del[k]=0;if((x*t.n[0]+y*t.n[1]+z*t.n[2])/l<.25)return true}return false};
 let live=T.length,extra=[];mesh(0);
 for(let it=0;it<160&&live>target;it++){if(it&&it%4===0)mesh(it);for(const t of T)t.y=false;const th=1e-13*pow(it+3,agg);
  for(let i=0;i<T.length;i++){const t=T[i];if(t.e[3]>th||t.d||t.y)continue;for(let j=0;j<3;j++)if(t.e[j]<th){const a=t.v[j],b=t.v[(j+1)%3];if(bd[a]!==bd[b])continue;err(a,b);const x=R[0],y=R[1],z=R[2],d0=new Uint8Array(tc[a]),d1=new Uint8Array(tc[b]);
    if(flip(x,y,z,a,b,d0)||flip(x,y,z,b,a,d1))continue;P[a*3]=x;P[a*3+1]=y;P[a*3+2]=z;for(let k=0;k<10;k++)Q[a*10+k]+=Q[b*10+k];W[a]=max(W[a],W[b]);lk[a]|=lk[b];const s0=refs.length;
    const run=(v,del)=>{for(let k=0;k<tc[v];k++){const r=refs[ts[v]+k],q=T[r>>2];if(q.d)continue;if(del[k]){q.d=true;live--;continue}q.v[r&3]=a;q.y=true;nrm(q);upd(q);refs.push(r)}};run(a,d0);run(b,d1);ts[a]=s0;tc[a]=refs.length-s0;break}if(live<=target)break}}
 const map=new Int32Array(nv).fill(-1),pos=[],idx=[];for(const t of T){if(t.d)continue;for(const v of t.v){if(map[v]<0){map[v]=pos.length/3;pos.push(P[v*3],P[v*3+1],P[v*3+2])}idx.push(map[v])}}return{pos:Float64Array.from(pos),idx:Int32Array.from(idx)}}

// Sparse-ish grid field for hair: clumps are splatted one by one; each cell remembers strand direction and root-to-tip position of its nearest clump.
export class Field{
 constructor(mn,mx,h){this.mn=mn;this.h=h;this.n=[0,1,2].map(i=>Math.ceil((mx[i]-mn[i])/h)+2);const N=this.n[0]*this.n[1]*this.n[2];this.F=new Float32Array(N).fill(1);this.near=new Float32Array(N).fill(1);this.D=new Float32Array(N*3);this.T=new Float32Array(N);this.S=new Float32Array(N);this.C=new Float32Array(N*3)}
 // pts: [x,y,z,r]
 clump(pts,{k=.004,seed=0}={}){const{h,mn,n,F,D,T,S,C,near}=this;let L=0;const len=[0];for(let i=1;i<pts.length;i++){L+=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);len.push(L)}
  if(!this.sb){this.sb=new Float32Array(F.length).fill(9);this.si=new Uint8Array(F.length);this.st=new Float32Array(F.length)}const{sb,si,st}=this,hit=[];
  for(let i=1;i<pts.length;i++){const A=pts[i-1],B=pts[i],R=max(A[3],B[3])+k+h*2.6,lo=[0,1,2].map(a=>max(0,floor((min(A[a],B[a])-R-mn[a])/h))),hi=[0,1,2].map(a=>min(n[a]-1,Math.ceil((max(A[a],B[a])+R-mn[a])/h))),dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],dd=dx*dx+dy*dy+dz*dz+1e-12;
   for(let c=lo[2];c<=hi[2];c++)for(let b=lo[1];b<=hi[1];b++)for(let a=lo[0];a<=hi[0];a++){const x=mn[0]+a*h-A[0],y=mn[1]+b*h-A[1],z=mn[2]+c*h-A[2],q=cl((x*dx+y*dy+z*dz)/dd),d=hypot(x-dx*q,y-dy*q,z-dz*q)-mix(A[3],B[3],q),o=a+n[0]*(b+n[1]*c);if(d<sb[o]){if(sb[o]===9)hit.push(o);sb[o]=d;si[o]=i;st[o]=q}}}
  for(const o of hit){const best=sb[o],bi=si[o],bt=st[o];sb[o]=9;if(best<near[o]){near[o]=best;const A=pts[bi-1],B=pts[bi],A0=pts[bi-2]||A,B1=pts[bi+1]||B;let ux=mix(B[0]-A0[0],B1[0]-A[0],bt),uy=mix(B[1]-A0[1],B1[1]-A[1],bt),uz=mix(B[2]-A0[2],B1[2]-A[2],bt);const l=hypot(ux,uy,uz)||1;D[o*3]=ux/l;D[o*3+1]=uy/l;D[o*3+2]=uz/l;T[o]=mix(len[bi-1],len[bi],bt)/L;S[o]=seed;for(let a=0;a<3;a++)C[o*3+a]=mix(A[a],B[a],bt)}
   F[o]=smin(F[o],best,k)}}
 // union with a plain function (scalp cap); dir(x,y,z) gives its strand direction
 solid(f,dir,{k=.006}={}){const{h,mn,n,F,D,T,near}=this;for(let c=0;c<n[2];c++)for(let b=0;b<n[1];b++)for(let a=0;a<n[0];a++){const x=mn[0]+a*h,y=mn[1]+b*h,z=mn[2]+c*h,d=f(x,y,z);if(d>.05){continue}const o=a+n[0]*(b+n[1]*c);if(d<near[o]){near[o]=d;const u=dir(x,y,z);D[o*3]=u[0];D[o*3+1]=u[1];D[o*3+2]=u[2];T[o]=.3;this.S[o]=.5}F[o]=smin(F[o],d,k)}}
 cut(f,k=.004){const{h,mn,n,F}=this;for(let c=0;c<n[2];c++)for(let b=0;b<n[1];b++)for(let a=0;a<n[0];a++){const o=a+n[0]*(b+n[1]*c);F[o]=smax(F[o],f(mn[0]+a*h,mn[1]+b*h,mn[2]+c*h),k)}}
 at(A,x,y,z,s=1,o=0){const{h,mn,n}=this,u=cl((x-mn[0])/h,0,n[0]-1.001),v=cl((y-mn[1])/h,0,n[1]-1.001),w=cl((z-mn[2])/h,0,n[2]-1.001),i=u|0,j=v|0,k=w|0,a=u-i,b=v-j,c=w-k,g=(i,j,k)=>A[(i+n[0]*(j+n[1]*k))*s+o];return mix(mix(mix(g(i,j,k),g(i+1,j,k),a),mix(g(i,j+1,k),g(i+1,j+1,k),a),b),mix(mix(g(i,j,k+1),g(i+1,j,k+1),a),mix(g(i,j+1,k+1),g(i+1,j+1,k+1),a),b),c)}
 f(){return(x,y,z)=>this.at(this.F,x,y,z)}
 mesh(){const{n,mn,h}=this;const A=q=>Array.from({length:n[q]},(_,i)=>mn[q]+i*h);return nets(this.F,A(0),A(1),A(2))}
}
export function normals(f,m,e){const G=gradOf(f,e),n=new Float64Array(m.pos.length);for(let i=0;i<n.length;i+=3){const g=G(m.pos[i],m.pos[i+1],m.pos[i+2]),l=hypot(...g)||1;n[i]=g[0]/l;n[i+1]=g[1]/l;n[i+2]=g[2]/l}return n}
