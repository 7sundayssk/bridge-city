import * as THREE from 'three';

export const DEFAULT_LOOK = {
  name:'Carter', skin:'#c58a69', hairStyle:'fade', hairColor:'#35251f', beard:'stubble',
  beardColor:'#442e24', eyes:'#597766', height:1.82, build:.44, body:'m',
  top:'hoodie', topColor:'#f4eddb', topText:'SEVEN SUNDAYS', bottom:'jeans',
  bottomColor:'#415979', shoes:'sneakers', shoeColor:'#faf8ef', hat:'cap',
  hatColor:'#263b32', glasses:'none', faceImage:null
};
export const BECKETT = {
  ...DEFAULT_LOOK, name:'Beckett', kid:true, skin:'#f3a67c', hairStyle:'cowlick', hairColor:'#6c3a20', beard:'none',
  eyes:'#817332', height:1.27, build:.45, top:'tee', topColor:'#c3b1ad', topText:'', topBadge:'7',
  bottom:'shorts', bottomColor:'#c8191d', shoes:'sneakers', shoeColor:'#f8dfcc', socks:'#f4d6c9', hat:'none'
};
// What is left of your clothes after the cats. The shader in build() adds the scratches, holes and torn hems.
export const RAGS = {rags:true,top:'tee',topColor:'#6b6459',topText:'',topBadge:'',bottom:'shorts',bottomColor:'#3d4047',
  shoes:'sneakers',shoeColor:'#4a4540',socks:'#8a8378',hat:'none',glasses:'none'};
// How much bigger the child's head is than the adult skeleton's, and the skeleton height that gives.
const KID_HEAD=2.05, KID_TALL=1.596+.262*KID_HEAD;
// A look that came from another player: keep known fields, in range, and nothing else.
export function cleanLook(q){
  const l={...DEFAULT_LOOK,kid:q?.kid===true,rags:q?.rags===true},hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
  for(const k of ['skin','hairColor','beardColor','eyes','hatColor','topColor','bottomColor','shoeColor','socks'])if(hex(q?.[k]))l[k]=q[k];
  for(const [k,v] of Object.entries({hairStyle:'short fade messy long bun buzz bald cowlick',beard:'none stubble short full',hat:'none cap toque trucker',glasses:'none clear shades',top:'hoodie tee jacket parka plaid jersey',bottom:'jeans joggers shorts cargo',shoes:'sneakers boots',body:'m f'}))if(v.split(' ').includes(q?.[k]))l[k]=q[k];
  for(const k of ['height','build'])if(Number.isFinite(q?.[k]))l[k]=q[k];
  l.name=String(q?.name??'').slice(0,20);l.topText=String(q?.topText??'').slice(0,16);l.topBadge=String(q?.topBadge??'').slice(0,2);l.faceImage=null;
  return l;
}
export function randomLook(rng=Math.random, season='summer') {
  const pick = s => { const a=s.split(' '); return a[Math.floor(rng()*a.length)]; };
  const winter=season==='winter', body=pick('m f'), hairColor=pick('#241914 #573623 #17171a #b38650 #884129 #d6be92 #544737 #a39a90');
  return {...DEFAULT_LOOK, name:pick('Alex Sam Quinn Riley Charlie Taylor Blair Drew Jordan Jules Robin Avery'),
    height:(body==='m'?1.66:1.54)+rng()*.28, build:rng(), body,
    skin:pick('#79442d #b67754 #e6b793 #f0c9ac #cc936a #59372b #a2684c #dda782'),
    hairColor, hairStyle:pick(body==='m'?'fade messy short buzz bald bun long':'long bun messy short long fade'),
    beard:body==='f'?'none':pick('none none stubble short full'), beardColor:hairColor,
    eyes:pick('#4c3328 #755331 #76919a #68856f'), glasses:pick('none none none none clear shades'),
    top:winter?pick('parka parka parka jacket'):pick('hoodie jacket tee tee plaid jersey'),
    topColor:pick('#415650 #722737 #293c55 #c28b32 #b73829 #a3b3b2 #efddc8 #725f85 #447d95 #303038 #82786a'),
    topText:'', bottom:pick(winter?'jeans cargo joggers':'jeans cargo jeans shorts joggers'),
    bottomColor:pick('#22334e #545965 #434439 #86745d #28333b #66819b'),
    shoes:winter?'boots':pick('sneakers sneakers boots'), shoeColor:pick('#ede3d1 #40342b #212126 #915738'),
    hat:winter?pick('toque toque toque none'):pick('none none cap trucker none'), hatColor:pick('#24374a #bf4d32 #a68855 #372f32 #efe0c4')};
}
const {sin,cos,PI,exp}=Math, clamp=THREE.MathUtils.clamp;
const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k);
const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);
const gaussian=(x,s)=>exp(-x*x/(s*s));

