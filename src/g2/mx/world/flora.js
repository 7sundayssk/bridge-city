import * as THREE from 'three/webgpu';
import { bumpMap, texture, cameraPosition, diffuseColor, normalViewGeometry, positionGeometry,
  positionLocal, positionWorld, sin, uniform, uv, vec3 } from 'three/tsl';

const V = THREE.Vector3;
const TAU = 2 * Math.PI, GOLD = 2.39996323;
const kinds = ['poplar', 'aspen', 'willow', 'shrub', 'spruce'];
const up = new V(0, 1, 0);
const radial = (a, r, y = 0) => new V(Math.cos(a) * r, y, Math.sin(a) * r);
const between = (a, b, t) => a.clone().lerp(b, t);
const clamp = x => Math.max(0, Math.min(1, x));
function hash(x) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
function random(seed) {
  return () => hash(++seed);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function mipmap(c) {
  const map = new THREE.CanvasTexture(c.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  return map;
}
function line(c, color, width, x, y, u, v) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function oval(c, color, x, y, w, h, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  c.fill();
}

// The first row is opaque. Wood, cutouts and snow share one depth-writing draw.
const CELL = 512, PAD = 12, TILE = CELL - 2 * PAD;
function bark(c, r, pale) {
  c.fillStyle = pale ? '#d6cfb5' : '#776049';
  c.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < 7200; i++) {
    const x = r()*CELL, y = r()*600-80, w = r()**4 * 16 + 0.5;
    const h = r()**2 * (pale ? 55 : 155);
    line(c, r()<.5 ? '#271c1520' : '#fff5d418', w, x,y,x+r()*4-2,y+h);
  }
  for (let i = 0; i < (pale ? 430 : 140); i++) {
    const x = r()*CELL, y = r()*CELL, w = r()**3 * 27+1;
    line(c,'#34252391',r()*2+.4,x,y,x+w,y+r()*3);
  }
  if (!pale) return;
  for (let i = 0; i < 7; i++) {
    const x = r()*CELL, y = r()*CELL, w = 8+r()*29;
    for (let j = 0; j < 80; j++) {
      const t = r()*2-1, u = x+t*w, v = y+(r()*.4-t*t)*w*.42;
      line(c,'#30262098',r()*3+.8,u,v,u+5,v+1);
    }
    oval(c,'#403930',x,y,w*.35,w*.29);
    oval(c,'#8b7962',x,y+1,w*.19,w*.13);
  }
}

// A spray has a woody rachis and smaller shoots, even inside the summer canopy.
function spray(c, r, kind, winter) {
  const willow = kind === 2, dogwood = kind === 3;
  const wood = dogwood ? '#923528' : willow ? '#805833' : '#53473b';
  const greens = [
    ['#456228','#729334','#92a743','#637d27'],
    ['#688631','#89a938','#526e28','#acb948'],
    ['#697d43','#91a353','#516837','#a3ad67'],
    ['#4a6428','#819237','#65742d','#9aab49']
  ][kind];
  const lean = (r()-.5)*65;
  function shoot(x,y,u,v,w) {
    line(c,wood,w,x,y,u,v);
    if (winter) {
      line(c,'#dce5ea',w*.58,x-1,y-w*.4,u-1,v-w*.4);
      for (let i=0; i<6; i++) {
        const f=r();
        oval(c,'#e5eef5',x+(u-x)*f,y+(v-y)*f-w*.4,1+r()*2,1.2);
      }
    }
  }
  shoot(256,501,256+lean,54,5);
  for (let i=0; i<14; i++) {
    const t=(i+.7*r())/14, sign=i%2 ? 1 : -1, x=256+t*lean, y=496-431*t;
    const dx=sign*(.54+r()*.46)*(41+113*Math.sin(Math.PI*(t+.09)));
    const dy=-Math.min(y-66,46+r()*147);
    shoot(x,y,x+dx,y+dy,3.8);
    for (let j=0; j<5; j++) {
      const f=(j+r()*.65)/5, u=x+dx*f, v=y+dy*f;
      const ex=sign*(j%2 ? 1 : -.42)*(19+r()*28), ey=-Math.min(v-55,13+r()*59);
      shoot(u,v,u+ex,v+ey,2.1);
      if (winter) {
        if (r()<.53) shoot(u+ex*.42,v+ey*.42,u+ex*.38+sign*21,v+ey*.76,1.8);
        continue;
      }
      for (let k=0; k<6; k++) {
        const g=(k+r())/6, a=(k%2 ? -1 : 1)*(.3+r()*1.24);
        const h=(willow ? 13 : 6)+r()*10, w=h*(willow ? .21 : .43+r()*.3);
        const px=u+ex*g+Math.sin(a)*h, py=v+ey*g-Math.cos(a)*h;
        if (px<32 || px>480 || py<35 || py>480) continue;
        const green=greens[Math.floor(r()*4)];
        c.fillStyle=green;
        c.save();
        c.translate(px,py);
        c.rotate(a);
        c.beginPath();
        c.moveTo(0,h);
        c.bezierCurveTo(-w*1.47,h*.63,-w*.96,-h*.42,0,-h*1.15);
        c.bezierCurveTo(w*.64,-h*.37,w*1.75,h*.71,0,h);
        c.fill();
        c.restore();
        line(c,'#dce9846b',1.1,px-Math.sin(a)*h,py+Math.cos(a)*h,
          px+Math.sin(a)*h*.8,py-Math.cos(a)*h*.8);
      }
    }
  }
}

function needles(c,r,winter) {
  line(c,'#514734',7,256,501,256,38);
  for (let i=0; i<28; i++) {
    const t=i/28, side=i%2 ? 1 : -1;
    const x=256, y=477-389*t, dx=side*(.46+r()*.52)*(194-172*t), dy=-(37+r()*114)*(1-t*.76);
    line(c,'#374331',6,x,y,x+dx,y+dy);
    for (let j=0; j<22; j++) {
      const s=j/22, u=x+dx*s, v=y+dy*s, a=side*(.22+r()*1.86);
      const len=8+30*r();
      const bx=Math.sin(a)*len, by=-Math.cos(a)*len;
      line(c,'#273c32',5,u,v,u+bx,v+by);
      for (let k=0; k<16; k++) {
        const q=r(), b=a+r()*2.5-1.25;
        line(c,r()<.48 ? '#3d5845' : '#63806b',2,u+bx*q,v+by*q,
          u+bx*q+Math.sin(b)*16,v+by*q-Math.cos(b)*16);
      }
    }
    if (winter && r()<.69) {
      for (let j=0; j<22; j++) {
        const f=r()*.76, u=x+dx*f, v=y+dy*f, w=7+r()*16;
        oval(c,'#a6b5c7',u,v,w*1.3,w*.9);
        oval(c,'#f0f6fc',u,v-6,w*1.24,w*.86);
      }
    }
  }
}

function meadow(c,r,winter,flowers) {
  for (let i=0; i<145; i++) {
    const x=82+r()*348, dx=(r()-.5)*170;
    const h=(.37+.63*r()**2)*(440-Math.abs(x-256)*.53);
    const tint=winter ? ['#945e28','#c89549','#e6bb72','#f0d692'] :
      ['#526323','#a6ac49','#778b2f','#c6b858'];
    const w=2+5*r(), tip=x+dx, y=501-h;
    c.fillStyle=tint[Math.floor(r()*4)];
    c.beginPath();
    c.moveTo(x-w,505);
    c.quadraticCurveTo(x+dx*.2,y+h*.23,tip,y);
    c.quadraticCurveTo(x+dx*.23,y+h*.27,x+w,505);
    c.fill();
    if (i%9===0) {
      for (let j=0; j<16; j++) {
        oval(c,winter ? '#e6c990' : '#c9ba6d',tip+dx*j/96+(r()-.5)*12,y-j*2,2,7,dx/180);
      }
    }
    if (flowers && i%41===0) {
      const color=i%3 ? '#ffd435' : '#b3a0e1';
      for (let j=0; j<8; j++) oval(c,color,tip+Math.cos(j*.785)*8,y+Math.sin(j*.785)*8,7,4,j*.785);
      oval(c,'#81441b',tip,y,4,4);
    }
  }
}
function atlas(winter) {
  const c=canvas(CELL*4,CELL*4), r=random(9234);
  c.lineCap='round';
  for (let i=0; i<12; i++) {
    c.save();
    c.translate((i%4)*CELL,Math.floor(i/4)*CELL);
    c.beginPath();
    c.rect(0,0,CELL,CELL);
    c.clip();
    if (i<2) bark(c,r,i===0);
    else if (i<4) {
      c.fillStyle=i===2 ? '#ffffff' : '#953b29';
      c.fillRect(0,0,CELL,CELL);
    } else if (i<8) spray(c,r,i-4,winter);
    else if (i<10) needles(c,r,winter);
    else meadow(c,r,winter,!winter && i===11);
    c.restore();
  }
  return c;
}

// Emit indexed tubes and cutout sprays directly into one geometry. Keep a
// drawing list only during construction, to bake each tree's own far portrait.
class Crown {
  constructor(winter, mid=false) {
    this.winter=winter;
    this.mid=mid;
    this.p=[]; this.n=[]; this.uv=[]; this.rgb=[]; this.idx=[];
    this.ink=[];
  }
  point(p,n,tile,u,v,k,tint) {
    this.p.push(p.x,p.y,p.z);
    this.n.push(n.x,n.y,n.z);
    this.uv.push(((tile%4)*CELL+PAD+TILE*u)/(4*CELL),
      1-(Math.floor(tile/4)*CELL+PAD+TILE*(1-v))/(4*CELL));
    this.rgb.push(k*(tint?.[0]??1), k*(tint?.[1]??1), k*(tint?.[2]??1));
  }
  tube(path,r0,r1,sides,tile,light=1) {
    const end=path.length-1;
    const repeats=Math.max(1,path[end].distanceTo(path[0])/Math.max(.9,7*r0));
    let east;
    for (let i=0; i<=end; i++) {
      const p=path[i], f=i/end, radius=r0*(1-f)+r1*f;
      const direction=path[Math.min(end,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if (!east) east=Math.abs(direction.x)<.92 ? new V(1,0,0) : new V(0,0,1);
      east.addScaledVector(direction,-direction.dot(east)).normalize();
      const north=direction.clone().cross(east);
      const v=i/Math.max(1,Math.round(end/repeats));
      const base=this.p.length/3;
      for (let j=0; j<=sides; j++) {
        const a=TAU*j/sides;
        const n=east.clone().multiplyScalar(Math.cos(a)).addScaledVector(north,Math.sin(a));
        const frost=this.winter && n.y>.35 && p.y>.12;
        const barkLight=light*(.6+.4*clamp(p.y*1.3))*(1-.12*Math.cos(3*a+f*4));
        const q=p.clone().addScaledVector(n,radius*(1+.055*Math.cos(a*4+f*9)));
        if (frost) q.y+=Math.min(.057,radius*.52)*n.y;
        this.point(q,n,tile,j/sides,Math.abs((v%2)-1),barkLight);
        if (frost) {
          const l=this.rgb.length;
          // Compensate for the darker wood tiles under the cap.
          const k=tile===1 ? 5.8 : tile===3 ? 3.6 : 1.2;
          this.rgb[l-3]=k*.74;
          this.rgb[l-2]=k*1.14;
          this.rgb[l-1]=k*2.05;
        }
        if (i && j) {
          const b=base+j, a=b-sides-1;
          this.idx.push(a-1,a,b,b,b-1,a-1);
        }
      }
      if (i && !this.mid) this.ink.push({p:path[i-1],q:p,r:radius,tile});
    }
  }
  card(p,d,w,tile,light,tint,normal) {
    const i=this.p.length/3;
    const q=p.clone().add(d), left=w.clone().multiplyScalar(-.5);
    const n=normal || d.clone().normalize().addScaledVector(up,.74).normalize();
    for (let j=0;j<4;j++) {
      const top=j>=2, right=j%2;
      const v=(top?q:p).clone().addScaledVector(left,right?-1:1);
      const nn=n.clone().addScaledVector(left,(right?-.65:.65)/w.length()).normalize();
      this.point(v,nn,tile,right,+top,light*(top?1:.57),tint);
    }
    this.idx.push(i,i+1,i+2,i+2,i+1,i+3);
    if (!this.mid) this.ink.push({p,q,w,tile});
  }
  geometry() {
    const g=new THREE.BufferGeometry();
    for (const [name,data,stride] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.rgb,3]]) {
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,stride));
    }
    g.setIndex(this.idx);
    g.computeBoundingBox();
    return g;
  }
}

