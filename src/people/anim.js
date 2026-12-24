import * as THREE from 'three';

const {sin,cos,PI,acos,atan2,hypot,sqrt}=Math, TAU=2*PI;
const clamp=THREE.MathUtils.clamp;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const damp=(a,b,t)=>a+(b-a)*(1-Math.exp(-t));
const down=new THREE.Vector3(0,-1,0);

function limb(k,s){
  return {s,thigh:'thigh'+k,shin:'shin'+k,foot:'foot'+k,upper:'upperArm'+k,
    fore:'forearm'+k,hand:'hand'+k,fingers:'fingers'+k,clav:'clavicle'+k,planted:false,z:0,y:0,pitch:0,roll:0};
}
export class Animator {
  constructor(char){
    this.char=char; this.time=this.phase=this.elapsed=this.speed=this.lean=this.land=this.air=0;
    this.mode='foot'; this.feet=[limb('L',-1),limb('R',1)];
    this.q=new THREE.Quaternion();this.v=new THREE.Vector3();this.w=new THREE.Vector3();
    this.axis=new THREE.Vector3(); this.grip=new THREE.Vector3(); this.combo=0;this.punchTime=0;
    this.own=Math.random();   // everybody stands and swings a little differently
  }
  punch(combo=0){this.combo=combo%3;this.punchTime=0;}
  // Solve in the vertical plane through the displaced hip and the ankle.
  // Cancel the leg rotation at the ankle, then align the sole to its ground plane.
  leg(b,L,x,y,z,pitch,roll,yaw=0){
    const a=.46,d=.422,h=hypot(x,y),r=clamp(hypot(h,z),.04,a+d-.00001);
    const thigh=b[L.thigh],shin=b[L.shin],foot=b[L.foot];
    const bend=acos(clamp((r*r-a*a-d*d)/(2*a*d),-1,1));
    thigh.rotation.set(atan2(-z,h)+atan2(d*sin(bend),a+d*cos(bend)),0,atan2(x,y),'ZXY');
    shin.rotation.x=-bend;
    this.q.copy(thigh.quaternion).multiply(shin.quaternion).invert();
    foot.rotation.set(pitch,yaw,roll);
    foot.quaternion.premultiply(this.q);
  }
  // Hand target in shoulder space. Project the elbow pole off the reach ray.
  reach(b,L,x,y,z){
    const a=.304,d=.26, dir=this.v.set(x,y,z),r=clamp(dir.length(),.05,a+d-.001);
    dir.normalize();
    const along=(a*a+r*r-d*d)/(2*r), side=sqrt(Math.max(0,a*a-along*along));
    const pole=this.axis.set(L.s*.65,-1,.35);
    pole.addScaledVector(dir,-dir.dot(pole)).normalize();
    const elbow=this.w.copy(dir).multiplyScalar(along).addScaledVector(pole,side);
    dir.multiplyScalar(r).sub(elbow).normalize();
    const upper=b[L.upper], fore=b[L.fore];
    upper.quaternion.setFromUnitVectors(down,elbow.normalize());
    fore.quaternion.setFromUnitVectors(down,dir).premultiply(this.q.copy(upper.quaternion).invert());
  }
  // Support the tumble on the lowest point of the rotated sole. Work in
  // skeleton space so this remains independent of the parent scene transform.
  support(b,L){
    const thigh=b[L.thigh],shin=b[L.shin],foot=b[L.foot];
    const v=this.v.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
      .applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(b.hips.quaternion);
    const q=this.q.copy(b.hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
    const sideways=Math.abs(this.w.set(.066,0,0).applyQuaternion(q).y);
    const floor=Math.min(this.w.set(0,-.09,-.207).applyQuaternion(q).y,this.w.set(0,-.09,.09).applyQuaternion(q).y);
    b.hips.position.y=Math.max(b.hips.position.y,sideways-v.y-floor);
  }
  terrain(L,world,group,scale,x,z){
    const a=group.rotation.y,c=cos(a),s=sin(a),p=group.position;
    const X=p.x+scale*(x*c+z*s),Z=p.z+scale*(z*c-x*s);
    const h=world.heightAt(X,Z,p.y),front=world.heightAt(X-.18*s,Z-.18*c,p.y);
    const side=world.heightAt(X+.09*c,Z-.09*s,p.y);
    L.y+=clamp((h-p.y)/scale,-.23,.23);
    L.pitch+=clamp(atan2(front-h,.18),-.55,.55);
    L.roll=clamp(atan2(side-h,.09),-.5,.5);
  }
  update(dt,state={}){
    const {char,feet}=this,b=char.bones, mode=state.mode||'foot',ground=state.grounded!==false;
    const speed=Math.abs(state.speed||0),turn=clamp(state.turn||0,-1,1);
    if(this.mode!==mode){this.elapsed=0;this.mode=mode;if(mode==='punch')this.punchTime=0;}
    this.elapsed+=dt;this.time+=dt;
    const time=this.time,run=smooth((speed-1.7)/2.5),sprint=smooth((speed-4.2)/3);
    const move=smooth(speed/.85), idle=1-move, breath=sin(time*2.48);
    this.lean=damp(this.lean,clamp((speed-this.speed)/Math.max(dt,.001)*.013,-.17,.19),dt*10);
    this.speed=speed;
    if(ground&&this.air>.08) this.land=Math.min(.185,.055+this.air*.09);
    this.air=ground?0:this.air+dt; this.land*=Math.exp(-dt*9);
    char.resetPose();b.hips.rotation.order='XYZ';
    const aim=state.aim;
    b.head.rotation.y=clamp(-(typeof aim==='number'?aim:aim?.yaw??aim?.x??0)-turn*.23+idle*sin(time*.84)*.10,-1,1);
    b.head.rotation.x=clamp(aim?.pitch??aim?.y??0,-.6,.63)+.018*breath;
    b.chest.rotation.x=-.013*breath;
    for(let i=0;i<2;i++)feet[i].planted=false;
    if(mode==='drive'||mode==='sit'){
      b.hips.position.y=.565; b.spine.rotation.x=mode==='drive'?.048-.61*Math.max(0,1-char.scale):.046;
      b.chest.rotation.x=0;
      b.head.rotation.y-=turn*.22;
      for(let i=0;i<2;i++){
        const L=feet[i],s=L.s;
        this.leg(b,L,.042*s,.475,mode==='drive'?-.606:-.45,.04,0);
        if(mode==='drive'){
          // The vehicle rim is an inclined ellipse, centred 41 cm ahead
          // of the seat. Solve the wrist a palm length behind each grip.
          const a=(s>0?.28:PI-.28)-turn*1.08,scale=char.scale;
          const grip=this.grip.set(.179*cos(a)/scale,(.388+.15*sin(a))/scale-.124,(-.41-.089*sin(a))/scale);
          grip.applyQuaternion(this.q.copy(b.spine.quaternion).invert()).sub(this.w.set(s*char.shoulder,.359,0));
          const r=Math.max(.08,grip.length());
          grip.normalize();
          this.reach(b,L,grip.x*(r-.072),grip.y*(r-.072),grip.z*(r-.072));
          this.q.copy(b[L.upper].quaternion).multiply(b[L.fore].quaternion).invert();
          b[L.hand].quaternion.setFromUnitVectors(down,grip).premultiply(this.q);
          b[L.fingers].rotation.z=-s*1.51;
        }else this.reach(b,L,-s*.046,-.41,-.294);
      }
      return;
    }
    if(mode==='ride'){
      // Astride a bike, quad or sled: hands on the bars, feet on the pegs. Short riders slide up and lean in.
      const {grip:g,peg,lean,seatY,seatZ}=state.ride,k=char.scale,gy=(g[1])/k-.124,gz=g[2]/k;let slide=0,a=lean;
      const far=()=>hypot(g[0]/k-char.shoulder,gy-cos(a)*.359,gz+slide+sin(a)*.359);
      while(far()>.545&&(a<.78||slide<.62)){if(a<.78)a+=.03;if(slide<.62)slide+=.025}
      b.hips.position.set(0,.565,-slide);b.spine.rotation.x=-a;b.neck.rotation.x=a*.55;b.head.rotation.x+=a*.35;b.head.rotation.y-=turn*.3;b.chest.rotation.x=0;
      for(let i=0;i<2;i++){
        const L=feet[i],s=L.s;
        this.leg(b,L,s*Math.max(.02,peg[0]/k-char.leg),(seatY-peg[1])/k-.09,(peg[2]-seatZ)/k+slide,.06,0);
        const t=this.grip.set(s*g[0]/k,gy+.03,gz+slide-s*turn*.07/k);
        t.applyQuaternion(this.q.copy(b.spine.quaternion).invert()).sub(this.w.set(s*char.shoulder,.359,0));
        const r=Math.max(.08,t.length());t.normalize();this.reach(b,L,t.x*(r-.05),t.y*(r-.05),t.z*(r-.05));
        b[L.fingers].rotation.z=-s*1.4;
      }
      return;
    }
    if(mode==='swim'){
      const a=time*(speed>0?4.2:2.1);
      b.hips.rotation.x=-1.17; b.hips.rotation.y=.17*sin(a);
      b.neck.rotation.x=.46; b.head.rotation.x=.45;
      for(let i=0;i<2;i++){
        const L=feet[i],s=L.s;
        b[L.upper].rotation.set(a+i*PI,0,s*(.42+.23*cos(a+i*PI)),'XYZ');
        b[L.fore].rotation.x=.37+.47*Math.max(0,s*sin(a));
        b[L.thigh].rotation.x=.29*s*sin(2*a);b[L.shin].rotation.x=-.24+.19*s*cos(2*a);
        b[L.foot].rotation.x=-.58;
      }
      return;
    }
    if(mode==='ragdoll'&&this.elapsed<3.65){
      const t=this.elapsed, fall=smooth(t/.62),rise=smooth((t-2.08)/1.57), curl=sin(PI*rise);
      const a=fall*(1-rise), kick=sin(PI*fall);
      b.hips.position.y=.95-.783*a-.15*curl+.16*kick;
      b.hips.rotation.set(1.5*a-.58*curl,.35*kick,2.1*kick+.09*a);
      b.spine.rotation.x=-.22*a-.71*curl;b.neck.rotation.x=-.41*a;
      for(let i=0;i<2;i++){
        const L=feet[i],s=L.s;
        b[L.upper].rotation.set(.45*curl-1.4*kick,0,s*(.16+.79*a+.6*kick));
        b[L.fore].rotation.x=.29+a*(.47+s*.33)+.4*curl;
        b[L.thigh].rotation.set(.33*a+1.29*curl+.76*kick,0,s*.29*a);
        b[L.shin].rotation.x=-.51*a-1.42*curl-.48*kick;
        b[L.foot].rotation.x=.21*a+.5*curl;
        this.support(b,L);
      }
      return;
    }
    const duty=.57-.233*run-.084*sprint;
    const hz=Math.max((.99+.131*speed+.19*run)*move,speed*duty/(.78*char.scale));
    this.phase=(this.phase+dt*hz)%1;
    const step=hz>0?speed*duty/(hz*char.scale)*smooth(speed/.36):0;
    // The stance travels exactly v*dt in model space. In swing, heel recovery
    // precedes the passing pose and extension slows into the next contact.
    // Standing: the weight rests on one leg and changes over every quarter minute; the free leg goes soft and a little ahead.
    const own=this.own,rest=idle*(1-run)*(ground&&mode!=='punch'?1:0),side=rest*clamp(sin(time*.23+own*TAU)*4,-1,1);
    const a=TAU*(this.phase-duty*.5),sway=-.036*side+.006*idle*sin(.99*time)+.032*move*cos(a);
    const bob=-.015*move*cos(2*a-.68)-.021*run*cos(2*a-1.2);
    let hip=.947+.004*breath*idle+bob-this.land-.026*run;
    b.hips.position.x=-sway;
    const twist=sin(a)*move*(.13+.11*run);
    // Hips turn with the leading leg and drop over the free one; the spine takes both back, so chest and head stay level.
    const turnHip=-sin(a)*move*(.10+.05*run)*(ground?1:0),drop=.065*side-.030*cos(a)*move*(1-run*.5)*(ground?1:0);
    b.hips.rotation.set(0,turnHip,drop,'YZX');
    b.spine.rotation.y=-twist*.46-turnHip; b.chest.rotation.y=-twist*.54+rest*.05*(own-.5);
    b.spine.rotation.z=-drop*1.35;
    b.head.rotation.y+=twist*.74;b.head.rotation.z=rest*(.05*side+.05*(own-.5));
    b.spine.rotation.x=-.035*move-.125*run-.085*sprint-this.lean-this.land*1.28;
    b.neck.rotation.x=-b.spine.rotation.x*.70;
    b.chest.rotation.z=-.030*cos(a)*move-turn*.12*move-.018*side;
    const cd=cos(drop),sd=sin(drop),ct=cos(turnHip),st=sin(turnHip);
    for(let i=0;i<2;i++){
      const L=feet[i],s=L.s,u=(this.phase+i*.5)%1;
      const swing=Math.max(0,(u-duty)/(1-duty)), arc=sin(PI*swing);
      L.planted=ground&&u<duty;
      L.z=step*(u<duty?u/duty-.5:.5*cos(PI*swing)+.071*sin(TAU*swing));
      L.y=.09+arc*arc*move*(.103+(.255+.12*sprint)*(.99-.8*swing)*run);
      L.pitch=-arc*(.18+.76*run)*(1-swing); L.roll=0;
      // Toe clearance while the heel lifts.
      L.y+=Math.max(0,-sin(L.pitch)*.214-(L.y-.09));
      if(ground&&state.world)this.terrain(L,state.world,char.group,char.scale,s*char.leg,L.z);
      if(!ground){
        const jump=smooth(this.air/.14);
        L.y+=jump*(s>0?.29:.12);L.z+=jump*(s>0?-.15:.13);
        L.pitch-=jump*.29;
        if(i===0)b.spine.rotation.x-=clamp((state.vy||0)*.025,-.17,.16);
      }
      // the free foot stands a little ahead and out; hz, hy: how far turning and dropping the hips moved this leg's joint
      const free=Math.max(0,s*side);L.x=sway+s*(.012+.020*free)*rest;L.z-=.055*free;
      L.hz=-s*char.leg*cd*st;L.hy=s*char.leg*sd;L.hx=s*char.leg*(cd*ct-1);
      hip=Math.min(hip,L.y-L.hy+sqrt(Math.max(.03,.88**2-(L.z-L.hz)**2-(L.x-L.hx)**2)));
      const upper=b[L.upper], fore=b[L.fore];
      upper.rotation.z=s*((char.look.kid?.120:.085)+.02*move+.012*breath+.09*char.look.build+.05*rest*own);
      upper.rotation.x=-.05-.06*move-s*sin(a)*move*(.36+.10*own+.43*run+.18*sprint)-.39*run+rest*.09*(own-.5)*s;
      fore.rotation.x=.24+run*.98+.13*move*(1+s*cos(a))+rest*.12*(.5+(own*7%1-.5)*s);
      b[L.clav].rotation.z=s*.012*breath;
      b[L.fingers].rotation.z=-s*((char.look.kid?.23:.52)+(char.look.kid?.48:.40)*run);
      if(!ground){upper.rotation.z+=s*.68;upper.rotation.x+=s*.48;}
      if(mode==='handsup'){upper.rotation.z=s*2.32;fore.rotation.z=s*.78;fore.rotation.x=.25;b[L.fingers].rotation.z=0;}
      if(mode==='phone'&&s===1){
        char.look.kid?this.reach(b,L,.13,.17,-.17):this.reach(b,L,.012,.044,-.073); b[L.hand].rotation.x=.24; b.head.rotation.z=-.14;
      }
    }
    if(mode==='hurt'){
      const k=sin(PI*clamp(this.elapsed/.34,0,1));
      b.spine.rotation.x+=.34*k;b.chest.rotation.y+=.3*k;b.head.rotation.x+=.42*k;hip-=.05*k;
      for(const L of feet){b[L.upper].rotation.x-=.5*k;b[L.upper].rotation.z+=L.s*.3*k;}
    }
    b.hips.position.y=hip;
    for(let i=0;i<2;i++){
      const L=feet[i];this.leg(b,L,L.x-L.hx,hip+L.hy-L.y,L.z-L.hz,L.pitch,L.roll,-L.s*(.13-.05*move)*(1-run));
      b[L.thigh].quaternion.premultiply(this.q.copy(b.hips.quaternion).invert());
    }
    if(mode==='punch'){
      this.punchTime+=dt;
      if(this.punchTime>=.43){this.punchTime%=.43;this.combo=(this.combo+1)%3;}
      const t=this.punchTime/.43, jab=sin(PI*smooth(t)),hook=this.combo===2;
      const active=this.combo===1?1:0,side=feet[active].s;
      b.chest.rotation.y=side*jab*(hook?.83:.51);b.spine.rotation.x-=jab*.16;
      b.head.rotation.y-=b.chest.rotation.y*.87;
      for(let i=0;i<2;i++){
        const L=feet[i], power=i===active?jab:0;
        this.reach(b,L,-L.s*(.078+power*(hook?.19:0)),.024+.041*power,-.205-power*(hook?.246:.35));
        b[L.hand].rotation.x=-.12;b[L.fingers].rotation.z=-L.s*2.25;
      }
    }
  }
}
