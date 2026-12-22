import { rect, edges } from './landmarks-geometry.js';
import { stone, pale, bronze, glass, ink, band, windows, panel, slab, curtain, plant, roof, pyramid, letters } from './landmarks-facades.js';

const silver=0xb6c0c0;
function scale(p,s,x=0,z=0){return p.map(([u,v])=>[u*s+x,v*s+z]);}
export function nutrien(b,{p}){
  curtain(b,p,0,9.6,2,2.08,0x3e4a4e,0x2c2a29);
  const upper=[p[2],p[3],p[6],p[7],p[8],p[9],p[10],p[11],p[12],p[13],p[0],p[1]];
  // Chamfered river corner, extended vertical fins and inset mechanical crown.
  curtain(b,upper,9.6,80.6,19,1.64,0x5d7681,0x7d8a8e);
  edges(upper,e=>{
    const n=Math.ceil(e.l/6.2);
    for(let i=0;i<n;i++){
      const y=80.9+1.52*Math.cos(i*.67+e.i);
      slab(b,e,silver,e.l*i/n,(9.6+y)/2,.23,y-9.6,.67,.23);
    }
  });
  for(const h of [5,9.6])band(b,p,silver,h,.56,.67);
  // entrance on 19th Street: deep dark canopy, cedar soffit, white lettering
  b.box(0x2a2523,9,8.75,-20,42,1.5,5);b.box(0xa06a40,9,7.98,-20,41.4,.06,4.7);for(let i=0;i<26;i++)b.box(0x7d5031,-11+i*1.6,7.94,-20,.05,.05,4.7);
  for(let i=0;i<9;i++){b.use(2).box(0xffe0b0,-9+i*4.4,7.92,-20.4,.3,.05,.3);b.use(0)}
  for(const x of[-11.4,29.4])b.box(0x2a2523,x,4,-18.7,1.1,8,1.4);
  letters(b,'NUTRIEN TOWER',0xf1efe9,6,8.75,-22.56,Math.PI,.86,.98);
  const pod=rect(-23,-18.2,16,2.8);b.use(1);curtain(b,pod,0,4.6,1,1.6,0x3f9a58,0x2a2a2a);b.use(0);b.box(0x2a2a2b,-23,5,-18.2,16.6,.8,3.4);
  curtain(b,scale(upper,.93),80.6,85.25,1,1.7,0x668793);
  b.prism(0x758890,scale(upper,.82),85.25,88.5);
  for(let i=0;i<6;i++)band(b,scale(upper,.82),silver,85.53+.51*i,.108,.27);
}
export function eastTower(b,{p}){
  curtain(b,p,0,54.37,13,1.59,0x497482,0x65858d);
  for(let i=1;i<=13;i++)band(b,p,silver,i*54.37/13,.29,.6);
  for(const i of [2,4,6,8,9]){
    const [x,z]=p[i];
    b.box(pale,x,28.1,z,.44,56.2,.49);
  }
  b.prism(0x77878a,scale(p,.83),54.37,56.7);
}
export function alt(b,{p}){
  b.prism(0x464748,p,4.6,46.51);
  curtain(b,p,0,4.6,1,2.17);
  windows(b,p,4.6,46.4,13,2.99,{ratio:.67,tall:.74,border:0x737074,colour:0x547483});
  edges(p,e=>{
    if(e.l<6)return;
    const n=Math.floor(e.l/2.99+.23);
    for(let i=0;i<n;i++)for(let j=0;j<13;j++){
      if((i+j*3+e.i)%9===1)panel(b,e,[0xa7bf44,0xe69e37,0xc4b9a6][j%3],i*e.l/n+.15,6.27+j*3.21,.44,2.73,.101,0);
    }
  });
  band(b,p,0x2d3439,46.63,.31,.68);
  plant(b,-2,46.51,-4,16,9,2.42);
}
function balconies(b,p,lo,hi,rows,spacing,filter,col){
  edges(p,e=>{
    if(!filter(e)||e.l<3.15)return;
    const n=Math.max(1,Math.floor(e.l/spacing)),pitch=e.l/n;
    for(let i=0;i<n;i++){
      const s=(i+.5)*pitch,w=Math.min(5.13,pitch*.91);
      for(let j=0;j<rows;j++){
        const y=lo+(hi-lo)/rows*j;
        slab(b,e,col,s,y,w,.181,1.19,.56);
        panel(b,e,0x61787f,s,y+.58,w-.045,.93,1.131,0);
        slab(b,e,silver,s,y+1.08,w,.071,.091,1.147);
      }
    }
  });
}
export function no1(b,{p}){
  curtain(b,p,0,63.58,20,1.56,0x526d7c);
  balconies(b,p,6.41,63.58,18,6,e=>e.i<=2,pale);
  for(const i of [0,2,3,5]){
    const [x,z]=p[i];b.box(pale,x,32.01,z,.71,64,.71);
  }
  band(b,p,pale,63.82,.48,1.1);
  plant(b,4,63.58,1,14,12,2.23);
}
export function sturdy(b,{p}){
  const concrete=0xb6a590;
  b.prism(0x948978,p,0,1);
  for(let i=0;i<10;i++){
    const q=scale(p,.77+.0255*i),y=1+i*3.4;
    b.prism(0x564e47,q,y,y+3.4);
    windows(b,q,y+.02,y+2.21,1,2.16,{tall:.91,ratio:.93,colour:0x414b4b});
    band(b,q,concrete,y+2.73,1.34,.83);
    edges(q,e=>{
      const n=Math.ceil(e.l/5.95);
      for(let j=0;j<n;j++)slab(b,e,concrete,j*e.l/n,y+1.04,.43,2.09,.56,.08);
    });
  }
  for(const x of [-33.4,33.4])for(const z of [-17.4,17.4]){
    b.box(0x968876,x,17.5,z,6.2,35,6.36);
    b.box(concrete,x,17.5,z,5.49,35,6.81);
  }
}
function residence(b,p,h,rows,col,balcony,step,cap=2.45){
  const top=h-cap;
  b.prism(col,p,0,top);
  windows(b,p,0,top,rows,3.31,{tall:.57,ratio:.69,colour:0x526575});
  balconies(b,p,top/rows,top,rows-1,step,balcony,0xe1dacb);
  band(b,p,pale,top-.2,.4,.49);
  b.prism(0x878781,scale(p,.7),top,h);
  band(b,scale(p,.7),stone,h-.24,.47,.46);
}
export function luther(b,{p}){
  residence(b,p,78,22,0xcab699,e=>e.i%2||e.i===8,5.1,4.25);
  edges(p,e=>{if(e.l>7)slab(b,e,stone,.29,36.88,.84,73.75,.49,.21);});
}
export function saskatoonTower(b,{p}){
  residence(b,p,60.4,21,0xbd9876,e=>[4,7,8].includes(e.i),6.51,1.76);
  for(const x of [-18.9,18.9])b.box(stone,x,29.34,-3.8,.62,58.68,4.24);
}
export function renaissance(b,{p}){
  const terra=0xb4896d;
  b.prism(terra,p,0,64.4);windows(b,p,0,64.4,23,2.77,{ratio:.81,tall:.71});
  for(let i=1;i<=23;i++)band(b,p,stone,i*2.8-.2,.39,.57);
  edges(p,e=>{if(e.l>7)slab(b,e,terra,e.l*.5,32.2,2.09,64.4,.69,.18);});
  roof(b,0x8a6553,0,0,32.85,18.17,64.4,68.3,Math.PI/2,5.02);
}
export function radisson(b,{p,parts}){
  b.prism(0xb4a28c,p,0,7);windows(b,p,.12,6.89,2,3.26,{ratio:.83,tall:.78});
  band(b,p,stone,6.68,.64,.81);
  const q=parts[0];
  b.prism(0x97775b,q,7,60.34);
  windows(b,q,7,60.34,16,3.07,{tall:.79,ratio:.86,colour:0x3e5261});
  for(let j=0;j<=16;j++)band(b,q,stone,6.91+j*3.32,.48,.63);
  edges(q,e=>slab(b,e,0xaf8866,e.l/2,33.7,Math.min(1.49,e.l/2),53.4,.39,.13));
  roof(b,bronze,-11.29,-13.52,29.04,21.92,60.34,63.8,Math.PI/2,6.15);
}
export function cityHall(b,{p}){
  // The stone entrance lintel spans the recessed vestibule on Third Avenue.
  const ground=p.map(([x,z],i)=>[i===9||i===10?-24.75:x,z]);
  b.prism(0xb3a288,ground,0,3.69);
  b.prism(0xcbb89a,p,3.69,11.82);
  const skip=e=>e.i===9;
  windows(b,ground,.32,3.63,1,2.31,{ratio:.76,tall:.74,colour:0x4c555d,skip});
  windows(b,p,3.98,11.36,2,2.33,{ratio:.73,tall:.65,border:0xa69580,colour:0x657583,skip});
  band(b,p,pale,11.75,.33,.53);
  b.box(0x3a3633,-24.83,1.78,26.16,.22,3.56,14.91);
  for(let j=-3;j<=3;j++){
    const z=26.17+j*1.56;
    b.use(1).box(0x44555f,-25.01,1.43,z,.14,2.77,1.43);b.use(0);
    b.box(bronze,-25.12,1.3,z-.51,.075,.62,.059);
  }
  for(const z of [19.4,32.94])b.box(stone,-26.37,1.89,z,1.57,3.78,1.73);
  b.box(0xd6c7ac,-27.18,3.73,26.17,.97,1.1,15.63);
  letters(b,'CITY HALL',0x534f48,-27.691,3.75,26.17,Math.PI/2,.58,.83);
  for(let j=-4;j<=4;j++){
    const z=26.16+j*1.52;
    b.box(0x393b39,-27.46,7.41,z,.14,5.61,1.53);
    for(const h of [6.07,8.75])b.use(1).box(0x7f9aa9,-27.57,h,z,.09,2.51,1.38);
    b.use(0);
  }
  const tower=rect(1.8,-30.53,44.06,26.37);
  b.prism(0xd8d1bd,tower,11.83,23.48);
  windows(b,tower,11.97,23.12,3,2.88,{ratio:.63,tall:.63,colour:0x50626b});
  plant(b,8,23.48,-32,13,12,2.83,stone);

  for(const z of [-30,-24,-18]){
    b.post(silver,-38.92,z,0,10.74,.061);
    b.box(z===-24?0xb33732:0x628262,-37.83,10,z,2.17,1.05,.061);
  }
}
export function cityHospital(b,{p}){
  const white=0xe0dfd8;
  b.prism(0xbabbb9,p,0,8.52);
  windows(b,p,.51,8.42,2,3.74,{ratio:.72,colour:0x617181});
  band(b,p,white,8.14,.71,.64);
  // Stepped bed wings with continuous precast spandrels and a central daylit atrium.
  for(const [x,z,w,d,h] of [[-15,-13,67,71,31.41],[1.67,-48.1,45.38,51.42,27.6],[-44,1,74,37,20.93],[14.7,14,51.48,49,24.68]]){
    const q=rect(x,z,w,d),n=Math.round((h-8.52)/3.8);
    b.prism(white,q,8.52,h);
    windows(b,q,8.52,h,n,3.14,{ratio:.52,tall:.48,colour:0x546a75});
    for(let i=1;i<=n;i++)band(b,q,0xf0eee7,8.52+i*(h-8.52)/n-.53,.91,.68);
  }
  const atrium=rect(3,-9,27,25);
  b.prism(white,atrium,28,33.12);
  pyramid(b.use(1),0x698993,3,-9,26.95,24.95,33.13,39.07);b.use(0);
  edges(atrium,e=>{
    for(let i=0;i<8;i++){
      const [x,z]=e.at(i*e.l/8);
      b.rod(silver,[x,33.16,z],[3,39.17,-9],.094,.094,4);
    }
  });
  // Battered concrete planes and slit glazing beside the atrium's lift core.
  const plane=(u,v)=>[24.88+36.2*(1-v),8.52+23.64*v,-12.47+18.62*u];
  for(const [lo,hi,c] of [[0,.25,white],[.25,.32,0x586975],[.32,.64,white],[.64,.711,0x586975],[.711,1,white]]){
    const A=plane(0,lo),B=plane(1,lo),C=plane(1,hi),D=plane(0,hi);
    b.face(c,A,D,C,B);
    b.face(c,[19, A[1],A[2]],[19,D[1],D[2]],D,A);
    b.face(c,B,C,[19,C[1],C[2]],[19,B[1],B[2]]);
  }
  b.box(white,21.96,20.39,-3.16,6.12,23.74,18.62);
  b.box(0xcdd1cf,22.19,20.41,7.38,10.7,24.1,5.92);
  b.use(1).box(0x536272,27.58,19.57,7.43,.15,20.14,1.12);b.use(0);
  // North elevation is blank at the ends of the ward corridors.
  b.box(0xd4d5d3,24.91,18.11,-32.36,.78,19.09,16.26);
  for(const z of [-36.58,-28.13])b.use(1).box(0x576472,25.36,17.71,z,.15,15.66,1.04);
  b.use(0);
  curtain(b,rect(0,46.4,18.65,44.57),8.52,14.58,1,2.34);
}