// Same skeleton and random stream at both distances. Thin secondary shoots
// collapse into larger sprays in the middle distance.
function broadleaf(b,kind,variant) {
  const r=random(14531+kind*10000+variant*4021);
  const bush=kind===3, willow=kind===2, pale=kind<2;
  const H=[16,13.8,8.5,2.45][kind]*(variant ? .92 : 1);
  const R=[3.95,2.85,4.25,1.55][kind]*(variant ? 1.12 : 1);
  const stems=pale ? 1 : willow ? 6 : 12;
  const branches=24/stems, tile=pale ? 0 : willow ? 1 : 3;
  const size=[1.42,1.18,1.17,.53][kind];
  for (let j=0;j<stems;j++) {
    const az=j*GOLD+r()*.7;
    const h=H*(pale ? 1 : .67+.33*r());
    const reach=R*(pale ? .07+.19*r() : .19+.59*r());
    const radius=[.34,.235,.17,.032][kind];
    const count=pale ? 20 : willow ? 8 : 5;
    const stem=[];
    for (let i=0;i<=count;i++) {
      const t=i/count;
      const p=radial(az,reach*(pale?t**1.45:Math.sin(t*1.57))+(pale?0:radius*1.35),h*t);
      p.add(radial(az+1.57,Math.sin(t*8+j)*t*R*.053));
      p.add(radial(r()*TAU,r()*R*.027*t));
      if (!i) p.y=-radius*.78;
      stem.push(p);
    }
    b.tube(b.mid ? stem.filter((_,i)=>i%2===0 || i===count) : stem,
      radius,.012,b.mid ? (pale?6:3) : (pale?12:5),tile,pale?1:.78);
    if (!b.mid && !bush) {
      for (let i=0;i<(pale?7:3);i++) {
        const a=i*GOLD+az;
        const foot=stem[0].clone().setY(-.035);
        b.tube([foot.clone().add(radial(a,radius*2.65,-radius*.7)),foot.clone().add(radial(a,radius,.14)),
          foot.clone().add(radial(a,radius*.45,radius*2.9))],radius*.56,.035,6,tile,.46);
      }
    }
    for (let i=0;i<branches;i++) {
      const t=(i+r()*.6)/branches;
      const f=(pale ? .22+t*.72 : .12+t*.79)*count;
      const a=pale ? i*GOLD+az+r()*.57 : az+(r()-.5)*3.9;
      const j0=b.mid ? 2*Math.floor(f/2) : Math.floor(f);
      const j1=Math.min(count,j0+(b.mid?2:1));
      const base=between(stem[j0],stem[j1],(f-j0)/(j1-j0));
      const length=R*(pale ? 1 : .52)*(.62+.45*r())*(1-.67*t**3);
      const rise=(h-base.y)*(.22+r()*.51);
      const limb=[base];
      for (let m=1;m<=5;m++) {
        const u=m/5;
        limb.push(base.clone().add(radial(a+.22*Math.sin(6*u+j),length*(1.36*u-.36*u*u),
          rise*(.58*u+.42*u*u)+size*.15*(r()-.5))));
      }
      const thick=radius*(.43-.32*t)*(.77+r()*.33);
      b.tube(b.mid ? [base,limb[3],limb[5]] : limb,thick,.009*size,
        b.mid || willow ? 3 : 4,tile,pale ? .67 : .88);
      for (let k=0;k<5;k++) {
        let o=limb[k+1];
        if (b.mid) o=k<3 ? between(base,limb[3],(k+1)/3) : between(limb[3],limb[5],(k-2)/2);
        const side=k%2 ? 1 : -1;
        const theta=a+side*(.44+r()*.99);
        const delta=radial(theta,size*(.36+r()*.61),size*(.25+r()*.85));
        const tip=o.clone().add(delta);
        if (!b.mid) {
          b.tube([o,between(o,tip,.34).add(radial(a,.14*size)),between(o,tip,.68),tip],
            .022*size,.005*size,3,pale?1:tile,.76);
        }
        for (let m=0;m<3;m++) {
          const ang=theta+(m-1)*1.47+r()*.56;
          const start=between(o,tip,m===1?1:.59);
          const d=radial(ang,.37*size*(.65+r()*.65),(.04+.41*r())*size);
          const end=start.clone().add(d);
          const slope=willow && r()<.46 ? -.61 : .34+r()*.87;
          const axis=radial(ang,.48+r()*.49,slope).normalize();
          const span=radial(ang+1.57,1,(r()-.5)*1.65).normalize();
          const sun=.50+.53*clamp(end.y/H)+.21*r();
          if (b.mid) {
            if (m===1) {
              b.card(o,delta.clone().addScaledVector(axis,size*1.53),span.multiplyScalar(2.08*size),4+kind,sun);
              if (k%2 || (!bush && k===4)) {
                b.card(o,delta.clone().addScaledVector(up,size*1.16),radial(theta,size*2.17),4+kind,sun*.86);
              }
            }
          } else {
            if (m!==1) b.tube([start,end],.009*size,.003*size,3,pale?1:tile);
            const root=m===1?tip:end;
            b.card(root,axis.multiplyScalar(size*1.24),span.multiplyScalar(size*1.34),4+kind,sun);
          }
        }
      }
    }
  }
}

