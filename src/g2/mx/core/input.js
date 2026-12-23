// Keyboard + gamepad + touch in one place. axis.x -1 left..1 right, axis.y -1 down/back..1 up/forward
const K={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'jump',KeyJ:'grab1',KeyK:'grab2',KeyL:'grab3',ShiftLeft:'boost',ShiftRight:'boost',KeyR:'reset',KeyC:'cam',Escape:'pause',KeyP:'pause',Enter:'ok',KeyQ:'q',KeyE:'e',KeyH:'horn'};
export class Input{
  constructor(){this.k={};this.t={};this.axis={x:0,y:0};this.throttle=0;this.brake=0;this.down={};this.prev={};this.pressed={};this.released={};this.device='keyboard';this.on={};
    addEventListener('keydown',e=>{const a=K[e.code];if(!a)return;if(/INPUT|TEXTAREA/.test(e.target?.tagName))return;if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();this.k[a]=1;this.device='keyboard'});
    addEventListener('keyup',e=>{const a=K[e.code];if(a)this.k[a]=0});addEventListener('blur',()=>this.k={})}
  touch(a,v){this.t[a]=v;this.device='touch'}
  update(){const k=this.k,t=this.t;let gx=0,gy=0,gt=0,gb=0,g={};const pads=navigator.getGamepads?.()||[];for(const p of pads){if(!p||!p.connected)continue;const dz=v=>Math.abs(v)<.14?0:v;gx=dz(p.axes[0]);gy=-dz(p.axes[1]);const b=i=>p.buttons[i]?.value||0;gt=b(7);gb=b(6);g={jump:b(0),grab1:b(2),grab2:b(3),grab3:b(1),boost:b(5),q:b(4),pause:b(9),cam:b(8),ok:b(0)};if(b(14))gx=-1;if(b(15))gx=1;if(b(12))gy=1;if(b(13))gy=-1;if(gx||gy||gt||gb||g.jump)this.device='gamepad';break}
    const cl=v=>v<-1?-1:v>1?1:v;this.axis.x=cl((k.r||0)-(k.l||0)+gx+(t.steer||0)+(t.spin||0));this.axis.y=cl((k.u||0)-(k.d||0)+gy+(t.flip||0));this.throttle=Math.max(k.u||0,gt,+t.throttle||0);this.brake=Math.max(k.d||0,gb,+t.brake||0);
    for(const a of ['jump','grab1','grab2','grab3','boost','reset','cam','pause','ok','q','e','horn']){const v=!!(k[a]||g[a]>.4||t[a]);this.pressed[a]=v&&!this.prev[a];this.released[a]=!v&&this.prev[a];this.prev[a]=this.down[a]=v}}
}
