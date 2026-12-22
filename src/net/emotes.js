// Emotes sit on top of the standing pose, so they run right after the normal animation step.
const {sin,abs,PI}=Math
export const LENGTH={wave:2.6,dance:14,cheer:2.8,clap:2.8,point:2.4,shrug:1.8}
export function applyEmote(anim,emote,dt) {
  const t=emote.t+=dt,b=anim.char.bones,[L,R]=anim.feet,k=Math.min(1,t*6,(LENGTH[emote.e]-t)*6)
  if(k<=0) return false
  const both=(x,y,z)=>{for(const f of anim.feet) anim.reach(b,f,f.s*x,y,z)}
  const stance=(sway,hip)=>{b.hips.position.x=-sway;b.hips.position.y=hip;for(const f of anim.feet) anim.leg(b,f,sway,hip-.09,0,0,0)}
  switch(emote.e) {
    case 'wave':
      anim.reach(b,R,.2+.13*sin(t*11),-.4+.86*k,-.12);b.fingersR.rotation.z=0;b.head.rotation.z=-.08*k;break
    case 'cheer':
      both(.16,-.3+.84*k,-.06+.05*sin(t*14));stance(0,.93-.05*abs(sin(t*7)));b.head.rotation.x=.22*k;break
    case 'clap':
      both(-.13+.1*abs(sin(t*9)),-.17,-.36);b.fingersL.rotation.z=b.fingersR.rotation.z=0;break
    case 'point':
      anim.reach(b,R,-.03,-.4*(1-k)+.03,-.54);b.fingersR.rotation.z=0;b.chest.rotation.y=.16*k;break
    case 'shrug':
      both(.21,-.24,-.24);b.clavicleL.rotation.z=-.3*k;b.clavicleR.rotation.z=.3*k;b.head.rotation.z=.16*k;break
    case 'dance': {
      const w=t*2*PI*1.9
      stance(.075*sin(w/2),.915-.045*abs(sin(w/2)))
      b.chest.rotation.y=.3*sin(w/2);b.spine.rotation.z=.1*sin(w/2);b.head.rotation.x=.1*sin(w);b.head.rotation.y=-.2*sin(w/2)
      const up=sin(t*.9)>0
      for(const f of anim.feet) {const s=sin(w/2+(f.s>0?0:PI));anim.reach(b,f,f.s*.17,up?.24+.17*s:-.2+.1*s,-.22-.07*s)}
    }
  }
  return t<LENGTH[emote.e]
}
