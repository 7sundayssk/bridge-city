import { edges, rect, shade } from './landmarks-geometry.js';

export const stone=0xdacbb3, pale=0xe7dfce, slate=0x48595b, bronze=0x685245, ink=0x283238,
  glass=0x50717f, copper=0x557e75, brick=0x955748;

export function slab(b,e,c,s,y,w,h,d=.18,out=.06){
  const [x,z]=e.at(s,out);
  b.box(c,x,y,z,w,h,d,e.a);
}
// Lightweight projected elevations. Edge winding determines the street-facing side.
export function panel(b,e,c,s,y,w,h,out=.05,mat=1,uv=null,seed=0){
  const [x,z]=e.at(s-e.sign*w/2,out),[u,v]=e.at(s+e.sign*w/2,out);
  b.use(mat).face(c,[x,y-h/2,z],[x,y+h/2,z],[u,y+h/2,v],[u,y-h/2,v],true,uv,seed);b.use(0);
}
export function band(b,p,c,y,h=.32,d=.34){
  edges(p,e=>slab(b,e,c,e.l/2,y,e.l+.06,h,d,0));
}
export function windows(b,p,base,top,rows,pitch,opts={}){
  const {ratio=.55,tall=.59,sill=false,colour=glass,border,split=false,skip}=opts;
  const floor=(top-base)/rows;
  edges(p,e=>{
    if(e.l<1.6||skip?.(e))return;
    const n=Math.max(1,Math.floor(e.l/pitch+.23)),step=e.l/n,w=step*ratio,h=floor*tall;
    for(let i=0;i<n;i++){
      const s=(i+.5)*step;
      for(let j=0;j<rows;j++){
        const y=base+(j+.52)*floor;
        if(border)panel(b,e,border,s,y,w+.24,h+.24,.038,0);
        panel(b,e,shade(colour,.73+.12*((i*17+j*7+e.i*5+i*j)%5)),s,y,w,h,.072);
        if(split)panel(b,e,bronze,s,y,.074,h,.095,0);
        if(sill)slab(b,e,sill,s,y-h/2-.1,w+.38,.15,.38,.065);
      }
    }
  });
}
export function curtain(b,p,lo,hi,rows,pitch=1.7,col=glass,frame=0x76878b){
  b.prism(ink,p,lo,hi);
  windows(b,p,lo,hi,rows,pitch,{ratio:.956,tall:.898,colour:col});
  edges(p,e=>{
    const n=Math.max(1,Math.round(e.l/(pitch*3)));
    for(let i=0;i<n;i++)slab(b,e,frame,e.l*i/n,(hi+lo)/2,.102,hi-lo,.19,.06);
    for(let i=1;i<rows;i++)panel(b,e,frame,e.l/2,lo+(hi-lo)*i/rows,e.l,.133,.098,0);
  });
}
export function roof(b,c,x,z,w,d,lo,hi,a=0,hip=0,wall=c){
  // Ridge along local X. hip is distance from each gable to the ridge endpoint.
  const r=rect(x,z,w,d,a).map(([u,v])=>[u,lo,v]);
  const l=Math.max(0,w/2-hip),u=Math.cos(a)*l,v=Math.sin(a)*l;
  const m=[x-u,hi,z-v],n=[x+u,hi,z+v];
  b.face(c,r[0],m,n,r[1]);b.face(shade(c,.93),r[2],n,m,r[3]);
  b.face(hip?c:wall,r[1],n,r[2]);b.face(hip?c:wall,r[3],m,r[0]);
}
export function pyramid(b,c,x,z,w,d,lo,hi,a=0){
  const pts=rect(x,z,w,d,a);
  edges(pts,e=>{
    const [u,v]=e.at(0),[q,r]=e.at(e.l);
    b.face(shade(c,1-e.i*.046),[u,lo,v],[x,hi,z],[q,lo,r]);
  });
}
export function plant(b,x,y,z,w,d,h,c=0x908e85){
  b.box(c,x,y+h/2,z,w,h,d);
  b.box(0x696e6e,x,y+h-.05,z,w+.2,.1,d+.2);
  const n=Math.max(1,Math.floor(w/3));
  for(let i=0;i<n;i++)b.post(ink,x+w*((i+.5)/n-.5),z,y+h,y+h+.09,Math.min(1,d*.32,w/n*.36));
}
export function archWindow(b,e,s,lo,w,h,trim=stone,fill=glass,pointed=true,bars=2,out=.12){
  const rise=Math.min(h*.43,w*(pointed?.83:.5)),spring=lo+h-rise;
  const coords=(u,y,t)=>{const [x,z]=e.at(s+e.sign*u,t);return [x,y,z];};
  const top=u=>spring+rise*(pointed?Math.sqrt(Math.max(0,1-Math.abs(u)**1.44)):Math.sqrt(Math.max(0,1-u*u)));
  const half=w/2;
  // the pane and the fan above it are one opening: same room, shared 0..1 span
  const sd=Math.abs(Math.sin(s*12.9+lo*7.7+e.a*31+e.i*3.3)*4375)%1||.5,vs=(spring-lo)/h,uv=(k,t)=>[.5+k/2,t];
  panel(b,e,fill,s,(lo+spring)/2,w,spring-lo,out,1,[[0,0],[0,vs],[1,vs],[1,0]].map(q=>uv(q[0]*2-1,q[1])),sd);
  for(let i=0;i<12;i++){
    const a=i/6-1,k=(i+1)/6-1;
    const p=coords(a*half,top(a),out),q=coords(k*half,top(k),out);
    b.use(1).face(fill,coords(0,spring,out),p,q,undefined,true,[uv(0,vs),uv(a,(top(a)-lo)/h),uv(k,(top(k)-lo)/h)],sd);
    b.use(0).face(trim,p,coords(a*(half+.22),top(a)+.24,out),coords(k*(half+.22),top(k)+.24,out),q);
  }
  for(const sign of [-1,1])slab(b,e,trim,s+sign*(half+.11),(lo+spring)/2,.22,spring-lo,.24,out);
  for(let i=1;i<=bars;i++){
    const a=2*i/(bars+1)-1,y=top(a);
    slab(b,e,trim,s+half*a,(lo+y)/2,.12,y-lo,.14,out+.04);
  }
  slab(b,e,trim,s,lo-.09,w+.55,.22,.36,out);
}