function spruce(b,variant) {
  const r=random(7926+variant*5000);
  const H=variant?13.3:15.8, R=variant?3.75:3.22;
  const top=radial(1.2,.24,H);
  const trunk=[];
  for(let j=0;j<=18;j++) trunk.push(between(new V(0,-.22,0),top,j/18));
  b.tube(b.mid ? trunk.filter((_,i)=>i%2===0) : trunk,.29,.018,b.mid?5:10,1,.55);
  for(let i=0;i<22;i++) {
    const t=i/22;
    for(let j=0;j<8;j++) {
      const a=i*GOLD+j*TAU/8+r()*.46;
      const p=between(trunk[0],top,.084+.906*t+.024*r());
      const length=R*(1-.958*t)*(.71+r()*.52);
      const slope=t*.67-.31+r()*.33;
      const q=p.clone().add(radial(a,length,slope*length));
      const bent=between(p,q,.64).addScaledVector(up,-.13*length);
      const light=(.69+.46*t)*(.72+.48*r());
      if (!b.mid) {
        b.tube([p,between(p,bent,.6),bent,q],.016*length,.006,3,1,.52);
      }
      const d=q.clone().sub(p);
      const width=length*.73+.32;
      const roll=(r()-.5)*width*.95;
      b.card(p,d.clone().multiplyScalar(1.08),radial(a+1.57,width,roll),8,light*1.12);
      for(let k=0;k<6;k++) {
        const f=.16+k*.154;
        const dir=a+(k%2?-1:1)*(.24+r()*.86);
        const tail=radial(dir,length*(.35-.17*f)+.14,-(.12+r()*.21)*length-.11+.34*t*t);
        const tailWidth=(.31+.12*r())*width;
        if (b.mid && k!==2) continue;
        const start=b.mid?p:(f<.64 ? between(p,bent,f/.64) : between(bent,q,(f-.64)/.36));
        b.card(start,b.mid ? d.clone().addScaledVector(up,-.26*length) : tail,
          b.mid ? new V(0,width*.88,0) : radial(dir+1.57,tailWidth,.09),9,light*.87,undefined,radial(dir,1,.52).normalize());
      }
    }
  }
  for(let j=0;j<4;j++) b.card(top.clone().addScaledVector(up,-.69),radial(j*GOLD,.1,.99-j*.081),
    radial(j*GOLD+1.57,.43),8,1);
}

