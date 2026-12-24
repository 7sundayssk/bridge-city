vec4 birdPaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float k=floor(a.x+.5);float sd=a.y;float gloss=0.;float n=kn(p*90.+sd*9.);float ax=abs(p.x);vec3 c=vec3(.5);
  float fe=scallop(vec2(atan(p.x,p.y-.10)*5.5,p.z*84.));float barb=.86+.28*kn(p*vec3(300.,300.,90.));
  if(pt==9.){float h=fract(sd*7.3);vec3 w=h<.34?vec3(.60,.05,.045):h<.67?vec3(.04,.20,.48):vec3(.07,.34,.14);c=p.y<.2015?mix(vec3(.90,.86,.78),w,.12):mix(w,vec3(.92),step(.62,fract(p.y*62.)));c*=.7+.5*abs(sin(atan(p.x,p.z+.086)*22.));}
  else if(pt==10.){c=vec3(.92,.90,.84)*(.7+.5*n);}
  else if(pt==3.){gloss=1.;vec3 v=vec3(sign(p.x)*.0275,.176,-.103);c=k==3.?mix(vec3(.72,.16,.03),vec3(.006),step(length((p-v).yz+vec2(-.0002,.0006)),.0045))+vec3(1.)*step(length((p-v).yz-vec2(.0028,-.002)),.0015):vec3(.008)+vec3(1.1)*step(length((p-v).yz-vec2(.003,-.002)),.0017);}
  else if(pt==2.){gloss=.35;c=k==3.?mix(vec3(.085,.085,.09),vec3(.72),step(-.121,p.z)*step(.166,p.y)):k==0.?vec3(.22,.17,.12):vec3(.030);}
  else if(pt==7.){c=(k==3.?vec3(.52,.11,.10):k==0.?vec3(.46,.30,.24):vec3(.05))*(.7+.6*step(.4,fract(p.y*260.)));}
  else{float back=smoothstep(.118,.135,p.y+(n-.5)*.012);float head=pt==1.?1.:0.;float wing=(pt==4.||pt==5.||pt==6.)?1.:0.;float bars=smoothstep(.10,.30,abs(fract(p.z*70.)-.5));
    if(k==0.){vec3 br=vec3(.265,.150,.080);float st=smoothstep(.35,.7,sin(p.x*330.+n*3.)*.5+.5);c=mix(vec3(.52,.46,.385),mix(br,vec3(.050,.035,.026),st*.75),back);
      if(head>.5){c=mix(vec3(.48,.44,.385),vec3(.225,.225,.235),step(.185,p.y));c=mix(c,vec3(.29,.115,.050),smoothstep(.013,.018,ax)*step(.172,p.y)*step(-.105,p.z));c=mix(c,vec3(.018),step(p.y,.163)*step(p.z,-.10)*step(ax,.017));}
      if(wing>.5){c=mix(br*1.15,vec3(.040,.028,.022),smoothstep(.45,.7,fract(p.z*46.+n*.4)));if(pt==4.)c=mix(c,vec3(.72,.66,.57),step(.0,p.z)*step(p.z,.010)*step(.11,p.y));}
      if(pt==8.)c=vec3(.13,.085,.060);if(pt==0.&&p.z<-.07&&p.y<.15&&ax<.02)c=vec3(.03);}
    else if(k==1.){c=mix(vec3(.62,.48,.33),vec3(.235,.250,.265),back);if(head>.5){c=vec3(.84);c=mix(c,vec3(.010),max(step(.1785,p.y-ax*.12),step(p.y,.158)*step(ax,.024)));}if(wing>.5)c=mix(vec3(.10,.105,.12),vec3(.66),step(.72,fract(p.z*38.)));if(pt==8.)c=vec3(.085,.09,.105);}
    else if(k==2.){c=mix(vec3(.86),vec3(.010,.011,.015),max(back*step(.0,.05-ax),max(step(p.z,-.052),step(.055,p.z))));if(head>.5)c=vec3(.009,.009,.013);
      vec3 blue=mix(vec3(.006,.030,.105),vec3(.010,.085,.100),smoothstep(.25,.8,nv+n*.2));if(pt==4.){float w=smoothstep(1.08,.92,length(vec2((p.y-.133+(p.z+.01)*.12)/.0135,(p.z+.012)/.040))+(n-.5)*.25);c=mix(blue,vec3(.86),w);gloss=.45*(1.-w);}if(pt==6.){c=blue;gloss=.5;}if(pt==5.){float w=step(.14,ax)*step(p.z,.012);c=mix(blue,vec3(.86),w);gloss=.45*(1.-w);}if(pt==12.){c=mix(mix(vec3(.008,.075,.060),vec3(.010,.045,.110),smoothstep(.2,.85,nv+(n-.5)*.4)),vec3(.050,.016,.095),smoothstep(.20,.27,p.z))*(.7+.5*smoothstep(.0,.0016,abs(ax-.008)));gloss=.55;}if(pt==8.){c=mix(vec3(.010,.085,.060),vec3(.055,.018,.105),smoothstep(.2,.85,nv+(n-.5)*.4));gloss=.55;}}
    else{c=mix(vec3(.290,.315,.370),vec3(.220,.240,.285),back);if(sd>.72)c*=mix(vec3(1.),vec3(1.5,1.05,.80),.7);if(head>.5)c=vec3(.105,.120,.155);
      if(pt==0.&&p.z<-.035){float m=smoothstep(-.035,-.065,p.z);c=mix(c,mix(vec3(.030,.200,.105),vec3(.235,.045,.215),smoothstep(.30,.80,nv+(p.y-.13)*4.+(n-.5)*.3)),m);gloss=m*.6;}
      if(pt==4.)c=mix(vec3(.37,.40,.45),vec3(.030),max(step(.014,p.z)*step(p.z,.024),step(.036,p.z)*step(p.z,.046)));if(pt==6.)c=vec3(.055);if(pt==5.)c=mix(vec3(.36,.39,.44),vec3(.045),step(.022,p.z)*step(ax,.2)+step(.225,ax));if(pt==8.)c=mix(vec3(.205,.225,.270),vec3(.032),step(.145,p.z));}
    if(wing>.5||pt==8.){c*=mix(.88+.16*bars,1.,k==2.&&pt==4.?.8:0.);}else if(head<.5&&pt<12.){c*=1.-.17*fe;}if(pt==0.)c*=mix(.70,1.,smoothstep(.070,.115,p.y));
    c*=barb;}
  c*=1.+(1.-gloss)*.45*pow(1.-nv,3.);
  return vec4(c,gloss);}
