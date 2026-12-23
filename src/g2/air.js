// Clear-air scattering (Rayleigh + ozone + haze + a second-bounce estimate) worked out once at boot for a ladder of sun heights.
// Pure numbers, no three.js: sky.js puts them in one 3D texture (azimuth from the sun, height^2, sun height) so the sky follows the clock without steps.
const RG=6360,RT=6460,RAY=[5.802e-3,13.558e-3,33.1e-3],OZ=[.65e-3,1.881e-3,.085e-3],RAD=Math.PI/180,cl=v=>v<0?0:v>1?1:v,ss=(a,b,v)=>{v=cl((v-a)/(b-a));return v*v*(3-2*v)};
export const SUN_EL=[-15,-11,-8.5,-6.5,-5,-3.5,-2.2,-1,0,1,2,3,4.5,6,8,10.5,14,18.5,24,32,42,52,62];
// place on the ladder, 0..n-1, for a sun height in degrees
export const rung=e=>{const L=SUN_EL,n=L.length-1;if(e<=L[0])return 0;if(e>=L[n])return n;let i=0;while(L[i+1]<e)i++;return i+(e-L[i])/(L[i+1]-L[i])};
const hgJ=(m,g)=>(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g*m,1.5));
export class Air{
  // A: blue scattering, B: haze scattering. rows j go up with height squared, columns i away from the sun (0 = toward it)
  constructor({nu=40,nv=64,steps=30,turb=1,snow=0}={}){const NU=this.NU=nu,NV=this.NV=nv,NE=this.NE=SUN_EL.length,NM=96,NH=32,T=new Float32Array(NM*NH*3),mS=3.996e-3*turb,mE=4.44e-3*turb;
    for(let j=0;j<NH;j++)for(let i=0;i<NM;i++){const r=RG+.01+99.9*(j/(NH-1))**2,mu=-.25+1.25*i/(NM-1),o=(j*NM+i)*3,disc=r*r*(mu*mu-1)+RG*RG;if(mu<0&&disc>0)continue;const L=-r*mu+Math.sqrt(r*r*(mu*mu-1)+RT*RT);let a=0,b=0,c=0;for(let k=0;k<24;k++){const t=(k+.5)/24*L,h=Math.sqrt(r*r+t*t+2*r*mu*t)-RG,d=L/24;a+=Math.exp(-h/8)*d;b+=Math.exp(-h/1.2)*d;c+=Math.max(0,1-Math.abs(h-25)/15)*d}for(let q=0;q<3;q++)T[o+q]=Math.exp(-(RAY[q]*a+mE*b+OZ[q]*c))}
    const out=new Float32Array(3),tr=(h,mu)=>{const x=cl((mu+.25)/1.25)*(NM-1),y=Math.sqrt(cl(h/100))*(NH-1),i=Math.min(NM-2,x|0),j=Math.min(NH-2,y|0),f=x-i,g=y-j,o=(j*NM+i)*3,p=o+NM*3,a=(1-f)*(1-g),b=f*(1-g),c=(1-f)*g,d=f*g;for(let q=0;q<3;q++)out[q]=T[o+q]*a+T[o+3+q]*b+T[p+q]*c+T[p+3+q]*d;return out};
    this.sun=(h,el)=>[...tr(h,Math.sin(el*RAD))];
    const A=this.A=new Float32Array(NU*NV*NE*3),B=this.B=new Float32Array(NU*NV*NE*3),st=new Float32Array(steps),sd=new Float32Array(steps);
    for(let j=0;j<NV;j++){const e=(j/(NV-1))**2*Math.PI/2,ce=Math.cos(e),dy=Math.sin(e),r0=RG+.3,L=-r0*dy+Math.sqrt(r0*r0*(dy*dy-1)+RT*RT);
      // along one ray the air is the same for every sun, so do that once
      const D=[];let pt=0;const od=[0,0,0];for(let k=0;k<steps;k++){const t=((k+.5)/steps)**2*L,t1=((k+1)/steps)**2*L,ds=t1-pt;pt=t1;const Y=r0+dy*t,r=Math.sqrt(Y*Y+(ce*t)**2),h=r-RG,dr=Math.exp(-h/8),dm=Math.exp(-h/1.2),dz=Math.max(0,1-Math.abs(h-25)/15),tv=[0,0,0];for(let q=0;q<3;q++){const x=RAY[q]*dr+mE*dm+OZ[q]*dz;tv[q]=Math.exp(-(od[q]+x*ds*.5))*ds;od[q]+=x*ds}D.push([t,Y/r,ce*t/r,h,dr,mS*dm,tv])}
      for(let n=0;n<NE;n++){const el=SUN_EL[n]*RAD,sx=Math.cos(el),sy=Math.sin(el),two=.315*(1+.35*snow)*(.03+.97*ss(-10,7,SUN_EL[n])**1.6);
        for(let i=0;i<NU;i++){const ca=Math.cos(i/(NU-1)*Math.PI),o=((n*NV+j)*NU+i)*3;for(let k=0;k<steps;k++){const d=D[k],ms=d[1]*sy+d[2]*ca*sx,h=d[3];let s=tr(h,ms);const s0=s[0],s1=s[1],s2=s[2];s=tr(h,ms*.6+.32);const m=d[5];
            for(let q=0;q<3;q++){const w=d[6][q],r=RAY[q]*d[4],S=q?q>1?s2:s1:s0;A[o+q]+=w*(r*S+(r+m)*two*s[q]);B[o+q]+=w*m*S}}}}}}
  // colour from the tables at view height e (rad), angle from the sun az (rad), ladder place n; sunEl in degrees
  at(e,az,n,sunEl,out){const{NU,NV,NE,A,B}=this,y=Math.sqrt(cl(e/(Math.PI/2)))*(NV-1),x=az/Math.PI*(NU-1),i=Math.min(NU-2,x|0),j=Math.min(NV-2,y|0),k=Math.min(NE-2,n|0),f=x-i,g=y-j,h=n-k,o=((k*NV+j)*NU+i)*3,dj=NU*3,dk=NU*NV*3,m=Math.cos(e)*Math.cos(az)*Math.cos(sunEl*RAD)+Math.sin(e)*Math.sin(sunEl*RAD),pr=.0596831*(1+m*m),pm=Math.min(hgJ(m,.76),.8)*.55;
    const a=(1-f)*(1-g),b=f*(1-g),c=(1-f)*g,d=f*g,p=o+dk,l=1-h;
    for(let q=0;q<3;q++)out[q]=((A[o+q]*a+A[o+3+q]*b+A[o+dj+q]*c+A[o+dj+3+q]*d)*l+(A[p+q]*a+A[p+3+q]*b+A[p+dj+q]*c+A[p+dj+3+q]*d)*h)*pr+((B[o+q]*a+B[o+3+q]*b+B[o+dj+q]*c+B[o+dj+3+q]*d)*l+(B[p+q]*a+B[p+3+q]*b+B[p+dj+q]*c+B[p+dj+3+q]*d)*h)*pm;return out}
  // mean sky colour over the dome at one ladder place
  mean(n,sunEl){const c=[0,0,0],o=[0,0,0];let W=0;for(let j=0;j<12;j++)for(let i=0;i<12;i++){const e=(j+.5)/12*Math.PI/2,w=Math.cos(e)*Math.sin(e);this.at(e,(i+.5)/12*Math.PI,n,sunEl,o);W+=w;for(let q=0;q<3;q++)c[q]+=o[q]*w}return c.map(v=>v/W)}
}
// one block of tiling gradient noise, side N texels, C cycles: the clouds and northern lights read it instead of working noise out per pixel
export function noiseBlock(N=64,C=6,seed=7){const G=[1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1],g=new Uint8Array(C*C*C);let s=seed;for(let i=0;i<g.length;i++){s=Math.imul(s,1103515245)+12345>>>0;g[i]=(s>>>16)%12*3}
  const o=new Float32Array(N*N*N),I=[],F=[],W=[];for(let i=0;i<N;i++){const v=i/N*C,k=Math.floor(v),f=v-k;I.push(k);F.push(f);W.push(f*f*f*(f*(f*6-15)+10))}
  const h=(x,y,z,a,b,c)=>{const k=g[((z%C)*C+y%C)*C+x%C];return G[k]*a+G[k+1]*b+G[k+2]*c};
  for(let z=0,q=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){const X=I[x],Y=I[y],Z=I[z],a=F[x],b=F[y],c=F[z],u=W[x],v=W[y],w=W[z],L=(p,q,t)=>p+(q-p)*t;o[q++]=.982*L(L(L(h(X,Y,Z,a,b,c),h(X+1,Y,Z,a-1,b,c),u),L(h(X,Y+1,Z,a,b-1,c),h(X+1,Y+1,Z,a-1,b-1,c),u),v),L(L(h(X,Y,Z+1,a,b,c-1),h(X+1,Y,Z+1,a-1,b,c-1),u),L(h(X,Y+1,Z+1,a,b-1,c-1),h(X+1,Y+1,Z+1,a-1,b-1,c-1),u),v),w)}
  return o}
