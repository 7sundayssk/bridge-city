import * as THREE from 'three';
import {isOpen,buildOpen} from './open.js';

// Dimensions in metres, followed by belt height, greenhouse stations (fractions
// of half-length), and the driver's hip point relative to the axle midpoint.
const shapes = {
  pickup: [5.86,2.04,1.94,3.65,1.75,.403,1.245,-.55,-.31,.34,.39,-.20],
  sedan:  [4.82,1.84,1.46,2.82,1.59,.327,.936,-.60,-.25,.30,.71,-.19],
  hatch:  [4.11,1.77,1.52,2.57,1.53,.309,.935,-.66,-.28,.65,.88,-.20],
  suv:    [4.97,1.97,1.81,2.94,1.68,.375,1.12,-.59,-.28,.66,.90,-.27],
  van:    [5.52,2.03,2.43,3.50,1.72,.355,1.17,-.81,-.57,.92,.97,-1.04],
  taxi:   [4.89,1.86,1.50,2.88,1.61,.333,.946,-.60,-.26,.33,.71,-.19],
  police: [5.02,1.93,1.52,3.02,1.66,.35,.98,-.59,-.27,.29,.69,-.21],
  bus:    [12,2.55,3.22,6.35,2.14,.488,1.20,-.977,-.945,.95,.978,-4.72],
  muscle: [4.86,1.94,1.39,2.87,1.66,.353,.963,-.48,-.19,.22,.69,.07],
  sport:  [4.48,1.96,1.25,2.66,1.67,.335,.838,-.68,-.22,.19,.76,-.13],
  semi:   [8.78,2.55,3.33,5.56,2.13,.53,1.76,-.67,-.58,-.18,-.15,-1.79],
  super:  [4.56,2.02,1.14,2.70,1.70,.348,.775,-.64,-.17,.13,.83,-.12],
  gt:     [4.74,1.95,1.27,2.80,1.66,.352,.865,-.35,-.05,.25,.74,.24],
  tuner:  [4.44,1.88,1.37,2.64,1.63,.338,.93,-.56,-.21,.31,.76,-.08],
  hotrod: [4.52,1.92,1.46,2.92,1.62,.39,.95,-.26,-.08,.30,.62,.42],
  lifted: [6.02,2.16,2.50,3.80,1.80,.55,1.76,-.55,-.31,.34,.39,-.20],
  monster:[5.70,2.50,3.24,3.50,1.86,.82,2.44,-.55,-.31,.34,.39,-.20],
  bigsuv: [5.72,2.07,1.97,3.36,1.75,.425,1.25,-.55,-.30,.76,.93,-.32],
  offroad:[4.86,2.00,2.08,2.92,1.68,.43,1.29,-.43,-.36,.90,.955,-.22]
};
export const NAMES={super:'Bridge City V10',gt:'Broadway GT',tuner:'Circle Drive Turbo',hotrod:'Eighth Street Hot Rod',lifted:'Lifted 4x4',monster:'Grid Road Monster',
  bigsuv:'Lake Season XL',offroad:'Bush Road 4x4',dirtbike:'Dirt bike',sportbike:'Sport bike',superbike:'Sunday Rocket',cruiser:'Cruiser motorcycle',quad:'Quad',sled:'Snowmobile'};
const COUPES=new Set(['sport','muscle','super','gt','tuner','hotrod']),PICKUPS=new Set(['pickup','lifted','monster']),SUVS=new Set(['suv','bigsuv','offroad']);
const templates = new Map();
const black=0x151a21, rubber=0x202126, steel=0x8d9aa5, chrome=0xd9e2e5, blue=0x164380;
const tau=Math.PI*2, lerp=THREE.MathUtils.lerp;
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const base = {vertexColors:true,side:THREE.DoubleSide};
const trimMat=new THREE.MeshStandardMaterial({...base,roughness:.51,metalness:.24});
const glassMat=new THREE.MeshPhysicalMaterial({...base,roughness:.12,clearcoat:.91,
  transparent:true,opacity:.69,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});

