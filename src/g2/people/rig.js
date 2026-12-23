// Skeleton of every person. 22 animated bones (names and places used by src/people/anim.js) and helper bones that are worked out from them:
// half-way joints keep elbows, knees, hips and shoulders full; eyes and lids give life. Numbers are in game space: -Z ahead, left is -X.
export const A=38*Math.PI/180,S=4.5*Math.PI/180;                       // arms and legs are sculpted held out by these angles
export const SHX=.202,SHY=1.455,UA=.304,FA=.26,HIPX=.094,HIPY=.972,TH=.46,SN=.422,ANK=.09;
export const DX=Math.sin(A),DY=-Math.cos(A),LX=Math.sin(S),LY=-Math.cos(S);
export const JOINTS=[['root',null,[0,0,0]],['hips','root',[0,HIPY,0]],['spine','hips',[0,1.096,0]],['chest','spine',[0,1.30,0]],['neck','chest',[0,1.51,0]],['head','neck',[0,1.596,0]]];
for(const[k,s]of[['L',-1],['R',1]])JOINTS.push(['clavicle'+k,'chest',[s*.055,1.444,0]],['upperArm'+k,'clavicle'+k,[s*SHX,SHY,0]],['forearm'+k,'upperArm'+k,[s*SHX,SHY-UA,0]],['hand'+k,'forearm'+k,[s*SHX,SHY-UA-FA,0]],
 ['thigh'+k,'hips',[s*HIPX,HIPY,0]],['shin'+k,'thigh'+k,[s*HIPX,HIPY-TH,0]],['foot'+k,'shin'+k,[s*HIPX,ANK,0]],['fingers'+k,'hand'+k,[s*SHX,SHY-UA-FA-.094,0]]);
export const HELP=['shH','elH','hpH','knH'].flatMap(n=>[n+'L',n+'R']).concat(['hem','eyeL','eyeR','lidL','lidR']);
export const B={};JOINTS.forEach((j,i)=>B[j[0]]=i);HELP.forEach((n,i)=>B[n]=JOINTS.length+i);
export const NB=JOINTS.length+HELP.length;
// where a joint sits in the sculpt (still game space): [x,y,z, turn about z]
export function bindOf(n){const s=n.endsWith('L')?-1:1,b=n.replace(/[LR]$/,''),arm=t=>[s*(SHX+DX*t),SHY+DY*t,0,s*A],leg=t=>[s*(HIPX+LX*t),HIPY+LY*t,0,s*S];
 switch(b){case'shH':return[s*SHX,SHY,0,s*A*.5];case'upperArm':return arm(0);case'elH':return arm(UA);case'forearm':return arm(UA);case'hand':return arm(UA+FA);case'fingers':return arm(UA+FA+.094);
  case'hpH':return[s*HIPX,HIPY,0,s*S*.5];case'thigh':return leg(0);case'knH':return leg(TH);case'shin':return leg(TH);case'foot':{const p=leg(TH+SN);return[p[0],p[1],0,0]}
  case'hem':return[0,HIPY,0,0];case'eye':case'lid':return[0,0,0,0]}
 const j=JOINTS[B[n]][2];return[j[0],j[1],j[2],0]}
