// The city map as pictures, painted square by square the first time a place is seen, at the sharpness asked for.
import {Grid} from '../core/data.js'
const PX=512,KEEP=40
const LEVELS=[.1,.2,.4,.8,1.6,3.2,6.4] // pixels per metre
const LAND='#1a2620',GREEN='#2c4b38',WOOD='#274332',YARD='#25312b',WATER='#235061',SHORE='#3a7384'
const boxOf=pts=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of pts) {a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}return [a,b,c,d]}
export class MapTiles {
  constructor(world) {this.w=world;this.made=new Map()}
  index() {
    const d=this.w.d,bin=(list,ring,pad)=>{const g=new Grid(160);list.forEach((o,i)=>{const b=boxOf(ring(o));g.add(i,b[0]-pad,b[1]+pad,b[2]-pad,b[3]+pad)});return g}
    this.land=bin(d.land,o=>o.ring,2);this.bld=bin(d.bld,o=>o.ring,2);this.st=bin(this.w.streets,o=>o.pts,16);this.svc=bin(d.svc,o=>o.pts,5);this.rail=bin(d.rails,o=>o,4)
    this.river=new Path2D();for(const r of d.river) {r.forEach((p,i)=>i?this.river.lineTo(p[0],p[1]):this.river.moveTo(p[0],p[1]));this.river.closePath()}
  }
  paint(L,i,j) {
    if(!this.st) this.index()
    const S=LEVELS[L],T=PX/S,x0=i*T,z0=j*T,d=this.w.d,c=document.createElement('canvas');c.width=c.height=PX
    const g=c.getContext('2d'),near=q=>q.box(x0,x0+T,z0,z0+T)
    const trace=(p,close)=>{g.moveTo(p[0][0],p[0][1]);for(let n=1;n<p.length;n++) g.lineTo(p[n][0],p[n][1]);if(close) g.closePath()}
    const fill=(rings,col,rule)=>{g.beginPath();for(const r of rings) trace(r,true);g.fillStyle=col;g.fill(rule)}
    const line=(list,w,col)=>{g.beginPath();for(const p of list) trace(p);g.lineWidth=w;g.strokeStyle=col;g.stroke()}
    g.fillStyle=LAND;g.fillRect(0,0,PX,PX);g.setTransform(S,0,0,S,-x0*S,-z0*S);g.lineCap=g.lineJoin='round'
    const land=near(this.land).map(n=>d.land[n]),of=(...k)=>land.filter(l=>k.includes(l.k)).map(l=>l.ring)
    fill(of(10),YARD);fill(of(1,2,5),GREEN);fill(of(7),WOOD);fill(of(3),'#222d28')
    fill(d.ponds.map(p=>p.ring),WATER);g.fillStyle=WATER;g.fill(this.river,'evenodd');g.lineWidth=Math.max(2.5,1.6/S);g.strokeStyle=SHORE;g.stroke(this.river)
    if(S>.3) line(near(this.svc).map(n=>d.svc[n].pts),Math.max(3.4,1/S),'#37453e')
    const rail=near(this.rail).map(n=>d.rails[n]);line(rail,Math.max(2.2,1.2/S),'#6d776f')
    if(S>.7) {g.setLineDash([1.2,5]);line(rail,6,'#6d776f');g.setLineDash([])}
    // Taller buildings are paler, and get a lit edge and a short shadow.
    const tall=[[],[],[],[]]
    for(const n of near(this.bld)) {const b=d.bld[n];if(b.k===1) continue;const q=b.box??boxOf(b.ring);if(S<.7&&(q[1]-q[0])*(q[3]-q[2])*S*S<14) continue;tall[b.h>40?3:b.h>20?2:b.h>9?1:0].push(b.ring)}
    if(S>1) tall.forEach((l,n)=>{g.save();g.translate(1+n*1.3,1+n*1.3);fill(l,'#0c151199');g.restore()})
    tall.forEach((l,n)=>{const col=['#3a4a42','#4c5d52','#68796a','#8b9b83'][n];fill(l,col);if(S>1) line(l.map(r=>[...r,r[0]]),1.1/S,['#54655b','#6c7e70','#8fa08c','#bccab0'][n])})
    const st=near(this.st).map(n=>this.w.streets[n]),by={}
    for(const e of st) {const w=Math.max(e.half*2,(e.cls>=5?2.6:e.cls>=3?1.7:1.1)/S),m=e.cls>=5;(by[(m?1:0)+'|'+Math.round(w*2)/2]??=[]).push(e.pts)}
    const set=Object.entries(by).sort((a,b)=>a[0]<b[0]?-1:1).map(([k,l])=>[+k[0],+k.slice(2),l])
    for(const [,w,l] of set) line(l,w+Math.max(3.2,1.6/S),'#111b16')
    for(const [m,w,l] of set) line(l,w,m?'#e2cd9b':S<.3?'#5f6c64':'#8b978e')
    return c
  }
  // Draw the squares between these world edges at about `scale` device pixels per metre. Paints for at most `ms`; true = some squares are still to come.
  draw(g,x0,x1,z0,z1,scale,ms) {
    let L=0;while(L<LEVELS.length-1&&LEVELS[L]<scale*.8) L++
    const T=PX/LEVELS[L],end=performance.now()+ms;let missing=false,n=8
    for(let i=Math.floor(x0/T);i<=Math.floor(x1/T);i++) for(let j=Math.floor(z0/T);j<=Math.floor(z1/T);j++) {
      n++;const key=L+'/'+i+'/'+j;let c=this.made.get(key)
      if(!c) {
        if(performance.now()>end) {missing=true;continue}
        c=this.paint(L,i,j)
      } else this.made.delete(key)
      this.made.set(key,c);g.drawImage(c,i*T,j*T,T+.4/scale,T+.4/scale)
    }
    for(const k of this.made.keys()) {if(this.made.size<=Math.max(KEEP,n)) break;this.made.delete(k)}
    return missing
  }
}
