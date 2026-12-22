import * as T from 'three';
import { random, TAU } from './landmarks-geometry.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), {sin,cos}=Math;
const ray=(a,r,y)=>V(r*cos(a),y,r*sin(a));
const mix=(a,b,t)=>a.clone().lerp(b,t);
const clamp=x=>Math.min(1,Math.max(0,x));

function canvas(n){
  const c=document.createElement('canvas');
  c.width=c.height=n;
  return c.getContext('2d',{willReadFrequently:true});
}

// Each cell grows from the middle of its bottom edge. The rachis and
// lateral shoots remain in the winter drawing, right down to the buds.
function spray(c,id,winter){
  const rng=random(773+id*571),fir=id>=6,ash=id>=4&&!fir;
  const line=(x,y,u,v,w,col)=>{
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  };
  function twig(x,y,u,v,w){
    line(x,y,u,v,w,winter?'#574a41':'#645737');
    if(winter)line(x,y-w*.34,u,v-w*.34,w*.38,'#dee9ee');
  }
  function blade(x,y,a,l,t){
    const w=l*(ash?.145:.22+.075*rng()),h=ash?79+18*rng():68+id*3+16*rng();
    const lum=26+12*t+10*rng(),sat=39+20*rng();
    c.save();c.translate(x,y);c.rotate(a);
    // Asymmetric, double-toothed margin, a lighter folded half and midrib.
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(0,0);
      for(let k=1;k<16;k++){
        const s=k/16,f=Math.pow(sin(Math.PI*s),.74)*(1.28-.55*s);
        c.lineTo(l*s,w*sign*f*(k%2||ash?1:.85)*(sign<0?.84:1));
      }
      c.lineTo(l,0);c.fillStyle=`hsl(${h},${sat}%,${lum+sign*3}%)`;c.fill();
    }
    line(-2,0,l*.92,0,.86,'rgba(211,223,120,.65)');
    for(let k=1;k<5;k++)for(const s of [-1,1])
      line(l*k*.15,0,l*(k*.15+.17),s*w*(1-.05*k),.55,'rgba(222,230,142,.36)');
    c.restore();
  }
  c.save();c.translate(2+340*(id%3),2+340*Math.floor(id/3));
  c.lineCap='round';
  const bend=(id%2?1:-1)*(16+18*rng());
  const stem=t=>[170+bend*sin(t*2.3)+6*sin(t*7),336-283*t];
  for(let j=0;j<16;j++)twig(...stem(j/16),...stem((j+1)/16),6-j*.27);
  function plume(x,y,u,v,t){
    u=Math.min(313,Math.max(27,u));v=Math.min(309,Math.max(28,v));
    const a=Math.atan2(v-y,u-x),n=Math.ceil(Math.hypot(u-x,v-y)*.85);
    line(x,y,u,v,5,'#294837');
    for(let k=0;k<n;k++){
      const f=k/n,b=a+(k%2?1:-1)*(.48+rng()*.93),l=(12+15*rng())*(1-.41*f);
      const p=x+(u-x)*f,q=y+(v-y)*f;
      line(p,q,p+l*cos(b),q+l*sin(b),1.6+1.7*rng(),
        winter&&sin(b)<-.65&&rng()<.56?'#d1e1e3':`hsl(${137+rng()*27},29%,${18+t*11+14*rng()}%)`);
    }
  }
  const count=fir?15:10+id%2;
  for(let j=0;j<count;j++){
    const s=j%2?1:-1,t=.07+.84*j/count,[x,y]=stem(t);
    const u=170+s*((fir?128:115)*(1-.58*t*t)+13*rng()),v=Math.max(61,y-(fir?38:48)-rng()*36);
    if(fir){
      plume(x,y,u,v,t);
      for(let k=1;k<5;k++){
        const f=k*.18,p=x+(u-x)*f,q=y+(v-y)*f;
        plume(p,q,p+s*(12+rng()*23),q+(k%2?1:-1)*(20+21*rng()),t);
      }
      continue;
    }
    const a=Math.atan2(v-y,u-x);
    twig(x,y,u,v,2.9-t);
    for(let k=0;k<5;k++){
      const f=ash?.35+.27*Math.floor(k/2):.22+k*.195,p=x+(u-x)*f,q=y+(v-y)*f;
      const b=a+(k===4?0:(k%2?1:-1)*(.68+rng()*.62)),l=ash?41+rng()*14:36+rng()*15;
      const d=Math.min(l,(cos(b)>0?332-p:p-8)/Math.max(.01,Math.abs(cos(b))));
      if(winter){
        const ex=p+cos(b)*d,ey=q+sin(b)*d;
        twig(p,q,ex,ey,1.65);twig(ex,ey,ex+3*cos(b),ey+3*sin(b),2.45);
      }else blade(p,q,b,d,t);
    }
  }
  if(fir)plume(...stem(.65),...stem(1),1);
  else for(let j=-1;j<2;j++){
    const [x,y]=stem(1-Math.abs(j)*.06),a=-Math.PI/2+j*.83;
    if(winter)twig(x,y,x+38*cos(a),y+38*sin(a),1.8);
    else blade(x,y,a,43,1);
  }
  c.restore();
}

