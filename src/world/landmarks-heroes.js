import { edges, rect, shade } from './landmarks-geometry.js';
import { stone, pale, slate, bronze, ink, glass, letters, slab, panel, band, windows, curtain, roof, plant, archWindow } from './landmarks-facades.js';

export { bess } from './landmarks-bess.js';

function screen(b,p,lo,hi,hue){
  curtain(b,p,lo,hi,1,2.27,0x3e5666,0x352c2a);
  edges(p,e=>{
    // Corrugated anodized screen with a recessed glazed ribbon and folded returns.
    const count=Math.ceil(e.l/.43),step=e.l/count;
    for(let i=0;i<count;i++){
      const s=(i+.5)*step;
      if((e.l>49&&s/e.l>.32&&s/e.l<.44)||(e.l>31&&e.l<42&&s/e.l>.69))continue;
      const c=shade(hue,[.83,1.03,.94,1.15][i%4]);
      panel(b,e,c,s,(hi+lo)/2,.61*step,hi-lo,.29,0);
      panel(b,e,shade(c,.56),s+.321*step,(hi+lo)/2,.055,hi-lo,.31,0);
    }
    for(let j=0;j<e.l/3.25;j++){
      const [x,z]=e.at((j+.5)*3.25,-.69);
      if((j+.5)*3.25<e.l)b.use(2).post(0xffcd88,x,z,lo-.086,lo+.01,.113,.113,6);
    }
    b.use(0);
    for(let j=0;j<=3;j++)slab(b,e,hue,e.l/2,lo+(hi-lo)*j/3,e.l,.097,.15,.327);
  });
  band(b,p,0x704c39,lo+.079,.16,.85);band(b,p,hue,hi-.13,.26,.84);
}
export function remai(b,{p}){
  // The north-south gallery passes through the two transverse river volumes.
  const spine=rect(-18.57,.06,23.35,85.09), river=rect(-.06,21.27,74.93,19.06),
    west=rect(-14.66,-8.73,31.65,31.97), east=rect(12.89,20.54,40.41,25.37);
  b.prism(0x888781,p,0,.38);
  curtain(b,rect(-17.65,-1,21.82,80.42),.38,5.8,1,1.95,0x698ca1);
  curtain(b,rect(.14,20.77,60.96,16.9),.38,5.8,1,2.04,0x779bb3);
  // Lit lobby bays behind the blue curtain wall, with dark transoms and recessed doors.
  for(const q of [rect(-17.65,-1,21.82,80.42),rect(.14,20.77,60.96,16.9)])edges(q,e=>{
    const n=Math.floor(e.l/2.04);
    for(let i=0;i<n;i++){
      const s=(i+.5)*e.l/n;
      if(i%11<6)panel(b,e,[0xd4a575,0xb9865e,0xe3ba87][i%3],s,2.41,e.l/n-.13,3.16,.133,2);
      slab(b,e,ink,i*e.l/n,2.98,.084,5.02,.12,.17);
    }
    slab(b,e,ink,e.l/2,4.04,e.l,.116,.18,.15);
  });
  for(const x of [-33,-24,-10,6,21,32])for(const z of [13.65,28.6])b.post(ink,x,z,.35,5.8,.249);
  screen(b,river,5.8,11.7,0x5c4639);
  screen(b,west,5.8,12.71,0x564236);
  curtain(b,rect(-18.5,-32.2,22.9,20.61),5.8,11.7,1);
  curtain(b,rect(-18.5,36.4,21.93,12.46),5.8,11.7,1);
  screen(b,spine,11.7,17.87,0x4a3a32);
  screen(b,east,11.7,16.92,0x503e34);
  curtain(b,rect(-18.63,-6,22.43,60),17.87,21.38,1,2.3,0x7898aa);
  for(const z of [-20,-9,2,13])roof(b,0xa6a9a0,-19,z,15,8,21.38,22.27);
  plant(b,-19,17.87,31,10.6,8.5,1.9);
}

