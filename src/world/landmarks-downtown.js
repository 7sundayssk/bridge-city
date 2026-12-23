import { rect, edges } from './landmarks-geometry.js';
import { stone, pale, slate, bronze, ink, glass, band, slab, panel, windows, curtain, roof, archWindow, letters, plant } from './landmarks-facades.js';

function masonry(b,p,h,rows,c,pitch,bay){
  b.use(3).prism(c,p,4.68,h-.59);b.use(0);b.prism(0xad9175,p,0,4.68);
  b.prism(stone,p,h-.59,h);
  band(b,p,stone,4.71,.47,.56);band(b,p,bronze,h-1.04,.22,.47);
  band(b,p,pale,h-.55,.32,.92);
  windows(b,p,5,h-1.12,rows-1,pitch,{tall:.62,ratio:.57,sill:stone,border:0x796b5e,split:rows<5});
  edges(p,e=>{
    if(e.l<2.14)return;
    const n=Math.max(1,Math.round(e.l/bay));
    for(let j=0;j<n;j++){
      const s=(j+.5)*e.l/n;
      panel(b,e,0x374952,s,2.4,e.l/n-.73,3.58,.127);
      slab(b,e,bronze,s,3.47,e.l/n-.73,.1,.17,.17);
      slab(b,e,bronze,s,2.34,.09,3.74,.17,.17);
      slab(b,e,stone,j*e.l/n,2.32,.61,4.64,.34,.07);
    }
  });
}
export function canada(b,{p}){
  masonry(b,p,35.05,8,0x995b45,3.12,4.58);
  for(const y of [8.21,29.73,32.9])band(b,p,stone,y,.51,.64);
  edges(p,e=>{
    const n=Math.max(1,Math.floor(e.l/3.12+.23));
    for(let i=0;i<=n;i++){
      const u=i*e.l/n;
      slab(b,e,0xb47b59,u,19.12,.49,21.21,.28,.16);
      slab(b,e,stone,u,29.11,.75,.71,.46,.21);
      slab(b,e,pale,u,33.4,.75,.78,.76,.17);
    }
  });
}
export function senator(b,{p}){
  // Street View, May 2026: tan-orange brick below, two floors painted dark taupe, near-black bracket cornice.
  const cream=0xe2d6bd, buff=0xb0885a, trim=0xa48d6f, claret=0x2c231d, taupe=0x7d6c5f;
  // Round the corners of the projecting bay between the surveyed window faces.
  const q=p.map(([x,z],i)=>[x,i===7||i===8?-15.41:z]);
  const rounded=q.flatMap(([x,z],j)=>{
    if(j<3||j>6)return [[x,z]];
    const [a,d]=q[j-1],[u,v]=q[j+1];
    return [0,.25,.5,.75,1].map(t=>[
      x+.22*((a-x)*(1-t)**2+(u-x)*t*t),
      z+.22*((d-z)*(1-t)**2+(v-z)*t*t)
    ]);
  });
  b.use(3).prism(buff,rounded,0,4.16);b.use(0).prism(taupe,rounded,4.16,12.47);
  for(const [y,h,d,c] of [[.36,.71,.22,0x867057],[4.16,.21,.47,trim],[11.72,.23,.45,bronze],
    [11.94,.23,.84,claret],[12.44,.18,.42,claret]])band(b,rounded,c,y,h,d);
  edges(q,e=>{
    if(e.l<1.97||[1,2,6,7,8].includes(e.i))return;
    const corner=e.i>=3&&e.i<=5,n=Math.max(1,Math.round(e.l/3.63)),step=e.l/n;
    for(let i=0;i<n;i++){
      const u=(i+.5)*step,w=Math.min(1.79,step*.55);
      panel(b,e,bronze,u,2.25,w+.25,2.49,.041,0);
      panel(b,e,0x354148,u,2.25,w,2.25,.083);
      slab(b,e,bronze,u,3.04,w,.09,.11,.103);
      slab(b,e,trim,u,1.04,w+.3,.15,.47,.16);
      for(const y of [6.12,9.96]){
        if(y>9&&!corner)archWindow(b,e,u,8.84,w,2.39,0xd2b998,0x59697b,false,0,.117);
        else{
          panel(b,e,0xbfaa8c,u,y,w+.22,2.39,.04,0);
          panel(b,e,0x718190,u,y,w,2.13,.086);
          slab(b,e,trim,u,y-1.13,w+.33,.16,.36,.11);
        }
        slab(b,e,trim,u,y-.31,w,.068,.095,.165);
      }
      if(!corner&&e.i!==7){
        slab(b,e,0x857466,i*step,8.06,.48,7.62,.36,.07);
        slab(b,e,claret,i*step,11.03,.36,1.54,.51,.11);
        slab(b,e,bronze,i*step,10.24,.54,.19,.61,.14);
      }
    }
  });
  // Swept cap over the projecting bay with eased returns at both ends.
  const arc=(i,r,y)=>[15.31+r*Math.cos(-i*Math.PI/24),y,-16.54+r*Math.sin(-i*Math.PI/24)];
  for(let i=0;i<22;i++){
    const top=j=>12.51+.64*Math.min(1,j/4,(22-j)/4);
    const a=arc(i,3.78,top(i)),d=arc(i+1,3.78,top(i+1));
    b.face(claret,arc(i,3.78,11.92),arc(i+1,3.78,11.92),d,a);
    b.rod(trim,a,d,.107,.107,5,false);
    b.rod(bronze,arc(i,3.84,11.91),arc(i+1,3.84,11.91),.115,.115,5,false);
  }
  b.use(1).box(0x4f6071,9.84,6.21,-15.47,1.57,2.05,.13);b.use(0);
  archWindow(b,{a:0,sign:1,at:(s,h)=>[9.84+s,-15.41-h]},0,8.79,1.49,2.24,cream,0x5c6772,false,1);
  b.box(0x45332a,9.84,1.79,-15.59,4.16,3.58,.23);
  for(const x of [9.02,10.67])b.use(1).box(0x303939,x,1.67,-15.74,1.46,3.12,.09);
  b.use(0);
  for(let i=0;i<3;i++)b.box(0x998e82,9.83,.09+.18*i,-17.29+.32*i,4.65,.18,2.41-.64*i);
  b.box(0xb49169,9.83,3.86,-17.14,6.18,.77,3.67);
  for(const x of [7.87,11.79]){
    b.use(3).box(buff,x,.56,-18.51,.86,1.12,.86);b.use(0);
    b.post(0xae9271,x,-18.51,1.12,1.46,.61,.31,4,true,Math.PI/4);
    b.post(cream,x,-18.51,1.46,3.41,.226,.202,12);
    for(const y of [1.44,3.29])b.post(trim,x,-18.51,y,y+.17,.304);
    b.box(cream,x,3.47,-18.51,.72,.17,.72);
  }
  for(const y of [3.54,4.24,5.24])b.box(trim,9.83,y,-18.99,6.34,.115,.21);
  for(const side of [-1,1]){
    const x=9.83+3*side;
    b.box(cream,x,4.74,-17.24,.16,1.03,3.34);
    for(let j=0;j<3;j++){
      b.box(claret,x+.093*side,4.74,-18.35+j*1.08,.055,.72,.94);
      b.box(0xc4aa87,x+.13*side,4.74,-18.35+j*1.08,.034,.59,.82);
    }
    b.box(bronze,x,5.94,-17.24,.07,.06,3.43);
    for(const z of [-18.87,-17.28,-15.69])b.box(cream,x,5.57,z,.14,.82,.14);
  }
  b.box(cream,9.83,4.75,-18.88,6.13,.93,.19);
  for(let j=0;j<6;j++){
    b.box(claret,7.28+j*1.02,4.74,-18.992,.92,.72,.055);
    b.box(0xc4aa87,7.28+j*1.02,4.74,-19.026,.79,.58,.029);
  }
  for(let i=0;i<=12;i++)b.box(bronze,6.77+.51*i,5.59,-18.92,.045,.68,.054);
  b.box(bronze,9.83,5.94,-18.92,6.19,.067,.08);
  for(let i=0;i<3;i++){
    const x=7.34+2.13*i;
    b.post(bronze,x,-18.84,5.32,7.19,.041);
    const field=[0x244475,0xcf3830,0x347248][i];
    b.box(field,x+.42,6.71,-18.84,.84,.61,.04);
    if(i===0)for(let k=0;k<4;k++)b.box(pale,x+.52,6.49+.11*k,-18.868,.64,.049,.026);
    if(i===1){
      b.box(pale,x+.42,6.71,-18.866,.424,.61,.021);
      b.box(field,x+.42,6.71,-18.881,.147,.223,.013);
    }
    if(i===2)b.box(0xe0b22e,x+.42,6.55,-18.865,.84,.28,.02);
  }
  const enamel=0x1b302f;
  b.box(bronze,13.61,8.58,-20.07,1.06,5.8,.24);
  b.box(enamel,13.61,8.58,-20.22,.96,5.68,.12);
  letters(b,'SENATOR',trim,13.61,8.58,-20.294,Math.PI,.52,.737,true);
  letters(b,'SENATOR',0x392a26,9.83,3.82,-18.991,Math.PI,.344,.622);
  letters(b,'HOTEL',0x392a26,9.83,4.115,-18.991,Math.PI,.093,.169);
}
export function birks(b,{p}){
  masonry(b,p,16.35,4,0xb2946b,2.86,3.69);
  band(b,p,0xe5d2af,14.82,.41,.89);
  edges(p,e=>{
    if(e.l<6)return;
    const n=Math.max(1,Math.floor(e.l/2.86+.23));
    for(let i=0;i<n;i++)slab(b,e,stone,i*e.l/n,9.61,.29,9.14,.37,.09);
  });
  b.box(0x2a4b45,11.45,4.17,12.51,1.63,.47,13.36);
}
export function federal(b,{p}){
  masonry(b,p,24.71,6,0xc5b39c,3.08,4.21);
  edges(p,e=>{
    const n=Math.max(1,Math.floor(e.l/3.08+.23));
    for(let j=0;j<n;j++)slab(b,e,stone,j*e.l/n,14.22,.61,18.37,.64,.14);
  });
  for(const x of [-5.4,-2.63,2.63,5.4])b.box(pale,x,5.13,18.84,.92,10.26,1.77);
  b.box(stone,0,10.57,18.81,13.24,.67,2.14);
  b.post(0xaaa598,0,18,24.7,30.26,.087);
  b.box(0xbd3733,1.13,29.48,18,2.26,1.34,.061);
}
export function courtHouse(b,{p}){
  b.prism(0xc1ad8f,p,0,13.64);
  windows(b,p,.48,13.2,3,3.41,{ratio:.63,tall:.64,border:bronze});
  band(b,p,stone,13.45,.51,.64);
  const addition=rect(7.83,-17.81,33.21,21.03);
  curtain(b,addition,13.64,17.52,1,2.23,0x556b73);
  for(const z of [-7.5,-3.65,.2,4.05,7.9])b.box(pale,25.71,6.65,z,1.02,13.3,.74);
  b.box(0xa09889,25.77,4.43,.18,1.78,.57,16.54);
}
export function theatre(b,{p}){
  const cladding=0x574a48;
  b.prism(cladding,p,0,14.46);band(b,p,0x837e78,14.21,.5,.56);
  for(const [x,z,w,d] of [[-5,-27,52,33],[2,19,35,37]]){
    b.box(0x6c6460,x,16.09,z,w,3.26,d);
    plant(b,x,17.72,z,15,6,1.61);
  }
  edges(p,e=>{
    if([0,9,10,11,13].includes(e.i)){
      const n=Math.floor(e.l/4.5);
      for(let j=0;j<n;j++){
        const s=e.l*(j+.5)/n;
        panel(b,e,glass,s,3.48,e.l/n-.26,6.64,.11);
        slab(b,e,0x963730,j*e.l/n,6.51,.33,13,.61,.14);
        if(j%2)panel(b,e,[0xc6774c,0x4c698c,0x956453][j%3],s,10,2.91,4.62,.13,0);
      }
      slab(b,e,0xb42f2c,e.l/2,5.18,e.l*.49,.87,1.48,.62);
      slab(b,e,pale,e.l/2,5.09,e.l*.48,.32,.061,1.39);
    }
  });
}
export function tcu(b,{p}){
  b.prism(0xac947f,p,0,12.38);
  band(b,p,stone,12.17,.51,.69);
  b.box(0x937e69,-9.51,17.89,6,45.68,11.02,55.21);
  b.box(0x736960,-10.63,26.52,-8.31,39,6.28,22.36);
  plant(b,-10.63,29.66,-8.31,26,12,1.11);
  edges(p,e=>{
    if(e.i<2||e.i>18)return;
    const n=Math.max(1,Math.round(e.l/2.32));
    for(let i=0;i<n;i++){
      panel(b,e,glass,(i+.5)*e.l/n,5.78,.9*e.l/n,10.94,.08);
      slab(b,e,stone,i*e.l/n,5.92,.21,11.84,.42,.09);
    }
    for(const h of [4.1,8])slab(b,e,stone,e.l/2,h,e.l,.42,.61,.21);
  });
  b.box(0x474d52,27.42,4.87,39.12,2.37,.73,32.6);
}
export function mendel(b,{p}){
  b.use(3).prism(0x875c4d,p,0,5.73);b.use(0);
  edges(p,e=>{if(e.i!==8)slab(b,e,stone,e.l/2,5.58,e.l,.42,.5,0);});
  const gallery=rect(1.45,-.94,27.68,30.07);
  b.prism(0xe0ded6,gallery,5.73,7.74);
  for(let j=0;j<3;j++){
    const z=-10.94+j*10;
    roof(b,pale,1.45,z,27.79,10,7.74,9.36,0,0,glass);
  }
  // Conservatory glazing and the three glazed ridges facing the approach.
  const conservatory=rect(1.53,25.36,17.87,19.89);
  curtain(b,conservatory,.31,8.56,6,1.83,0x526977,0xc5ceca);
  for(let i=1;i<6;i++)b.box(0xa7afae,1.52,.31+i*1.375,35.43,17.97,.073,.18);
  for(let j=-5;j<=5;j++)b.box(0xb7bdbb,1.53+j*1.78,4.32,35.46,.078,7.88,.23);
  b.box(0xd0cebe,1.53,8.29,35.54,18.19,.68,.33);
  letters(b,'MENDEL ART GALLERY & CIVIC CONSERVATORY',0x544f46,1.53,8.27,35.72,0,.42,.439);
  for(let i=-1;i<=1;i++)roof(b,0x8a9f9d,1.53+i*5.95,25.36,19.94,5.95,8.56,10.02,Math.PI/2,0,0xadb8b5);
  band(b,conservatory,pale,8.28,.51,.59);
  edges(p,e=>{
    if(e.i===15||e.i===5){
      const n=Math.floor(e.l/2.3);
      for(let j=0;j<n;j++)panel(b,e,glass,(j+.5)*e.l/n,3.29,e.l/n-.16,3.92,.12);
      slab(b,e,pale,e.l/2,5.4,e.l,.31,.84,.31);
    }
  });
  curtain(b,rect(-.38,-23.86,10.41,16.3),5.73,7.24,1,1.72);
}