// Orthographic portrait. Project the very same card bases and branch axes,
// sorted back to front. Slightly thicken twigs before the mip chain shrinks them.
const FW=320, FH=448;
function portrait(sheet,slot,source,b,box) {
  const col=slot%5, row=Math.floor(slot/5);
  const width=2*Math.max(-box.min.x,box.max.x)+.2, height=box.max.y+.1;
  const sx=(FW-16)/width, sy=(FH-16)/height;
  const x=col*FW+FW/2, y=(row+1)*FH-8;
  sheet.save();
  sheet.beginPath();
  sheet.rect(col*FW,row*FH,FW,FH);
  sheet.clip();
  sheet.lineCap='round';
  b.ink.sort((a,b)=>a.p.z+a.q.z-b.p.z-b.q.z);
  for(const {p,q,w,tile,r} of b.ink) {
    if (w) {
      sheet.globalAlpha=b.winter && tile<8 ? .19 : .89;
      sheet.setTransform(sx*w.x/TILE,-sy*w.y/TILE,sx*(p.x-q.x)/TILE,sy*(q.y-p.y)/TILE,
        x+sx*(q.x-w.x*.5),y-sy*(q.y-w.y*.5));
      sheet.drawImage(source.canvas,(tile%4)*CELL+PAD,Math.floor(tile/4)*CELL+PAD,TILE,TILE,0,0,TILE,TILE);
      sheet.resetTransform();
      sheet.globalAlpha=1;
    } else {
      const color=['#a69e90','#594f44','#ffffff','#843829'][tile];
      line(sheet,color,Math.max(b.winter ? .69 : 1,r*(p.y<3 ? 3.9 : 2.35)*sx),x+p.x*sx,y-p.y*sy,x+q.x*sx,y-q.y*sy);
    }
  }
  sheet.restore();
  const far=new Crown(false,true);
  for (let i=0;i<2;i++) {
    far.card(new V(0,-.06,0),new V(0,height+.06,0),radial(i*Math.PI/2,width),2,.91);
  }
  for(let i=0;i<8;i++) {
    far.uv[i*2]=(col*FW+8+(i%2)*(FW-16))/(FW*5);
    far.uv[i*2+1]=1-(row*FH+8+(i%4<2 ? FH-16 : 0))/(FH*2);
  }
  return far.geometry();
}

