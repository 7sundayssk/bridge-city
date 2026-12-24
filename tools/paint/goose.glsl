vec4 goosePaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float gloss=0.;float n=kn(p*26.);float f=kn(p*vec3(150.,150.,46.));vec3 blk=mix(vec3(.010,.010,.013),vec3(.026,.022,.020),f);vec3 c=vec3(.5);
  if(pt==9.){c=(p.y<1.236?vec3(.90,.86,.78):mix(vec3(.55,.035,.035),vec3(.90),step(.6,fract(p.y*28.))))*(.68+.5*abs(sin(atan(p.x,p.z+.38)*26.)));}
  else if(pt==10.){c=vec3(.92,.90,.84)*(.65+.55*f);}
  else if(pt==11.){c=mix(vec3(.55,.035,.035),vec3(.90,.86,.78),step(.62,fract(p.y*17.)))*(.7+.5*step(.4,fract(p.y*140.)));}
  else if(pt==4.){gloss=1.;c=vec3(.010,.007,.005);}
  else if(pt==3.){gloss=.45;c=vec3(.022)*(.7+.6*n);}
  else if(pt==7.){c=p.y>.27?vec3(.42,.35,.27)*(.75+.5*f):vec3(.030,.029,.028)*(.6+.8*step(.45,fract(p.y*90.)));gloss=p.y>.27?0.:.25;}
  else if(pt==1.){c=mix(vec3(.62,.55,.45)*(.82+.36*f),blk,smoothstep(.640,.680,p.y+n*.03+(f-.5)*.02));}
  else if(pt==2.){float ch=smoothstep(.034,.046,abs(p.x)+(f-.5)*.01)*step(p.y,1.178+(f-.5)*.012)*step(-.415,p.z)*step(p.z,-.345);c=mix(blk,vec3(.84,.83,.80),max(ch,step(p.y,1.118)*step(p.z,-.37)*step(-.43,p.z)));}
  else if(pt==8.){c=mix(vec3(.86),blk,step(.40,p.z+(f-.5)*.04));}
  else{float fe=scallop(pt==6.?vec2(p.x*13.,p.z*19.):vec2(atan(p.x,p.y-.42)*6.,p.z*15.));float shaft=.88+.24*kn(p*vec3(40.,40.,220.));
    c=mix(vec3(.170,.122,.082),vec3(.105,.075,.052),n)*shaft;c=mix(c,vec3(.46,.375,.275),fe*.8);
    if(pt==0.){vec3 breast=mix(vec3(.60,.53,.43),vec3(.42,.345,.255),fe*.55+n*.2);c=mix(breast,c,smoothstep(.44,.56,p.y+n*.05));c=mix(c,vec3(.86,.85,.82),smoothstep(.24,.30,p.z)*step(p.y,.60));}
    if(pt==6.)c=mix(c,vec3(.050,.040,.034)*shaft,max(step(.13,p.z),step(.86,abs(p.x))));c*=.84+.32*f;}
  c*=1.+(1.-gloss)*.45*pow(1.-nv,3.);
  return vec4(c,gloss);}