// Strips share vertices across smooth spans. Starting another strip splits
// normals along a crease without needing a normal-welding pass.
class Batch {
  p=[]; c=[]; i=[]; k=[];
  strip(rows,col,channel=0) {
    const color=new THREE.Color(col), n=rows[0].length;
    for(let j=0;j<rows.length;j++) for(let u=0;u<n;u++){
      const a=this.p.length/3;
      this.p.push(...rows[j][u]);this.c.push(color.r,color.g,color.b);this.k.push(channel);
      if(j && u) this.i.push(a-n-1,a-n,a, a-n-1,a,a-1);
    }
  }
  quad(a,b,c,d,col,k){this.strip([[a,b],[d,c]],col,k)}
  box(x,y,z,w,h,d,col,k){
    const ring=dy=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,y+dy*h/2,z+j*d/2]);
    const a=ring(-1),b=ring(1);
    this.quad(...a,col,k);this.quad(...b,col,k);
    for(let i=0;i<4;i++) {const j=(i+1)%4;this.quad(a[i],a[j],b[j],b[i],col,k)}
  }
  // Rectangular extrusions with a local basis for spokes, seams and pillars.
  beam(a,b,w,d,col,k){
    const dir=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).normalize();
    const r=new THREE.Vector3(Math.abs(dir.x)<.9?1:0,0,Math.abs(dir.x)<.9?0:1);
    const up=new THREE.Vector3().crossVectors(dir,r).normalize();
    r.crossVectors(up,dir).multiplyScalar(w/2);up.multiplyScalar(d/2);
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>new THREE.Vector3(...p).addScaledVector(r,i).addScaledVector(up,j).toArray());
    const l=ring(a),h=ring(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(l[i],l[j],h[j],h[i],col,k)}
    this.quad(...l,col,k);this.quad(...h,col,k);
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    for(const [name,values,size] of [['position',this.p,3],['color',this.c,3],['channel',this.k,1]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}

// Retro dot matrix lettering. Runs, rather than individual pixels, are quads.
const glyphs={P:'65644',O:'75557',L:'44447',I:'72227',C:'74447',E:'74747',T:'72222',A:'25755',
  X:'55255',D:'65556',N:'57775',W:'55572',S:'74717',K:'55655',Y:'55222',1:'26227',2:'71747',3:'71717',7:'71122',0:'75557'};
function label(batch,str,x,y,z,width,col,side=0,dir=1,k=0){
  const u=width/(str.length*4-1);
  const point=(i,j)=>side?[x,y+(2.5-j)*u,z+(i*u-width/2)*side]:[x+(i*u-width/2)*dir,y+(2.5-j)*u,z];
  for(let i=0;i<str.length;i++)for(let j=0;j<5;j++){
    const row=Number(glyphs[str[i]]?.[j]||0);
    for(let s=0;s<3;s++)if(row & (4>>s)){
      const a=i*4+s;
      while(s<2 && row&(4>>(s+1)))s++;
      const b=i*4+s+1;
      batch.quad(point(a,j),point(b,j),point(b,j+1),point(a,j+1),col,k);
    }
  }
}

function wheel(batch,x,y,z,sign,r,tyre,low,sport){
  const n=low?10:24,half=tyre/2;
  const point=(dx,rad,t)=>[x+sign*dx*half,y+r*rad*Math.cos(t),z+r*rad*Math.sin(t)];
  const lathe=(prof,col)=>{
    const rows=[];
    for(let i=0;i<=n;i++)rows.push(prof.map(([u,v])=>point(u,v,i*tau/n)));
    batch.strip(rows,col);
  };
  if(low){
    lathe([[-1,1],[1,1],[1,.58]],rubber);lathe([[1,.58],[1,0]],steel);return;
  }
  const rim=sport?.755:.65;
  lathe([[-.96,0],[-.96,.88],[-.78,.984],[-.59,1],[.59,1],[.78,.984],[.95,.915],[1,.77],[.95,rim]],rubber);
  for(const u of [-.48,0,.48])lathe([[u-.04,1.002],[u+.04,1.002]],0x0c0c10);
  lathe([[.95,rim],[1.005,rim-.025],[.93,rim-.082]],chrome);
  lathe([[.90,rim-.07],[.90,0]],0x353b42);
  lathe([[.91,.43],[.91,.2]],steel);
  lathe([[1.02,.18],[1.02,0]],chrome);
  for(let i=0;i<(sport?10:6);i++){
    const t=i*tau/(sport?10:6);
    batch.quad(point(1,.15,t-.26),point(.98,rim-.06,t-.01),point(.98,rim-.06,t+.17),point(1,.15,t+.26),chrome);
  }
}

function build(type,low){
  const [length,width,height,wheelbase,track,r,belt,af,bf,cf,df,hip]=shapes[type];
  const bus=type==='bus',truck=type==='semi',pickup=PICKUPS.has(type),van=type==='van',suv=SUVS.has(type),monster=type==='monster';
  const coupe=COUPES.has(type), utility=pickup||truck||bus||van||suv;
  const W=monster?1.0:width/2,L=length/2,B=wheelbase/2,A=L*af,D=L*df,F=L*bf,R=L*cf;
  const seat={x:-W*(bus?.63:.46),y:bus?1.12:truck?1.54:belt-(coupe?.48:.47),z:hip};
  const spec={length,width,height,wheelbase,track,wheelRadius:r,seat,doorL:{x:-W-.42,z:hip}};
  const paint=new Batch(),detail=new Batch(),glass=low?detail:new Batch(),lamps=low?detail:new Batch();
  const white=0xffffff, sill=monster?1.3:r*(utility?.76:.55), arch=r*1.15, lip=utility?.043:.031;
  const roof=height-(bus?.22:truck?.38:coupe?.089:.056);
  const roofW=W*(bus||van||truck?.93:coupe?.715:pickup?.839:.799);
  const tint=low?0x203647:0x345366;
  const tireWidth=Math.min(width-track+.012,r*.72);
  const end=z=>Math.max(0,Math.abs(z/L)-.825)/.175;
  const wide=z=>W*(1-(bus?.025:utility?.062:.093)*end(z)**2);
  const shoulder=z=>belt-(z<0?(utility?.077:type==='super'?.30:coupe?.192:.149):.049)*end(z)**1.5;
  const dome=z=>pickup||coupe?Math.sin(Math.PI*THREE.MathUtils.clamp((z+L)/(A+L),0,1))*(pickup?.077:.047):0;
  const under=z=>{
    const d=Math.abs(Math.abs(z)-B);
    return d>arch+1e-5?sill:Math.max(sill,r+Math.sqrt(Math.max(0,arch*arch-d*d)));
  };
  const stations=[-L,-.94*L,A,D,L,.94*L];
  if(!low)stations.push(-.85*L,.85*L,0,F,R,hip,-.984*L,.984*L);
  for(const a of [-B,B]){
    const n=low?5:14;
    stations.push(a-arch-.033,a+arch+.033);
    for(let i=0;i<=n;i++)stations.push(a-arch*Math.cos(Math.PI*i/n));
  }
  const zs=stations.sort((a,b)=>a-b).filter((z,i,a)=>i===0||z-a[i-1]>.0001);
  for(const s of [-1,1]){
    const rows=zs.map(z=>{
      const h=shoulder(z), w=s*wide(z), b=under(z),m=h-b;
      return low?[[w,b,z],[w,h-.05,z],[w*.92,h,z]]:
        [[w*.947,b,z],[w*.977,b+.11*m,z],[w*.994,b+.23*m,z],[w,b+.61*m,z],
         [w*.998,h-.104,z],[w*1.004,h-.085,z],[w*.996,h-.061,z],[w*.982,h-.031,z],[w*.954,h-.008,z],[w*.916,h,z]];
    });
    paint.strip(rows,white);
    for(const a of [-B,B]){
      const rim=[],well=[],flare=[];
      for(const z of zs)if(Math.abs(z-a)<=arch+.034){
        const y=under(z),x=s*wide(z);
        well.push([[x*(low?1:.947),y,z],[x*.62,y,z],[x*.62,sill,z]]);
        const angle=Math.atan2(Math.max(0,y-r),z-a);
        const band=(d,xmul)=>[x*xmul,y+d*Math.sin(angle),z+d*Math.cos(angle)];
        rim.push([band(0,.946),band(.002,1.026),band(lip,1.032)]);
        flare.push([band(lip,1.032),band(lip+.021,1.032),band(lip+.12,.983)]);
      }
      detail.strip(well,black);
      if(!low){
        detail.strip(rim,utility?0x323840:0x343b46);
        if(pickup||suv||truck)paint.strip(flare,white);
      }
    }
  }
  // Slightly crowned bonnet and trunk with separate edge normals.
  for(const front of [true,false]){
    if(!front&&(pickup||truck))continue;
    const span=zs.filter(z=>front?z<=A:z>=D);
    paint.strip(span.map(z=>(low?[-1,0,1]:[-1,-.85,-.69,-.57,-.49,0,.49,.57,.69,.85,1]).map(u=>
      [wide(z)*u*(low?.92:.916),shoulder(z)+(.04*(1-u*u))*(front?(z+L)/(A+L):(L-z)/(L-D))+
        (front?dome(z)*(Math.abs(u)<.55?1:Math.abs(u)<.67?.24:0):0),z])),white);
  }
  for(const z of [-L,L]){
    const h=shoulder(z),w=wide(z);
    paint.strip([[-w*.977,-w*.997,-w*.916],[w*.977,w*.997,w*.916]].map(v=>
      [[v[0],sill,z],[v[1],h-.065,z],[v[2],h,z]]),white);
    if(low)detail.box(0,sill+.084,z,1.91*w,.168,.09,utility?steel:black);
    else{
      const sign=Math.sign(z);
      // Wrap the impact beam around the corners, with a raised centre step.
      const wrap=[-1,-.98,-.914,-.73,-.43,.43,.73,.914,.98,1].map(t=>{
        const k=Math.abs(t),x=w*t*1.032;
        const dz=sign*(.063-.269*Math.max(0,k-.9)*10);
        const y=sill+(pickup&&k<.5?.039:0);
        return [[x*.96,y-.022,z+dz*.72],[x,y+.023,z+dz],[x,y+.139,z+dz],[x*.977,y+.178,z+dz-.064*sign]];
      });
      detail.strip(wrap,utility?steel:0x24272a);
      detail.box(0,sill-.009,z,1.61*w,.061,.093,black);
      for(const side of [-1,1])detail.box(side*w*.976,sill+.083,z-sign*.174,.117,.137,.299,utility?steel:black);
    }
  }
  detail.box(0,sill,0,1.29*W,.075,1.96*L,black);

  const sideBase=z=>wide(z)*.931, waist=z=>shoulder(z)+.006;
  const roofEdge=roof-.054;
  const win=(s,z,top)=>top?[s*roofW,roofEdge,z]:[s*sideBase(z),waist(z),z];
  const roofRows=(low?[F,R]:[F,F+.092,lerp(F,R,.47),R-.088,R]).map(z=>{
    const c=(z-F)/(R-F);
    return (low?[-1,0,1]:[-1,-.988,-.927,-.72,0,.72,.927,.988,1]).map(t=>
      [t*roofW,roofEdge+.054*(1-Math.pow(t,8))+(height-roof)*4*c*(1-c)*(1-t*t)*(bus||truck?.05:1),z]);
  });
  paint.strip(roofRows,white);
  for(const [a,b] of [[A,F],[D,R]]){
    const solid=a===D&&(truck||van);
    const points=(low?[-1,1]:[-1,-.91,-.5,0,.5,.91,1]).map(u=>{
      const bow=1-u*u;
      return [[u*sideBase(a),waist(a)+.034*bow,a],[u*roofW,roofEdge+.054*(1-u**8),b]];
    });
    (solid?paint:glass).strip(points,solid?white:tint);
  }
  for(const s of [-1,1]){
    const a=win(s,A),b=win(s,F,true),c=win(s,R,true),d=win(s,D);
    const split=truck?1:van?.441:coupe?.68:pickup?.52:.50;
    const bays=bus?(low?4:10):truck?1:van?2:coupe?2:3;
    const cut=i=>i===0?[a,b]:i===bays?[d,c]:bus?[mix(a,d,i/bays),mix(b,c,i/bays)]:
      [mix(a,d,i===1?split:.828),mix(b,c,i===1?split:.91)];
    for(let i=0;i<bays;i++){
      const [p,q]=cut(i),[v,u]=cut(i+1),solid=van&&i===1;
      (solid?paint:glass).quad(p,q,u,v,solid?white:tint);
      if(!low)detail.beam(p,q,.044,i?.079:.052,black);
      if(i && low)detail.quad(p,q,mix(q,u,.06),mix(p,v,.06),black);
    }
    if(!low){
      paint.beam(a,b,.072,.081,white);
      paint.beam(c,d,.083,utility?.131:.17,white);
      detail.beam(a,d,.055,.042,black);
      detail.beam(b,c,.036,.039,black);
      // Lean the outer skin off the glazing to avoid coplanar C pillars.
      if(!bus&&!truck&&!van){
        const [p,q]=cut(bays-1);
        const r=mix(p,d,coupe?.31:.53),t=mix(q,c,coupe?.24:.48);
        r[0]+=s*.023;t[0]+=s*.022;
        paint.quad(r,t,c,d,white);
      }
      const mirrorZ=lerp(A,F,.51),my=waist(A)+.13;
      detail.beam([s*W*.896,my-.074,mirrorZ],[s*(W+.145),my,mirrorZ],.058,.059,black);
      detail.box(s*(W+.118),my,mirrorZ,.213,truck||bus?.294:.138,.156,black);
      detail.box(s*(W+.118),my,mirrorZ+.081,.183,truck||bus?.252:.105,.012,steel);
      if(!bus){
        const seam=(z,t)=>[s*(wide(z)*(.997+.004*Math.sin(Math.PI*t))+.004),
          lerp(shoulder(z)-.029,Math.max(under(z)+.078,sill+.09),t),z];
        const cuts=[Math.max(A+.043,-B+arch+.055),cut(1)[0][2]];
        if(!coupe&&!truck)cuts.push(Math.min(D-.064,B-arch-.018));
        if(truck)cuts[1]=D-.1;
        for(let j=0;j<cuts.length;j++){
          const z=cuts[j];
          if(j&&z<=cuts[j-1])continue;
          for(let k=0;k<3;k++)detail.beam(seam(z,k/3),seam(z,(k+1)/3),.014,.012,black);
          if(j){
            detail.beam(seam(cuts[j-1],1),seam(z,1),.017,.016,black);
            detail.box(s*(wide(z-.16)+.009),belt-.145,z-.16,.039,.042,.185,chrome);
          }
        }
      }
      if(utility&&!bus){
        detail.box(s*W,sill+.015,0,.151,.083,2*(B-arch-.14),black);
        detail.box(s*(W+.072),sill+.021,0,.025,.029,2*(B-arch-.22),steel);
      }
      if(pickup||van||suv){
        detail.beam([s*W*.935,belt+.032,A],[s*W*.934,belt+.032,D],.034,.029,steel);
        const railX=s*roofW*.83;
        if(!pickup)detail.beam([railX,roof+.065,F+.22],[railX,roof+.065,R-.15],.055,.063,black);
        if(!pickup)for(const z of [F+.29,R-.21])detail.box(railX,roof+.017,z,.074,.084,.18,black);
      }
    }
  }
  // The pickup's cargo box is an open tub with a ribbed bed and capped rails.
  if(pickup||truck){
    const start=D+.03,len=L-start,mid=(start+L)/2,baseY=belt-(truck?.41:.31);
    detail.box(0,baseY,mid,1.88*W,.068,len-.025,black);
    for(const s of [-1,1]){
      detail.box(s*W*.86,belt-.158,mid,.158,.33,len,black);
      detail.box(s*W*.908,belt+.012,mid,.15,.045,len,0x333941);
      if(!low){
        detail.box(s*W*.738,baseY+.105,B,.263,.217,r*2.49,black);
        detail.box(s*(W+.003),belt-.35,D+.028,.014,.68,.019,black);
      }
    }
    detail.box(0,belt-.16,start,1.85*W,.33,.062,black);
    if(!low){
      for(let i=-6;i<=6;i++)detail.box(i*.103,baseY+.04,mid,.043,.023,len-.07,0x373c42);
      detail.box(0,belt-.131,L+.008,.34,.082,.035,black);
      if(pickup){
        detail.box(0,belt-.021,L+.016,W*1.75,.054,.055,black);
        for(const s of [-1,1]){
          detail.box(s*W*.571,belt-.365,L+.014,.014,.645,.026,black);
          detail.box(s*W*.744,belt-.253,L+.016,.332,.469,.027,0x59191b);
          lamps.box(s*W*.74,belt-.298,L+.055,.246,.043,.014,chrome,1);
          detail.box(s*.466,sill+.105,L+.07,.139,.056,.026,black);
          detail.box(s*.707,belt-.592,L+.025,.217,.056,.023,steel);
          detail.box(s*W,belt-.163,-B+.355,.038,.075,.199,chrome);
        }
        detail.box(0,belt-.646,L+.017,1.156,.026,.033,0x363c45);
        detail.box(0,belt-.542,L+.015,1.119,.081,.029,steel);
        detail.box(0,roof-.09,R+.042,.452,.088,.092,black);
        lamps.box(0,roof-.09,R+.091,.374,.047,.015,0xdd3131,2);
      }
      detail.box(0,belt-.312,L+.015,.151,.096,.031,chrome);
      detail.box(0,sill-.102,L,.149,.161,.168,black);
      for(const s of [-1,1])detail.box(s*.68,sill-.065,L-.08,.131,.102,.24,steel);
    }
    if(truck){
      const h=height-belt-.14;
      detail.box(0,belt+h/2,mid,width*.986,h,len-.12,0xa99c83);
      detail.box(0,height-.15,mid,width,.11,len,0x374d40);
      if(!low)for(const s of [-1,1])for(let j=0;j<=8;j++)
        detail.box(s*W,belt+h/2,start+.1+j*(len-.2)/8,.08,h,.067,chrome);
    }
  }

  const nose=shoulder(-L),lampY=nose-(utility?.177:.131),grillH=(nose-sill)*(utility?.581:.407);
  const own=type==='super'||type==='gt'||type==='hotrod'||type==='offroad'; // these draw their own face in extras()
  if(!own)detail.box(0,lampY-grillH*.29,-L-.012,W*1.037,grillH,.049,black);
  for(const s of [-1,1]){
    const x=s*W*.70;
    if(!own)lamps.box(x,lampY,-L-.044,W*.345,utility?.158:.094,.046,0xfff4da,1);
    lamps.box(s*W*.755,belt-.204,L+.026,W*.258,pickup||van||bus?.316:.119,.043,0xd52827,2);
    if(!low){
      if(!own){detail.box(x,lampY,-L-.019,W*.409,utility?.212:.146,.041,0x31383d);
      lamps.box(x,lampY+.069,-L-.072,W*.33,.022,.01,0xf6ffff,1);
      lamps.box(s*W*.859,lampY-.015,-L-.073,.039,.123,.014,0xff991f,1);}
      lamps.box(s*W*.755,belt-.238,L+.053,W*.201,.035,.013,0xff7141,2);
      detail.box(s*W*.661,sill+.103,-L-.052,.185,.074,.02,black);
      lamps.box(s*W*.661,sill+.103,-L-.066,.13,.048,.012,chrome,1);
    }
  }
  if(!low){
    if(!own)for(let i=0;i<5;i++)detail.box(0,lampY+(.13-i*.194)*grillH,-L-.041,W*.992,pickup?.036:.016,.016,steel);
    if(pickup||truck){
      // Chrome grille surround, black mesh inserts, split LED signatures.
      const gy=lampY-grillH*.29;
      for(const s of [-1,1]){
        detail.box(s*W*.534,gy,-L-.045,.041,grillH+.044,.046,chrome);
        detail.box(0,gy+s*grillH*.5,-L-.045,W*1.097,.039,.046,chrome);
        detail.box(s*W*.713,gy+.029,-L-.031,W*.338,.389,.041,0x252a35);
        lamps.box(s*W*.694,lampY-.167,-L-.066,W*.26,.055,.018,0xffefc4,1);
        lamps.box(s*W*.844,lampY-.101,-L-.078,.025,.191,.012,0xffa126,1);
        detail.box(s*W*.685,sill+.116,-L-.076,.22,.076,.034,black);
        lamps.box(s*W*.685,sill+.116,-L-.096,.142,.041,.011,chrome,1);
        detail.box(s*.349,sill+.106,-L-.086,.129,.051,.052,0x424850);
        detail.box(s*.349,sill+.1,-L-.122,.076,.032,.036,chrome);
      }
      for(let i=-6;i<=6;i++)detail.box(i*.075,gy,-L-.038,.011,grillH*.96,.009,0x515961);
      detail.box(0,sill+.24,-L-.038,.759,.069,.059,black);
    }else if(coupe){
      detail.box(0,sill+.028,-L-.052,W*1.86,.044,.092,black);
      for(const s of [-1,1]){
        detail.box(s*W*.72,sill+.137,-L-.071,.238,.112,.012,black);
        detail.box(s*.549,sill+.079,L+.088,.222,.109,.15,steel);
        detail.box(s*.549,sill+.079,L+.166,.181,.078,.012,black);
        const x=s*(W+.014);
        detail.quad([x,sill+.144,.49],[x,belt-.261,.63],[x,belt-.247,.816],[x,sill+.134,.676],black);
      }
      if(type==='muscle'){
        for(const s of [-1,1])detail.box(s*.494,belt+.026,L-.182,.091,.139,.142,black);
        paint.box(0,belt+.096,L-.152,W*1.68,.054,.196,white);
      }
    }
    for(const side of [-1,1]){
      const a=side*W*.41;
      detail.beam([a-.31*W,belt+.058,A-.018],[a+.276*W,belt+.124,A+.037],.019,.026,black);
    }
    if(!own){detail.box(0,lampY-.048,-L-.061,.162,.095,.031,chrome);
    detail.box(0,lampY-.048,-L-.079,.11,.049,.012,blue);}
    const py=sill+.144;
    detail.box(0,py,L+.063,.344,.17,.017,0xf4f6eb);
    detail.box(0,py+.063,L+.075,.321,.016,.008,0x127947);
    label(detail,'SK 721',0,py-.012,L+.076,.281,0x006731);
    for(const s of [-1,1]){
      const x=s*(bus?.63:.464)*W;
      for(const z of [hip,hip+.87]){
        if(z>R+.1)continue;
        detail.box(x,seat.y-.071,z,.475,.142,.49,0x272831);
        detail.beam([x,seat.y,z+.186],[x,Math.min(seat.y+.573,roof-.27),z+.283],.472,.143,0x24252b);
        detail.box(x,Math.min(seat.y+.68,roof-.173),z+.288,.255,.196,.133,black);
      }
    }
    detail.box(0,belt-.07,A+.21,W*1.78,.182,.421,black);
    const rim=t=>[seat.x+.179*Math.cos(t),seat.y+.388+.15*Math.sin(t),hip-.41-.089*Math.sin(t)];
    for(let i=0;i<14;i++)detail.beam(rim(tau*i/14),rim(tau*(i+1)/14),.024,.025,black);
    detail.box(seat.x,seat.y+.39,hip-.41,.189,.095,.062,black);
    detail.box(0,belt-.05,D-.04,W*1.72,.118,.2,black);
    lamps.box(0,belt+.059,D-.014,.283,.038,.052,0xeb2d22,2);
  }
  if(type==='police'||type==='taxi'){
    const cop=type==='police';
    for(const s of [-1,1]){
      const x=s*(W+.006);
      detail.box(x,belt-.338,0,.013,cop?.306:.091,B*1.39,cop?blue:black);
      if(!low&&cop)label(detail,'POLICE',x+s*.009,belt-.338,-.12,1.08,white,-s);
      if(!low&&!cop)for(let i=-12;i<=12;i++)detail.box(x,belt-.337+(i%2===0?.067:-.067),i*.081,.014,.047,.077,black);
    }
    detail.box(0,height+.042,0,cop?1.29:.56,.083,.249,black);
    if(cop){
      for(const s of [-1,1])lamps.box(s*.317,height+.132,0,.604,.109,.237,s<0?0xef2427:0x236cff,s<0?3:4);
      if(!low)label(detail,'POLICE',0,belt-.212,L+.008,.814,blue);
    }else{
      lamps.box(0,height+.124,0,.537,.166,.208,0xffdc66,5);
      if(!low)label(detail,'TAXI',0,height+.124,-.107,.387,black,0,-1);
    }
  }
  if(bus){
    detail.box(0,roof+.077,0,1.78,.192,5.6,0xc4cbce);
    detail.box(0,roof-.285,F-.053,2.29,.422,.082,black);
    if(!low)label(lamps,'1 DOWNTOWN',0,roof-.282,F-.101,2.014,0xffb63a,0,-1,5);
    for(const s of [-1,1]){
      const x=(W+.017)*s;
      for(let j=0;j<(low?8:32);j++){
        const count=low?8:32;
        const point=(i,h)=>{
          const z=-L*.825+1.65*L*i/count;
          const y=.716-.275*Math.sin(i/count*5.1-.62);
          const over=Math.max(0,1-Math.abs(Math.abs(z)-B)/1.52);
          return [x,lerp(y,1.104,Math.min(1,over*1.7))+h*(1-over*.76),z];
        };
        for(const [h,col] of [[.16,blue],[0,0x169c77]])detail.quad(point(j,h),point(j+1,h),point(j+1,h+.147),point(j,h+.147),col);
      }
      if(!low && s>0)for(const z of [-4.55,.91]){
        detail.box(x,1.401,z,.049,2.214,1.171,black);
        for(const d of [-1,1])detail.box(x+.03,1.608,z+d*.28,.013,1.598,.473,0x304659);
      }
    }
  }
  extras(type,low,{paint,detail,glass,lamps,W,L,B,A,D,F,R,r,belt,roof,roofW,height,sill,track,nose,white});
  const wheels=[];
  for(let i=0;i<4;i++){
    const s=i%2?1:-1;
    if(low)wheel(detail,s*track/2,r,i<2?-B:B,s,r,tireWidth,true,coupe);
    else if(i<2){
      const batch=new Batch();wheel(batch,0,0,0,s,r,tireWidth,false,coupe);
      wheels.push(batch.geometry());
    }
  }
  return {spec,paint:paint.geometry(),detail:detail.geometry(),wheels,
    glass:low?null:glass.geometry(),lamps:low?null:lamps.geometry()};
}

// What makes the special ones special: wings, blowers, light bars, axles, racks.
function extras(type,low,q){
  const {paint,detail,lamps,W,L,B,A,D,F,R,r,belt,roof,roofW,height,sill,track,nose,white}=q,sides=[-1,1];
  const wing=(y,z,w,chord,col)=>{const b=col===white?paint:detail;b.quad([-w,y,z-chord/2],[w,y,z-chord/2],[w,y+.045,z+chord/2],[-w,y+.045,z+chord/2],col);b.quad([-w,y-.028,z-chord/2],[w,y-.028,z-chord/2],[w,y+.03,z+chord/2],[-w,y+.03,z+chord/2],col);for(const s of sides)b.box(s*w,y+.01,z,.022,.17,chord*1.15,col)};
  const lightbar=(y,z,w)=>{detail.box(0,y,z,w,.10,.08,black);for(let i=0;i<(low?1:8);i++)lamps.box(low?0:(i-3.5)*w/8.4,y,z-.046,low?w*.94:w/9.6,.07,.012,0xfff4da,1)};
  // Round lamp facing forward
  const disc=(b,x,y,z,rad,col,ch=0)=>{const n=low?6:16,a=q=>Array.from({length:n+1},(_,i)=>{const t=i/n*Math.PI*2;return[x+Math.cos(t)*rad*q,y+Math.sin(t)*rad*q,z+(1-q)*.0]});b.strip([a(1),a(.01)],col,ch);b.strip([a(.01),a(1)],col,ch)};
  if(type==='super'){
    // low wedge: two swept LED blades over big black intakes
    for(const s of sides){lamps.quad([s*W*.36,nose-.075,-L-.012],[s*W*.90,nose-.030,-L-.006],[s*W*.90,nose-.075,-L-.008],[s*W*.42,nose-.105,-L-.014],0xfff4da,1);
      detail.box(s*W*.62,nose-.075,-L+.004,W*.62,.105,.022,black);detail.quad([s*W*.30,sill+.02,-L-.03],[s*W*.94,sill+.02,-L-.02],[s*W*.88,nose-.16,-L-.022],[s*W*.42,nose-.19,-L-.028],black);if(!low)detail.beam([s*W*.62,sill+.02,-L-.05],[s*W*.68,nose-.17,-L-.045],.03,.03,white)}
    if(!low)disc(detail,0,nose-.10,-L-.012,.045,0xf4c430);
    wing(belt+.27,L-.20,W*.84,.30,black);for(const s of sides){detail.beam([s*.42,belt-.05,L-.34],[s*.42,belt+.27,L-.20],.03,.10,black);
      detail.quad([s*(W+.012),sill+.10,.30],[s*(W+.012),belt-.14,.62],[s*(W+.012),belt-.10,1.02],[s*(W+.012),sill+.16,.74],black);
      paint.quad([s*.10,belt+.052,-L*.90],[s*.26,belt+.052,-L*.90],[s*.30,belt+.075,A+.02],[s*.12,belt+.085,A+.02],white);
      if(!low){for(const x of[.13,.27])detail.box(s*x,sill+.20,L+.07,.10,.10,.10,chrome);for(let i=0;i<4;i++)detail.box(s*(.15+i*.17),sill-.02,L+.02,.022,.15,.30,black)}
      lamps.box(s*W*.48,belt-.19,L+.064,W*.80,.026,.012,0xff2a22,2)}
    for(let i=0;i<(low?2:5);i++)detail.box(0,belt+.16-i*.035,R+.34+i*.17,W*(1.02-i*.05),.02,.10,black);detail.box(0,sill-.03,-L-.06,W*1.94,.025,.24,black)
  }else if(type==='gt'){
    detail.box(0,(nose+sill)/2+.01,-L-.012,W*1.02,(nose-sill)*.50,.04,black);for(const s of sides){detail.box(s*W*.74,nose-.115,-L-.004,W*.36,.115,.03,0x23272c);disc(lamps,s*W*.66,nose-.115,-L-.024,.045,0xfff4da,1);disc(lamps,s*W*.83,nose-.115,-L-.024,.045,0xfff4da,1)}
    if(!low)for(let i=0;i<5;i++)detail.box(0,sill+(nose-sill)*(.36+i*.09),-L-.036,W*.96,.012,.012,chrome);
    paint.box(0,belt+.055,L-.10,W*1.5,.03,.14,white);for(const s of sides){detail.box(s*.36,belt+.055,-L*.52,.20,.028,.42,black);if(!low){detail.box(s*.52,sill+.08,L+.10,.16,.09,.12,chrome);for(let i=0;i<3;i++)detail.box(s*(W+.006),belt-.22-i*.05,-B+.62,.012,.022,.24,black)}}
  }else if(type==='tuner'){
    wing(belt+.36,L-.18,W*.92,.32,black);for(const s of sides){detail.beam([s*.5,belt,L-.24],[s*.5,belt+.36,L-.18],.03,.08,black);detail.box(s*W,sill-.02,0,.09,.09,2*B-.9,black);lamps.box(s*(W-.05),sill-.075,0,.03,.03,2*B-.8,0x31e6ff,5);
      detail.quad([s*(W+.008),sill+.16,-.9],[s*(W+.008),sill+.30,-.9],[s*(W+.008),belt-.10,1.3],[s*(W+.008),belt-.26,1.3],0xf4c430)}
    paint.box(0,belt+.09,-L*.52,.50,.10,.44,white);detail.box(0,belt+.095,-L*.52-.225,.42,.07,.012,black);detail.box(0,sill-.02,-L-.08,W*1.9,.03,.26,black);
  }else if(type==='hotrod'){
    detail.box(0,nose-.20,-L-.012,W*.92,.24,.05,black);for(const s of sides){disc(detail,s*W*.72,nose-.17,-L-.028,.125,chrome);disc(lamps,s*W*.72,nose-.17,-L-.034,.10,0xfff4da,1);detail.box(s*W*.47,nose-.20,-L-.04,.03,.27,.04,chrome)}
    for(const y of[-.075,-.325])detail.box(0,nose+y,-L-.04,W*.96,.03,.04,chrome);if(!low)for(let i=-5;i<=5;i++)detail.box(i*.075,nose-.20,-L-.042,.016,.23,.02,chrome);
    const z=-L*.52;detail.box(0,belt+.07,z,.54,.20,.74,0x4a5058);detail.box(0,belt+.24,z,.34,.18,.56,chrome);if(!low)for(let i=0;i<7;i++)detail.box(0,belt+.24,z-.24+i*.08,.36,.19,.018,steel);
    detail.box(0,belt+.40,z-.04,.42,.14,.34,0xb3262a);detail.box(0,belt+.40,z-.215,.36,.09,.012,black);
    for(const s of sides){for(let i=0;i<4;i++)detail.beam([s*.27,belt+.04,z-.24+i*.16],[s*(W+.05),sill+.18,z-.02+i*.16],.055,.055,chrome);detail.beam([s*(W+.05),sill+.14,z],[s*(W+.05),sill+.08,B-.62],.10,.10,chrome);
      for(let i=0;i<5;i++){const a=-L*.80+i*.10,y=belt-.12-i*.055;detail.quad([s*(W+.010),y,a+.12],[s*(W+.010),y-.05,a+.12],[s*(W+.010),y-.035,.15+(i%2)*.42],[s*(W+.010),y-.030,.16+(i%2)*.42],i%2?0xf6c12d:0xf0641e)}}
  }else if(type==='lifted'||type==='monster'){
    lightbar(roof+.12,F+.10,roofW*1.7);const y=belt+.44;for(const s of sides){detail.beam([s*W*.80,belt-.05,D+.20],[s*W*.72,y,D+.24],.07,.07,black);detail.beam([s*W*.72,y,D+.24],[s*W*.80,belt,D+1.0],.06,.06,black);
      detail.beam([s*W*.55,sill-.04,-L-.16],[s*W*.55,belt-.16,-L-.15],.07,.07,black);if(type==='lifted'){detail.beam([s*W*.66,belt-.05,D+.13],[s*W*.66,roof+.24,D+.13],.11,.11,chrome);detail.box(s*(W+.02),sill-.10,0,.17,.05,2*B-1.5,black)}
      detail.beam([s*.42,r+.02,-L*.9],[s*.42,r+.02,L*.9],.09,.12,0x343a42)}
    detail.beam([-W*.72,y,D+.24],[W*.72,y,D+.24],.07,.07,black);detail.beam([-W*.55,belt-.16,-L-.15],[W*.55,belt-.16,-L-.15],.07,.07,black);for(const s of sides)lamps.box(s*W*.3,y+.09,D+.20,.17,.13,.09,0xfff4da,1);
    for(const z of[-B,B]){detail.beam([-track/2,r,z],[track/2,r,z],.13,.13,steel);detail.box(0,r,z,.34,.30,.34,black);for(const s of sides)for(const o of[-.14,.14])detail.beam([s*.62,r+.06,z+o],[s*.52,sill+.22,z+o*2.6],.07,.07,type==='monster'?0xf0b429:0xc83a2a)}
    if(type==='monster'){for(const s of sides)for(let i=0;i<6;i++){const a=-L*.86+i*.13,h=belt-.10-i*.075;detail.quad([s*(W+.012),h,a],[s*(W+.012),h-.07,a],[s*(W+.012),h-.05,.35+(i%2)*.8],[s*(W+.012),h-.04,.36+(i%2)*.8],i%2?0xf6c12d:0x39c26d)}}
  }else if(type==='bigsuv'){
    for(const s of sides){detail.box(s*(W+.03),sill-.03,0,.16,.045,2*B-1.05,chrome);detail.box(s*W*.99,sill+.22,0,.025,.05,2*B-1.0,chrome)}detail.box(0,roof+.03,R+.04,roofW*1.7,.035,.24,black)
  }else if(type==='offroad'){
    detail.box(0,nose-.27,-L-.012,W*1.80,.36,.04,0x23282d);for(let i=-3;i<=3;i++)paint.box(i*.135,nose-.27,-L-.036,.075,.30,.02,white);for(const s of sides){disc(detail,s*W*.72,nose-.27,-L-.036,.145,chrome);disc(lamps,s*W*.72,nose-.27,-L-.042,.12,0xfff4da,1);lamps.box(s*W*.95,nose-.27,-L-.034,.05,.12,.02,0xff991f,1)}
    lightbar(roof+.16,F-.02,roofW*1.6);for(let i=0;i<(low?2:7);i++)detail.box(0,roof+.12,F+.25+i*(R-F-.4)/(low?1:6),roofW*1.8,.03,.04,black);for(const s of sides){detail.box(s*roofW*.92,roof+.14,(F+R)/2,.04,.05,R-F-.2,black);detail.box(s*(W+.02),sill-.03,0,.15,.05,2*B-1.0,black)}
    detail.box(roofW*.45,roof+.25,.5,.34,.22,.5,0xc8412d);detail.beam([W*.94,belt-.05,A-.12],[W*.88,roof+.12,F-.04],.075,.075,black);
    const n=low?10:22,c=[0,belt-.02,L+.03],ring=(rad,z)=>Array.from({length:n+1},(_,i)=>{const t=i/n*tau;return[Math.cos(t)*rad,c[1]+Math.sin(t)*rad,c[2]+z]});detail.strip([ring(.38,0),ring(.40,.05),ring(.40,.17),ring(.36,.22),ring(.24,.22)],rubber);detail.strip([ring(.24,.21),ring(.001,.21)],steel);
    detail.beam([-W*.62,sill+.02,-L-.18],[W*.62,sill+.02,-L-.18],.13,.16,black);detail.box(0,sill+.13,-L-.20,.30,.12,.14,steel)
  }
}

function car(type='sedan',color,low,opts={}){
  if(!Object.hasOwn(shapes,type)&&!isOpen(type))type='sedan';
  const key=type+low;
  if(!templates.has(key))templates.set(key,isOpen(type)?buildOpen(type,low,Batch,wheel):build(type,low));
  const t=templates.get(key),spec=t.spec,group=new THREE.Group(),wheels=[];
  group.name=type;
  const add=(geometry,material,parent=group)=>{
    const m=new THREE.Mesh(geometry,material);parent.add(m);
    m.castShadow=!low&&material!==glassMat&&opts.shadows!==false;m.receiveShadow=true;
    return m;
  };
  const bodyColor=type==='police'||type==='bus'?0xf7f8f6:type==='taxi'?0xffb721:color??0x903832;
  const coat=low?new THREE.MeshStandardMaterial({...base,color:bodyColor,metalness:.25,roughness:.32}):
    new THREE.MeshPhysicalMaterial({...base,color:bodyColor,metalness:.39,roughness:.254,clearcoat:1,clearcoatRoughness:.126});
  const paint=add(t.paint,coat);
  const light={value:new THREE.Vector4()},crush={value:0};
  const parts=new THREE.MeshStandardMaterial({...base,metalness:.18,roughness:.31});
  parts.onBeforeCompile=shader=>{
    shader.uniforms.lampPower=light;
    shader.vertexShader='attribute float channel; varying float vLamp;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLamp=channel;');
    shader.fragmentShader='uniform vec4 lampPower; varying float vLamp;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float power = vLamp<0.5 ? 0. : vLamp<1.5 ? lampPower.x : vLamp<2.5 ? lampPower.y :
          vLamp<3.5 ? lampPower.z : vLamp<4.5 ? lampPower.w : 1.1;
        totalEmissiveRadiance += diffuseColor.rgb * power;`);
  };
  add(t.detail,low?parts:trimMat);
  if(!low){
    if(t.glass)add(t.glass,glassMat);add(t.lamps,parts);
    for(let i=0;i<4;i++){
      const p=new THREE.Group();
      p.position.set(t.two?0:(i%2?.5:-.5)*spec.track,spec.wheelRadius,(i<2?-.5:.5)*spec.wheelbase);
      group.add(p);wheels.push(p);
      const g=t.two?(i%2?null:t.wheels[i>>1]):t.sled?(i<2?t.wheels[0]:null):t.wheels[i%2];if(g)add(g,trimMat,p);
    }
  }
  const rider=t.rider?add(t.rider,trimMat):null;if(rider)rider.visible=false; // shown only while traffic rides it
  coat.onBeforeCompile=shader=>{
    shader.uniforms.crush=crush;
    shader.vertexShader='uniform float crush;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float dent=crush*smoothstep(.53,1.,abs(position.z)/${(spec.length/2).toFixed(4)});
      transformed.y+=dent*(.055*sin(position.x*13.+position.z*15.)-.032);
      transformed.x*=1.-dent*.04;`);
  };
  // Three caches programs by callback body; length is a literal in this shader.
  coat.customProgramCacheKey=()=>type+'-body';
  let brake=false,headlights=false;
  const lights=()=>{light.value.x=headlights?3.1:0;light.value.y=brake?4.4:headlights?.66:.08};
  group.userData={spec,rider,slide:!!t.sled,wheels,frontWheels:wheels.slice(0,2),type,low,
    setBrake(on){brake=on;lights()},
    setHeadlights(on){headlights=on;lights()},
    setSiren(on,t=0){const left=t% .52<.26;light.value.z=on&&left?7:0;light.value.w=on&&!left?7:0},
    setDamage(amount){
      crush.value=THREE.MathUtils.clamp(amount,0,1);
      paint.material.color.set(bodyColor).multiplyScalar(1-.39*crush.value);
      coat.roughness=.254+.46*crush.value;
    },
    dispose(){coat.dispose();parts.dispose()}
  };
  lights();return group;
}

export function createCarMesh(type,colorHex,opts){return car(type,colorHex,false,opts)}
export function createCarLOD(type,color){return car(type,color,true)}