function vegetation(map,wind,sun,light,type,winter,quality) {
  const far=type==='far', grass=type==='grass';
  const m=new THREE.MeshStandardNodeMaterial({
    side:THREE.DoubleSide, vertexColors:true, map, alphaTest:far ? .29 : grass ? .35 : winter ? .39 : .46
  });
  // Card normals describe the volume of the crown, including the reverse side.
  m.normalNode=quality>0 && type==='tree' ? bumpMap(texture(map).g,.21,normalViewGeometry) : normalViewGeometry;
  m.roughnessNode=diffuseColor.g.mul(-.26).add(.94);
  if (!far) {
    // positionLocal includes instance transforms in r188. Use undeformed height
    // for anchoring the roots, world phase for wind travelling through the stand.
    const h=positionGeometry.y.max(0);
    const gust=sin(positionLocal.x.mul(.44).add(positionLocal.z.mul(.29)).add(wind.mul(1.47)));
    const flutter=sin(wind.mul(3.73).add(positionLocal.z.mul(2.11)).add(h.mul(1.42)));
    const bend=gust.add(flutter.mul(.35)).mul(h).mul(grass ? .115 : winter ? .003 : .008);
    const moved=positionLocal.add(vec3(bend,0,bend.mul(.43)));
    // Sink the last few metres of meadow into the soil to soften the ring.
    const edge=positionLocal.xz.sub(cameraPosition.xz).length().sub(52).mul(.125).clamp();
    m.positionNode=grass ? moved.sub(vec3(0,edge.mul(1.6),0)) : moved;
  }
  if (!winter || grass) {
    const through=positionWorld.sub(cameraPosition).normalize().dot(sun).max(0).pow(3);
    const foliage=grass || far ? 1 : uv().y.lessThan(.75).toFloat();
    m.emissiveNode=diffuseColor.rgb.mul(vec3(1,.84,.32)).mul(through.mul(.81).add(.16)).mul(foliage).mul(light);
  }
  return m;
}

