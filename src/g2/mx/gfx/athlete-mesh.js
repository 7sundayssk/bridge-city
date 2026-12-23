// Sculpting tools for the athlete: signed-distance surfaces -> smooth skinned meshes, plus a builder that packs everything into one geometry.
import * as THREE from 'three/webgpu';
export const cl=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
export const ell=(x,y,z,a,b,c)=>{const k0=Math.hypot(x/a,y/b,z/c),k1=Math.hypot(x/(a*a),y/(b*b),z/(c*c));return k1<1e-6?-Math.min(a,b,c):k0*(k0-1)/k1};
export const cap=(x,y,z,ax,ay,az,bx,by,bz,r0,r1=r0)=>{const dx=bx-ax,dy=by-ay,dz=bz-az,h=cl(((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/(dx*dx+dy*dy+dz*dz),0,1);return Math.hypot(x-ax-dx*h,y-ay-dy*h,z-az-dz*h)-mix(r0,r1,h)};
export const rbox=(x,y,z,a,b,c,r)=>{const qx=Math.abs(x)-a+r,qy=Math.abs(y)-b+r,qz=Math.abs(z)-c+r;return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-r};
// table lookup with smooth interpolation; keys [t, a, b, c...], writes into out
export function tab(T,t,out){let i=0;const n=T.length;if(t<=T[0][0]){for(let k=1;k<T[0].length;k++)out[k-1]=T[0][k];return out}if(t>=T[n-1][0]){for(let k=1;k<T[0].length;k++)out[k-1]=T[n-1][k];return out}
 while(t>T[i+1][0])i++;const A=T[i],B=T[i+1],f=(t-A[0])/(B[0]-A[0]),Z=T[i-1]||A,C=T[i+2]||B,h=B[0]-A[0],f2=f*f,f3=f2*f;
 for(let k=1;k<A.length;k++){const m0=i>0?(B[k]-Z[k])/(B[0]-Z[0])*h:B[k]-A[k],m1=i<n-2?(C[k]-A[k])/(C[0]-A[0])*h:B[k]-A[k];out[k-1]=(2*f3-3*f2+1)*A[k]+(f3-2*f2+f)*m0+(-2*f3+3*f2)*B[k]+(f3-f2)*m1}return out}

// naive surface nets with block culling, projected back on the true surface
export function polygonize(f,mn,mx,h){
 const nx=Math.ceil((mx[0]-mn[0])/h)+2,ny=Math.ceil((mx[1]-mn[1])/h)+2,nz=Math.ceil((mx[2]-mn[2])/h)+2,F=new Float32Array(nx*ny*nz),X=i=>mn[0]+i*h,Y=i=>mn[1]+i*h,Z=i=>mn[2]+i*h,B=4;
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const c=f(X(i+1.5),Y(j+1.5),Z(k+1.5)),skip=Math.abs(c)>h*7.5;
  for(let c3=k;c3<Math.min(k+B,nz);c3++)for(let b=j;b<Math.min(j+B,ny);b++)for(let a=i;a<Math.min(i+B,nx);a++)F[a+nx*(b+ny*c3)]=skip?c:f(X(a),Y(b),Z(c3))}
 const V=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[],sx=1,sy=nx,sz=nx*ny,E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[4,5],[4,6],[3,7],[5,7],[6,7]],v=new Float64Array(8);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o=i+nx*(j+ny*k);let m=0;for(let c=0;c<8;c++){v[c]=F[o+(c&1)*sx+(c>>1&1)*sy+(c>>2)*sz];if(v[c]<0)m|=1<<c}if(m===0||m===255)continue;
  let x=0,y=0,z=0,n=0;for(const[a,b]of E){if((v[a]<0)===(v[b]<0))continue;const t=v[a]/(v[a]-v[b]);x+=mix(a&1,b&1,t);y+=mix(a>>1&1,b>>1&1,t);z+=mix(a>>2,b>>2,t);n++}V[o]=pos.length/3;pos.push(X(i)+x/n*h,Y(j)+y/n*h,Z(k)+z/n*h)}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;const D=(p,q)=>(pos[p*3]-pos[q*3])**2+(pos[p*3+1]-pos[q*3+1])**2+(pos[p*3+2]-pos[q*3+2])**2;if(fl){const t=b;b=d;d=t}if(D(a,c)<D(b,d))idx.push(a,b,c,a,c,d);else idx.push(a,b,d,b,c,d)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=i+nx*(j+ny*k),s=F[o]<0;
  if(s!==F[o+sx]<0)quad(V[o-sy-sz],V[o-sz],V[o],V[o-sy],!s);if(s!==F[o+sy]<0)quad(V[o-sx-sz],V[o-sx],V[o],V[o-sz],!s);if(s!==F[o+sz]<0)quad(V[o-sx-sy],V[o-sy],V[o],V[o-sx],!s)}
 const n=pos.length/3,nor=new Float32Array(n*3),e=h*.4,g=[0,0,0],grad=(x,y,z)=>{const a=f(x+e,y-e,z-e),b=f(x-e,y-e,z+e),c=f(x-e,y+e,z-e),d=f(x+e,y+e,z+e);g[0]=(a-b-c+d)/(4*e);g[1]=(-a-b+c+d)/(4*e);g[2]=(-a+b-c+d)/(4*e);return g};
 for(let i=0;i<n;i++){let x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];for(let q=0;q<2;q++){const d=f(x,y,z);grad(x,y,z);const l=g[0]**2+g[1]**2+g[2]**2+1e-6,s=cl(d/l,-h*.5,h*.5);x-=g[0]*s;y-=g[1]*s;z-=g[2]*s}
  grad(x,y,z);const l=Math.hypot(...g)||1;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;nor[i*3]=g[0]/l;nor[i*3+1]=g[1]/l;nor[i*3+2]=g[2]/l}
 return{pos,nor,idx}}

