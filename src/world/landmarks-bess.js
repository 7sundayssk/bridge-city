import { edges,rect,shade,TAU } from './landmarks-geometry.js';
import { band,windows,slab,panel,roof,archWindow } from './landmarks-facades.js';

const brick=0xa06e4e, ashlar=0xcbb897, limestone=0xb9ab91, dark=0x33363a, flashing=0x48494b, sash=0x514439;
function turret(b,x,z,r,base,cap,peak){
  b.post(limestone,x,z,base,cap,r,r,10);b.post(ashlar,x,z,base-1.5,base,.22,r+.05,10);
  for(const y of [base+.12,cap-2.48,cap-.33])b.post(ashlar,x,z,y,y+.28,r+.1,r+.1,10);
  b.post(dark,x,z,cap,peak,r+.18,.046,10);
  b.post(0x6a5141,x,z,peak-.1,peak+.63,.055);
  for(let j=0;j<8;j++){
    const a=j*TAU/8;
    b.use(1).box(0x47454a,x+r*.993*Math.cos(a),cap-1.45,z+r*.993*Math.sin(a),.068,1.36,r*.29,a);
  }
  b.use(0);
}
function rooms(b,p,base,hi,n,skip){
  windows(b,p,base,hi,n,3.69,{ratio:.294,tall:.464,colour:0x817d75,border:0xc59169,skip});
  edges(p,e=>{
    if(skip?.(e)||e.l<1.6)return;
    const bays=Math.max(1,Math.floor(e.l/3.69+.23)),pitch=e.l/bays,floor=(hi-base)/n;
    for(let i=0;i<bays;i++)for(let j=0;j<n;j++){
      const u=(i+.5)*pitch,y=base+(j+.52)*floor;
      panel(b,e,ashlar,u,y-floor*.24-.105,pitch*.43,.166,.14,0);
      panel(b,e,sash,u,y+.12,pitch*.34,.071,.116,0);
    }
  });
}
function dormer(b,e,u,y,recess,w,h,stone){
  const face=.22-recess,depth=stone?3.4:2.34,c=stone?ashlar:flashing;
  const [x,z]=e.at(u,face-depth/2);
  b.box(c,x,y+h/2,z,w,h,depth,e.a);
  panel(b,e,0x252b32,u,y+h*.55,w*.74,h*.76,face+.035,0);
  panel(b,e,0x999d99,u,y+h*.54,w*.51,h*.57,face+.07);
  slab(b,e,stone?ashlar:dark,u,y+h*.17,w+.2,.14,.31,face);
  roof(b,dark,x,z,depth+.3,w+.23,y+h,y+h+w*(stone?.87:.39),e.a+Math.PI/2,0,c);
  if(stone){
    slab(b,e,sash,u,y+h*.53,.079,h*.61,.08,face+.12);
    slab(b,e,ashlar,u,y+h+.45,w*.26,.42,.15,face+.15);
  }
}
function wing(b,p,x,z,a,ridge,skip,outer=-1){
  const lo=30,hi=outer<0?41.1:43.2,dx=Math.cos(a),dz=Math.sin(a);
  // two storeys of pale limestone, a balustraded course, then brick to the eaves
  b.prism(limestone,p,0,8.7);b.use(3).prism(brick,p,8.7,lo);b.use(0);
  band(b,p,ashlar,1.03,.39,.51);band(b,p,ashlar,5.01,.31,.44);band(b,p,ashlar,8.72,.5,.62);band(b,p,ashlar,9.62,.16,.42);
  edges(p,e=>{if(skip?.(e)||e.l<3)return;const n=Math.round(e.l/.62);for(let i=0;i<n;i++)slab(b,e,ashlar,(i+.5)*e.l/n,9.24,.2,.6,.2,.12);for(const s of[.32,e.l-.32])for(let y=10.4;y<lo-1.4;y+=1.5)slab(b,e,ashlar,s,y,.64,.7,.14,.05)}); // balusters and quoins
  band(b,p,dark,lo-.21,.43,.69);
  rooms(b,p,5.15,lo-.35,7,skip);
  const axis=([u,v])=>{
    const t=Math.min(ridge,Math.max(-ridge,(u-x)*dx+(v-z)*dz));
    return [x+t*dx,z+t*dz];
  };
  // Two pitches intersect along a continuous folded seam above each surveyed wall.
  edges(p,e=>{
    const slope=(s,t,y)=>{
      const [u,v]=e.at(s),[q,r]=axis([u,v]);
      return [u+(q-u)*t,y,v+(r-v)*t];
    };
    for(const [t,v,y,h,c] of [[0,.51,lo,hi-2.35,dark],[.51,1,hi-2.35,hi,flashing]]){
      const l=e.sign>0?0:e.l,r=e.l-l;
      const A=slope(l,t,y),B=slope(l,v,h),C=slope(r,v,h),D=slope(r,t,y);
      if(Math.hypot(B[0]-C[0],B[2]-C[2])<.001)b.face(c,A,B,D);
      else b.face(c,A,B,C,D);
    }
    if(skip(e)||e.l<3)return;
    const n=Math.max(1,Math.round(e.l/4.18));
    for(let j=0;j<n;j++){
      const s=e.l*(j+.5)/n;
      archWindow(b,e,s,.76,Math.min(2.19,e.l*.54),3.45,ashlar,0x524846,false,1);
      const stone=n>=5 && j%2===1 ||
        (n===3&&j===1&&outer>=0) || (n===4&&j===2&&outer<0);
      dormer(b,e,s,stone?28.43:30.46,stone?-.12:.17,stone?2.04:1.55,stone?5.48:2.47,stone);
      if(!stone){
        const pt=slope(s,.259,0),q=e.at(s),u=(pt[0]-q[0])*Math.cos(e.a)+(pt[2]-q[1])*Math.sin(e.a);
        const depth=Math.hypot(pt[0]-q[0],pt[2]-q[1]);
        if(Math.abs(u)<1.7)dormer(b,e,s+u,34.62,Math.max(.47,depth-.46),1.5,2.08,false);
      }
    }
    if(e.i===outer){
      // Gabled end bay and the two projecting tourelles at the wing tips.
      const [u,v]=e.at(e.l/2,-4.33);
      roof(b,dark,u,v,9.23,e.l-.67,30,43.83,e.a+Math.PI/2,1.97,brick);
      const [gx,gz]=e.at(e.l/2,-2.08);
      roof(b,dark,gx,gz,4.93,8.48,30,39.71,e.a+Math.PI/2,0,brick);
      for(const sign of [-1,1]){
        const [tx,tz]=e.at(e.l/2+sign*(e.l/2-1.04),-.76);
        turret(b,tx,tz,1.02,13.51,33.06,36.11);
      }
      for(const off of [-1.06,1.06])archWindow(b,e,e.l/2+off,31.11,1.2,3.35,ashlar,0x514d47,true,1,.48);
    }
  });
  b.rod(flashing,[x-dx*ridge,hi,z-dz*ridge],[x+dx*ridge,hi,z+dz*ridge],.17);
}
function keep(b){
  const p=rect(-3.94,8.09,17.22,16.66);
  b.use(3).prism(brick,p,13.51,50);b.use(0);
  rooms(b,p,14.56,40.56,7);
  for(const y of [39.93,41.14,48.72,49.85])band(b,p,ashlar,y,.37,.72);
  edges(p,e=>{
    for(let j=0;j<=10;j++)slab(b,e,ashlar,j*e.l/10,50.27,.83,.54,.56,0);
    for(const s of [1.05,e.l-1.05])slab(b,e,ashlar,s,31.76,.34,35.5,.54,.16);
    const mid=e.l/2;
    for(const h of [41.77,48.11])slab(b,e,0xc68f61,mid,h,e.l-2.73,.24,.22,.17);
    for(const side of [-1,1]){
      slab(b,e,0xd19a6c,mid+side*5.72,44.96,.26,6.4,.32,.09);
      for(let k=0;k<4;k++)slab(b,e,ashlar,mid+side*(2.49+k*.95),40.55,.31,.49,.26,.15);
    }
    slab(b,e,ashlar,e.l/2,44.93,3.3,5.19,.22,.08);
    archWindow(b,e,e.l/2,43.12,2.12,3.61,0xc79e76,0x575452,false,1,.26);
  });
  for(const [x,z] of p){
    b.post(ashlar,x,z,36.6,39.41,.15,1.33,10);
    turret(b,x,z,1.22,39.41,51.12,53.24);
  }
  const x=1.26,z=2.43;
  for(const [a,h,r,t,c] of [[49.3,52.76,4.65,4.65,brick],[52.76,53.25,4.97,4.97,ashlar],
    [53.25,54.13,4.78,3.69,dark],[54.13,59.6,3.69,1.35,dark],[59.6,63.84,1.35,.67,dark],
    [63.84,64.38,.79,.32,flashing],[64.38,65,.16,.08,0xc79e65]])b.post(c,x,z,a,h,r,t,8);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,u=Math.cos(a),v=Math.sin(a);
    b.rod(0x79716a,[x+u*3.73,54.14,z+v*3.73],[x+u*1.38,59.61,z+v*1.38],.087,.062,4);
    b.box(ashlar,x+4.54*u,51.55,z+4.54*v,.49,3.42,.49,a);
    const q=a+Math.PI/8;
    b.use(1).box(0x514848,x+4.35*Math.cos(q),51.51,z+4.35*Math.sin(q),.17,1.97,1.03,q);
    b.use(0);
  }
}
function riverside(b,ballroom,terrace){
  // Glazed roof over the river loggia, set back from its stone balustrade.
  b.use(1).box(0x66848a,18.3,15.09,-7.7,4.65,1.58,13.8);
  b.use(0).box(ashlar,18.3,15.94,-7.7,4.83,.18,14.03);
  for(let i=0;i<=11;i++)b.box(ashlar,20.64,15.08,-14.6+1.25*i,.16,1.68,.12);
  for(const [p,h] of [[ballroom,14.3],[terrace,16.54]]){
    b.use(3).prism(0x9d6b4c,p,0,h);b.use(0);
    for(const y of [1.08,5.64,h-2.05,h-.18])band(b,p,ashlar,y,.36,.69);
    edges(p,e=>{
      if(e.l<5.1)return;
      const n=Math.max(1,Math.round(e.l/6.51)),w=e.l/n;
      for(let j=0;j<n;j++){
        const s=w*(j+.5);
        const blank=(p===ballroom && (e.i===5 || (e.i===7&&j===1)));
        archWindow(b,e,s,.64,w*.73,3.89,0xc5916b,blank?0x88513a:0x433a36,false,2);
        slab(b,e,ashlar,s,2.83,w*.71,.16,.21,.18);
        if(blank){
          slab(b,e,brick,s,8.81,w*.69,5.33,.14,.19);
          slab(b,e,0xb98a63,s,8.81,w*.57,4.92,.15,.31);
        }else archWindow(b,e,s,6.63,w*.383,4.31,0xc5916b,0x534844,false,1);
        if(p===ballroom)for(const k of [-1,1])panel(b,e,0x645e54,s+k*w*.193,13.12,w*.25,1.14,.17);
        slab(b,e,0xc1865a,j*w,7.29,.65,13.84,.41,.12);
        slab(b,e,ashlar,j*w,12.14,1.03,.62,.66,.16);
      }
      for(let j=0;j<n*4;j++)slab(b,e,ashlar,(j+.5)*w/4,h+.48,.14,.93,.19,.02);
      slab(b,e,ashlar,e.l/2,h+.95,e.l,.15,.26,.04);
    });
  }
}
export function bess(b,{parts,p}){
  const [north,main,south,terrace,porch,ballroom]=parts;
  riverside(b,ballroom,terrace);
  wing(b,north,5.84,-34.5,-.776,11.4,e=>e.i>=5,1);
  wing(b,[...south.slice(0,4),p[1],...south.slice(4)],3.2,32.65,.78,11.7,e=>e.i>=9,5);
  wing(b,main,-8.48,-1.8,Math.PI/2,22.4,e=>[0,1,5,12,13].includes(e.i));
  keep(b);
  // Projecting river bay ties the central gable into the terrace below.
  const bay=rect(1.42,-6.78,6.87,15.27);
  b.use(3).prism(brick,bay,16.54,31.91);b.use(0);
  rooms(b,bay,16.74,31.6,4);
  band(b,bay,dark,31.78,.28,.54);
  roof(b,dark,.43,-6.78,9.34,15.73,31.93,43.78,0,2.99);
  edges(bay,e=>{
    if(e.i===1){
      dormer(b,e,e.l/2,29.28,-.24,2.51,6.91,true);
      for(const u of [2.87,e.l-2.87])dormer(b,e,u,32.08,.35,1.64,2.51,false);
    }
  });
  const front=rect(-17.71,-1.31,5.13,13.63);
  b.use(3).prism(brick,front,6.15,32.71);b.use(0);
  rooms(b,front,7.2,32.32,7);
  band(b,front,ashlar,32.47,.52,.72);
  roof(b,dark,-15.97,-1.31,9.42,14.18,32.71,40.37,0,0,brick);
  for(const z of [-7.59,4.96])turret(b,-19.54,z,1.12,6.11,33.44,38.62);
  archWindow(b,{at:(s,h)=>[-20.7-h,-1.31-s],sign:1,a:-Math.PI/2},0,33.42,3.27,4.21,ashlar,0x545356,true,2);
  for(const [x,z,y] of [[-12,-19,42.2],[-11,18,42.9],[8,-34,44.6],[6,33,44.6]]){
    b.box(brick,x,y-4,z,1.87,8,1.71);b.box(ashlar,x,y,z,2.18,.42,2.04);
    for(const s of [-1,1])b.post(sash,x+s*.47,z,y+.19,y+.8,.298);
  }
  b.prism(0x2d2b2c,porch,4.95,5.62);band(b,porch,0x1f1e20,5.62,.2,.5); // flat dark steel canopy
  for(const z of [-11,-5.4,3,8.41]){
    b.box(0x2d2b2c,-25.3,2.5,z,.3,5,.3);b.box(limestone,-25.3,.35,z,.8,.7,.8);
  }
  // carved stone bays up the street front, either side of the entrance
  for(const z of [-20.6,17.6]){const x=-19.2;b.post(ashlar,x,z,11.2,13.4,.3,1.5,8);b.post(limestone,x,z,13.4,27.2,1.46,1.46,8);for(const y of [13.5,16.9,20.3,23.7,27.1])b.post(ashlar,x,z,y,y+.34,1.64,1.64,8);for(let i=0;i<8;i++){const a=i*TAU/8;b.box(ashlar,x+1.44*Math.cos(a),27.75,z+1.44*Math.sin(a),.4,.7,.5,a)}
    for(let k=0;k<4;k++)for(const a of [Math.PI,Math.PI*.75,Math.PI*1.25])b.use(1).box(0x3f474c,x+1.36*Math.cos(a),15.4+k*3.4,z+1.36*Math.sin(a),.1,1.9,.72,a);b.use(0)}
  b.box(sash,-19.71,2.17,-1.33,.42,4.31,7.55);
  for(let i=-1;i<=1;i++)b.use(1).box(0x314651,-19.98,2.07,-1.33+i*2.27,.18,3.81,2.01);
  b.use(0);
}