function clump(winter,close) {
  const b=new Crown(winter,true), r=random(24552);
  const h=winter ? .5 : .99;
  for(let j=0;j<(close?4:2);j++) {
    const a=j*GOLD;
    b.card(radial(a,j<2?0:.26,-.045),radial(a,.085,h*(1.01-r()*.24)),
      radial(a+1.57,winter ? 1.28 : 1.74),j===3?11:10,1.04);
  }
  if (close) {
    // Individual arching blades break up the cutouts at boot height.
    for(let i=0;i<13;i++) {
      const a=i*GOLD, p=radial(a,r()*.4,-.025);
      const len=(.35+.63*r())*h;
      const v=radial(a+1.57,.008+.008*r()), n=radial(a,1,.52).normalize();
      const mid=p.clone().add(radial(a,len*.15,len*.65));
      const tip=p.clone().add(radial(a,len*.46,len));
      const k=b.p.length/3;
      const color=winter ? [.86,.51,.18] : [.32,.43,.061];
      b.point(p.clone().sub(v),n,2,.5,.5,.35,color);
      b.point(p.clone().add(v),n,2,.5,.5,.35,color);
      b.point(mid.clone().sub(v),n,2,.5,.5,.67,color);
      b.point(mid.clone().add(v),n,2,.5,.5,.67,color);
      b.point(tip,n,2,.5,.5,1,color);
      b.idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
    }
  }
  return b.geometry();
}

function batch(group,name,g,m,capacity,shadow) {
  const mesh=new THREE.InstancedMesh(g,m,capacity);
  mesh.name=name;
  mesh.receiveShadow=true;
  mesh.castShadow=shadow;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count=0;
  mesh.visible=false;
  // Bounds change as the camera moves. Culling a whole species is seldom useful.
  mesh.frustumCulled=false;
  mesh.userData.ids=new Uint32Array(capacity);
  group.add(mesh);
  return mesh;
}
function finish(mesh) {
  mesh.visible=mesh.count>0;
  if (mesh.visible) {
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
  }
}
// Keep an unchanged plant in the same instance slot for temporal reprojection.
// Only the last instance moves when a slot at the front is vacated.
function remove(mesh,slots,id) {
  const last=--mesh.count, i=slots[id];
  if (i===last) return;
  const ids=mesh.userData.ids;
  slots[ids[last]]=i;
  ids[i]=ids[last];
  mesh.instanceMatrix.array.copyWithin(16*i,16*last,16*last+16);
  mesh.instanceColor.array.copyWithin(3*i,3*last,3*last+3);
}
function put(mesh,slots,id,x,y,z,s,yaw,k,t) {
  const i=mesh.count++, a=mesh.instanceMatrix.array, o=i*16;
  mesh.userData.ids[i]=id;
  slots[id]=i;
  const c=s*Math.cos(yaw), d=s*Math.sin(yaw);
  a[o]=c; a[o+2]=-d; a[o+5]=s; a[o+8]=d; a[o+10]=c;
  a[o+12]=x; a[o+13]=y; a[o+14]=z;
  mesh.instanceColor.setXYZ(i,k*(1+t),k,k*(1-t));
}

