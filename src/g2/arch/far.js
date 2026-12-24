// The whole city beyond the detailed ring: every footprint as plain walls + roof with shader windows, in big tiles (few draw calls).
// A small mask texture (one texel per 112 m cell) switches a cell off in the vertex shader the moment its detailed version is on screen, so nothing overlaps and nothing pops out of existence.
import * as THREE from 'three/webgpu';
import {attribute,textureLoad,texture,float,vec2,vec3,mix,step,smoothstep,fract,floor,sin,dot,fwidth,abs,max,min,clamp,positionLocal,positionWorld,normalWorldGeometry,ivec2,varying,cameraPosition,length} from 'three/tsl';
import {U,hex} from '../env.js';import {areaOf,obbOf} from './walls.js';
export const CELL=112,TILES=8;
export class Far{
  constructor(world,styleOf){const B=world.bounds;this.x0=Math.floor(B.minX/CELL);this.z0=Math.floor(B.minZ/CELL);this.nx=Math.ceil(B.maxX/CELL)-this.x0+1;this.nz=Math.ceil(B.maxZ/CELL)-this.z0+1;this.styleOf=styleOf;this.group=new THREE.Group();this.group.name='far city';this.tiles=new Map();
    const d=this.data=new Uint8Array(this.nx*this.nz*4).fill(255),t=this.mask=new THREE.DataTexture(d,this.nx,this.nz,THREE.RGBAFormat);t.needsUpdate=true;this.mat=this.material(t)}
  cell(i,j){return[i-this.x0,j-this.z0]}
  show(i,j,on){const k=((j-this.z0)*this.nx+i-this.x0)*4,v=on?255:0;if(k<0||k>=this.data.length||this.data[k]===v)return;this.data[k]=v;this.mask.needsUpdate=true}
  tileOf(i,j){const k=Math.floor((i-this.x0)/TILES)+','+Math.floor((j-this.z0)/TILES);let t=this.tiles.get(k);if(!t){const a=Math.floor((i-this.x0)/TILES),b=Math.floor((j-this.z0)/TILES);this.tiles.set(k,t={cells:[],mesh:null,x:(a*TILES+this.x0)*CELL,z:(b*TILES+this.z0)*CELL})}return t}
  build(t){if(this.job?.t===t)this.job=null;const s=this.steps(t);let r;do r=s.next();while(!r.done);return r.value}
  // the same work a few milliseconds at a time
  slice(t,ms){const T=performance.now();if(this.job?.t!==t)this.job={t,s:this.steps(t)};while(performance.now()-T<ms)if(this.job.s.next().done){this.job=null;return}}
  *steps(t){let nv=0,ni=0,n=0,all=0;for(const c of t.cells)for(const b of c.list){all++;const r=b.ring.length;nv+=r*4+r+16;ni+=r*6+r*3+24}
    const P=new Float32Array(nv*3),N=new Int8Array(nv*4),C=new Uint8Array(nv*4),A=new Uint8Array(nv*4),K=new Uint8Array(nv*4),T=new Float32Array(nv*2),I=new Uint32Array(ni);let v=0,q=0;let cr,cg,cb,a0,a1,a2,a3,k0,k1,k2,k3;
    const col=c=>{cr=Math.sqrt(Math.max(0,c[0]))*255;cg=Math.sqrt(Math.max(0,c[1]))*255;cb=Math.sqrt(Math.max(0,c[2]))*255};
    const V=(x,y,z,nx,ny,nz,s,h)=>{P[v*3]=x;P[v*3+1]=y;P[v*3+2]=z;N[v*4]=nx*127;N[v*4+1]=ny*127;N[v*4+2]=nz*127;C[v*4]=cr;C[v*4+1]=cg;C[v*4+2]=cb;C[v*4+3]=255;A[v*4]=a0;A[v*4+1]=a1;A[v*4+2]=a2;A[v*4+3]=a3;K[v*4]=k0;K[v*4+1]=k1;K[v*4+2]=k2;K[v*4+3]=k3;T[v*2]=s;T[v*2+1]=h;return v++};
    const quad=(a,b,c,d,n,W,H,h0=0)=>{const i=V(...a,...n,0,h0);V(...b,...n,W,h0);V(...c,...n,W,h0+H);V(...d,...n,0,h0+H);I[q++]=i;I[q++]=i+1;I[q++]=i+2;I[q++]=i;I[q++]=i+2;I[q++]=i+3};
    const tri=(a,b,c,n,h)=>{const i=V(...a,...n,0,h);V(...b,...n,1,h);V(...c,...n,.5,h+1);I[q++]=i;I[q++]=i+1;I[q++]=i+2};
    t.big=0;for(const main of[true,false]){if(!main)t.big=q;for(const c of t.cells){[k0,k1]=this.cell(c.i,c.j);for(const b of c.list){if((b.h>7.5||(b.box[1]-b.box[0])*(b.box[3]-b.box[2])>900)!==main)continue;if(!(++n&15))yield;const S=this.styleOf(b);let r=b.ring;if(areaOf(r)<0)r=[...r].reverse();const y0=b.y0,top=y0+(S.h||b.h),bot=b.lo-1.2,sd=S.seed*255;const pitched=S.roof>0;
        a3=sd;a1=Math.min(255,S.fh/8*255);a2=Math.min(255,S.every/10*255);k2=S.ww*255;k3=S.wh*255;col(S.wall);const kind=S.kind|(S.shop?8:0);
        for(let i=0;i<r.length;i++){const a=r[i],e=r[(i+1)%r.length],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz);if(l<.3)continue;a0=l<2.4?0:kind;const ns=S.every>0?Math.max(1,Math.round(l/S.every)):1;const W=ns*S.every;quad([e[0],bot,e[1]],[a[0],bot,a[1]],[a[0],top,a[1]],[e[0],top,e[1]],[dz/l,0,-dx/l],W,top-bot,bot-y0)}
        a0=16;const o=pitched&&(b.obb||(b.obb=obbOf(r)));if(o){const ov=.45,W=o.w/2+ov,D=o.d/2+ov,rise=Math.min(o.d/2*S.pitch,8.5),drop=ov*S.pitch,e=top-drop,R=top+rise,hip=S.roof===2?Math.min(W-.2,D):0;const X=(m,n,y)=>[o.cx+o.ax*m-o.az*n,y,o.cz+o.az*m+o.ax*n],sl=Math.hypot(1,S.pitch),nn=k=>[-o.az*k*S.pitch/sl,1/sl,o.ax*k*S.pitch/sl];col(S.roofCol);
          quad(X(W,-D,e),X(-W,-D,e),X(-W+hip,0,R),X(W-hip,0,R),nn(-1),1,1);quad(X(-W,D,e),X(W,D,e),X(W-hip,0,R),X(-W+hip,0,R),nn(1),1,1);
          for(const g of[-1,1]){const nx=[o.ax*g,0,o.az*g];if(hip){tri(g>0?X(W,D,e):X(-W,-D,e),g>0?X(W,-D,e):X(-W,D,e),X((W-hip)*g,0,R),[o.ax*g*.6,.8,o.az*g*.6],0)}else{col(S.wall);a0=0;const w=o.w/2*g;tri(g>0?X(w,o.d/2,top):X(w,-o.d/2,top),g>0?X(w,-o.d/2,top):X(w,o.d/2,top),X(w,0,R-.1),nx,3);a0=16;col(S.roofCol)}}}
        else{col(S.roofCol);const y=top-Math.min(.5,b.h*.1),i0=v;for(const p of r)V(p[0],y,p[1],0,1,0,p[0],p[1]);let f=[];try{f=THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(p[0],p[1])),[])}catch{}for(const g of f){const[A0,B0,C0]=g,z=(r[B0][0]-r[A0][0])*(r[C0][1]-r[A0][1])-(r[B0][1]-r[A0][1])*(r[C0][0]-r[A0][0]);I[q++]=i0+A0;I[q++]=i0+(z>0?C0:B0);I[q++]=i0+(z>0?B0:C0)}}}}}
    const g=new THREE.BufferGeometry(),at=(k,a,s,nrm)=>g.setAttribute(k,new THREE.BufferAttribute(a.slice(0,v*s),s,nrm));at('position',P,3);at('normal',N,4,true);at('tint',C,4,true);at('fa',A,4,true);at('fk',K,4,true);at('fuv',T,2);g.setIndex(new THREE.BufferAttribute(I.slice(0,q),1));yield;g.computeBoundingSphere();
    const m=t.mesh=new THREE.Mesh(g,this.mat);m.matrixAutoUpdate=false;m.receiveShadow=false;m.castShadow=false;m.name='far';t.n=all;this.group.add(m);return m}
  drop(t){if(this.job?.t===t)this.job=null;if(t.mesh){this.group.remove(t.mesh);t.mesh.geometry.dispose();t.mesh=null}}
  material(mask){const m=new THREE.MeshStandardNodeMaterial();const tn=attribute('tint','vec4'),fa=attribute('fa','vec4'),fk=attribute('fk','vec4'),fuv=attribute('fuv','vec2');
    const on=textureLoad(mask,ivec2(fk.xy.mul(255).add(.5))).r;m.positionNode=mix(vec3(0,-4000,0),positionLocal,step(.5,on));
    const code=fa.x.mul(255).add(.5).floor().toVar(),roof=step(15.5,code).toVar(),shop=step(7.5,code).mul(roof.oneMinus()).toVar(),kind=code.sub(shop.mul(8)).toVar(),is=k=>step(abs(kind.sub(k)),.5);
    const fh=fa.y.mul(8).max(.5),ev=fa.z.mul(10).max(.3),sd=fa.w,ww=fk.z.toVar(),wh=fk.w.toVar();const p=vec2(fuv.x.div(ev),fuv.y.div(fh)).toVar(),fw=fwidth(p).max(1e-4).toVar();
    // box windows filtered analytically: past one pixel per window they turn into their own average instead of flickering
    const bar=(x,w,f)=>{const d=abs(fract(x).sub(.5)),k=f.max(.004);const s=clamp(w.mul(.5).sub(d).div(k).add(.5),0,1);return mix(s,w,smoothstep(.45,1.1,f))};
    const rib=is(2).add(is(3)).min(1),hx=mix(bar(p.x,ww,fw.x),mix(float(1),bar(p.x,float(.94),fw.x),is(3)),rib),hy=bar(p.y.add(.02),wh,fw.y),up=step(0,fuv.y);
    const gf=smoothstep(3.6,3.3,fuv.y).mul(smoothstep(.3,.5,fuv.y)).mul(shop).toVar(),base=smoothstep(3.9,3.6,fuv.y).mul(shop);
    const w=mix(hx.mul(hy).mul(step(.5,kind)).mul(step(kind,3.5)).mul(base.oneMinus()),bar(fuv.x.div(5),float(.8),fw.x.mul(ev).div(5)),gf).mul(up).mul(roof.oneMinus()).toVar();
    const id=floor(p).toVar(),h=fract(sin(dot(id,vec2(12.9898,78.233)).add(sd.mul(91.7))).mul(43758.5453)).toVar(),far=smoothstep(.5,1.4,max(fw.x,fw.y));
    const c0=tn.rgb.mul(tn.rgb).toVar();const grime=smoothstep(0,5,fuv.y).mul(.22).add(.78);const wall=c0.mul(mix(grime,float(1),roof)).toVar();
    const glass=mix(vec3(.035,.045,.052),c0.mul(.35),is(3)).mul(mix(h.mul(.9).add(.55),float(1),far));
    let col=mix(wall,glass,w);const sn=smoothstep(.45,.8,normalWorldGeometry.y).mul(U.snow);col=mix(col,vec3(.78,.82,.88),sn);m.colorNode=col;m.roughnessNode=mix(mix(float(.88),float(.35),U.wet.mul(roof)),float(.12),w);m.metalnessNode=w.mul(mix(float(.35),float(.6),is(3)));
    const litc=mix(vec3(1,.62,.30),vec3(1,.86,.66),fract(h.mul(7.3))),lit=mix(step(.7,h),float(.27),far);m.emissiveNode=litc.mul(w).mul(mix(lit,float(1),gf)).mul(U.night).mul(1.05);return m}
  dispose(){for(const t of this.tiles.values())this.drop(t);this.mat.dispose();this.mask.dispose()}
}
