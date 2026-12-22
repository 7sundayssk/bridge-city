import {inRing,ringBox,hash} from '../core/data.js';
// Which way a building faces, and the front garage + driveway the newer Saskatoon neighbourhoods have.
export function frontEdge(w,b){ // wall index that faces the nearest named street (or alley for garages)
  const r=b.ring;let bi=0,bd=1e9;const cx=(b.box[0]+b.box[1])/2,cz=(b.box[2]+b.box[3])/2;const segs=w.rgrid.box(cx-38,cx+38,cz-38,cz+38).map(i=>w.rseg[i]).filter(s=>b.k===1?s.kind==='lane'||s.kind==='road':s.kind==='road'&&s.ref.cls);
  for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<2)continue;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,nx=(c[1]-a[1])/l,nz=-(c[0]-a[0])/l;let m=1e9;for(const s of segs){const q=w.segDist(s,mx+nx*4,mz+nz*4)-s.half;if(q<m)m=q}m-=Math.min(l,12)*.25;if(m<bd){bd=m;bi=i}}
  b.fd=bd;return bi}
export function frontGarage(w,b){
  const r=b.ring,i=b.front,n=r.length,a=r[i],c=r[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<6||b.er===4)return;
  const tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx,h=hash(b.i*53+7);const at=(u,v)=>[a[0]+tx*u+nx*v,a[1]+tz*u+nz*v];
  const cx=(b.box[0]+b.box[1])/2,cz=(b.box[2]+b.box[3])/2;let back=false;for(const k of w.bgrid.box(cx-24,cx+24,cz-24,cz+24)){const q=w.d.bld[k];if(q.k!==1)continue;const X=(q.box[0]+q.box[1])/2-cx,Z=(q.box[2]+q.box[3])/2-cz;if(X*nx+Z*nz<-6&&Math.abs(X*tx+Z*tz)<9){back=true;break}}
  if(back||h>(b.er===1?.62:.95))return; // lane garage behind the house
  const run=(u,v0)=>{for(let v=v0;v<v0+20;v+=.7){const[x,z]=at(u,v);for(const k of w.rgrid.at(x,z)){const s=w.rseg[k];if(s.kind==='road'&&s.ref.cls&&w.segDist(s,x,z)<s.half+.25)return v}for(const k of w.bgrid.at(x,z)){const q=w.d.bld[k];if(q!==b&&inRing(x,z,q.ring))return 0}}return 0};
  if(b.er===1){const sd=h<.31?1:-1,u=sd>0?L+1.75:-1.75,v=run(u,-5.5);if(!v)return;const p=at(u,-5.5),q=at(u,v);if(w.bgrid.at(...p).some(k=>inRing(p[0],p[1],w.d.bld[k].ring)))return;b.drv=[...p,...q,3];return}
  const sd=h<.47?1:-1,gw=Math.min(b.er===3?5.9:5.4,Math.max(3.1,L*.52)),dp=b.er===3?1.7:1.3,u=sd>0?L-gw/2:gw/2,v=run(u,dp);if(!v||v<4)return;
  const g0=sd>0?L-gw:gw,P=[...r];
  if(sd>0)P.splice(i+1,0,at(g0,0),at(g0,dp),at(L,dp));else P.splice(i+1,0,at(0,dp),at(g0,dp),at(g0,0));
  b.ring=P;b.box=ringBox(P);b.front=sd>0?i:i+3;b.gf=sd>0?i+2:i+1; // gf = garage wall
  const m=L-gw,dc=sd>0?m/2:gw+m/2,p=at(u,dp-.1),q=at(u,v),e=at(dc,1.5),f=at(u,dp+2.4);b.drv=[...p,...q,gw-.5,...e,...f];
}