// Single-stroke outdoor lettering in the facade plane. The baseline runs
// along (cos a, sin a) and the front normal points along (-sin a, cos a).
const strokes={
  A:'06 20 46/14 34', B:'06 00 30 41 42 33 03/33 44 45 36 06',
  C:'41 30 10 01 05 16 36 45', D:'00 30 41 45 36 06 00',
  E:'40 00 06 46/03 33', F:'06 00 40/03 33',G:'41 30 10 01 05 16 36 45 43 23',
  H:'00 06/03 43/40 46',I:'00 40/20 26/06 46',J:'40 45 36 16 05',
  K:'00 06/40 03 46',L:'00 06 46',M:'06 00 23 40 46',N:'06 00 46 40',
  O:'10 30 41 45 36 16 05 01 10',P:'06 00 30 41 42 33 03',Q:'10 30 41 45 36 16 05 01 10/24 46',
  R:'06 00 30 41 42 33 03/23 46',S:'41 30 10 01 02 13 33 44 45 36 16 05',
  T:'00 40/20 26',U:'00 05 16 36 45 40',V:'00 26 40',W:'00 16 23 36 40',
  X:'00 46/06 40',Y:'00 23 40/23 26',Z:'00 40 06 46','&':'45 36 16 05 04 32 31 20 10 01 02 46/43 25'
};
export function letters(b,text,c,x,y,z,a,height,advance=height*.96,vertical=false){
  const dx=Math.cos(a),dz=Math.sin(a),k=height/6;
  const pos=(s,h)=>[x+s*dx,y+h,z+s*dz];
  [...text].forEach((ch,i)=>{
    if(ch===' ')return;
    const t=advance*(i-(text.length-1)/2);
    for(const path of strokes[ch].split('/')){
      const pts=path.split(' ').map(q=>[(vertical?0:t)+(q[0]-2)*k,(vertical?-t:0)+(3-q[1])*k]);
      for(let j=1;j<pts.length;j++){
        const [l,h]=pts[j-1],[r,v]=pts[j],s=k*.42/Math.hypot(r-l,v-h),u=(r-l)*s,w=(v-h)*s;
        b.face(c,pos(l-u+w,h-w-u),pos(r+u+w,v+w-u),pos(r+u-w,v+w+u),pos(l-u-w,h-w+u));
      }
    }
  });
}