// The left half of the atlas is orthographic portrait space. The right half
// carries two garment panels. All other vertices sample the white gutter.
function atlas(l) {
  if (typeof document==='undefined'||(!l.faceImage?.width&&!l.topText&&!l.topBadge&&l.top!=='plaid')) return null;
  const a=document.createElement('canvas'); a.width=1024; a.height=1024;
  const g=a.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,1024,1024);
  if(l.faceImage?.width){
    g.drawImage(l.faceImage,0,0,512,512);
    const data=g.getImageData(0,0,512,512), d=data.data;
    let r=0,b=0,v=0,n=0;
    for(let y=265;y<300;y++) for(let x=148;x<365;x++){
      if(x>180&&x<332) continue;
      const i=(y*512+x)*4;
      if(d[i+3]&&d[i]>35){r+=d[i];v+=d[i+1];b+=d[i+2];n++;}
    }
    if(n) l.skin=new THREE.Color().setRGB(r/n/255,v/n/255,b/n/255,THREE.SRGBColorSpace).getHex();
    const skin=new THREE.Color(l.skin).convertLinearToSRGB();
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const i=(512*y+x)*4, u=(x-256)/(y>315?183-(y-315)*.24:183);
      let f=clamp((1-Math.hypot(u,(y-259)/223))/.26,0,1);
      f=f*f*(3-2*f);
      d[i]=d[i]*f+255*skin.r*(1-f); d[i+1]=d[i+1]*f+255*skin.g*(1-f); d[i+2]=d[i+2]*f+255*skin.b*(1-f);
    }
    g.putImageData(data,0,0);
  }
  for(const y of [0,512]){
    if(l.top==='plaid'){
      for(let i=0;i<512;i+=76) {
        g.fillStyle='#15192365'; g.fillRect(512+i,y,31,512); g.fillRect(512,y+i,512,30);
        g.fillStyle='#110d1266';g.fillRect(558+i,y,4,512);g.fillRect(512,y+i+47,512,4);
      }
    }
    if(l.topBadge&&!y){ // stitched chest pocket on his left, with the number on it
      g.fillStyle='#dcd6d8';g.strokeStyle='#8f8488';g.lineWidth=3;
      g.beginPath();g.moveTo(822,102);g.lineTo(914,102);g.lineTo(914,180);g.lineTo(868,198);g.lineTo(822,180);g.closePath();g.fill();g.stroke();
      g.fillRect(822,102,92,13);g.strokeRect(822,102,92,13);
      g.fillStyle='#232a52';g.textAlign='center';g.textBaseline='middle';g.font='900 62px Arial, sans-serif';g.fillText(l.topBadge,868,153);
    }
    if(l.topText){
      const c=new THREE.Color(l.topColor);
      g.fillStyle=c.r+c.g+c.b>.87?'#24332d':'#fff5d5';
      g.textAlign='center'; g.textBaseline='middle'; g.font='900 31px Arial, sans-serif';
      const mid=y+(y?228:179);
      g.fillText(l.topText,768,mid,236);
      g.fillRect(706,mid+24,124,2);
    }
  }
  g.fillStyle='white'; g.fillRect(0,960,64,64);
  const tex=new THREE.CanvasTexture(a); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}

