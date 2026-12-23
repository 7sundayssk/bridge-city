import * as THREE from 'three';

const {sin,cos,atan2,exp}=Math,clamp=THREE.MathUtils.clamp;
const modes=['near','far','hood','cinematic'];
const smooth=(a,b,t)=>a+(b-a)*(1-exp(-t));
const delta=a=>atan2(sin(a),cos(a));

export class FollowCam {
  constructor(ctx){
    this.ctx=ctx; this.yaw=ctx.player?.heading??0;this.pitch=.13;this.mode='near';
    this.anchor=new THREE.Vector3();this.eye=new THREE.Vector3();this.target=new THREE.Vector3();
    this.arm=1;this.blend=0;this.shake=0;this.orbit=0;this.time=0;this.started=false;
    this.back=3.4;this.up=.48;this.lead=0;this.side=.44;
    this.off=ctx.events?.on('crash',e=>{
      if(ctx.player.vehicle&&(e.vehicle===ctx.player.vehicle||e.other===ctx.player.vehicle))
        this.shake=Math.max(this.shake,clamp((e.force??6)*.006,0,.135));
    });
  }
  cycle(){
    this.mode=modes[(modes.indexOf(this.mode)+1)%modes.length];
    return this.mode;
  }
  update(dt){
    const {ctx,anchor,eye,target}=this,{camera,world,input,player:p}=ctx,v=p.vehicle,car=!!v,m=p.mount;
    if(input.pressed?.('camera'))this.cycle();
    const pos=p.transition&&!p.onFoot?p.pos:v?.pos??p.pos,heading=v?.heading??p.heading,speed=Math.abs(v?.speed??p.speed??0);
    const first=!this.started, fade=first?1:1-exp(-dt/.22);
    this.started=true;this.time+=dt;
    this.blend+=((car?1:0)-this.blend)*fade;
    const dx=input.lookX||0,dy=input.lookY||0;
    if(first)this.yaw=heading;
    if(dx||dy){
      this.yaw+=dx*.00265;this.pitch=clamp(this.pitch+dy*.0023,-.69,1.26);
      this.orbit=car?1.14:1.83;
    }else this.orbit=Math.max(0,this.orbit-dt);
    const hood=this.mode==='hood',cinema=this.mode==='cinematic', far=this.mode==='far';
    if(!this.orbit&&(car||m||cinema||(!input.moveX&&!(input.moveY<0)))){
      const offset=cinema?.82+.32*sin(this.time*.29):0;
      const lag=car?.22:speed>.22?.48:1.36;
      this.yaw+=delta(heading+offset-this.yaw)*(1-exp(-dt/lag));
      this.pitch=smooth(this.pitch,hood?.02:cinema?.16:.13,dt/.45);
    }
    this.yaw=delta(this.yaw);
    const ratio=clamp(speed/(80/3.6),0,1),spec=v?.spec??v?.mesh?.userData?.spec;
    const length=spec?.length??4.5, height=spec?.height??1.55;
    const base=car?clamp(length*1.27,spec?.ride?4.1:5.5,9):m?m.cam[0]+speed*.10:p.look?.kid?2.75:3.4;
    const back=hood?(car?-length*.25:-.23):base*(far?1.42:cinema?1.57:1);
    const tall=Math.max(0,height-2),focus=car?(hood?height*.85:1.09+tall*.75):m?m.cam[1]:p.swimming?1.27:(p.look?.height??1.82)*(hood?.94:.76);
    const up=hood?0:(car?2.3+tall*1.3-focus:m?m.cam[2]:.48)+(far?.8:cinema?.29:0);
    const lead=car?(3+ratio*4):hood?3:.72;
    this.back+=(back-this.back)*fade;this.up+=(up-this.up)*fade;
    this.lead+=(lead-this.lead)*fade;this.side+=((car||hood||m?0:.44)-this.side)*fade;
    // Follow the door traversal without a one-frame lateral jump to the
    // chassis centre. Keep a tiny positional lag only during a mode change.
    const switching=Math.abs(this.blend-(car?1:0))>.015;
    const pan=first||!switching?1:1-exp(-dt/.074);
    anchor.x+=(pos.x-anchor.x)*pan;anchor.z+=(pos.z-anchor.z)*pan;
    anchor.y=first?pos.y+focus:smooth(anchor.y,pos.y+focus,dt/(car?.13:.087));
    anchor.y=Math.max(anchor.y,world.heightAt(anchor.x,anchor.z,pos.y)+.21);
    const s=sin(this.yaw),c=cos(this.yaw),a=this.pitch-(hood?.02:.13);
    const dist=this.back*cos(a)-this.up*sin(a);
    eye.set(-s*dist+c*this.side,this.up*cos(a)+this.back*sin(a),c*dist+s*this.side).add(anchor);
    target.set(anchor.x+s*this.lead+c*this.side,anchor.y-this.lead*sin(a)-.094*(1-this.blend),anchor.z-c*this.lead+s*this.side);
    if(hood&&car){
      // Keep forward sightlines beyond the windscreen as the chase arm crosses zero.
      target.y-=.18;
    }
    const shake=this.shake;this.shake*=exp(-dt*6);
    eye.x+=shake*sin(this.time*78);eye.y+=shake*sin(this.time*97);
    const ax=anchor.x,ay=anchor.y,az=anchor.z;
    const ex=eye.x-ax,ey=eye.y-ay,ez=eye.z-az,len=Math.max(.001,eye.distanceTo(anchor));
    let hit=world.raycast(ax,ay,az,eye.x,eye.y,eye.z);
    if(hit<1)hit=Math.max(0,hit-.24/len);
    for(let i=1;i<=12;i++){
      const t=i/12;if(t>hit)break;
      const y=ay+ey*t;
      if(y<world.heightAt(ax+ex*t,az+ez*t,y)+.19){hit=(i-1)/12;break;}
    }
    this.arm=first||hit<this.arm?hit:smooth(this.arm,hit,dt/.3);
    const cp=camera.position.lerpVectors(anchor,eye,this.arm);
    cp.y=Math.max(cp.y,world.heightAt(cp.x,cp.z,cp.y)+.2);
    if(Number.isFinite(world.waterY)&&world.surfaceAt?.(cp.x,cp.z,cp.y)==='water')
      cp.y=Math.max(cp.y,world.waterY+.22);
    camera.lookAt(target);
    const fov=58+ratio*10*this.blend;
    if(Math.abs(fov-camera.fov)>.001){
      camera.fov=first?fov:smooth(camera.fov,fov,dt/.18);camera.updateProjectionMatrix();
    }
  }
  dispose(){if(typeof this.off==='function')this.off();}
}
