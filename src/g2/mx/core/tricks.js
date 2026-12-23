// Turn accumulated rotation + grabs into names and points
const R=180/Math.PI;
export const GRABS={ski:['safety','japan','tail'],snowboard:['indy','melon','tail'],skate:['kickflip','indy','melon'],bmx:['tailwhip','barspin','superman'],moto:['superman','nac','noHander'],sled:['superman','noHander','nac'],wake:['indy','melon','tail']};
export const GNAME={safety:'Safety',japan:'Japan',tail:'Tail Grab',indy:'Indy',melon:'Melon',mute:'Mute',nose:'Nose Grab',kickflip:'Kickflip',tailwhip:'Tailwhip',barspin:'Barspin',superman:'Superman',nac:'Nac-Nac',noHander:'No-Hander'};
export function nameAir({spun,flipped,grab,grabT=0,fakie,kind}){const deg=Math.round(Math.abs(spun)*R/180)*180,fl=Math.round(Math.abs(flipped)*R/360),half=Math.abs(flipped)*R%360;let name='',pts=0;
  const F=flipped<0?'Backflip':'Frontflip',M=['','','Double ','Triple ','Quad ','Quint '];
  if(fl&&deg>=360){name=`${M[Math.min(5,fl)]}${kind==='ski'||kind==='snowboard'?'Cork':F} ${deg}`;pts=fl*620+deg*1.55}else if(fl){name=M[Math.min(5,fl)]+F+(deg===180?' 180':'');pts=fl*560+(fl>1?fl*240:0)+(deg?160:0)}else if(deg>=180){name=`${spun>0?'Left':'Right'} ${deg}`;if(kind==='snowboard')name=`${spun>0?'Backside':'Frontside'} ${deg}`;pts=deg*1.05+(deg>=1080?300:0)}
  if(fakie&&name)name='Switch '+name,pts*=1.15;if(grab&&grabT>.18){name=(name?name+' ':'')+GNAME[grab];pts+=130+Math.min(1.6,grabT)*330}return{name,pts:Math.round(pts/10)*10}}