// Stable jittered cells. Only sample the callbacks as new cells enter the
// moving window. Cache tags distinguish unrelated cells using the same slot.
function groundCover(group,world,grass,material,winter,quality) {
  const pitch=[1.62,1.14,.85][quality]*(winter ? 1.42 : 1);
  const radius=Math.ceil(60/pitch)+1, stride=radius*2+1, slots=stride*stride;
  const close=[6,11,15][quality], inner=Math.ceil(close/pitch)+1;
  const near=batch(group,'grass blades',clump(winter,true),material,(inner*2+1)**2,false);
  const outer=batch(group,'grass meadow',clump(winter,false),material,slots,false);
  const cache=new Float64Array(slots*6);
  const previous=new Uint8Array(slots), current=new Uint8Array(slots);
  const indices=new Uint32Array(slots);
  cache.fill(NaN);
  let lastX=Infinity, lastZ=Infinity;
  const triangles=()=>near.count*near.geometry.index.count/3+outer.count*4;
  // Re-read every cell: the course under it has changed.
  move.reset=()=>{ cache.fill(NaN); lastX=Infinity; };
  return move;
  function move(pos) {
    if (lastX===pos.x && lastZ===pos.z) return triangles();
    lastX=pos.x; lastZ=pos.z;
    const cx=Math.floor(pos.x/pitch), cz=Math.floor(pos.z/pitch);
    current.fill(0);
    for(let i=cx-radius;i<=cx+radius;i++) {
      for(let j=cz-radius;j<=cz+radius;j++) {
        const id=((i%stride+stride)%stride)*stride+(j%stride+stride)%stride;
        const index=id*6;
        const seed=Math.imul(i,73856093)^Math.imul(j,19349663);
        if(cache[index]!==i || cache[index+1]!==j) {
          const x=(i+.1+.8*hash(seed+361))*pitch, z=(j+.1+.8*hash(seed+57))*pitch;
          if (previous[id]) {
            remove(previous[id]===1?near:outer,indices,id);
            previous[id]=0;
          }
          cache[index]=i; cache[index+1]=j;
          cache[index+2]=x; cache[index+3]=z;
          const density=clamp(grass(x,z));
          cache[index+4]=hash(seed+12)<density ? world.height(x,z) : NaN;
          cache[index+5]=density;
        }
        const y=cache[index+4];
        if(!Number.isFinite(y)) continue;
        const x=cache[index+2], z=cache[index+3];
        const dist=(x-pos.x)**2+(z-pos.z)**2;
        if(dist>=3600) continue;
        current[id]=dist<close*close ? 1 : 2;
      }
    }
    for(let id=0;id<slots;id++) {
      if (previous[id] && previous[id]!==current[id]) {
        remove(previous[id]===1?near:outer,indices,id);
      }
    }
    for(let id=0;id<slots;id++) {
      if (!current[id] || previous[id]===current[id]) continue;
      const j=id*6, seed=Math.imul(cache[j],73856093)^Math.imul(cache[j+1],19349663);
      const s=(.53+hash(seed+127)*.77)*(.66+.46*cache[j+5]);
      put(current[id]===1?near:outer,indices,id,cache[j+2],cache[j+4],cache[j+3],s,
        hash(seed+9)*TAU,.65+.55*hash(seed+67),hash(seed+42)*.28-.11);
    }
    previous.set(current);
    finish(near); finish(outer);
    return triangles();
  }
}

