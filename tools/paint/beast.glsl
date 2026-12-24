vec4 beastPaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float gloss=0.;float f=kn(p*vec3(120.,26.,60.));float g=kn(p*vec3(46.,12.,24.)+3.);float n=kn(p*7.);float k=a.y;vec3 c=vec3(.5);
  if(pt==4.){gloss=1.;c=vec3(.010,.007,.005);}
  else if(pt==20.){c=mix(vec3(.84),vec3(.66,.05,.09),step(.55,fract((p.x+p.y)*11.)))*(.85+.2*n);}
  else if(pt==21.){c=mix(vec3(.86,.82,.72),vec3(.06,.21,.47),step(.5,fract(p.y*9.)))*(.8+.3*n);}
  else if(pt==22.){vec2 q=fract(p.xy*9.)-.5;c=mix(vec3(.86,.64,.12),vec3(.90),step(length(q),.26));}
  else if(pt==23.){c=mix(vec3(.17,.10,.045),vec3(.50,.34,.16),step(.45,fract(p.y*38.+n*4.+atan(p.x,p.z+1.14)*2.)))*(.5+.7*f);}
  else if(pt==24.){c=vec3(.88,.62,.08)*(.72+.42*f);}
  else if(pt==25.){c=vec3(.86,.32,.045);}
  else if(pt==26.){gloss=.3;c=p.y<1.672?vec3(.012,.018,.05):vec3(.86,.86,.83);}
  else if(pt==27.){gloss=.85;c=vec3(.010);}
  else if(k<.5){
    if(pt==6.){c=mix(vec3(.27,.175,.09),vec3(.62,.48,.29),smoothstep(2.1,2.75,p.y+n*.2))*(.6+.55*kn(p*vec3(60.,60.,18.)));gloss=.15;}
    else{c=mix(vec3(.060,.034,.019),vec3(.150,.085,.043),smoothstep(1.35,1.95,p.y+n*.25));
      if(pt==1.)c=mix(vec3(.36,.295,.215),c*.95,smoothstep(.62,1.05,p.y+n*.12));if(pt==1.&&p.y<.10){gloss=.35;c=vec3(.020,.016,.013);}
      if(pt==2.)c=mix(c,vec3(.215,.150,.100),smoothstep(-1.50,-1.74,p.z));if(pt==3.)c*=1.25;if(pt==5.){c=vec3(.012);gloss=.4;}if(gloss<.3)c*=(.46+.62*f+.42*g);}}
  else{float b=smoothstep(.50,.53,kn(p*vec3(2.6,2.4,2.2)+a.x*19.)+(f-.5)*.03);vec3 dk=a.x>.6?vec3(.205,.070,.028):vec3(.018,.016,.015);c=mix(vec3(.80,.76,.67),dk,b);
    if(pt==2.){c=mix(dk,vec3(.82,.78,.69),smoothstep(.062,.045,abs(p.x)+(f-.5)*.012));if(p.z<-1.44){c=vec3(.58,.33,.29)*(.8+.3*n);gloss=.4;}}if(pt==5.)c=p.y>1.?vec3(.17,.06,.06):vec3(.66,.38,.34);if(pt==6.)c=vec3(.66,.60,.47)*(.8+.3*n);
    float mud=smoothstep(.62,.18,p.y+(n-.5)*.4)*(pt==1.?1.:0.);c=mix(c,vec3(.16,.115,.07),mud*.6);if(pt==1.&&p.y<.10){gloss=.25;c=vec3(.035,.028,.022);}c*=.66+.36*f+.24*g;}
  c*=1.+(1.-gloss)*.5*pow(1.-nv,3.);
  return vec4(c,gloss);}
