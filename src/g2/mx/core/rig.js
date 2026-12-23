// Camera rig: smoothed chase / side / free targets, shake, fov kick
import {Vector3} from 'three/webgpu';import {damp,clamp} from './math.js';
const a=new Vector3(),b=new Vector3();
export class Rig{
  constructor(ctx){this.c=ctx.camera;this.w=ctx.world;this.pos=new Vector3(0,30,60);this.look=new Vector3();this.fov=50;this.shakeA=0;this.t=0;this.dir=new Vector3(0,0,1)}
  shake(v){this.shakeA=Math.min(1.6,this.shakeA+v)}
  cut(pos,look,fov){this.pos.copy(pos);this.look.copy(look);if(fov)this.fov=fov;this.apply(0)}
  // carry the rig along with the subject so speed never makes it lag
  follow(p){const l=this.lp||(this.lp=new Vector3().copy(p));a.copy(p).sub(l);if(a.lengthSq()<36){this.pos.add(a);this.look.add(a)}l.copy(p)}
  // follow a moving thing from behind its travel direction
  chase(p,dir,dt,{dist=7,height=2.4,ahead=4,up=1.2,fov=58,k=7,snap=false}={}){this.follow(p);a.copy(dir);a.y*=.35;a.normalize();if(snap)this.dir.copy(a);else this.dir.lerp(a,1-Math.exp(-4.5*dt)).normalize();b.copy(p).addScaledVector(this.dir,-dist);b.y+=height;this.to(b,a.copy(p).addScaledVector(this.dir,ahead).setY(p.y+up+this.dir.y*ahead),fov,dt,snap?1e3:k,snap?1e3:14)}
  to(pos,look,fov,dt,k=4,kl=8){const e=k>=1e3?1:1-Math.exp(-k*dt),f=kl>=1e3?1:1-Math.exp(-kl*dt);this.pos.lerp(pos,e);this.look.lerp(look,f);this.fov=damp(this.fov,fov,3.5,dt);this.apply(dt)}
  apply(dt){this.t+=dt;const g=this.w.height(this.pos.x,this.pos.z)+.5;if(this.pos.y<g)this.pos.y=g;const c=this.c;c.position.copy(this.pos);const s=this.shakeA*this.shakeA;if(s>1e-4){const t=this.t*31;c.position.x+=Math.sin(t*1.3)*.16*s;c.position.y+=Math.sin(t*1.7+1)*.2*s;c.position.z+=Math.sin(t*1.1+2)*.16*s}this.shakeA=Math.max(0,this.shakeA-dt*1.6);c.lookAt(this.look);if(Math.abs(c.fov-this.fov)>.02){c.fov=this.fov;c.updateProjectionMatrix()}}
}