// Canvas backing stores premultiply away RGB at zero alpha. Supply straight
// ImageData mip levels to WebGL so transparent texels retain their neighbours.
function bleed(c){
  const base=c.getImageData(0,0,1024,1024),p=base.data,queue=new Int32Array(1024**2);
  const seen=new Uint8Array(queue.length);
  let end=0;
  for(let i=0;i<seen.length;i++)if(p[i*4+3]>32){seen[i]=1;queue[end++]=i;}
  function spread(i,j){
    if(seen[j])return;
    seen[j]=1;queue[end++]=j;
    for(let k=0;k<3;k++)p[4*j+k]=p[4*i+k];
  }
  for(let i=0;i<end;i++){
    const j=queue[i];
    if(j%1024)spread(j,j-1);
    if(j%1024!==1023)spread(j,j+1);
    if(j>=1024)spread(j,j-1024);
    if(j<1024*1023)spread(j,j+1024);
  }
  const levels=[base];
  for(let n=512;n;n>>=1){
    const m=c.createImageData(n,n),src=levels.at(-1).data;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=8*(y*2*n+x),b=a+8*n;
      for(let k=0;k<4;k++)m.data[4*(y*n+x)+k]=(src[a+k]+src[a+4+k]+src[b+k]+src[b+4+k])*.25;
    }
    levels.push(m);
  }
  // Preserve the fraction above the cutout threshold independently for
  // each cell. Frosted shoots have far less coverage than needle sprays.
  for(let id=0;id<9;id++){
    let fraction;
    for(let level=0;level<=6;level++){
      const {data,width:n}=levels[level],bins=new Uint32Array(256);
      const x0=Math.round(id%3*n/3),y0=Math.round(Math.floor(id/3)*n/3);
      const x1=Math.round((id%3+1)*n/3),y1=Math.round((Math.floor(id/3)+1)*n/3);
      const area=(x1-x0)*(y1-y0);
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)bins[data[(y*n+x)*4+3]]++;
      if(!level){
        fraction=bins.subarray(115).reduce((sum,count)=>sum+count,0)/area;
        continue;
      }
      let cutoff=255,total=0;
      while(cutoff>1&&total+bins[cutoff]<fraction*area)total+=bins[cutoff--];
      const scale=Math.max(.86,Math.min(5,116/(cutoff*(1+.032*level))));
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)data[(y*n+x)*4+3]*=scale;
    }
  }
  return levels;
}

function barkMaps(){
  const n=512,c=canvas(n),d=canvas(n),rgb=c.createImageData(n,n),norm=d.createImageData(n,n);
  const rng=random(54193),h=new Float32Array(n*n);
  // Periodic fields distort the ridges at three different scales. Break
  // long furrows into smaller overlapping plates, then differentiate relief.
  function field(w,l){
    const a=Float32Array.from({length:w*l},rng);
    return (u,v)=>{
      u=(u+2)*w;v=(v+2)*l;
      const i=Math.floor(u),j=Math.floor(v),x=i%w,z=(i+1)%w,y=j%l*w,b=(j+1)%l*w;
      let s=u-i,t=v-j;s*=s*(3-2*s);t*=t*(3-2*t);
      return (a[y+x]*(1-s)+a[y+z]*s)*(1-t)+(a[b+x]*(1-s)+a[b+z]*s)*t;
    };
  }
  const warp=field(8,5),grain=field(90,23),plates=field(26,7),fine=field(180,40);
  for(let i=0;i<h.length;i++){
    const u=i%n/n,v=Math.floor(i/n)/n,x=u+.043*warp(u,v)+.006*grain(u,v);
    const f=grain(x,v),p=plates(x,v),g=fine(x,v),noise=rng()-.5;
    const r=Math.abs(sin(Math.PI*(23*x+1.45*p+.14*f)));
    h[i]=Math.pow(r,.52)*(.42+.32*p)+.21*f+.12*g+.055*noise;
    const val=32+88*h[i]+noise*24+13*(g-.5);
    rgb.data.set([val*1.06,val*.94,val*.83,255],4*i);
  }
  const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const m=V(3*(at(x-1,y)-at(x+1,y)),3*(at(x,y+1)-at(x,y-1)),1).normalize();
    norm.data.set([127.5*(1+m.x),127.5*(1+m.y),127.5*(1+m.z),255],4*(y*n+x));
  }
  c.putImageData(rgb,0,0);d.putImageData(norm,0,0);
  const bark=new T.CanvasTexture(c.canvas),barkNormal=new T.CanvasTexture(d.canvas);
  for(const t of [bark,barkNormal]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}
  bark.colorSpace=T.SRGBColorSpace;
  return {bark,barkNormal};
}