export function midtown(b,{p}){
  const sand=0xd1b99a,terracotta=0x9a654d;
  b.prism(0xb5997b,p,0,11.66);
  b.prism(0x85817b,p,11.66,11.72);
  band(b,p,bronze,.51,.88,.24);band(b,p,sand,5.18,.65,.55);
  band(b,p,stone,11.55,.9,.81);
  edges(p,e=>{
    if(e.l<6)return;
    if(e.i===38||e.i===39)return;
    const n=Math.max(1,Math.round(e.l/8.42));
    for(let j=0;j<n;j++){
      const s=(j+.5)*e.l/n;
      slab(b,e,terracotta,j*e.l/n,5.57,.83,10.67,.53,.05);
      panel(b,e,sand,s,8.38,e.l/n-.97,4.42,.071,0);
      if(j%5===2||e.i===0||e.i===32||e.i===45){
        panel(b,e,glass,s,2.65,e.l/n-1.14,4.08,.12);
        for(let k=-1;k<=1;k++)slab(b,e,bronze,s+k*e.l/n*.229,2.65,.093,4.11,.19,.19);
        slab(b,e,bronze,s,4.84,e.l/n-.72,.26,1.38,.55);
      }
    }
  });
  // The old station's roofline returns across the First Avenue entrance.
  const face={a:Math.PI/2,sign:1,at:(s,h)=>[74.94+h,-4.19+s]};
  const clay=0x9a6b48,lintel=0xc3ab85,metal=0x6d6f6e,copper=0x3f7c68,copperGlass=0x86b7a5;
  b.use(3).box(clay,70.5,6,-4.19,8.82,12,57.43);b.use(0);
  roof(b,metal,64.2,-4.19,57.76,21.48,12,19.08,Math.PI/2,8.3);
  for(let j=-20;j<=20;j++){
    const z=-4.19+j*.99;
    b.rod(0x393e47,[74.98,12.06,z],[64.2,19.19,z],.051,.051,4,false);
  }
  for(const side of [-1,1]){
    const z=-4.19+side*22.15;
    b.use(3).box(clay,71.27,8.71,z,7.83,7.35,9.79);b.use(0);
    roof(b,metal,69.48,z,11.74,10.16,12.36,16.04,0,0,clay);
    for(let j=-2;j<=2;j++){panel(b,face,0x354352,side*22.15+j*1.58,9.29,1.32,3.08,.37);slab(b,face,copper,side*22.15+j*1.58-.73,9.29,.1,3.2,.12,.4);slab(b,face,copper,side*22.15+j*1.58,10.2,1.4,.08,.12,.4)}
  }
  const centre=rect(68.75,-4.19,12.91,18.28);
  b.use(3).prism(clay,centre,4.88,16.19);b.use(0);
  band(b,centre,lintel,15.97,.49,.59);
  roof(b,metal,68.21,-4.19,14.36,18.71,16.21,25.61,0,0,metal);
  for(let j=-1;j<=1;j++){
    archWindow(b,face,j*3.29,7.78,2.79,5.51,lintel,0x8399a2,false,1,.53);
    panel(b,face,0x8ba1a6,j*1.54,17.48,1.26,2.32,.91);
    slab(b,face,lintel,j*3.29,11.22,2.87,.12,.19,.69);
  }
  b.box(clay,74.88,17.42,-4.19,1.56,2.87,5.36);
  roof(b,metal,74.33,-4.19,2.9,6.42,18.83,21.95,0,0,clay);
  for(const side of [-1,1]){
    const z=-4.19+side*9.12;
    b.box(clay,75.25,11.41,z,.78,12.11,.79);
    b.box(lintel,75.25,17.41,z,.91,.43,.95);
    b.rod(lintel,[75.48,16.17,z],[75.48,25.61,-4.19],.126);
  }
  // Continuous canopy and the glazed doors beneath it.
  for(let j=-15;j<=15;j++){
    const s=j*1.82;
    panel(b,face,Math.abs(j)<4?0x957153:0x5b6a71,s,2.33,1.72,4.16,.15);
    slab(b,face,bronze,s,3.57,1.8,.118,.17,.26);
    b.use(2).box(0xffd19a,75.39,4.38,-4.19+s,.34,.089,.34);b.use(0);
  }
  // sloped glass canopy on green steel, the whole length of the block
  for(let j=-19;j<=19;j++){const z=-4.19+j*1.5;b.rod(copper,[75.0,5.75,z],[77.7,4.55,z],.07,.05,4,false);if(j<19){b.use(1).face(copperGlass,[77.7,4.6,z+1.46],[77.7,4.6,z+.04],[75.0,5.8,z+.04],[75.0,5.8,z+1.46]);b.face(copperGlass,[77.7,4.56,z+.04],[77.7,4.56,z+1.46],[75.0,5.76,z+1.46],[75.0,5.76,z+.04]);b.use(0)}}
  for(let j=-9;j<=9;j++)b.rod(copper,[75.0,3.7,-4.19+j*3],[77.4,4.62,-4.19+j*3],.055,.05,5,false);
  b.box(copper,77.72,4.5,-4.19,.16,.3,57.3);b.box(copper,75.05,5.85,-4.19,.2,.2,57.3);
  slab(b,face,lintel,0,6.62,57.3,.42,.16,.14);slab(b,face,lintel,0,.5,57.3,1,.16,.12);
  slab(b,face,lintel,0,6.72,15.6,1.2,.3,.4);
  letters(b,'MIDTOWN',0x2b2a28,75.62,6.72,-4.19,-Math.PI/2,.82,1.5);
  for(const z of [-126,63,121]){
    for(const x of [4,41])plant(b,x,11.72,z,14,7,1.27);
  }
  for(const z of [-140,-106,72,98,136]){
    for(const x of [14,23,32,41,50])plant(b,x,11.72,z,5.9,3.2,.69);
  }
  for(let i=-3;i<=3;i++)roof(b,0x7f979e,41,i*10,15.4,8.38,11.72,13.3);
}
export function midtownTower(b,{p}){
  const porcelain=0xebe9df;
  b.prism(0xd1d1ca,p,0,57);
  windows(b,p,12,51.6,11,1.47,{ratio:.78,tall:.55,colour:0x8394a1});
  edges(p,e=>{
    const n=Math.floor(e.l/1.47+.23);
    for(let j=0;j<n;j++){
      panel(b,e,0x1e2733,(j+.5)*e.l/n,54.19,.71*e.l/n,4.76,.09,0);
      slab(b,e,porcelain,j*e.l/n,34.5,.42,45,.64,.22);
    }
    for(let i=0;i<11;i++)panel(b,e,0xbebfbc,e.l/2,12.66+3.6*i,e.l,.44,.09,0);
  });
  band(b,p,porcelain,56.8,.4,.72);
}
