// People against car bodies: a circle and a turned box. Used by the player's own steps, by traffic and by every driven vehicle.
const {abs,hypot,sin,cos}=Math;
export const BODY=.35; // the player's radius, the same one walls use
export const contact={nx:0,nz:0,depth:0};
// Depth of the circle in the box, 0 when clear. The normal points out of the car.
export function carPush(x,z,r,px,pz,heading,spec,out=contact){
  const dx=x-px,dz=z-pz,hw=spec.width*.5,hl=spec.length*.5,m=hw+hl+r;out.depth=0;if(abs(dx)>m||abs(dz)>m)return 0;
  const c=cos(heading),s=sin(heading),lx=dx*c+dz*s,lz=dz*c-dx*s,ex=lx-(lx<-hw?-hw:lx>hw?hw:lx),ez=lz-(lz<-hl?-hl:lz>hl?hl:lz);let a,b,d;
  if(ex||ez){d=hypot(ex,ez);if(d>=r)return 0;a=ex/d;b=ez/d;d=r-d}
  else{const u=hw-abs(lx),v=hl-abs(lz);a=b=0;if(u<v){a=lx<0?-1:1;d=u+r}else{b=lz<0?-1:1;d=v+r}}
  out.nx=a*c-b*s;out.nz=a*s+b*c;return out.depth=d}
export const level=(y,v)=>y<v.pos.y+v.spec.height-.05&&y+1.7>v.pos.y; // feet below its roof, head above its floor
// Everyone on foot who a car must not run through right now.
export const walker=ctx=>{const p=ctx.player;return p&&p.onFoot&&p.health>0&&p.char?p:null};
const worst={nx:0,nz:0,depth:0},walls={nx:0,nz:0,depth:0};
export class Solid{
  constructor(ctx,traffic){this.ctx=ctx;this.t=traffic;this.near=[];this._o=[]}
  // Deepest car the circle is in. Includes the drawn curb cars that have no vehicle of their own yet.
  deepest(p,r,skip){
    worst.depth=0;const y=p.y;
    for(const v of this.t.bodies)if(v!==skip&&!v.sinking&&level(y,v)&&carPush(p.x,p.z,r,v.pos.x,v.pos.z,v.heading,v.spec)>worst.depth){worst.depth=contact.depth;worst.nx=contact.nx;worst.nz=contact.nz}
    const c=this.t.curb;if(c){this._o.length=0;for(const i of c.grid.box(p.x-5,p.x+5,p.z-5,p.z+5,this._o)){const s=c.slots[i];if(s.live||!c.shown(s)||abs(s.y-y)>2)continue;if(carPush(p.x,p.z,r,s.x,s.z,s.h,c.spec(s.kind))>worst.depth){worst.depth=contact.depth;worst.nx=contact.nx;worst.nz=contact.nz}}}
    return worst.depth}
  // Slide p out of every car and wall. Returns the first car normal touched, or null.
  push(p,r=BODY,skip=null){
    let hit=null;for(let k=0;k<6;k++){if(this.deepest(p,r,skip)<1e-4)break;if(!hit){hit=walls;hit.nx=worst.nx;hit.nz=worst.nz;hit.depth=worst.depth}
      p.x+=worst.nx*(worst.depth+1e-4);p.z+=worst.nz*(worst.depth+1e-4);this.ctx.world.collide(p,r,p.y)}
    return hit}
}