export function buildFlora(ctx,{trees,grass}) {
  const group=new THREE.Group();
  group.name='Meewasin riverbank';
  const winter=ctx.season==='winter', quality=ctx.quality??2;
  const wind=uniform(0), sun=uniform(ctx.sun), light=ctx.tod==='night' ? .05 : 1;  // leaves pass moonlight, not sunlight
  const source=atlas(winter), portraits=canvas(5*FW,2*FH);
  const shared=mipmap(source), distant=mipmap(portraits);
  const wood=vegetation(shared,wind,sun,light,'tree',winter,quality);
  const far=vegetation(distant,wind,sun,light,'far',winter);
  const blades=vegetation(shared,wind,sun,light,'grass',winter);
  const count=trees.length;
  const types=new Uint8Array(count), capacity=new Uint32Array(10);
  const batches=new Array(30), costs=new Uint32Array(30);
  for(let i=0;i<count;i++) {
    const kind=kinds.indexOf(trees[i].kind);
    if (kind<0) throw new Error('Unknown flora kind '+trees[i].kind);
    types[i]=kind*2+(capacity[kind*2]>capacity[kind*2+1]?1:0);
    capacity[types[i]]++;
  }
  for(let id=0;id<10;id++) {
    if (!capacity[id]) continue;
    const kind=id>>1, variant=id%2;
    let billboard;
    for(let lod=0;lod<3;lod++) {
      const key=id*3+lod;
      let g;
      if(lod<2) {
        const b=new Crown(winter,lod===1);
        if (kind===4) spruce(b,variant);
        else broadleaf(b,kind,variant);
        g=b.geometry();
        if (!lod) {
          billboard=portrait(portraits,id,source,b,g.boundingBox);
        }
      } else g=billboard;
      const name=kinds[kind]+' '+variant+' '+['near','mid','far'][lod];
      batches[key]=batch(group,name,g,lod===2?far:wood,capacity[id],lod!==2);
      costs[key]=(g.index.count/3)*(lod===2?1:2);
    }
  }
  distant.needsUpdate=true;
  const moveGrass=groundCover(group,ctx.world,grass,blades,winter,quality);
  // Distance buckets avoid sorting or allocating in update. In a dense stand,
  // spend the detail budget on trees in front first, keeping a margin for turns.
  const heads=new Int32Array(442), next=new Int32Array(count);
  const previous=new Int8Array(count).fill(-1), current=new Int8Array(count);
  const indices=new Uint32Array(count), dirty=new Uint8Array(30);
  const limit=[265000,575000,895000][quality];
  const forward=new V();
  let elapsed=.25, px=Infinity, py=Infinity, pz=Infinity, fx=0, fz=0;
  function update(dt,cameraPos) {
    wind.value+=dt;
    elapsed+=dt;
    if (elapsed<.25-1e-8) return;
    elapsed=0;
    const {x,y,z}=cameraPos;
    forward.set(0,0,-1).applyQuaternion(ctx.camera.quaternion);
    if (x===px && y===py && z===pz && fx===forward.x && fz===forward.z) return;
    px=x; py=y; pz=z; fx=forward.x; fz=forward.z;
    let budget=limit-moveGrass(cameraPos)-count*4;
    heads.fill(-1);
    let midCost=0;
    for(let i=0;i<count;i++) {
      const t=trees[i], dx=t.x-x, dz=t.z-z;
      const d=Math.min(220,Math.floor(Math.sqrt(dx*dx+(t.y-y)**2+dz*dz)));
      const behind=dx*fx+dz*fz<d*.45-19;
      const bucket=d+(behind?221:0);
      if (d<220) midCost+=costs[types[i]*3+1]-4;
      next[i]=heads[bucket]; heads[bucket]=i;
    }
    let reserve=Math.min(midCost,budget*.32);
    for(let bucket=0;bucket<heads.length;bucket++) {
      const d=bucket%221;
      for(let i=heads[bucket];i!==-1;i=next[i]) {
        const base=types[i]*3;
        let key=base+2;
        if (d<70 && budget-costs[base]+4>=reserve) key=base;
        else if(d<220 && budget>=costs[base+1]) {
          key=base+1;
          reserve=Math.max(0,reserve-costs[key]+4);
        }
        budget-=costs[key]-4;
        current[i]=key;
      }
    }
    dirty.fill(0);
    for(let i=0;i<count;i++) {
      const key=previous[i];
      if (key!==-1 && key!==current[i]) {
        remove(batches[key],indices,i);
        dirty[key]=1;
      }
    }
    for(let i=0;i<count;i++) {
      const key=current[i];
      if (previous[i]===key) continue;
      const t=trees[i];
      put(batches[key],indices,i,t.x,t.y,t.z,t.s??1,t.rot??0,.79+.32*hash(i+80),hash(i+305)*.19-.092);
      dirty[key]=1;
    }
    previous.set(current);
    for(let i=0;i<batches.length;i++) if(dirty[i]) finish(batches[i]);
  }
  update(0,ctx.camera.position);
  return {group,update,refresh:moveGrass.reset};
}
