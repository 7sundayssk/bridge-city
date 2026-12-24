float str(float x){return smoothstep(.15,.75,sin(x)*.5+.5);}
vec4 catPaint(vec3 p,vec2 part,vec4 a,vec4 b,float nv){
  float pt=floor(part.x+.5);float k=floor(a.x+.5);float sd=a.y;float gloss=0.;vec3 c=vec3(.5);
  vec3 q=p+sd*7.;float n=kn(q*26.);float f=kn(q*vec3(210.,210.,74.));float g=kn(q*vec3(520.,520.,150.));
  float head=step(p.z,-.17)*step(.31,p.y);
  if(pt==5.){c=vec3(.93);}
  else if(pt==6.){c=vec3(.26,.045,.05);gloss=.5;}
  else if(pt==2.){c=k==1.?vec3(.13,.085,.09):vec3(.62,.30,.27);c*=.75+.5*n;gloss=p.z<-.30?.55:0.;}
  else{
    float leg=(pt==4.||(p.y<.17&&pt<.5))?1.:0.;float belly=smoothstep(.20,.165,p.y+(n-.5)*.045)*(1.-leg);float bz=p.z*92.+abs(p.x)*22.+(n-.5)*3.4;
    float st=leg>.5?str(p.y*175.+n*2.):pt==7.?str(p.z*98.+n):head>.5?max(step(.405,p.y)*str(p.x*190.+1.57)*step(-.29,p.z),str(p.y*150.+abs(p.x)*95.+n*2.)*smoothstep(.045,.07,abs(p.x))):str(bz)*smoothstep(.185,.225,p.y);
    if(pt==7.&&p.z>.51)st=1.;
    float spine=smoothstep(.030,.012,abs(p.x))*smoothstep(.29,.31,p.y)*(1.-head);st=max(st,spine*.8)*(.72+.5*f);
    float muz=pt==3.?1.:head*smoothstep(.052,.03,length((p.xy-vec2(0.,.352))*vec2(1.,1.15)))*step(p.z,-.25);
    float bib=smoothstep(.050,.036,abs(p.x))*smoothstep(-.12,-.15,p.z)*smoothstep(.315,.285,p.y)*(1.-head);float sock=(pt==4.||(leg>.5&&p.y<.062))?1.:0.;
    if(k==0.){c=mix(vec3(.40,.30,.20),vec3(.075,.052,.038),st);c=mix(c,c*vec3(1.35,1.05,.80),smoothstep(.45,.7,n)*.6);c=mix(c,vec3(.70,.62,.50),max(muz,max(bib,belly*.8))*.85);}
    else if(k==1.){c=mix(vec3(.018,.017,.020),vec3(.040,.032,.028),n*f);}
    else if(k==2.){c=vec3(.80,.775,.72);c=mix(c,vec3(.26,.26,.275),head*smoothstep(.44,.46,p.y+(f-.5)*.02)*step(0.,p.x*(sd>.5?1.:-1.)));if(pt==7.)c=mix(c,vec3(.26,.26,.275),step(.35,p.z+(f-.5)*.03)*step(.6,sd));}
    else if(k==3.){float u=kn(vec3(p.x*11.,p.y*7.,p.z*12.)+sd*31.)+(f-.5)*.07;float v=kn(vec3(p.x*10.,p.y*8.,p.z*10.)+sd*53.+9.)+(f-.5)*.07;c=vec3(.80,.765,.69);if(pt==7.){u=.3+p.z*.9;v=.45;}float w=smoothstep(.13,.19,p.y);c=mix(c,vec3(.60,.235,.055),smoothstep(.49,.54,u)*w);c=mix(c,vec3(.032,.027,.027),smoothstep(.55,.60,v)*w);
      if(head>.5&&pt<.5){c=mix(vec3(.80,.765,.69),p.x>0.?vec3(.60,.235,.055):vec3(.036,.030,.030),smoothstep(.380,.405,p.y+abs(p.x)*.22+(f-.5)*.02));}c=mix(c,vec3(.82,.79,.73),max(muz,max(bib,sock)));}
    else if(k==4.){c=mix(vec3(.150,.162,.190),vec3(.105,.115,.138),st*.45);c=mix(c,vec3(.36,.37,.39),muz*.4);}
    else if(k==5.){c=mix(vec3(.68,.31,.085),vec3(.42,.135,.025),st*.85);c=mix(c,vec3(.86,.72,.55),max(muz,max(bib,belly*.9))*.9);if(sd>.985)c=mix(c,vec3(.88,.85,.79),sock);}
    else if(k==6.){c=vec3(.022,.020,.023);c=mix(c,vec3(.82,.795,.74),max(muz,max(bib,max(sock,belly))));if(head>.5&&pt<.5)c=mix(c,vec3(.82,.795,.74),smoothstep(.016,.008,abs(p.x))*step(p.z,-.27)*step(p.y,.425));if(pt==7.&&p.z>.52)c=vec3(.82,.795,.76);}
    else{c=vec3(.64,.53,.40);float d=max(max(sock,pt==7.?1.:0.),max(leg*smoothstep(.15,.05,p.y),head*smoothstep(.075,.035,length((p.xy-vec2(0.,.372))*vec2(1.,.9)))*step(p.z,-.24)));d=max(d,head*smoothstep(.435,.455,p.y));c=mix(c,vec3(.070,.045,.034),d);}
    c*=(.70+.36*f+.24*g);if(pt==0.&&head<.5)c*=mix(.66,1.,smoothstep(leg>.5?.02:.15,leg>.5?.06:.215,leg>.5?abs(p.x):p.y));
    if(pt==1.){float s=part.y;vec2 e=(p.xy-vec2(s*.0335,.3945))/vec2(.0225,.0245);float lid=a.z;float up=e.y+abs(e.x)*.10;
      if(up>mix(-1.1,1.22,lid)||e.y<mix(-.55,-1.05,lid)){c*=.62;}
      else{gloss=1.;vec3 ir=a.w<.33?vec3(.62,.40,.04):a.w<.66?vec3(.24,.42,.10):vec3(.12,.36,.56);float r=length(e);float fib=.62+.76*kn(vec3(e/max(r,.05)*8.,r*2.5));
        float pu=smoothstep(.12,-.02,length(e*vec2(1./max(.20,b.x),1.05))-.70);vec3 iris=ir*fib*(.45+1.15*smoothstep(.95,.25,r));c=mix(iris,vec3(.004),pu);c=mix(c,vec3(.012),smoothstep(.80,.97,r));c*=mix(1.,.45,smoothstep(.35,1.05,e.y));
        c+=vec3(1.1)*smoothstep(.15,.08,length(e-vec2(-.26,.38)));}}
  }
  c*=1.+(1.-gloss)*.55*pow(1.-nv,3.);
  return vec4(c,gloss);}
float catFur(vec3 p,vec2 part,vec4 a){float pt=floor(part.x+.5);float fl=.75+1.1*step(.72,fract(a.y*13.7));float l=0.;
  if(pt==0.){float head=step(p.z,-.17)*step(.31,p.y);float eye=smoothstep(.024,.045,length(p-vec3(sign(p.x)*.0335,.3945,-.2855)));l=mix(mix(.006,.0125,smoothstep(.12,.20,p.y)),.0085*eye,head);l+=.008*smoothstep(-.10,-.15,p.z)*(1.-head)*smoothstep(.31,.27,p.y);}
  else if(pt==3.){l=.0032;}else if(pt==4.){l=.0040;}else if(pt==7.){l=.0170;}
  return l*mix(1.,fl,step(.5,pt==0.||pt==7.?1.:0.));}
