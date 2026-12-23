// Skeleton: flat list of bones, all with identity bind rotation, positions in athlete space (+Z forward, +X left, metres).
const a=50*Math.PI/180;export const DX=Math.sin(a),DY=-Math.cos(a);
export const SH=[.185,1.445,-.012],UA=.29,FA=.26,HIP=[.095,.93,0],TH=.43,SN=.42;
export const EL=[SH[0]+DX*UA,SH[1]+DY*UA,SH[2]],WR=[SH[0]+DX*(UA+FA),SH[1]+DY*(UA+FA),SH[2]],KN=[.1257,.5,0],AN=[.156,.08,0];
export const SLOT={top:0,top2:1,bot:2,bot2:3,hel:4,hel2:5,acc:6,skin:7,blk:8,rub:9,steel:10,lens:11,gear:12,gear2:13,wht:14,hair:15,wood:16,grip:17,foam:18,eye:19,glove:20,shoe:21,sole:22,clear:23};
const L=[['hips',[0,.97,0]],['sp1',[0,1.06,-.01]],['sp2',[0,1.19,-.01]],['sp3',[0,1.32,-.01]],['neck',[0,1.5,-.015]],['head',[0,1.58,-.005]],['hem',[0,1.02,0]]];
const mir=(n,p)=>{L.push([n+'L',p],[n+'R',[-p[0],p[1],p[2]]])};
mir('clav',[.03,1.44,0]);mir('shH',SH);mir('ua',SH);mir('elH',EL);mir('fa',EL);mir('hand',WR);mir('fin',[WR[0]+DX*.092,WR[1]+DY*.092,WR[2]]);mir('hipH',HIP);mir('th',HIP);mir('knH',KN);mir('sh',KN);mir('foot',AN);mir('toe',[.159,.03,.125]);
for(let i=0;i<8;i++)L.push(['g'+i,[0,0,0]]);
export const BONES=L,B={};L.forEach((b,i)=>B[b[0]]=i);
export const HAT=(s,s0,w,A,H,C,W,k=1)=>{const t=(s-s0)/w;if(t<=-1)W.push([A,k]);else if(t>=1)W.push([C,k]);else{const q=1-Math.abs(t),h=q*q*(3-2*q);W.push([H,k*h]);W.push([t<0?A:C,k*(1-h)])}};