export function makeTreeTextures(season='summer'){
  const c=canvas(1024);
  for(let i=0;i<9;i++)spray(c,i,season==='winter');
  const leaf=new T.CanvasTexture(c.canvas);
  leaf.colorSpace=T.SRGBColorSpace;leaf.mipmaps=bleed(c);leaf.generateMipmaps=false;
  leaf.anisotropy=4;
  return {leaf,...barkMaps()};
}

class Surface {
  p=[];n=[];uv=[];c=[];i=[];
  vertex(p,n,u,v,r,g,b){
    this.p.push(p.x,Math.max(0,p.y),p.z);this.n.push(n.x,n.y,n.z);this.uv.push(u,v);this.c.push(r,g,b);
  }
  geometry(){
    const g=new T.BufferGeometry();
    for(const [name,data] of Object.entries({position:this.p,normal:this.n,uv:this.uv,color:this.c}))
      g.setAttribute(name,new T.Float32BufferAttribute(data,name==='uv'?2:3));
    g.setIndex(this.i);g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
}

// Transport the ring frame along each spline, sharing normals at the UV seam.
function tube(dst,points,radii,sides,steps=1,tint=.91,cap=false){
  const curve=new T.CatmullRomCurve3(points),last=(points.length-1)*steps;
  const pp=steps===1?points:curve.getPoints(last);
  let side;
  for(let j=0;j<=last;j++){
    const lo=Math.max(0,j-1),hi=Math.min(last,j+1),axis=pp[hi].clone().sub(pp[lo]);
    const radius=k=>{
      const i=Math.min(points.length-2,Math.floor(k/steps));
      return radii[i]+(radii[i+1]-radii[i])*(k/steps-i);
    };
    const slope=(radius(lo)-radius(hi))/axis.length();
    axis.normalize();
    if(!side)side=Math.abs(axis.x)<.9?V(1,0,0):V(0,0,1);
    side.addScaledVector(axis,-side.dot(axis)).normalize();
    const across=V().crossVectors(axis,side),base=dst.p.length/3;
    for(let i=0;i<=sides;i++){
      const a=TAU*i/sides,radial=side.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a));
      const p=pp[j].clone().addScaledVector(radial,radius(j));
      const shade=tint*(.66+.34*clamp(pp[j].y*1.3))*(.91+.08*radial.y);
      dst.vertex(p,radial.addScaledVector(axis,slope).normalize(),i/sides,j/last,shade,shade,shade);
      if(j&&i<sides){
        const b=base+i,a=b-sides-1;
        dst.i.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  if(cap){
    const end=dst.p.length/3,ring=end-sides-1;
    dst.vertex(pp[last],pp[last].clone().sub(pp[last-1]).normalize(),.5,.5,tint,tint,tint);
    for(let i=0;i<sides;i++)dst.i.push(ring+i,ring+i+1,end);
  }
  return pp;
}

function card(dst,base,dir,length,width,roll,id,centre,extent,hue){
  const right=V().crossVectors(dir,Math.abs(dir.y)>.99?V(1,0,0):V(0,1,0)).normalize().applyAxisAngle(dir,roll);
  // Low boughs settle on the ground without slicing or shortening cards.
  if(base.y+Math.min(0,dir.y*length)<Math.abs(right.y)*width*.5){
    const y=Math.max(-base.y/length,dir.y);
    dir=V(dir.x,0,dir.z).setLength(Math.sqrt(1-y*y));dir.y=y;
    right.crossVectors(dir,V(0,1,0)).normalize();
  }
  const face=V().crossVectors(right,dir),index=dst.p.length/3;
  if(face.dot(base.clone().sub(centre))<0)face.negate();
  for(let k=0;k<4;k++){
    const s=k%2,t=k>>1;
    const p=base.clone().addScaledVector(right,(s-.5)*width).addScaledVector(dir,length*t);
    const n=p.clone().sub(centre),dist=n.length()/extent;
    const light=.48+.27*clamp(dist)+.21*clamp(.5+n.y/extent)+.04*t;
    n.normalize().lerp(face,.30).normalize();
    const u=(2+340*(id%3)+4+332*s)/1024,v=1-(2+340*Math.floor(id/3)+336-332*t)/1024;
    dst.vertex(p,n,u,v,light*(.76+.24*hue),light*(.91+.09*hue),light*(1-.24*hue));
  }
  dst.i.push(index,index+1,index+2,index+2,index+1,index+3);
}

function broadleaf(kind,variant,rng,near,mid){
  const elm=kind==='elm',young=kind==='sapling';
  const h=elm?[15,16.1,14.2,15.6][variant]:young?[3.96,4.28][variant]:[9,10.4,9.7][variant];
  const r=elm?[7.1,7.02,6.65,6.80][variant]:young?1.24:[3.65,4.2,3.92][variant];
  const fork=elm?2.8+.92*rng():young?1.65:2.1+.5*rng(),girth=elm?.3+.075*rng():young?.048:.195;
  const twist=rng()*TAU,n=young?3:elm&&variant===2?4:5,lean=ray(twist,girth*.79,fork);
  const centre=V(lean.x,h*(elm?.735:.68),lean.z),size=elm?1:young?.31:.68;
  const trunk=[V(),V(0,.26,0),mix(V(),lean,.48).add(ray(twist+1,girth*.31,0)),lean];
  const radii=[1.69,1.17,1,.92].map(t=>t*girth);
  tube(near.wood,trunk,radii,young?7:13,2,.91,true);tube(mid.wood,trunk,radii,6,1,.91,true);
  if(young){
    for(const lod of [near,mid]){
      const p=V(-.19,0,0),q=V(-.19,1.76,0);
      tube(lod.wood,[p,q],[.043,.043],5,1,1,true);
      for(const y of [.72,1.48])tube(lod.wood,[V(-.22,y,0),mix(V(),lean,y/fork)],[.033,.033],4,1,.42);
    }
  }else for(let i=0;i<6;i++){
    const a=twist+i*TAU/6;
    tube(near.wood,[ray(a,2.33*girth,.055),ray(a,1.12*girth,.32),mix(V(),lean,.38)],
      [.05,.43*girth,.75*girth],4);
  }

  // Lateral shoots are rooted on the last internode. Each mid card replaces
  // a woody twig plus its fan, starting at the same crotch as the twig.
  function fan(start,end,angle,low,path){
    const shoots=young?3:8;
    for(let j=0;j<shoots;j++){
      const a=angle+j*2.4+rng()*.5,f=j===0?1:.16+.84*rng(),u=f*(path.length-1),knot=Math.min(path.length-2,Math.floor(u));
      const root=mix(path[knot],path[knot+1],u-knot);
      const pitch=(low?-.83:-.17)+rng()*1.35;
      const d=ray(a,cos(pitch),sin(pitch)),len=size*(.79+.66*rng());
      const tip=root.clone().addScaledVector(d,len);
      tube(near.wood,[root,tip],[.043*size,.012*size],3);
      const tile=()=>elm?Math.floor(rng()*4):4+Math.floor(rng()*2);
      const hue=rng(),roll=rng()*Math.PI;
      card(mid.leaves,mix(start,end,f),d,len+(young?.89:1.45*size),young?1.06:2.38*size,roll,tile(),centre,r,hue);
      const count=young?2:elm?6:5;
      for(let k=0;k<count;k++){
        const from=k<2?mix(root,tip,.35+.41*rng()):tip;
        const axis=k===0?d:ray(a+(rng()-.5)*4.8,.64+rng()*.46,pitch+(rng()-.5)*1.69).normalize();
        const l=elm?1.01+.56*rng():.9+(young?.08:.25)*rng();
        card(near.leaves,from,axis,l,Math.max(.9,l*(.81+.19*rng())),roll+k*1.93,tile(),centre,r,.6*hue+.4*rng());
      }
    }
  }
  for(let i=0;i<n;i++){
    const arc=TAU/n,a=twist+i*arc+(rng()-.5)*.18,swirl=(rng()-.5)*.38;
    const point=(angle,rad,y)=>ray(angle,r*rad,h*y).add(V(lean.x,0,lean.z));
    const toe=lean.clone().add(ray(a,.41*girth,-.38*girth));
    const knee=point(a+swirl*1.9,.14+.043*sin(7*a),fork/h+(elm?.15:.13)+.025*cos(3*a));
    const split=point(a-swirl*.7,.397+.06*cos(5*a),(elm?.546:.53)+.038*sin(a*3));
    const outer=point(a,.73+.04*rng(),(elm?.63:.59)+.085*rng());
    const leader=[toe,knee,split,outer],rr=[.6,.455,.31,.125].map(t=>t*girth);
    const path=tube(near.wood,leader,rr,6,2);tube(mid.wood,leader,rr,3);
    fan(split,outer,a,true,path.slice(-3));
    for(let j=0;j<(young?3:4);j++){
      const high=j<2,side=j%2?1:-1;
      const angle=a+arc*side*(high?.24:.32)+.11*(rng()-.5);
      const start=j===0?knee:split;
      const rad=[.22,.49,.7,.68][j]+(rng()-.5)*.1;
      const y=(elm?[.872,.805,.591,.735]:[.84,.743,.53,.668])[j]+(rng()-.5)*.082;
      const end=point(angle,rad,y);
      const elbow=mix(start,end,.54).add(ray(angle+side*1.42,.35*size,(high?.29:.68)*size));
      const rr=[.31,.22,.085].map(t=>t*girth);
      const branch=tube(near.wood,[start,elbow,end],rr,4,2);
      if(high)tube(mid.wood,[start,elbow,end],rr,3);
      else tube(mid.wood,[start,end],[rr[0],rr[2]],3);
      fan(high?elbow:start,end,angle,j===2,high?branch.slice(-3):branch);
    }
  }
}

function spruce(variant,rng,near,mid){
  const h=variant?14.2:11.5,r=variant?3.08:2.65,centre=V(0,.48*h,0);
  const trunk=[V(),V(0,.36,0),V(0,h*.48,0),V(0,h-.43,0)],rr=[.39,.245,.14,.032];
  tube(near.wood,trunk,rr,9,2);tube(mid.wood,trunk,rr,5);
  for(let i=0;i<13;i++){
    const t=i/12,whorl=1.52+t*(h-2.58),phase=2.4*i+rng()*.65;
    for(let j=0;j<8;j++){
      const a=phase+j*TAU/8+rng()*.24,len=r*(1-.94*t)*(.76+.24*rng());
      const y=whorl+.38*sin(j*2.4+i*3.8),slope=-.31+.36*t+.17*sin(a*4.7);
      const root=V(0,y,0),elbow=ray(a,len*.63,Math.max(.19,y+(slope-.14)*len*.63)),tip=ray(a,len,Math.max(.14,y+slope*len));
      const tile=()=>6+Math.floor(rng()*3);
      tube(near.wood,[root,elbow,tip],[.065-.041*t,.033-.018*t,.008],3);
      if(j%2===0)tube(mid.wood,[root,tip],[.063-.04*t,.012],3);
      for(let k=0;k<2;k++){
        const dir=ray(a,1-.8*t*t,slope+(k?.27:-.04)+.66*t*t).normalize();
        card(mid.leaves,root,dir,len+.94,1.06+.59*len,k?1.47:.23,tile(),centre,h*.47,rng());
      }
      for(let k=0;k<10;k++){
        const f=k/9,base=f<.63?mix(root,elbow,f/.63):mix(elbow,tip,(f-.63)/.37);
        const axis=ray(a+(k%2?1:-1)*(.26+rng()*.96),1-.81*t*t,
          .33*f-(.15+rng()*1.15)*(1-.53*t)+.97*t*t+.31*sin(k*2.6)).normalize();
        const l=Math.max(.9,(1.02+rng()*.42)*(1-.26*t));
        card(near.leaves,base,axis,l,Math.max(.9,l*(.82+.16*rng())),rng()*Math.PI,tile(),centre,h*.47,rng());
      }
    }
  }
  for(const lod of [near,mid])card(lod.leaves,trunk[3],V(0,1,0),.9,.9,0,6,centre,h*.47,.6);
}

function shrub(variant,rng,near,mid){
  const h=variant?1.65:1.19,centre=V(0,h*.52,0);
  for(let j=0;j<10;j++){
    const a=j*2.4,d=j%3?.63:.26,tip=ray(a,d,h*(.83-d*.54));
    for(const lod of [near,mid]){
      tube(lod.wood,[V(),tip],[.039,.009],3);
      for(let k=0;k<(lod===near?8:4);k++){
        const b=a+rng()*4-2,l=(lod===near?.9:1.09)+.11*rng();
        card(lod.leaves,mix(V(),tip,.37+.63*rng()),ray(b,.75,rng()).normalize(),l,l,k*2.4,j%4,centre,1,rng());
      }
    }
  }
}

export function buildTree(kind,variant=0,season='summer'){
  const kinds={elm:4,ash:3,spruce:2,sapling:2,shrub:2};
  if(!Object.hasOwn(kinds,kind)||!Number.isInteger(variant)||variant<0||variant>=kinds[kind])
    throw new RangeError(`Unknown tree ${kind} ${variant}`);
  // Keep the same framework year-round. Dormant sprays use the same UVs.
  const rng=random(16781+variant*21583+kind.charCodeAt(1)*527),lod=()=>({wood:new Surface(),leaves:new Surface()});
  const near=lod(),mid=lod();
  if(kind==='spruce')spruce(variant,rng,near,mid);
  else if(kind==='shrub')shrub(variant,rng,near,mid);
  else broadleaf(kind,variant,rng,near,mid);
  const finish=l=>({wood:l.wood.geometry(),leaves:l.leaves.geometry()});
  return {...finish(near),mid:finish(mid)};
}

// Both depth and colour use the same deformation and coverage function.
// The bottom two vertices (twig socket) never move.
const wind=`
  vec3 origin=modelMatrix[3].xyz;
  #ifdef USE_INSTANCING
    origin=(modelMatrix*instanceMatrix[3]).xyz;
  #endif
  float phase=dot(origin.xz,vec2(.153,.287));
  float gust=sin(uTime*1.37+phase+position.y*.31)+.4*sin(uTime*2.1+phase*1.7+position.z);
  float flutter=sin(7.9*uTime+dot(position,vec3(4.4,2.7,3.1))+phase);
  float tip=1.-step(.5,fract(((1.-uv.y)*1024.-2.)/340.));
  float motion=tip*(.26+.74*smoothstep(.5,13.,position.y));
  transformed+=motion*vec3(.106*gust+.018*flutter,.026*flutter,.054*gust-.02*flutter);
`;
const coverage=`
float leafCoverage(float alpha,vec2 texel){
  vec2 dx=dFdx(texel),dy=dFdy(texel);
  float mip=.5*log2(max(1.,max(dot(dx,dx),dot(dy,dy))));
  return min(1.,alpha*(1.+.032*min(mip,6.)+.14*smoothstep(4.,7.,mip)));
}`;
const tint=`
vec3 treeTint(vec2 p){
  float f=fract(sin(dot(p,vec2(.2371,.7633)))*4375.23)-.5;
  return vec3(.84+f*.17,.87+f*.09,.86-f*.12);
}`;
const transmission=`
  #if NUM_DIR_LIGHTS > 0
    vec3 sunlight=directionalLights[0].color;
    vec3 L=directionalLights[0].direction;
    float daylight=smoothstep(.45,1.55,sunlight.r)*smoothstep(.5,.92,sunlight.r/max(.001,sunlight.b));
    float through=pow(max(0.,dot(-normalize(vViewPosition),L)),4.);
    float back=max(0.,-dot(normal,L));
    outgoingLight+=diffuseColor.rgb*vec3(1.7,1.16,.37)*sunlight*daylight*back*(.045+.24*through);
  #endif
`;

export function treeMaterials({leaf,bark,barkNormal},uTime={value:0}){
  const wood=new T.MeshStandardMaterial({map:bark,normalMap:barkNormal,normalScale:new T.Vector2(.83,.83),
    vertexColors:true,roughness:.96});
  const opts={map:leaf,alphaTest:.45,side:T.DoubleSide};
  const leaves=new T.MeshStandardMaterial({...opts,vertexColors:true,roughness:.89});
  const leavesDepth=new T.MeshDepthMaterial({...opts,depthPacking:T.RGBADepthPacking});
  const time=typeof uTime==='number'?{value:uTime}:uTime;
  for(const m of [leaves,leavesDepth]){
    m.onBeforeCompile=s=>{
      s.uniforms.uTime=time;
      s.vertexShader='uniform float uTime;\n'+tint+'\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'+wind+(m===leaves?'vColor.rgb*=treeTint(origin.xz);\n':''));
      s.fragmentShader=coverage+'\n'+s.fragmentShader.replace('#include <alphatest_fragment>',
        'diffuseColor.a=leafCoverage(diffuseColor.a,vMapUv*1024.);\n#include <alphatest_fragment>');
      // Keep a single outward normal even when looking at a card's reverse.
      if(m===leaves)s.fragmentShader=s.fragmentShader
        .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
        .replace('#include <opaque_fragment>',transmission+'\n#include <opaque_fragment>');
    };
  }
  return {wood,leaves,leavesDepth};
}

// One MRT draw per surface, eight instances per draw. Each vertex is
// projected directly into its own orthographic tile in the atlas.
function capture(map,frame,grid,cutoff){
  return new T.ShaderMaterial({
    vertexColors:true,side:cutoff?T.DoubleSide:T.FrontSide,toneMapped:false,glslVersion:T.GLSL3,
    uniforms:{sheet:{value:map},grid:{value:grid},size:{value:frame.size},first:{value:frame.index*8},cutoff:{value:cutoff}},
    vertexShader:`
      uniform vec2 grid,size;
      uniform float first;
      out vec2 st;
      out vec3 rgb,N;
      void main(){
        float view=float(gl_InstanceID),cell=first+view,angle=view*.7853981634;
        float c=cos(angle),s=sin(angle);
        mat3 turn=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
        vec3 p=turn*position;
        vec2 tile=vec2(mod(cell,grid.x),floor(cell/grid.x));
        vec2 q=tile+vec2(.5,.04)+p.xy/size;
        gl_Position=vec4(q/grid*2.-1.,-p.z/size.x,1.);
        #ifdef USE_REVERSED_DEPTH_BUFFER
          gl_Position.z=.5+p.z/size.x;
        #endif
        st=uv;rgb=color;N=turn*normal;
      }`,
    fragmentShader:`
      uniform sampler2D sheet;
      uniform float cutoff;
      in vec2 st;
      in vec3 rgb,N;
      layout(location=0) out vec4 albedo;
      layout(location=1) out vec4 orientation;
      ${coverage}
      void main(){
        vec4 tex=texture(sheet,st);
        if(leafCoverage(tex.a,st*1024.)<cutoff)discard;
        albedo=vec4(tex.rgb*rgb,1.);
        orientation=vec4(normalize(N)*.5+.5,1.);
      }`
  });
}

function billboard(rt,grid,tileSize){
  const uniforms=T.UniformsUtils.merge([T.UniformsLib.lights,T.UniformsLib.fog]);
  uniforms.albedo={value:rt.textures[0]};uniforms.orientation={value:rt.textures[1]};
  uniforms.grid={value:grid};uniforms.cellPixels={value:tileSize};
  const m=new T.ShaderMaterial({lights:true,fog:true,uniforms,alphaTest:.45,
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute float aFrame;
      attribute vec2 aSize;
      uniform vec2 grid;
      varying vec2 st;
      varying vec3 right,front,hue;
      ${tint}
      void main(){
        mat4 world=modelMatrix;
        #ifdef USE_INSTANCING
          world=modelMatrix*instanceMatrix;
        #endif
        vec3 centre=world[3].xyz;
        vec3 eye=cameraPosition-centre;
        if(isOrthographic)eye=vec3(viewMatrix[0].z,0.,viewMatrix[2].z);
        vec3 toward=normalize(vec3(eye.x,0.,eye.z)+vec3(0.,0.,1e-6));
        vec3 X=normalize(world[0].xyz),Z=normalize(world[2].xyz);
        float yaw=atan(dot(toward,X),dot(toward,Z));
        float view=mod(floor(yaw*8.*RECIPROCAL_PI2+.5),8.);
        float angle=view*PI2/8.,cell=8.*aFrame+view;
        right=mat3(viewMatrix)*(X*cos(angle)-Z*sin(angle));
        front=mat3(viewMatrix)*(X*sin(angle)+Z*cos(angle));
        hue=treeTint(centre.xz);
        st=(vec2(mod(cell,grid.x),floor(cell/grid.x))+uv)/grid;
        vec2 size=vec2(aSize.x,aSize.y>0.?aSize.y:aSize.x)*vec2(length(world[0].xyz),length(world[1].xyz));
        vec3 p=centre+vec3(toward.z,0.,-toward.x)*position.x*size.x;
        p.y+=position.y*size.y;
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <lights_pars_begin>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D albedo,orientation;
      uniform float cellPixels;
      uniform vec2 grid;
      varying vec2 st;
      varying vec3 right,front,hue;
      ${coverage}
      void main(){
        vec2 pixel=st*grid*cellPixels;
        float lod=clamp(log2(max(1.,max(length(dFdx(pixel)),length(dFdy(pixel))))),0.,log2(cellPixels)-4.);
        vec4 tex=textureLod(albedo,st,lod);
        if(leafCoverage(tex.a,pixel)<.45)discard;
        // Both attachments are zero in holes. Divide out coverage after filtering.
        vec3 n=textureLod(orientation,st,lod).rgb*2.-tex.a;
        vec3 N=normalize(right*n.x+viewMatrix[1].xyz*n.y+front*n.z);
        vec3 light=ambientLightColor;
        #if NUM_DIR_LIGHTS > 0
          for(int i=0;i<NUM_DIR_LIGHTS;i++)
            light+=directionalLights[i].color*(max(0.,dot(directionalLights[i].direction,N))*.72+.30); // sky fill and leaf glow the near trees get from their full material
        #endif
        #if NUM_HEMI_LIGHTS > 0
          for(int i=0;i<NUM_HEMI_LIGHTS;i++)light+=getHemisphereLightIrradiance(hemisphereLights[i],N);
        #endif
        light*=1.18;
        gl_FragColor=vec4(tex.rgb/tex.a*hue*light*RECIPROCAL_PI,1.);
        #include <logdepthbuf_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  m.addEventListener('dispose',()=>rt.dispose());
  return m;
}

// trees is an array of buildTree results. aFrame = index, aSize = frames[index].size
// (vec2 in metres). Use a yaw/scale/translation instance matrix, as for LOD0.
export function bakeImpostors(renderer,trees,textures,materials){
  if(!trees.length)throw new RangeError('Expected at least one tree');
  const count=8*trees.length,cols=Math.ceil(Math.sqrt(count)),grid=new T.Vector2(cols,Math.ceil(count/cols));
  const tile=Math.min(192,Math.floor(renderer.capabilities.maxTextureSize/cols/16)*16);
  const rt=new T.WebGLRenderTarget(grid.x*tile,grid.y*tile,{count:2,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,50);
  const frames=trees.map(({wood,leaves},index)=>{
    let r=0,h=0;
    for(const g of [wood,leaves]){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)));h=Math.max(h,p.getY(i));
      }
    }
    const frame={index,width:r*2/.92,height:h/.92};
    frame.size=new T.Vector2(frame.width,frame.height);
    for(const g of [wood,leaves]){
      const mat=g===wood?capture(textures.bark,frame,grid,0):capture(textures.leaf,frame,grid,materials.leaves.alphaTest);
      const mesh=new T.InstancedMesh(g,mat,8);
      mesh.frustumCulled=false;scene.add(mesh);
    }
    return frame;
  });
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const auto=renderer.autoClear,tone=renderer.toneMapping,shadows=renderer.shadowMap.autoUpdate;
  const viewport=renderer.getViewport(new T.Vector4()),active=target&&renderer.getCurrentViewport(new T.Vector4());
  try{
    renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=T.NoToneMapping;
    renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear();
    renderer.render(scene,camera);
  }catch(e){rt.dispose();throw e;}
  finally{
    renderer.setClearColor(clear,alpha);renderer.autoClear=auto;renderer.toneMapping=tone;
    renderer.shadowMap.autoUpdate=shadows;renderer.setViewport(viewport);renderer.setRenderTarget(target,face,level);
    if(active&&!active.equals(target.viewport))renderer.setViewport(active);
    for(const m of scene.children){m.material.dispose();m.dispose();}
  }
  const geometry=new T.PlaneGeometry(1,1).translate(0,.46,0);
  // Ready for one instance of each variant. Replace these two buffers
  // with the placement order when populating a street.
  geometry.setAttribute('aFrame',new T.InstancedBufferAttribute(Float32Array.from(frames,f=>f.index),1));
  geometry.setAttribute('aSize',new T.InstancedBufferAttribute(new Float32Array(frames.flatMap(f=>f.size.toArray())),2));
  geometry.boundingSphere=new T.Sphere(V(0,.46,0),Math.max(...frames.map(f=>Math.hypot(f.width*.5,f.height))));
  return {geometry,material:billboard(rt,grid,tile),frames};
}