const NOR=[0,0,1,1];
export class Builder{
 constructor(){this.p=[];this.n=[];this.uv=[];this.s=[];this.a=[];this.d=[];this.r=[];this.si=[];this.sw=[];this.i=[]}
 // m: {pos,nor,idx}; A(x,y,z,nx,ny,nz,o): fills o.slots[4], o.panel[4], o.uv[2] (o.ang seam angle), o.w = [[bone,weight]..]; decals: [{rect,o,u,v,n,min}]
 sculpt(m,A,decals=[]){const nv=m.pos.length/3,at=new Array(nv);for(let i=0;i<nv;i++){const o={slots:[0,0,0,0],panel:[-1,-1,.5,1],uv:[0,0],ang:null,per:0,w:[]};A(m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2],m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2],o);at[i]=o}
  const map=new Map(),loc=(D,i)=>{const x=m.pos[i*3]-D.o[0],y=m.pos[i*3+1]-D.o[1],z=m.pos[i*3+2]-D.o[2];return[(x*D.u[0]+y*D.u[1]+z*D.u[2])/D.su+.5,(x*D.v[0]+y*D.v[1]+z*D.v[2])/D.sv+.5]};
  const put=(i,z,wrap)=>{const k=i*64+z*2+(wrap?1:0);let q=map.get(k);if(q!==undefined)return q;q=this.p.length/3;map.set(k,q);const o=at[i];this.p.push(m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]);this.n.push(m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2]);
   this.uv.push(o.uv[0]+(wrap?o.per:0),o.uv[1]);this.s.push(...o.slots);this.a.push(...o.panel);if(z){const D=decals[z-1];this.d.push(...loc(D,i));this.r.push(...D.rect)}else{this.d.push(-1,-1);this.r.push(...NOR)}this.weights(o.w);return q};
  for(let t=0;t<m.idx.length;t+=3){const a=m.idx[t],b=m.idx[t+1],c=m.idx[t+2];if(at[a].hide&&at[b].hide&&at[c].hide)continue;const A0=at[a].ang,B0=at[b].ang,C0=at[c].ang,wr=A0!==null&&Math.max(A0,B0,C0)-Math.min(A0,B0,C0)>3.2;let z=0;
   for(let q=0;q<decals.length&&!z;q++){const D=decals[q],nn=(m.nor[a*3]+m.nor[b*3]+m.nor[c*3])*D.n[0]+(m.nor[a*3+1]+m.nor[b*3+1]+m.nor[c*3+1])*D.n[1]+(m.nor[a*3+2]+m.nor[b*3+2]+m.nor[c*3+2])*D.n[2];if(nn<(D.min??.9))continue;const r=[loc(D,a),loc(D,b),loc(D,c)];
    if(Math.max(r[0][0],r[1][0],r[2][0])<0||Math.min(r[0][0],r[1][0],r[2][0])>1||Math.max(r[0][1],r[1][1],r[2][1])<0||Math.min(r[0][1],r[1][1],r[2][1])>1)continue;
    if(D.r&&Math.hypot((m.pos[a*3]-D.o[0])*D.n[0]+(m.pos[a*3+1]-D.o[1])*D.n[1]+(m.pos[a*3+2]-D.o[2])*D.n[2])>D.r)continue;z=q+1}
   this.i.push(put(a,z,wr&&A0<0),put(b,z,wr&&B0<0),put(c,z,wr&&C0<0))}}
 weights(w){w=w.filter(e=>e[1]>.004).sort((a,b)=>b[1]-a[1]).slice(0,4);let t=0;for(const e of w)t+=e[1];for(let k=0;k<4;k++){this.si.push(w[k]?w[k][0]:0);this.sw.push(w[k]?w[k][1]/t:0)}}
 // rigid three.js geometry: o {slot, bone, m:Matrix4, rect, dec:(x,y,z,nx,ny,nz)=>[u,v]|null, fold, ao, uvs}
 geo(g,{slot=8,bone=0,m=null,rect=NOR,dec=null,fold=0,ao=1,uvs=1,kind=0,w=null}={}){if(m)g.applyMatrix4(m);const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,b=this.p.length/3,flip=m&&m.determinant()<0;
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);this.p.push(x,y,z);this.n.push(N.getX(i),N.getY(i),N.getZ(i));this.uv.push(U?U.getX(i)*uvs:0,U?U.getY(i)*uvs:0);this.s.push(slot,slot,slot,kind);this.a.push(-1,-1,fold,ao);const D=dec&&dec(x,y,z,N.getX(i),N.getY(i),N.getZ(i),i);this.d.push(D?D[0]:-1,D?D[1]:-1);this.r.push(...rect);this.weights(w?w(x,y,z):[[bone,1]])}
  const ix=g.index?g.index.array:null,n=ix?ix.length:P.count;for(let i=0;i<n;i+=3){const a=ix?ix[i]:i,c=ix?ix[i+1]:i+1,e=ix?ix[i+2]:i+2;flip?this.i.push(b+a,b+e,b+c):this.i.push(b+a,b+c,b+e)}g.dispose();return this}
 build(){const g=new THREE.BufferGeometry(),n=this.p.length/3;g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(this.sw,4));
  const D=new Float32Array(n*14);for(let i=0;i<n;i++){for(let k=0;k<4;k++){D[i*14+k]=this.s[i*4+k];D[i*14+4+k]=this.a[i*4+k];D[i*14+10+k]=this.r[i*4+k]}D[i*14+8]=this.d[i*2];D[i*14+9]=this.d[i*2+1]}
  const I=new THREE.InterleavedBuffer(D,14);g.setAttribute('aSlots',new THREE.InterleavedBufferAttribute(I,4,0));g.setAttribute('aPanel',new THREE.InterleavedBufferAttribute(I,4,4));g.setAttribute('aDecal',new THREE.InterleavedBufferAttribute(I,2,8));g.setAttribute('aRect',new THREE.InterleavedBufferAttribute(I,4,10));
  g.setIndex(n>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));return g}
}