function build(l,low) {
  const bones={}, list=[], ids={}, origins={};
  function joint(name,parent,x,y,z=0) {
    const b=new THREE.Bone(); b.name=name;
    const p=origins[parent]; origins[name]=new THREE.Vector3(x,y,z);
    b.position.copy(origins[name]); if(p) {b.position.sub(p);bones[parent].add(b);}
    ids[name]=list.length; bones[name]=b; list.push(b);
  }
  const f=l.body==='f', mass=l.build-.45, bulk=l.top==='parka'?.041:l.top==='hoodie'?.018:l.top==='jacket'?.023:0;
  const width=1+mass*.29-(f?.11:0), pelvis=1+mass*.29+(f?.08:0);
  const shoulder=.202*width+bulk*.6, leg=.094*pelvis;
  joint('root',null,0,0); joint('hips','root',0,.972); joint('spine','hips',0,1.096);
  joint('chest','spine',0,1.30); joint('neck','chest',0,1.51); joint('head','neck',0,1.596);
  for(const s of [-1,1]){
    const k=s<0?'L':'R', x=s*shoulder;
    joint('clavicle'+k,'chest',s*.055,1.444);
    joint('upperArm'+k,'clavicle'+k,x,1.455);
    joint('forearm'+k,'upperArm'+k,x,1.151);
    joint('hand'+k,'forearm'+k,x,.891);
    joint('thigh'+k,'hips',s*leg,.972); joint('shin'+k,'thigh'+k,s*leg,.512);
    joint('foot'+k,'shin'+k,s*leg,.09); joint('fingers'+k,'hand'+k,x,.797);
  }
  const pos=[],col=[],uv=[],indices=[],skin=[],weights=[];
  const blend=(a,b,t)=>[a,b,clamp(t,0,1)];
  function vertex(x,y,z,c,b,u=.025,v=.025){
    const i=pos.length/3;
    pos.push(x,y,z); col.push(c.r,c.g,c.b); uv.push(u,v);
    if(typeof b==='string'){skin.push(ids[b],0,0,0);weights.push(1,0,0,0);}
    else {skin.push(ids[b[0]],ids[b[1]],0,0);weights.push(1-b[2],b[2],0,0);}
    return i;
  }
  // Sections run bottom to top, [y, half-width, depth, centre z, centre x].
  const seams=[]; // vertices that sit on the same point at the back of a loft: they share one normal
  function loft(rows,n,color,bind,shape,panels=false) {
    const start=pos.length/3, tint=new THREE.Color(color);
    // Duplicate boundary columns so the side seams never interpolate through
    // the opposite panel of the atlas.
    const stride=n+1+(panels?2:0);
    for(let j=0;j<rows.length;j++){
      const [y,w,d,z=0,x=0]=rows[j], bone=typeof bind==='function'?bind(y):bind;
      for(let i=0;i<=n;i++){
        const t=2*PI*(i/n-.5), boundary=panels&&(i===n/4||i===3*n/4);
        for(let seam=0;seam<=(boundary?1:0);seam++){
          const p={x:x+sin(t)*w,y,z:z-cos(t)*d,c:tint,b:bone};
          if(shape)shape(p,boundary?t+(seam?1:-1)*1e-8:t,j);
          const a=vertex(p.x,p.y,p.z,p.c,p.b,p.u,p.v);
          if(i===n)seams.push(a-stride+1,a);
          if(i&&j&&!seam) indices.push(a-stride-1,a-1,a,a-stride-1,a,a-stride);
        }
      }
    }
    const end=start+(rows.length-1)*stride;
    for(let i=1;i<stride-2;i++){
      if(panels&&(i===n/4||i===3*n/4+1))continue;
      indices.push(start,start+i,start+i+1,end,end+i+1,end+i);
    }
  }
  function oval(x,y,z,w,h,d,c,b,n=8,m=5,shape){
    const rows=[];
    for(let j=0;j<=m;j++){
      const a=PI*(j/m-.5), r=Math.max(.025,cos(a));
      rows.push([y+sin(a)*h,w*r,d*r,z,x]);
    }
    loft(rows,n,c,b,shape);
  }
  function cord(points,r,color,b,n=5){
    const c=new THREE.Color(color), tangent=new THREE.Vector3(),a=new THREE.Vector3(),d=new THREE.Vector3();
    for(let j=0;j<points.length;j++){
      const pt=points[j];
      tangent.fromArray(points[Math.min(j+1,points.length-1)]).sub(d.fromArray(points[Math.max(0,j-1)])).normalize();
      a.set(0,0,1); if(Math.abs(tangent.z)>.92)a.set(0,1,0);
      a.cross(tangent).normalize(); d.crossVectors(tangent,a);
      for(let i=0;i<n;i++){
        const angle=i*2*PI/n, w=(pt[3]??r)*cos(angle),h=(pt[3]??r)*sin(angle);
        const q=vertex(pt[0]+w*a.x+h*d.x,pt[1]+w*a.y+h*d.y,pt[2]+w*a.z+h*d.z,c,typeof b==='function'?b(pt[1]):b);
        if(j){const next=i===n-1?q-n+1:q+1;indices.push(q-n,next-n,q,q,next-n,next);}
      }
    }
  }
  const texture=low?null:atlas(l), photo=!!(texture&&l.faceImage?.width);
  const cloth=l.topColor, pants=l.bottomColor, skinTone=l.skin, shoe=l.shoeColor, hair=l.hairColor;
  const torso=y=>y<1.16?blend('hips','spine',(y-1)/.16):blend('spine','chest',(y-1.16)/.21);
  const hem=l.top==='parka'?.85:.976;
  const chest=.214*width+bulk, waist=.163*width+mass*.035+bulk, belly=.119+mass*.064+bulk;
  const base=.185*pelvis+bulk, depth=.132+mass*.045+bulk;
  const garment=[
    [hem,base*.97,belly+.009],[hem+.049,base,belly*1.03+.009],[1.14,waist,belly,-.005],
    [1.23,(waist+chest)*.51,depth],[1.335,chest*.95,depth+(f?.025:0),f?-.015:-.004],
    [1.422,chest,depth],[1.471,chest,depth*.81],[1.505,.102+bulk,.083+bulk],[1.51,.077,.07]
  ];
  loft(low?[garment[0],garment[2],garment[5],garment[7]]:garment,low?8:24,cloth,torso,(p,t,j)=>{
    if(low)return;
    const front=cos(t)>0;
    p.u=.75+(front?-1:1)*.239*sin(t);
    p.v=(front?.51:.01)+clamp((p.y-hem)/(1.51-hem),0,1)*.48;
    p.c=shade(cloth,(j<2?.84:1)-.10*Math.abs(sin(t))+.025*cos(8*t+j*2));
  },!low&&!!texture);
  loft([[.863,.101*pelvis,.07,.006],[.944,.176*pelvis,belly-.021,.008],[1.035,.164*pelvis,belly-.022]],low?6:14,pants,'hips');
  loft([[1.45,.088,.08],[1.55,.063,.067,.009],[1.643,.062,.064,.002]],low?5:12,skinTone,y=>blend('neck','head',(y-1.53)/.09));
  const hoody=l.top==='hoodie'||l.top==='parka', open=l.top==='jacket'||l.top==='parka', tee=l.top==='tee'||l.top==='jersey';
  if(!low){
    const edge=shade(cloth,.77), seam=shade(cloth,.57);
    loft([[hem-.003,base*.97,belly+.009],[hem+.003,base*.99,belly*1.022+.009],[hem+.041,base*1.01,belly*1.04+.009]],20,edge,torso);
    loft([[1.478,.107,.094],[1.515,.093,.086],[1.517,.077,.072]],20,edge,'chest');
    if(hoody){
      loft([[1.288,.026,.026,.136],[1.333,.113,.068,.14],[1.406,.171,.092,.137],
            [1.467,.169,.093,.12],[1.508,.144,.084,.113],[1.522,.113,.063,.105],
            [1.493,.094,.052,.097],[1.436,.068,.043,.09]],22,cloth,'chest',(p,t,j)=>{
        p.z+=bulk*.63+.008*sin(5*t);p.y+=.013*cos(t*2)-.017*cos(t);
        p.c=shade(cloth,j>=6?.49:.83+.07*cos(4*t));
      });
      for(const s of [-1,1]){
        cord([[s*.032,1.456,-.121,.022],[s*.106,1.505,-.069,.044],[s*.115,1.526,.047,.055],[s*.121,1.483,.123,.051],[s*.085,1.455,.145,.043]],.04,cloth,'chest',9);
        if(!open){
          cord([[s*.054,1.469,-.126],[s*.062,1.417,-depth-.008],[s*.069,1.362,-depth-(f?.04:.009)],[s*.086,1.324+s*.014,-depth-(f?.044:.014),.005]],.0038,edge,'chest');
          oval(s*.086,1.322+s*.014,-depth-(f?.044:.014),.005,.012,.005,0x78634c,'chest',5,3);
        }
      }
    }
    if(open||l.top==='plaid'){
      const zip=[];
      for(const [y,,d,z=0] of garment)zip.push([0,y,z-d-.004]);
      cord(zip,.005,seam,torso);
      if(open)oval(.004,1.434,-depth-.01,.009,.022,.005,0xa7a097,'chest',6,4);
      for(const s of [-1,1])cord([[s*.048,1.432,-depth,.006],[s*.095,1.492,-.086,.032],[s*.086,1.531,.016,.024]],.02,edge,'chest',7);
    }
    if(hoody||open){
      if(!open)loft([[1.027,.128,.031,-belly*.9],[1.074,.134,.033,-belly*.88],[1.156,.083,.022,-belly*.92]],16,shade(cloth,.94),torso);
      for(const s of [-1,1])cord([[s*.127,1.055,-belly*.942],[s*.083,1.151,-belly*.96]],.006,edge,'spine');
    }
  }
  for(const s of [-1,1]){
    const k=s<0?'L':'R', x=s*leg, ax=s*shoulder;
    const thigh='thigh'+k, shin='shin'+k, foot='foot'+k, upper='upperArm'+k, elbow='forearm'+k, hand='hand'+k;
    const legBind=y=>y>.85?blend(thigh,'hips',(y-.85)/.154):y<.22?blend(foot,shin,(y-.085)/.09):blend(shin,thigh,(y-.445)/.134);
    const armBind=y=>y>1.422?blend(upper,'clavicle'+k,(y-1.422)/.115):y<.987?blend(hand,elbow,(y-.86)/.075):blend(elbow,upper,(y-1.088)/.126);
    const shorts=l.bottom==='shorts', jog=l.bottom==='joggers', boots=l.shoes==='boots';
    const w=1+mass*.27+(l.bottom==='cargo'?.075:0);
    const legs=[[.094,.053,.058],[.15,jog?.048:.062,.065],[.205,.056,.061],[.344,.068,.077,.014],[.442,.059,.063,.006],[.49,.062,.067],[.512,.065,.069,-.004],[.547,.067,.072],[.632,.076,.084],[.776,.09,.101],[.888,.099,.112,.009],[.963,.094,.107,.013]];
    const sections=(rows,cx,scale)=>rows.map(([y,a,b,z])=>[y,a*scale,b*scale,z,cx]);
    const lr=low?[legs[0],legs[3],legs[6],legs[8],legs[11]]:legs;
    if(shorts)loft(sections(lr.slice(0,low?4:9),x,w*.9),low?5:10,skinTone,legBind);
    loft(sections(shorts?[[.592,.081,.089],...lr.slice(low?3:8)]:lr,x,w),low?6:13,pants,legBind,(p,t,j)=>{
      if(!low) p.c=shade(pants,(j===0?.72:1)-.14*Math.pow(Math.abs(sin(t)),16)+.04*sin(j*5+3*t));
    });
    if(!low&&l.bottom==='jeans'){
      // Sew the pocket to the same curved thigh sections and weights.
      const thread=mix(pants,0xc8995e,.22);
      cord(legs.map(([y,r,,z=0])=>[x+s*r*w*.993,y,z]),.0015,thread,legBind,4);
      const pocket=[];
      for(const [y,t] of [[.947,-.54],[.888,-.54],[.864,0],[.888,.54],[.947,.54]]){
        const f=clamp((y-.888)/.075,0,1),a=.099-.005*f,d=.112-.005*f;
        pocket.push([x+w*a*sin(t),y,.009+.004*f+w*d*cos(t)-.002]);
      }
      cord(pocket,.002,thread,legBind,4);
    }
    if(!low&&l.bottom==='cargo'){
      oval(x+s*.086*w,.732,0,.021,.085,.074,shade(pants,.88),thigh);
      oval(x+s*.096*w,.785,0,.019,.027,.077,shade(pants,1.12),thigh);
    }
    const sole=boots?0x332e29:0xdedbd2;
    const shoeShape=(p,t)=>{p.x=x+(p.x-x)*(1-.12*cos(t));};
    const shoeRows=[[.004,.058,.135,-.058,x],[.027,.065,.148,-.06,x],[.065,.065,.148,-.06,x],[.092,.061,.107,-.024,x],[.124,.056,.068,0,x],[boots?.209:.137,.055,.063,0,x]];
    loft(low?[shoeRows[0],shoeRows[2],shoeRows[5]]:shoeRows,low?6:14,shoe,foot,shoeShape);
    if(!low){
      loft([[.001,.061,.141,-.06,x],[.008,.066,.149,-.06,x],[.034,.067,.15,-.06,x],[.039,.065,.149,-.06,x]],14,sole,foot,shoeShape);
      for(let i=0;i<4;i++)cord([[x-.032,.081+i*.008,-.137+i*.017],[x,.087+i*.008,-.142+i*.017],[x+.032,.081+i*.008,-.137+i*.017]],.003,shade(shoe,.66),foot,4);
    }
    const sleeve=1+mass*.28+bulk*3-(f?.105:0);
    const arms=[[.883,.035,.04],[.948,.04,.045],[1.057,.052,.057],[1.119,.048,.052],[1.15,.05,.053],[1.185,.049,.054],[1.26,.057,.062],[1.37,.064,.071],[1.444,.068,.076],[1.484,.052,.06],[1.493,.024,.029]];
    const ar=low?[arms[0],arms[4],arms[6],arms[8],arms[10]]:arms;
    if(tee)loft(sections(ar.slice(0,low?3:7),ax,sleeve*.91),low?5:10,skinTone,armBind);
    loft(sections(tee?[[1.237,.067,.072],...ar.slice(low?2:6)]:ar,ax,sleeve),low?5:12,cloth,armBind,(p,t,j)=>{
      if(l.top==='plaid'&&!low) p.c=shade(cloth,(j%2?.62:1)*(cos(t*4)>0?.8:1));
    });
    if(!low&&l.top==='jersey'){
      for(const y of [1.276,1.308])loft(sections([[y,.066,.073],[y+.018,.066,.073]],ax,sleeve),12,mix(cloth,0xffffff,.68),upper);
    }
    if(!low){
      const cy=tee?1.234:.884, cr=tee?.066:.038;
      loft(sections([[cy,cr,cr+.005],[cy+.04,cr+.004,cr+.01]],ax,sleeve),12,shade(cloth,.79),armBind);
    }
    loft(sections(low?[[.726,.021,.03],[.813,.029,.047],[.904,.028,.037]]:[[.722,.013,.029,-.013],[.739,.024,.041,-.006],[.793,.026,.05],[.831,.03,.05],[.887,.028,.036],[.913,.029,.038]],ax,1+mass*.18),low?5:9,skinTone,y=>blend(hand,'fingers'+k,(.82-y)/.053));
    if(!low){
      cord([[ax-s*.005,.859,-.026,.022],[ax-s*.023,.815,-.051,.017],[ax-s*.024,.783,-.062,.011],[ax-s*.024,.776,-.063,.002]],.015,skinTone,hand,7);
      for(let j=0;j<3;j++)cord([[ax+s*.024,.785,-.025+j*.022],[ax+s*.022,.743,-.026+j*.02]],.0013,shade(skinTone,.65),'fingers'+k,4);
    }
  }
  if(l.kid)kidHead();else{
  const head='head', jaw=f?.92:1, faceWidth=1+mass*.091-(f?.035:0);
  const skull=[
    [1.577,.026,.031,-.056],[1.582,.043,.052,-.038],[1.597,.059*jaw,.069,-.023],
    [1.617,.071*jaw,.082,-.01],[1.633,.076,.089,-.003],[1.648,.079,.095,.001],
    [1.664,.083,.099,.004],[1.678,.086,.101,.006],[1.69,.085,.102,.007],
    [1.703,.083,.102,.007],[1.716,.084,.103,.007],[1.732,.087,.102,.007],
    [1.756,.086,.098,.009],[1.779,.079,.088,.011],[1.799,.063,.071,.012],
    [1.814,.037,.043,.012],[1.82,.009,.01,.012]
  ];
  const headRows=low?[skull[1],skull[4],skull[9],skull[13],skull[16]]:skull;
  loft(headRows,low?8:40,skinTone,head,(p,t)=>{
    p.x*=faceWidth;
    if(low||cos(t)<=0)return;
    const x=Math.abs(p.x),y=p.y, eye=gaussian(x-.034,.022);
    const socket=eye*gaussian(y-1.692,.012);
    p.z-=cos(t)*(.01*eye*gaussian(y-1.71,.011)-.009*socket+
      .011*gaussian(x-.049,.022)*gaussian(y-1.667,.017)+.009*gaussian(x,.037)*gaussian(y-1.628,.018)+
      .006*gaussian(x,.027)*gaussian(y-1.597,.013)+.007*gaussian(x,.011)*gaussian(y-1.683,.03));
    if(photo){
      // Camera crops are mirrored into model coordinates: the viewer's left is +X.
      p.u=clamp(.5-p.x/.232,.008,.992)*.5;
      p.v=.5+.5*clamp(.5+(y-1.68)/.266,.008,.992);
      p.c=new THREE.Color(0xffffff);
    }else{
      p.c=shade(skinTone,1-.34*socket-.1*gaussian(y-1.584,.021));
      if(l.beard==='stubble'){
        const coverage=clamp((1.627+.048*(x/.086)**3-y)/.017,0,1);
        p.c.lerp(new THREE.Color(l.beardColor),coverage*(.35+.045*sin(x*703+y*933)));
      }
    }
  },photo);
  if(!low){
    const lip=mix(skinTone,0x972f37,.43), shadow=shade(skinTone,.54);
    loft([[1.643,.009,.009,-.099],[1.648,.017,.015,-.104],[1.655,.014,.019,-.105],[1.662,.011,.016,-.103],[1.684,.008,.012,-.096],[1.71,.008,.008,-.093]],12,skinTone,head,p=>{
      if(photo){p.u=.25-p.x/.464;p.v=.75+(p.y-1.68)/.532;p.c=new THREE.Color(0xffffff);}
    });
    for(const s of [-1,1]){
      oval(s*.085*faceWidth,1.668,.003,.015,.032,.02,skinTone,head,9,6);
      oval(s*.091*faceWidth,1.669,-.008,.008,.019,.012,shadow,head,7,4);
      if(!photo){
        oval(s*.011,1.65,-.105,.009,.007,.009,skinTone,head);
        oval(s*.009,1.646,-.112,.0045,.002,.004,shade(skinTone,.26),head,6,3);
        const ex=s*.034;
        // Exposed cornea between two arched, nested lid margins.
        oval(ex,1.691,-.087,.017,.0061,.007,0xeee6d9,head,12,6,(p)=>{
          p.z+=(p.x-ex)*s*.31; p.y+=(p.x-ex)*s*.074;
        });
        for(const [r,z,c] of [[.006,-.094,l.eyes],[.0032,-.0953,0x191619],[.0014,-.0966,0xffffff]]){
          oval(ex+(r<.002?.002:0),1.691+(r<.002?.002:0),z,r,r,.0017,c,head,9,4,p=>{p.z+=(p.x-ex)*s*.31;});
        }
        for(const side of [-1,1]){
          const arc=[];
          for(let j=-4;j<=4;j++){
            const u=j/4,h=Math.sqrt(1-u*u);
            arc.push([ex+s*u*.017,1.691+.001*u+side*h*(side===1?.0059:.0051),-.088+.0053*u-.004*h,.0012+h*.0011]);
          }
          cord(arc,.002,side>0?mix(shadow,hair,.42):shade(skinTone,.83),head);
        }
        cord([[s*.013,1.706,-.098,.002],[s*.023,1.709,-.101,.004],[s*.039,1.711,-.097,.0045],[s*.052,1.71,-.088,.003],[s*.063,1.704,-.075,.0005]],.004,hair,head,6);
        cord([[0,1.629,-.101,.0028],[s*.006,1.631,-.102,.0034],[s*.016,1.628,-.099,.003],[s*.026,1.629,-.094,.0007]],.003,lip,head);
        cord([[0,1.626,-.104,.0012],[s*.015,1.626,-.1,.001],[s*.026,1.629,-.094,.0006]],.001,shade(lip,.37),head);
      }
    }
    if(!photo)oval(0,1.622,-.099,.02,.004,.005,mix(lip,skinTone,.28),head,10,4);
    if(l.beard==='short'||l.beard==='full'){
      const full=l.beard==='full';
      loft([[full?1.539:1.571,.027,.033,-.056],[1.582,.054,.065,-.041],[1.619,.076,.088,-.011],[1.661,.083,.083,0]],18,l.beardColor,head,(p,t,j)=>{
        if(j>=2){p.y-=Math.max(0,cos(t))*(j===3?.051:.019);p.z-=.006;}
        p.c=shade(l.beardColor,.79+.17*cos(12*t));
      });
      for(const s of [-1,1])cord([[0,1.64,-.104,.004],[s*.015,1.638,-.102,.006],[s*.027,1.632,-.095,.005],[s*.031,1.611,-.091,.004]],.005,l.beardColor,head,7);
    }
  }
  const style=l.hairStyle, hat=l.hat, hatOn=hat!=='none';
  if(style!=='bald'){
    const tight=style==='buzz'||hatOn;
    loft([[1.649,.086,.108,.008],[1.734,.092,.108,.008],[1.774,.09,.104,.009],[tight?1.813:1.833,.055,.069,.006],[tight?1.825:1.845,.013,.017,.008]],low?7:22,hair,head,(p,t,j)=>{
      p.x*=faceWidth;
      if(j===0){p.z-=.004*Math.max(0,-cos(t));p.y+=.106*Math.max(0,cos(t))**.45+.032*(style==='fade'?1:0)*Math.abs(sin(t));}
      if(j===1)p.y+=.037*Math.max(0,cos(t));
      if(!low)p.c=style==='fade'&&j===0?mix(skinTone,hair,.39):shade(hair,1+.13*cos(11*t));
    });
    if(style==='long')loft([[1.429,.113,.059,.099],[1.527,.122,.077,.081],[1.66,.104,.087,.055],[1.773,.085,.076,.052]],low?6:16,hair,head,(p,t,j)=>{
      p.y+=j===0?.024*cos(5*t):0; p.z-=.05*Math.abs(sin(t));p.c=shade(hair,1+.18*sin(t*7));
    });
    if(style==='bun')oval(0,1.77,.119,.057,.056,.051,hair,head,low?5:10,low?3:6);
    if(!low&&!tight&&style!=='bun'&&style!=='long'){
      for(let j=-3;j<=3;j++){
        const messy=style==='messy', x=j*.021;
        oval(x,1.792+.012*cos(j*3)*(messy?1:.32),-.039+.006*j*j,.034,.049+(messy?.013:0),.069,shade(hair,.9+.08*sin(j*9)),head,8,5,(p)=>{
          p.x+=(p.y-1.79)*(messy?.47*sin(j+1):.41);p.y+=.17*p.z;
        });
      }
    }
  }
  if(hatOn){
    const c=l.hatColor, toque=hat==='toque';
    loft([[toque?1.711:1.731,.101,.116,.006],[1.763,.102,.117,.004],[1.816,.087,.092,.009],[toque?1.879:1.845,.027,.032,.013]],low?7:20,c,head,(p,t,j)=>{
      p.c=hat==='trucker'&&cos(t)>.42?new THREE.Color(0xece4d1):shade(c,.94+.09*cos(t*(toque?10:6)));
      if(j===0)p.y+=.008*cos(t);
    });
    if(!low){
      loft([[toque?1.704:1.726,.102,.118,.005],[toque?1.749:1.74,.105,.119,.005]],20,shade(c,.78),head);
      oval(0,toque?1.881:1.846,.013,toque?.041:.011,toque?.04:.006,toque?.042:.011,c,head);
      if(!toque)for(const s of [-1,1])cord([[s*.017,1.772,-.109],[0,1.795,-.098],[s*.007,1.78,-.105]],.0028,hat==='trucker'?c:0xf1e4be,head);
    }
    if(!toque)oval(0,1.747,-.118,.098,.006,.08,c,head,low?6:16,low?2:4,p=>{p.y-=2.3*p.x*p.x-.09*(p.z+.118);});
  }
  if(!low&&l.glasses!=='none'){
    for(const s of [-1,1]){
      const frame=[];
      for(let j=0;j<=16;j++){
        const t=2*PI*j/16;
        frame.push([s*(.038+.031*cos(t)),1.691+.019*sin(t),-.11+.012*cos(t)]);
      }
      cord(frame,.0028,0x272429,head);
      cord([[s*.068,1.696,-.097],[s*.088,1.696,-.051],[s*.094,1.687,.012]],.0035,0x28262b,head);
      if(l.glasses==='shades')oval(s*.038,1.691,-.11,.031,.019,.004,0x17232c,head,12,6,p=>{p.z+=.38*(s*p.x-.038);});
    }
    cord([[-.009,1.695,-.121],[0,1.699,-.122],[.009,1.695,-.121]],.0027,0x302a2a,head);
  }
  }
  // A child's head, drawn at adult size; the head bone is enlarged after binding.
  function kidHead(){
    const head='head',eyeX=.043,eyeY=1.690,face=(x,y)=>{ // front surface depth
      const w=.1015,d=.104*Math.sqrt(Math.max(.05,1-((y-1.705)/.123)**2)/1);return .003-d*Math.sqrt(Math.max(.02,1-(x/w)**2))};
    const rows=[[1.584,.020,.024,-.030],[1.590,.042,.048,-.024],[1.602,.064,.068,-.013],[1.622,.084,.085,-.005],[1.645,.096,.096,0],[1.670,.1005,.101,.002],
      [1.700,.1015,.104,.003],[1.730,.1010,.104,.004],[1.760,.095,.099,.006],[1.788,.081,.085,.008],[1.808,.060,.063,.008],[1.821,.032,.034,.008],[1.826,.008,.009,.008]];
    const blush=new THREE.Color('#f0683f');
    loft(low?[rows[1],rows[4],rows[6],rows[8],rows[12]]:rows,low?8:36,skinTone,head,(p,t)=>{
      if(low||cos(t)<=0)return;const x=Math.abs(p.x);
      p.z-=.006*gaussian(x-.055,.026)*gaussian(p.y-1.645,.024)+.004*gaussian(x,.02)*gaussian(p.y-1.600,.012);
      p.c=new THREE.Color(skinTone).lerp(blush,.42*gaussian(x-.060,.026)*gaussian(p.y-1.650,.020));
    });
    for(const s of [-1,1]){
      oval(s*.103,1.684,.006,.015,.031,.021,mix(skinTone,0xf0683f,.12),head,low?5:10,low?3:6);
      if(!low)oval(s*.112,1.685,-.004,.007,.019,.011,mix(skinTone,0xb5532f,.42),head,7,4);
    }
    const hairDark=shade(hair,.62),hairLit=mix(hair,0xa85a24,.55);
    if(!low){
      oval(0,1.662,-.107,.0135,.0115,.0125,mix(skinTone,0xf0683f,.22),head,12,8);
      for(const s of [-1,1]){
        const ex=s*eyeX,tilt=p=>{p.z+=(p.x-ex)*s*.42};
        oval(ex,eyeY,-.0885,.0245,.0265,.0085,0xfbf6ee,head,16,10,tilt);
        const ix=ex-s*.003;
        for(const [r,z,c,m,dx,dy] of [[.0182,-.0935,0x49381c,16,0,0],[.0160,-.0948,l.eyes,16,0,0],[.0088,-.0962,0x15110d,14,0,0],[.0048,-.0982,0xffffff,10,.006,.0075],[.0024,-.0980,0xffffff,8,-.006,-.006]])
          oval(ix+dx,eyeY-.001+dy,z,r,r*1.05,.0036,c,head,m,8,tilt);
        const lid=[];for(let j=-6;j<=6;j++){const u=j/6;lid.push([ex+s*u*.0262,eyeY+.0272*Math.sqrt(1-u*u*.94)-.001,-.0935+.0105*u+.002*u*u,.0016+.0024*(1-Math.abs(u))])}cord(lid,.003,0x3a1c0e,head,6);
        const low2=[];for(let j=-5;j<=5;j++){const u=j/5;low2.push([ex+s*u*.024,eyeY-.0268*Math.sqrt(1-u*u*.94),-.0925+.0095*u,.0011])}cord(low2,.0011,mix(skinTone,0x7a3a20,.45),head,5);
        const brow=[];for(let j=0;j<=6;j++){const u=j/6,x=.014+u*.056,y=1.7265+.0105*sin(PI*(u*.8+.12));brow.push([s*x,y,face(x,y)-.0035,.0022+.0050*sin(PI*Math.min(1,u*.8+.2))])}cord(brow,.006,0x692c10,head,7);
        for(const [x,y,r] of [[.019,1.660,.0017],[.027,1.652,.0020],[.036,1.657,.0018],[.045,1.650,.0021],[.053,1.656,.0017],[.034,1.645,.0016],[.060,1.648,.0015]])oval(s*x,y,face(x,y)-.0066*gaussian(x-.055,.03)-.0016,r*1.15,r*1.15,.0016,0xc0714a,head,6,4);
        cord([[s*.0415,1.6335,face(.0415,1.6335)-.003,.0009],[s*.0445,1.6285,face(.0445,1.6285)-.003,.0014],[s*.0425,1.6235,face(.0425,1.6235)-.002,.0007]],.001,mix(skinTone,0x9b4426,.55),head,5);
      }
      const smile=(p)=>{p.y+=p.x*p.x*6.5;p.z+=p.x*p.x*4.6};
      oval(0,1.6215,-.0925,.0360,.0135,.0070,0x6b1f1c,head,18,8,p=>{if(p.y>1.6235)p.y=1.6235+(p.y-1.6235)*.12;smile(p)});
      oval(0,1.6195,-.0955,.0300,.0052,.0058,0xfffaf0,head,16,6,p=>{p.y+=.0024;if(p.y>1.6235)p.y=1.6235;smile(p)});
      oval(0,1.6105,-.0935,.0170,.0036,.0060,0xd9605a,head,12,5,smile);
      for(const x of [-.0095,0,.0095])cord([[x,1.6232+x*x*6.5,-.1018+x*x*4.6],[x,1.6178+x*x*6.5,-.1016+x*x*4.6]],.0005,0xd8cbbd,head,4);
    }
    if(l.hat!=='none'&&l.hat){kidHat(head);return}
    if(l.hairStyle==='bald')return;
    const cap=[[1.668,.1040,.1060,.013],[1.700,.1065,.1085,.012],[1.735,.1080,.1100,.011],[1.778,.1035,.1060,.011],[1.815,.0830,.0860,.011],[1.843,.0470,.0500,.011],[1.853,.0120,.0130,.011]];
    loft(low?[cap[0],cap[2],cap[4],cap[6]]:cap,low?8:28,hair,head,(p,t,j)=>{
      const front=Math.max(0,cos(t));
      if(low){p.y+=(j===0?.10:j===1?.045:0)*front**.45;return}
      if(j===0)p.y+=.098*front**.4;if(j===1)p.y+=.070*front**.45;if(j===2)p.y+=.038*front**.6;
      p.c=j<2?mix(shade(hair,.8),hair,.5*j):mix(hair,hairLit,.30+.30*cos(9*t));
    });
    if(low){oval(0,1.835,-.045,.072,.034,.062,hair,head,7,4);return}
    // Tousled top: tapered locks swept forward and across, one point between the brows.
    const lock=(a,b,c,d,r,col)=>{const q=[];for(let i=0;i<=8;i++){const u=i/8,v=1-u,w=[v*v*v,3*v*v*u,3*v*u*u,u*u*u];q.push([0,1,2].map(k=>a[k]*w[0]+b[k]*w[1]+c[k]*w[2]+d[k]*w[3]).concat(r*(.55+.45*sin(PI*Math.min(1,u*1.1+.12)))*(1-u**5)+.0006))}cord(q,r,col,head,8)};
    for(let i=0;i<11;i++){const x=-.082+i*.0164,e=x*.98,edge=1-Math.abs(i-5)/5.5,len=[.020,.012,.026,.014,.030,.050,.034,.016,.028,.013,.018][i];
      const y=1.768-len*.62-(1-edge)*.012,z=face(Math.min(.09,Math.abs(e)),1.75)-.010;
      lock([x*.55,1.846,.020],[x*.85,1.885,-.030],[x*1.03+(i%2?.010:-.006),1.853,-.112],[e+(i===5?0:(i%3-1)*.011+(i<5?.006:-.006)),y,z],[.0195,.0150,.0180,.0165][i%4],i%3===0?hairLit:i%3===1?hair:shade(hair,.86))}
    for(let i=0;i<9;i++){const a=-2.0+i*.5,r=.050;lock([sin(a)*.012,1.850,.012],[sin(a)*r,1.888,.012+cos(a)*r*.8],[sin(a)*.094,1.858,.016+cos(a)*.088],[sin(a)*.108,1.802,.014+cos(a)*.108],.0175,i%2?hair:hairLit)}
    for(let i=0;i<13;i++){const a=-1.5+i*.25,d=.017*((i*7)%4),S=sin(a),C=cos(a);lock([S*.086,1.800,.012+C*.090],[S*.113,1.775,.012+C*.116],[S*.114,1.715,.012+C*.117],[S*.101,1.652-d*.8+Math.abs(a)*.012,.006+C*.103],[.0170,.0140,.0185][i%3],i%3===0?hairLit:i%3===1?hair:shade(hair,.84))}
    lock([.026,1.846,.010],[.030,1.905,.000],[.066,1.938,.012],[.082,1.905,.024],.0120,hairLit); // the cowlick
    lock([.014,1.846,.016],[.012,1.898,.014],[.040,1.922,.030],[.056,1.900,.040],.0090,hair);
    for(const s of [-1,1])for(let i=0;i<3;i++)lock([s*.060,1.835,-.030+i*.03],[s*.108,1.835,-.040+i*.032],[s*.116,1.785,-.050+i*.034],[s*.108,1.742-i*.006,-.046+i*.034],.0130,i%2?hairLit:hair);
  }
  function kidHat(head){
    const c=l.hatColor,toque=l.hat==='toque';
    loft([[1.668,.1030,.1050,.013],[1.735,.1060,.1080,.012]],low?8:20,hair,head,(p,t,j)=>{if(j===0)p.y+=.085*Math.max(0,cos(t))**.4});
    loft([[toque?1.728:1.742,.112,.116,.008],[1.790,.110,.113,.008],[1.840,.082,.085,.010],[1.868,.030,.032,.010]],low?8:20,c,head);
    if(toque)oval(0,1.888,.010,.034,.032,.034,0xf4ead6,head,8,5);else oval(0,1.752,-.128,.088,.006,.066,c,head,low?6:16,low?2:4,p=>{p.y-=1.8*p.x*p.x-.09*(p.z+.128)});
  }
  if(l.socks&&l.bottom==='shorts')for(const s of [-1,1]){
    const k=s<0?'L':'R',x=s*leg,bind=y=>y<.22?blend('foot'+k,'shin'+k,(y-.085)/.09):'shin'+k,tube=(rows,c)=>loft(rows.map(([y,a,b,z=0])=>[y,a,b,z,x]),low?5:12,c,bind);
    tube([[.095,.058,.064],[.16,.057,.063],[.235,.063,.070,.004],[.330,.0725,.0815,.013]],l.socks);
    if(!low){for(const y of [.272,.300])tube([[y,.0685+(y-.272)*.1,.0765+(y-.272)*.1,.009],[y+.015,.0705+(y-.272)*.1,.0785+(y-.272)*.1,.011]],0x2f3342);oval(x,.105,.064,.026,.030,.010,0x40465d,'foot'+k,8,5)}
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['color',col,3],['uv',uv,2],['skinWeight',weights,4]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skin,4));geo.setIndex(indices);
  geo.computeVertexNormals();
  const N=geo.attributes.normal,va=new THREE.Vector3(),vb=new THREE.Vector3();
  for(let i=0;i<seams.length;i+=2){va.fromBufferAttribute(N,seams[i]).add(vb.fromBufferAttribute(N,seams[i+1])).normalize();N.setXYZ(seams[i],va.x,va.y,va.z);N.setXYZ(seams[i+1],va.x,va.y,va.z)}
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74,map:texture});
  material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBp=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBp;').replace('#include <color_fragment>',`#include <color_fragment>
{float px=fwidth(vBp.y);float k=1.-smoothstep(.0012,.0045,px);float w=sin(vBp.y*1500.)*sin((vBp.x+vBp.z)*1500.);float sk=smoothstep(.10,.26,diffuseColor.r-diffuseColor.b)*step(diffuseColor.b,diffuseColor.g)*step(diffuseColor.g,diffuseColor.r);diffuseColor.rgb*=1.+w*.10*k*(1.-sk);}`)
     .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2);reflectedLight.indirectDiffuse+=diffuseColor.rgb*f*(.35+irradiance*.35);}`)};
  if(l.rags){const base=material.onBeforeCompile;material.onBeforeCompile=s=>{base(s);s.uniforms.uSkin={value:new THREE.Color(l.skin)};
    s.fragmentShader=s.fragmentShader.replace('varying vec3 vBp;',`varying vec3 vBp;uniform vec3 uSkin;
float rh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);}
float claw(vec2 p){vec2 c=floor(p),f=fract(p)-.5;float h=rh(c);if(h<.3)return 0.;float a=h*40.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;
 float l=1.-smoothstep(.2,.36,abs(f.x)),d=min(abs(f.y),min(abs(f.y-.14),abs(f.y+.14)));return l*(1.-smoothstep(.015,.045,d));}`)
     .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
{vec3 c=diffuseColor.rgb;vec2 q=vec2(vBp.x+vBp.z*.7,vBp.y);bool body=vBp.y<1.5&&vBp.y>.25,cloth=body&&c.g>c.r*.78,top=cloth&&c.b<c.r;
float jag=abs(fract(q.x*17.)-.5)*2.;if(cloth&&!top&&vBp.y<.592+.04*jag)discard;if(top&&vBp.y>.9&&vBp.y<.976+.05*jag)discard;
if(cloth){float n=rn(q*19.);diffuseColor.rgb=mix(c*(.6+.6*rn(q*9.)),uSkin,smoothstep(.70,.74,n));diffuseColor.rgb*=1.-.6*smoothstep(.64,.70,n)*(1.-smoothstep(.70,.74,n));}
float k=vBp.y>1.5?claw(q*13.):claw(q*7.5);if(vBp.y<1.72&&vBp.y>.13)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.02,.02),k*.85);}`)}}
  material.customProgramCacheKey=()=>l.rags?'person2rags':'person2';
  const mesh=new THREE.SkinnedMesh(geo,material);
  mesh.name=l.name; mesh.castShadow=!low;mesh.receiveShadow=true;
  mesh.add(bones.root); mesh.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(list);mesh.bind(skeleton);
  if(l.kid)bones.head.scale.setScalar(KID_HEAD);
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.65);
  return {mesh,bones,skeleton,leg,shoulder};
}

export function createCharacter(look={}, {lod=0}={}) {
  const group=new THREE.Group();
  const char={group,lod,look:{...DEFAULT_LOOK},setLook,resetPose,setPose,dispose};
  function dispose(){
    if(!char.mesh)return;
    group.remove(char.mesh);
    char.skeleton.dispose(); char.mesh.geometry.dispose();char.mesh.material.map?.dispose(); char.mesh.material.dispose();
    char.mesh=null;
  }
  function resetPose(){
    for(const b of char.skeleton.bones)b.rotation.set(0,0,0);
    char.bones.root.position.set(0,0,0);char.bones.hips.position.set(0,.972,0);
  }
  function setPose(pose){
    for(const [name,r] of Object.entries(pose))if(char.bones[name])char.bones[name].rotation.set(...r);
    return char;
  }
  function setLook(patch){
    const l={...char.look,...patch};l.topText=String(l.topText??'').slice(0,16);l.topBadge=String(l.topBadge??'').slice(0,2);
    l.height=clamp(Number(l.height)||(l.kid?1.27:1.82),l.kid?1.1:1.5,l.kid?1.6:2.05); l.build=clamp(Number(l.build)||0,0,1);
    const parts=build(l,lod===1);
    dispose();Object.assign(char,parts);
    char.look=l;char.scale=l.height/(l.kid?KID_TALL:1.82);group.name=l.name;group.scale.setScalar(char.scale);group.add(char.mesh);
    char.bones.upperArmL.rotation.z=-.13;char.bones.upperArmR.rotation.z=.13;
    return char;
  }
  return setLook(look);
}
