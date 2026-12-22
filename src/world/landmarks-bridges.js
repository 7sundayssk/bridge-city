import { Batch } from './landmarks-geometry.js';

const stone=0xb2a995, trim=0xd1c6ae, dark=0x504640, steel=0x494747;
export function bridge(kind,line,width,{waterY=0}={},materials){
  const b=new Batch(), pts=[];
  let length=0;
  for(const p of line){
    const q=pts.at(-1);
    if(q){
      const l=Math.hypot(p.x-q.x,p.z-q.z);
      if(l<1e-5)continue;
      length+=l;
    }
    pts.push({...p,s:length});
  }
  if(pts.length<2)return b.group(materials);
  const broad=kind==='broadway',arch=broad||kind==='univ',rail=kind==='rail',traffic=kind==='traffic';
  const count=Math.max(1,Math.round(length/({univ:44,broadway:58,traffic:57,girder:38,rail:47}[kind]))),
    span=length/count, half=width/2;
  // Stationing uses plan distance, retaining every change in grade.
  function frame(s){
    let i=1;
    while(i<pts.length-1&&pts[i].s<s)i++;
    const p=pts[i-1],q=pts[i],l=q.s-p.s,t=(s-p.s)/l,dx=(q.x-p.x)/l,dz=(q.z-p.z)/l;
    return {x:p.x+dx*l*t,y:p.y+t*(q.y-p.y),z:p.z+dz*l*t,dx,dz,a:Math.atan2(dz,dx)};
  }
  function at(s,h=0,o=0){
    const f=frame(s);
    return [f.x-f.dz*o,f.y+h,f.z+f.dx*o];
  }
  function beam(c,p,q,w){b.rod(c,p,q,w*.7071,w*.7071,4,false,Math.PI/4);}
  function block(c,s,o,h,l,w,d){
    const [x,y,z]=at(s,h,o);
    b.box(c,x,y,z,l,w,d,frame(s).a);
  }
  function strip(c,s,t,o,y,v,w,h){
    const corner=(u,k)=>[at(u,k,o-w/2),at(u,k+h,o-w/2),at(u,k+h,o+w/2),at(u,k,o+w/2)];
    const p=corner(s,y),q=corner(t,v);
    for(let i=0;i<4;i++)b.face(c,p[i],p[(i+1)%4],q[(i+1)%4],q[i]);
    b.face(c,...q);b.face(c,...p.reverse());
  }
  const deck=rail?1.1:.83;
  const springDepth=y=>Math.max(1.3,Math.min(broad?13.8:10.5,(y-waterY)*(broad?.855:.79)));
  const railDepth=s=>Math.min(4.42,Math.max(1.6,frame(s).y-waterY-2.4));
  for(let i=0;i<=count;i++){
    const s=i*span, f=frame(s),base=waterY-3,
      head=f.y-(arch?springDepth(f.y):rail?railDepth(s)+1.1:traffic?1.42:2);
    const w=rail?width*.84:traffic?width*.78:width+.32,
      foot=Math.min(head-.2,waterY+(rail?2.28:1.3)),thick=arch?3.4:traffic?3.16:2.55;
    const section=(y,h,l,d,c)=>{if(h>0)b.box(c,f.x,y+h/2,f.z,l,h,d,f.a);};
    section(base,foot-base,thick+1.1,w+.65,0x928c7e);
    if(traffic){
      section(head-1.15,.27,thick+.55,w+.07,0x8d877e);
      section(head-.42,.34,thick+1.54,width+.12,stone);
    }
    if(rail && head>foot){
      const corners=(h,l,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
        [f.x+u*l*f.dx-v*d*f.dz,h,f.z+u*l*f.dz+v*d*f.dx]);
      const bottom=corners(foot,thick*.74,w*.68),top=corners(head,thick*.48,w*.45);
      const apron=corners(base,thick*1.02,w*.97);
      for(let j=0;j<4;j++)b.face(j%2?0x9f8e77:0x928675,apron[j],bottom[j],bottom[(j+1)%4],apron[(j+1)%4]);
      section(head-1.06,.21,thick+.49,w+.16,0x91877b);
      for(let j=0;j<4;j++)b.face(stone,bottom[j],top[j],top[(j+1)%4],bottom[(j+1)%4]);
    }else section(foot,head-foot,thick,w-.65,stone);
    if(!rail)for(const sign of [-1,1]){
      const [x,,z]=at(s,0,sign*(w-.65)/2);
      b.post(stone,x,z,base,Math.max(base+.1,head),thick*.56,thick*.46,8);
    }
    section(head-.65,.65,thick+.95,w+.55,trim);
    if(arch){
      for(const sign of [-1,1]){
        const o=sign*(half-.65);
        block(stone,s,o,(head-f.y-deck)/2,2.15,f.y-deck-head,1.7);
        block(trim,s,o,-1.23,3.1,.77,2.04);
        block(trim,s,sign*(half+.27),.64,1.16,1.28,.51);
        if(broad){
          const rise=f.y-head-deck;
          for(const u of [-.64,0,.64])block(trim,s+u,sign*(half+.19),-deck-rise*.5,.31,rise,.34);
          block(stone,s,sign*(half+.19),-1.21,2.38,.77,.55);
          block(trim,s,sign*(half+.19),head-f.y+.27,2.72,.54,.71);
        }
      }
    }
  }
  for(let i=0;i<count;i++){
    const s=i*span,t=s+span;
    const steps=Math.max(4,Math.ceil(span/5));
    for(let j=0;j<steps;j++){
      const u=s+j*span/steps,v=s+(j+1)*span/steps;
      // Recessed soffit only. Surface and collision belong to the world.
      strip(rail?dark:stone,u,v,0,-deck,-deck,width+.1,deck-.12);
      for(const side of [-1,1]){
        const o=side*(half+.2);
        strip(rail?steel:trim,u,v,o,-.73,-.73,.38,.74);
        if(!arch&&!rail)strip(traffic?steel:stone,u,v,side*half*.68,traffic?-1.45:-2,traffic?-1.45:-2,.92,traffic?.65:1.22);
        for(const h of arch?[.19,1.04]:[.48,1.1])beam(arch?trim:steel,at(u,h,o),at(v,h,o),arch?.2:.092);
        const bars=Math.ceil((v-u)/(broad?.63:arch?1:2.45));
        for(let k=0;k<bars;k++){
          const a=u+(v-u)*k/bars;
          block(arch?stone:steel,a,o,.52,arch?(k===0?.32:.14):.1,1.08,arch?.23:.1);
        }
      }
    }
    if(arch){
      const n=broad?28:24;
      for(const o of [0,-half+.69,half-.69]){
        // Parabolic concrete ribs spring from the cutwaters, with open bays above.
        const rib=u=>{
          const r=springDepth(frame(s+span*u).y);
          const v=2*u-1;
          const profile=broad?v*v:1-Math.sqrt(Math.max(0,1-v*v));
          return -2.05-Math.max(0,r-1.76)*profile;
        };
        for(let j=0;j<n;j++){
          const u=j/n,v=(j+1)/n;
          strip(stone,s+span*u,s+span*v,o,rib(u),rib(v),o===0?1.55:1.24,1.22);
          if(j%2===0 && j>0 && rib(u)<-2.17){
            const h=-rib(u)-1.88;
            if(broad){
              block(stone,s+span*u,o,-deck-h/2,.51,h,.82);
              block(trim,s+span*u,o,-deck-.17,1.01,.34,1.04);
            }
            else{
              block(stone,s+span*u,o,-deck-h/2,.73,h,1.05);
              block(trim,s+span*u,o,-deck-.21,1.36,.42,1.18);
            }
          }
        }
      }
    }
    if(traffic||rail){
      const n=rail?16:10, off=rail?half*.8:half+.43;
      const chord=(j,side)=>{
        const u=j/n,p=s+span*u;
        return at(p,rail?-railDepth(p)-1:Math.min(1,j/1.62,(n-j)/1.62)*(7.41+2.13*Math.sin(Math.PI*u)),side*off);
      };
      const lower=(j,side)=>at(s+span*j/n,rail?-.94:.12,side*off);
      for(let j=0;j<n;j++){
        for(const side of [-1,1]){
          const a=chord(j,side),d=chord(j+1,side),p=lower(j,side),q=lower(j+1,side);
          beam(rail?0x667677:dark,a,d,.43);beam(rail?0x647578:dark,p,q,.35);
          beam(rail?0x748487:steel,p,a,.26);
          if(rail)beam(0x617276,j%2?p:a,j%2?d:q,.19);
          else if(j>0&&j<n-1){
            beam(dark,j<n/2?a:p,j<n/2?q:d,.23);
            if(j>=3&&j<=6)beam(steel,j<n/2?p:a,j<n/2?d:q,.19);
            block(0x554a41,s+span*j/n,side*off,.39,.79,.64,.43);
          }
          if(traffic&&j>=2&&j<n-2)beam(steel,a,chord(j+1,-side),.165);
        }
        if(rail||j>=2&&j<=n-2)beam(dark,chord(j,-1),chord(j,1),.29);
        if(rail)beam(steel,lower(j,-1),lower(j,1),.33);
      }
    }
    if(rail){
      for(let j=0;j<steps;j++){
        const u=s+j*span/steps,v=s+(j+1)*span/steps;
        strip(0x967962,u,v,half+1.22,-.28,-.28,1.84,.27);
        for(const h of [.36,.77,1.19])beam(0x8b7561,at(u,h,half+2.1),at(v,h,half+2.1),.12);
        for(const x of [u,(u+v)/2])block(0x766451,x,half+2.1,.46,.134,1.49,.136);
        block(steel,u,half+.65,-.42,.23,.3,3.2);
      }
    } else {
      for(const side of [-1,1])for(const u of (broad?[0,.5]:[.5])){
        const [x,y,z]=at(s+span*u,0,side*(half+.3));
        b.post(steel,x,z,.1+y,6.12+y,.13,.066,7);
        if(broad){
          b.post(0x686258,x,z,y+.08,y+1.63,.189,.123,8);
          for(const h of [1.54,5.7])b.post(dark,x,z,y+h,y+h+.11,.151,.148);
        }
        b.post(dark,x,z,5.97+y,6.22+y,.1,.28);
        b.use(2).post(0xffebbb,x,z,6.22+y,6.8+y,.22,.29);
        b.use(0).post(steel,x,z,6.8+y,7.02+y,.34,.04);
      }
    }
  }
  if(!arch)for(const side of [-1,1]){
    block(steel,length,side*(half+.2),.54,.14,1.13,.14);
    if(rail)beam(steel,at(length,-.94,side*half*.8),at(length,-railDepth(length)-1,side*half*.8),.28);
  }
  if(rail){
    block(0x766451,length,half+2.1,.46,.134,1.49,.136);
    block(steel,length,half+.65,-.42,.23,.3,3.2);
    beam(steel,at(length,-.94,-half*.8),at(length,-.94,half*.8),.33);
  }
  const g=b.group(materials);g.name=kind+' bridge';return g;
}
