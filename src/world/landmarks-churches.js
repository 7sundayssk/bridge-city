import { edges, rect, TAU } from './landmarks-geometry.js';
import { stone, pale, slate, brick, band, archWindow, panel, slab, roof, pyramid } from './landmarks-facades.js';

const gold=0xd7a448,blue=0x495c77,lead=0x4f555a;
function cross(b,x,y,z,size,c=gold){
  b.post(c,x,z,y-.24,y+size,.05*size,.046*size,6);
  b.box(c,x,y+size*.64,z,size*.62,.085*size,.091*size);
}
function nave(b,p,h,c,omit=()=>false){
  b.use(3).prism(c,p,0,h);b.use(0);
  band(b,p,stone,1.07,.33,.4);band(b,p,stone,h-.24,.38,.44);
  edges(p,e=>{
    if(e.l<2.31||omit(e))return;
    const n=Math.max(1,Math.floor(e.l/4.73));
    for(let i=0;i<n;i++){
      const s=(i+.5)*e.l/n,w=Math.min(e.l/n*.57,4.02);
      archWindow(b,e,s,2.61,w,h-3.64,stone,blue,true,w>2.65?2:1);
      if(e.l<4.4)continue;
      const u=e.l*i/n+.29;
      slab(b,e,c,u,h*.47,.68,h*.94,.97,.29);
      slab(b,e,stone,u,h*.94,.78,.24,1.11,.29);
      slab(b,e,stone,u,2.24,.87,.28,1.34,.36);
    }
  });
}
function belfry(b,x,z,w,lo,hi,c,spire=0){
  const p=rect(x,z,w,w);
  b.use(3).prism(c,p,lo,hi);b.use(0);
  for(const y of [hi-6.94,hi-.49])band(b,p,stone,y,.41,.48);
  edges(p,e=>{
    for(const s of [-1,1])archWindow(b,e,w*(.5+s*.184),hi-6.17,w*.255,4.51,stone,0x302f30,true,1);
    if(!spire)for(let i=0;i<4;i++)slab(b,e,c,(i+.34)*w/4,hi+.49,w*.14,.98,.54,0);
  });
  for(const [u,v] of p){
    b.box(c,u,(hi+lo)/2,v,.92,hi-lo,.92);
    b.box(stone,u,hi,v,1.18,.39,1.18);
    if(spire)b.post(c,u,v,hi,hi+2.86,.64,0,4);
  }
  if(spire){
    b.post(c,x,z,hi,hi+2.65,w*.684,w*.451,8);
    b.post(c,x,z,hi+2.65,spire,w*.451,.112,8);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      b.rod(0x935244,[x+w*.445*Math.cos(a),hi+2.65,z+w*.445*Math.sin(a)],[x,spire,z],.083,.022,4,false);
    }
    cross(b,x,spire,z,1.64);
  }
}
function portal(b,p,index,w,lo,h,c){
  edges(p,e=>{
    if(e.i!==index)return;
    archWindow(b,e,e.l/2,lo,w,h,stone,blue,true,3,.37);
    archWindow(b,e,e.l/2,.14,w*.63,lo-.38,stone,0x533727,true,1,.42);
    for(const s of [-1,1]){
      const u=e.l/2+s*(w*.5+.67);
      slab(b,e,c,u,(lo+h)/2,.78,lo+h,1.14,.37);
      slab(b,e,stone,u,lo+h,.94,.27,1.27,.41);
    }
  });
}
export function stJohns(b,{p}){
  const sandstone=0xc59f77;
  nave(b,p,12.45,brick,e=>[0,2,3,4,6,9,10,11,26,27,28,35,36,37].includes(e.i));
  // Faceted chancel and transept ends, raised lancets over carved spandrel panels.
  edges(p,e=>{
    if(![0,2,3,4,6,9,10,11,26,27,28,35,36,37].includes(e.i))return;
    const s=e.l/2,w=e.l*.71;
    archWindow(b,e,s,5.15,w,6.62,sandstone,0x738394,true,3,.16);
    slab(b,e,sandstone,s,4.54,w+.34,1.09,.19,.13);
    for(let k=0;k<4;k++){
      const u=s+w*(k-1.5)/4;
      panel(b,e,0x936747,u,4.57,w*.195,.79,.25,0);
      slab(b,e,sandstone,u,4.57,.089,.73,.092,.28);
      slab(b,e,sandstone,u,4.57,w*.164,.082,.09,.28);
    }
    for(const side of [-1,1]){
      const u=s+side*.24*w;
      const pt=(v,y)=>{const [x,z]=e.at(v,.29);return [x,y,z];};
      for(const d of [-1,1])b.rod(sandstone,pt(u+d*w*.22,9.71),pt(u,10.92),.057,.057,5,false);
    }
    slab(b,e,brick,.02,6.1,.49,12.19,.72,.24);
    for(const y of [4.03,9.54,12.17])slab(b,e,sandstone,.02,y,.69,.23,.94,.29);
    slab(b,e,brick,s,12.68,e.l*.73,.52,.32,.04);
    slab(b,e,sandstone,s,12.97,e.l*.77,.13,.41,.08);
    archWindow(b,e,s,.43,1.06,1.63,0x866952,0x3b3837,false,0,.16);
  });
  roof(b,slate,-.06,.55,44.62,15.88,12.46,20.76,0,0,brick);
  roof(b,slate,7.57,.04,26.43,8.91,12.46,18.72,Math.PI/2,2.97,brick);
  belfry(b,17.06,.17,8.31,8.52,28.18,0x994e3c,51.79);
  for(const y of [30.49,34.32,43.7]){
    const r=(51.79-y)/20.96*3.71+.19;
    b.post(0xb5714b,17.06,.17,y,y+.214,r,r-.037,8);
  }
  for(const z of [-8.64,9.31])roof(b,lead,13.44,z,15.83,4.6,12.46,14.81,0,2.3,brick);
}
export function knox(b,{p}){
  const c=0x744d49,trim=0xd0b99b;
  nave(b,p,11.7,c,e=>[3,6,9].includes(e.i));
  roof(b,lead,0,.03,36.55,11.86,11.71,18.51,0,0,c);
  roof(b,lead,-2.71,0,24.77,13.32,11.71,17.54,Math.PI/2,0,c);
  edges(p,e=>{
    if(e.i===3||e.i===9){
      for(let i=0;i<4;i++)archWindow(b,e,e.l*(i+.5)/4,3.83,1.37,5.31,trim,0x59606a,true,1,.13);
    }
    if(e.i!==6)return;
    const u=e.l/2;
    slab(b,e,c,u,8.93,10.56,17.86,.56,.05);
    // Shallow stepped parapet in front of the nave gable.
    for(let k=0;k<5;k++){
      const w=10.62-1.67*k;
      slab(b,e,c,u,17.99+.34*k,w,.37,.55,.075);
      slab(b,e,trim,u,18.19+.34*k,w+.14,.088,.62,.13);
    }
    archWindow(b,e,u,5.81,6.04,10.83,0x392f31,0x42515d,true,0,.46);
    for(let j=-1;j<=1;j++){
      const y=j?13.93:15.12;
      archWindow(b,e,u+j*1.92,6.28,1.46,y-6.28,0x594441,0x778a92,true,1,.52);
      for(let k=0;k<6;k++)panel(b,e,[0x71564a,0x797c86,0x775349][(k+j+4)%3],u+j*1.92,6.93+k*1.02,1.28,.11,.6,0);
    }
    for(const sign of [-1,1]){
      slab(b,e,c,u+sign*.97,10.89,.51,10.06,.67,.68);
      slab(b,e,c,u+sign*3.71,8.21,1.18,16.42,1.07,.58);
      slab(b,e,c,u+sign*4.63,7.36,.77,14.72,.88,.36);
      for(const y of [1.18,2.05,12.9,13.74])slab(b,e,trim,u+sign*3.71,y,1.24,.21,1.13,.61);
      slab(b,e,trim,u+sign*3.71,16.49,1.32,.2,1.33,.62);
    }
    slab(b,e,c,u,3.04,6.34,6.08,.83,.48);
    archWindow(b,e,u,.2,4.12,4.72,trim,0x483024,false,1,.98);
    // oak doors, four leaves under a transom, ribs up into the arch
    for(let k=0;k<4;k++){const x=(k-1.5)*.98;slab(b,e,0x4f3320,u+x,1.55,.95,2.7,.10,1.02);for(const y of [.95,2.1])slab(b,e,0x3d2717,u+x,y,.62,.84,.04,1.09);}
    slab(b,e,0x5d3d27,u,3.0,3.96,.2,.16,1.04);
    for(let k=-3;k<=3;k++){const x=k*.56,h=Math.sqrt(4.0-x*x)-.12;slab(b,e,0x5d3d27,u+x,3.1+h/2-.05,k?.09:.16,h,.12,1.02);}
    slab(b,e,trim,u,5.95,6.17,.16,.81,.79);
    for(const side of [-1,1]){
      slab(b,e,trim,u+side*2.69,1.21,1.04,2.42,.54,1.02);
      slab(b,e,trim,u+side*2.49,3.03,.39,1.47,.48,1.04);
      slab(b,e,trim,u+side*2.28,5.9,.35,.61,.34,1.19);
    }
    slab(b,e,trim,u,6.25,.21,1.01,.31,1.22);
    slab(b,e,trim,u,6.41,.55,.13,.32,1.22);
    for(const side of [-1,1]){
      const [x,z]=e.at(u+side*2.83,1.02),[a,v]=e.at(u,1.02);
      b.rod(trim,[x,5.92,z],[a,6.66,v],.116);
    }
  });
}
export function third(b,{p}){
  const c=0xb29a7d;
  nave(b,p,12.67,c);
  roof(b,slate,2.93,2.11,36.69,23.93,12.68,23.05,Math.PI/2,0,c);
  belfry(b,-7.67,18.32,6.4,9.26,25.1,c);
  belfry(b,13.82,18.44,6.22,9.26,21.37,c);
  portal(b,p,9,8.86,5.58,10.39,c);
  pyramid(b,slate,2.49,-15.81,8.22,6.54,12.67,17.63);
}
export function stPaul(b,{p}){
  const c=0xad7256;
  nave(b,p,10.95,c);
  roof(b,lead,4.57,2.87,29.31,17.48,10.96,18.86,Math.PI/2,3.37,c);
  belfry(b,5.16,15.41,9.21,6.93,22.14,c,33.5);
  portal(b,p,14,5.26,4.71,7.15,c);
  roof(b,lead,-2.73,3.22,17.31,10.36,10.96,15.25,0,2.72,c);
}
function onion(b,x,z,y,r){
  b.post(stone,x,z,y,y+r*1.19,r*.79,r*.78,12);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    b.use(1).box(blue,x+r*.763*Math.cos(a),y+.63*r,z+r*.763*Math.sin(a),.12,r*.72,.18*r,a);b.use(0);
  }
  const profile=[[1.19,.79],[1.32,.96],[1.62,1],[1.92,.87],[2.18,.61],[2.49,.24],[2.89,.045]];
  for(let j=1;j<profile.length;j++){
    const [lo,a]=profile[j-1],[hi,d]=profile[j];
    b.post(gold,x,z,y+lo*r,y+hi*r,r*a,r*d,16,false);
  }
  cross(b,x,y+2.88*r,z,r*.56);
}
export function holyTrinity(b,{p}){
  nave(b,p,8.72,0xc8aa82);
  pyramid(b,0x668681,4.56,0,18.59,16.41,8.72,13.77);
  onion(b,4.57,0,11.64,5.05);
  for(const z of [-5.43,5.06]){
    onion(b,-8.34,z,8.72,2.51);
    onion(b,9.7,z,8.72,1.91);
  }
  roof(b,slate,-7.13,-.37,15.84,8.45,8.72,12.67,0,2.16);
}
