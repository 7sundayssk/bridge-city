// Open vehicles: motorcycles, dirt bike, quad and snowmobile. Same Batch, channels and -Z forward as models.js.
const black=0x151a21,rubber=0x202126,steel=0x8d9aa5,chrome=0xd9e2e5,seatC=0x1d1f25,tau=Math.PI*2;
// length,width,height, wheelbase, contact track, wheel radius, tyre width, saddle [y,z], grips [half width, above saddle, ahead of saddle], pegs [half width,y,z], lean
const S={
  dirtbike:[2.14,.84,1.24,1.47,.28,.345,.115,[.90,.14],[.37,.25,-.56],[.20,.40,.12],.16],
  sportbike:[2.06,.76,1.16,1.42,.28,.312,.175,[.79,.20],[.31,.11,-.66],[.21,.38,.33],.60],
  superbike:[2.14,.78,1.16,1.52,.28,.312,.20,[.79,.20],[.31,.11,-.66],[.21,.38,.33],.66], // SUPERBIKE
  cruiser:[2.42,.94,1.22,1.70,.28,.335,.185,[.67,.26],[.40,.40,-.52],[.27,.31,-.40],-.04],
  quad:[1.98,1.20,1.20,1.27,.90,.292,.25,[.80,.17],[.37,.25,-.52],[.34,.34,-.02],.14],
  sled:[2.96,1.18,1.26,1.86,.94,.16,.12,[.70,.34],[.35,.32,-.56],[.27,.27,-.16],.16]
};
export const isOpen=t=>Object.hasOwn(S,t);
export function buildOpen(kind,low,Batch,wheel){
  const type=kind==='superbike'?'sportbike':kind; // SUPERBIKE: same body, longer and wider tyred
  const [length,width,height,wheelbase,track,r,tyre,sd,grip,peg,lean]=S[kind],B=wheelbase/2,two=type==='dirtbike'||type==='sportbike'||type==='cruiser';
  const spec={length,width,height,wheelbase,track,wheelRadius:r,seat:{x:0,y:sd[0],z:sd[1]},doorL:{x:-width/2-.4,z:sd[1]},ride:{grip,peg,lean}};
  const paint=new Batch(),detail=new Batch(),glass=low?detail:new Batch(),lamps=low?detail:new Batch(),white=0xffffff,N=low?6:14;
  // Rounded body along Z: rows of [z, centre y, half width, half height, centre x]
  const hull=(b,rows,col,k=0,pow=.75)=>{
    const ring=([z,y,w,h,x=0])=>Array.from({length:N+1},(_,i)=>{const a=i/N*tau,c=Math.cos(a),s=Math.sin(a);return[x+Math.sign(c)*Math.abs(c)**pow*w,y+Math.sign(s)*Math.abs(s)**pow*h,z]});
    const f=rows[0],l=rows[rows.length-1];
    b.strip([ring([f[0],f[1],.001,.001,f[4]]),...rows.map(ring),ring([l[0],l[1],.001,.001,l[4]])],col,k)};
  const pipe=(b,p,rad,col,n=low?4:8,k=0)=>{for(let j=1;j<p.length;j++){const a=p[j-1],c=p[j],d=c.map((v,i)=>v-a[i]),L=Math.hypot(...d)||1,u=d.map(v=>v/L);const s=Math.abs(u[1])<.9?[0,1,0]:[1,0,0];
    let e=[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]];const m=Math.hypot(...e);e=e.map(v=>v/m);const f=[u[1]*e[2]-u[2]*e[1],u[2]*e[0]-u[0]*e[2],u[0]*e[1]-u[1]*e[0]];
    const ring=q=>Array.from({length:n+1},(_,i)=>{const t=i/n*tau,x=Math.cos(t)*rad,y=Math.sin(t)*rad;return q.map((v,h)=>v+e[h]*x+f[h]*y)});b.strip([ring(a),ring(c)],col,k)}};
  const fender=(b,z,rad,w,a0,a1,col,lift=0)=>{const n=low?4:10,rows=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n,y=r+lift+Math.cos(a)*rad,q=z+Math.sin(a)*rad;rows.push([[-w,y-.035,q],[-w*.72,y,q],[0,y+.012,q],[w*.72,y,q],[w,y-.035,q]])}b.strip(rows,col)};
  const gx=grip[0],gy=sd[0]+grip[1],gz=sd[1]+grip[2],wheels=[];
  const bars=()=>{pipe(detail,[[-gx,gy,gz+.03],[-gx*.45,gy-.01,gz-.06],[gx*.45,gy-.01,gz-.06],[gx,gy,gz+.03]],.014,type==='cruiser'?chrome:0x30353c);for(const s of[-1,1]){pipe(detail,[[s*(gx-.12),gy,gz],[s*(gx+.03),gy,gz+.035]],.021,black);
    if(!low){pipe(detail,[[s*(gx-.05),gy-.005,gz-.045],[s*(gx-.15),gy,gz-.05]],.007,steel);if(type!=='dirtbike'&&type!=='quad'){pipe(detail,[[s*gx*.7,gy,gz-.04],[s*gx*.8,gy+.16,gz-.06]],.008,black);hull(detail,[[gz-.09,gy+.19,.055,.034,s*gx*.84],[gz-.06,gy+.19,.06,.038,s*gx*.84]],black)}}}};
  const pegs=()=>{for(const s of[-1,1])pipe(detail,[[s*.08,peg[1]-.05,peg[2]],[s*(peg[0]+.06),peg[1]-.05,peg[2]]],.017,steel)};
  const spin=(z,rad=r,w=tyre)=>{if(low){for(const s of[-1,1])wheel(detail,0,rad,z,s,rad,w,true,false);return null}const b=new Batch();for(const s of[-1,1])wheel(b,0,0,0,s,rad,w,false,type!=='cruiser');if(type==='dirtbike')for(let i=0;i<22;i++){const t=i/22*tau,y=Math.cos(t)*rad,q=Math.sin(t)*rad;b.box((i%2?1:-1)*w*.22,y,q,w*.4,.03,.03,black)}return b.geometry()};
  bars();if(type!=='sled')pegs();
  if(two){
    const w=[spin(-B),spin(B)];wheels.push(...w);
    // fork, swing arm
    const top=[0,gy-.03,gz-.02];for(const s of[-1,1]){const x=s*(tyre/2+.045);pipe(detail,[[x,r,-B],[x,(r+top[1])*.52,(-B+top[2])*.52],],.026,type==='dirtbike'?0xd9b13b:chrome);pipe(detail,[[x,(r+top[1])*.5,(-B+top[2])*.5],[x,top[1],top[2]]],.032,0x30353c);pipe(detail,[[x*.9,r,B],[x*.8,r+.12,.12]],.028,steel)}
    if(type==='dirtbike'){
      fender(paint,-B,r+.17,.085,-1.15,.75,white,.03);hull(paint,[[.45,.97,.07,.03],[.72,1.0,.085,.022],[.98,1.04,.06,.012]],white);
      hull(paint,[[-.42,.93,.07,.08],[-.30,.94,.15,.13],[-.10,.90,.13,.12],[.05,.86,.08,.06]],white);for(const s of[-1,1])hull(paint,[[-.52,.80,.012,.10,s*.17],[-.30,.82,.018,.17,s*.17],[-.08,.80,.012,.08,s*.12]],white);
      hull(detail,[[-.10,.95,.07,.035],[.2,.935,.09,.04],[.62,.985,.075,.035]],seatC);hull(detail,[[-.25,.52,.10,.14],[0,.50,.13,.19],[.2,.46,.10,.12]],0x4a5058);
      pipe(detail,[[.09,.55,-.2],[.15,.42,-.3],[.16,.46,.05],[.15,.74,.42],[.15,.86,.80]],.028,steel);pipe(detail,[[.15,.80,.52],[.15,.88,.88]],.05,chrome);
      paint.quad([-.12,1.02,-.60],[.12,1.02,-.60],[.10,1.26,-.53],[-.10,1.26,-.53],white);lamps.box(0,1.08,-.615,.13,.07,.02,0xfff4da,1);lamps.box(0,1.02,.99,.09,.03,.02,0xd52827,2);
      pipe(detail,[[0,.93,.36],[0,.44,.2]],.034,0xc83a2a);pipe(detail,[[0,.88,gz+.06],[0,.36,-.26],[0,.32,.2],[0,.62,.24],[0,.88,gz+.06]],.026,0x2a2e35)
    }else if(type==='sportbike'){
      hull(paint,[[-1.0,.80,.05,.05],[-.90,.84,.15,.12],[-.68,.82,.23,.20],[-.42,.76,.24,.24],[-.12,.66,.20,.20],[.06,.60,.13,.10]],white);hull(paint,[[-.62,.44,.10,.08],[-.38,.40,.17,.15],[.02,.38,.17,.14],[.30,.38,.09,.07]],white);
      hull(paint,[[-.42,.92,.10,.08],[-.26,.96,.16,.12],[-.05,.92,.14,.10],[.08,.85,.08,.05]],white);hull(paint,[[.12,.80,.09,.05],[.45,.88,.13,.06],[.78,1.0,.08,.045],[1.0,1.05,.03,.015]],white);
      hull(detail,[[.02,.85,.10,.03],[.24,.83,.14,.035],[.42,.90,.10,.035]],seatC);fender(paint,-B,r+.035,.09,-.8,.9,white);
      glass.strip([[[-.12,.93,-.90],[0,.97,-.92],[.12,.93,-.90]],[[-.15,1.08,-.76],[0,1.13,-.78],[.15,1.08,-.76]],[[-.12,1.17,-.62],[0,1.21,-.62],[.12,1.17,-.62]]],low?0x203647:0x345366);
      for(const s of[-1,1]){lamps.quad([s*.03,.80,-1.005],[s*.13,.85,-.93],[s*.12,.80,-.935],[s*.03,.765,-1.005],0xfff4da,1);detail.quad([s*.245,.72,-.5],[s*.245,.84,-.36],[s*.242,.82,-.30],[s*.243,.66,-.42],black);pipe(detail,[[s*.12,.34,-.1],[s*.13,.36,.25],[s*.15,.52,.62]],.03,steel);pipe(detail,[[s*.15,.48,.52],[s*.16,.60,.84]],.05,0x3b4148)}
      lamps.box(0,1.02,1.0,.12,.03,.03,0xd52827,2)
    }else{
      hull(paint,[[-.52,.80,.05,.05],[-.36,.86,.15,.11],[-.10,.82,.16,.12],[.12,.72,.07,.06]],white);fender(paint,-B,r+.05,.12,-1.0,1.3,white);fender(paint,B,r+.055,.14,-1.35,1.5,white);
      hull(detail,[[.02,.70,.11,.04],[.26,.66,.19,.06],[.46,.72,.15,.07],[.80,.79,.11,.04]],0x3a241a);
      for(const a of[-.42,.34]){const d=[Math.sin(a),Math.cos(a)];pipe(detail,[[0,.40,-.06],[0,.40+d[1]*.32,-.06+d[0]*.36]],.095,steel,low?5:12);if(!low)for(let i=0;i<5;i++)pipe(detail,[[0,.50+d[1]*.04*i,-.06+d[0]*(.12+.045*i)],[0,.512+d[1]*.04*i,-.06+d[0]*(.13+.045*i)]],.115,chrome,12)}
      hull(detail,[[-.30,.34,.10,.10],[0,.33,.16,.14],[.30,.34,.10,.10]],0x5c646c);for(const y of[.30,.42])pipe(detail,[[.12,.52,-.18],[.19,y,-.12],[.20,y,.4],[.20,y+.02,1.12]],.036,chrome);
      for(const s of[-1,1]){hull(paint,[[.52,.56,.06,.12,s*.24],[.60,.56,.085,.16,s*.25],[1.0,.57,.085,.16,s*.25],[1.08,.57,.05,.12,s*.24]],white);lamps.box(s*.19,.93,-.78,.05,.05,.04,0xff991f,1)}
      hull(detail,[[-.90,.90,.08,.08],[-.80,.90,.115,.115],[-.68,.90,.06,.06]],chrome);hull(lamps,[[-.915,.90,.075,.075],[-.90,.90,.09,.09]],0xfff4da,1);lamps.box(0,.72,1.22,.13,.07,.05,0xd52827,2)
    }
  }else if(type==='quad'){
    for(const z of[-B,B])pipe(detail,[[-track/2,r,z],[track/2,r,z]],.03,steel);
    if(low){for(let i=0;i<4;i++)wheel(detail,(i%2?1:-1)*track/2,r,i<2?-B:B,i%2?1:-1,r,tyre,true,false)}else for(const s of[-1,1]){const b=new Batch();wheel(b,0,0,0,s,r,tyre,false,false);for(let i=0;i<16;i++){const t=i/16*tau;b.box((i%2?1:-1)*tyre*.2,Math.cos(t)*r,Math.sin(t)*r,tyre*.45,.035,.035,black)}wheels.push(b.geometry())}
    hull(detail,[[-.72,.40,.12,.08],[-.3,.42,.17,.16],[.3,.42,.17,.15],[.72,.42,.12,.08]],0x3a4048);hull(paint,[[-.92,.60,.12,.05],[-.80,.70,.24,.10],[-.50,.80,.20,.13],[-.20,.79,.14,.10],[-.02,.74,.09,.06]],white);
    for(const s of[-1,1])for(const z of[-B,B]){const f=z<0;fender(paint,z,r+.13,.20,f?-1.15:-1.05,1.05,white);const g=paint.p.length/3,n=(low?5:11)*5;for(let i=g-n;i<g;i++)paint.p[i*3]+=s*(track/2-.02)}
    hull(detail,[[-.08,.80,.10,.05],[.2,.79,.15,.06],[.62,.84,.13,.05]],seatC);
    for(const [z0,z1,y] of[[-.92,-.52,.90],[.60,.98,.92]]){for(const x of[-.36,-.12,.12,.36])pipe(detail,[[x,y,z0],[x,y,z1]],.012,black,4);for(const z of[z0,z1])pipe(detail,[[-.38,y,z],[.38,y,z]],.016,black,5);for(const s of[-1,1])pipe(detail,[[s*.3,y,(z0+z1)/2],[s*.2,.6,(z0+z1)/2]],.014,black,4)}
    pipe(detail,[[-.30,.42,-.95],[-.30,.66,-.99],[.30,.66,-.99],[.30,.42,-.95]],.022,steel);for(const s of[-1,1]){lamps.box(s*.20,.70,-.90,.13,.075,.05,0xfff4da,1);lamps.box(s*.26,.72,.98,.10,.05,.03,0xd52827,2);detail.box(s*.31,.28,0,.22,.03,.55,black)}
  }else{
    // track tunnel, belt, skis on struts, cowl and screen
    hull(detail,[[-.42,.20,.19,.10],[-.30,.19,.20,.17],[1.15,.19,.20,.17],[1.36,.25,.19,.11]],rubber,0,.5);if(!low)for(let i=0;i<26;i++)detail.box(0,.022,-.36+i*.062,.39,.03,.022,0x0d0e11);
    detail.box(0,.40,.55,.44,.06,1.75,0x9aa3ab);for(const s of[-1,1]){detail.box(s*.215,.33,.5,.02,.16,1.65,0x6d757d);detail.box(s*.31,.22,-.02,.20,.03,.95,0x343a42)}
    hull(paint,[[-1.36,.46,.10,.05],[-1.22,.50,.26,.13],[-.90,.58,.38,.22],[-.50,.68,.36,.24],[-.18,.68,.22,.18],[.02,.62,.14,.10]],white);hull(paint,[[1.02,.48,.21,.04],[1.36,.50,.20,.035]],white);
    hull(detail,[[.02,.63,.12,.09],[.35,.60,.17,.13],[.80,.62,.16,.13],[1.12,.64,.12,.10]],seatC);
    for(const s of[-1,1]){pipe(detail,[[s*.20,.42,-.85],[s*track/2,.17,-B]],.022,steel);pipe(detail,[[s*.24,.62,-.72],[s*track/2,.17,-B]],.030,0xe0a52f);lamps.quad([s*.05,.60,-1.20],[s*.25,.64,-1.02],[s*.26,.56,-1.06],[s*.06,.54,-1.23],0xfff4da,1);if(!low)detail.quad([s*.385,.62,-.86],[s*.372,.74,-.55],[s*.372,.62,-.50],[s*.385,.52,-.80],black)}
    glass.strip([[[-.25,.84,-.78],[0,.90,-.86],[.25,.84,-.78]],[[-.23,1.08,-.60],[0,1.16,-.67],[.23,1.08,-.60]],[[-.17,1.19,-.50],[0,1.25,-.55],[.17,1.19,-.50]]],low?0x203647:0x345366);
    lamps.box(0,.56,1.385,.30,.05,.03,0xd52827,2);detail.box(0,.18,1.44,.42,.26,.02,black);
    const ski=(b,x,y,z)=>{const rows=[];for(const [dz,dy] of[[-.62,.17],[-.50,.055],[-.34,0],[.42,0],[.50,.03]])rows.push([[x-.075,y+dy+.028,z+dz],[x-.055,y+dy,z+dz],[x+.055,y+dy,z+dz],[x+.075,y+dy+.028,z+dz]]);b.strip(rows,0x24282f);pipe(b,[[x,y+.17,z-.60],[x,y+.12,z-.2],[x,y+.03,z-.02]],.012,0xd23a2c,5);b.box(x,y+.08,z,.05,.15,.16,steel)};
    if(low)for(const s of[-1,1])ski(detail,s*track/2,.012,-B);else{const b=new Batch();ski(b,0,.012-r,0);wheels.push(b.geometry())}
  }
  // The person riding it when traffic is at the bars.
  const man=new Batch(),jacket=type==='cruiser'?0x23262c:0x2f4d74,X=[.10,.19],hy=sd[0]+.08,sh=[0,hy+.46*Math.cos(lean),sd[1]-.46*Math.sin(lean)];
  hull(man,[[sd[1]-.12,hy,.14,.10],[sd[1]+.12,hy,.15,.11]],0x2b2f38);{const n=N,rows=[[0,.15,.11],[.5,.17,.12],[1,.21,.12],[1.1,.10,.08]].map(([t,w,d])=>Array.from({length:n+1},(_,i)=>{const a=i/n*tau;return[Math.cos(a)*w,hy+(sh[1]-hy)*t,sd[1]+(sh[2]-sd[1])*t+Math.sin(a)*d]}));man.strip(rows,jacket)}
  for(const s of[-1,1]){const kn=[s*(peg[0]+.05),Math.max(peg[1]+.36,sd[0]-.10),Math.min(sd[1]-.30,(sd[1]+peg[2])/2-.2)];pipe(man,[[s*X[0],hy,sd[1]],kn,[s*peg[0],peg[1]+.06,peg[2]]],.068,0x2b2f38,low?4:8);man.box(s*peg[0],peg[1]+.01,peg[2]-.05,.10,.09,.27,black);
    const h=[s*gx,gy+.02,gz+.03],el=[s*(X[1]+.13),(sh[1]+h[1])/2-.10,(sh[2]+h[2])/2+.04];pipe(man,[[s*X[1],sh[1]-.03,sh[2]],el,h],.05,jacket,low?4:8);man.box(...h,.09,.08,.10,black)}
  const hd=[sh[1]+.19,sh[2]-.05];hull(man,[[hd[1]-.14,hd[0]-.01,.07,.08],[hd[1]-.09,hd[0],.115,.125],[hd[1]+.02,hd[0]+.01,.13,.145],[hd[1]+.12,hd[0]+.01,.09,.10]],0xe6e2d6,0,1);man.box(0,hd[0]+.01,hd[1]-.125,.17,.075,.05,0x10151c);
  return {spec,open:true,two,sled:type==='sled',paint:paint.geometry(),detail:detail.geometry(),wheels,glass:low||!glass.i.length?null:glass.geometry(),lamps:low?null:lamps.geometry(),rider:man.geometry()};
}
