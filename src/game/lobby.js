// The one live connection carries the house and the street. Where you are travels in room presence (key g);
// punches and fights are moments on one topic, "city", which the page declares open to invited people.
import {cleanLook} from '../people/character.js';
const TOPIC='city';
export function cityPlayers(room,hang){
  const net=hang.ctx.rivals;if(!net||net.link||net.lobby)return;
  let sent='',ids=new Set(),looks=new Map(),timer=0;
  const send=m=>{
    if(m.k==='look')return;                                   // the look already travels in presence (key l)
    if(m.k!=='me'){room.emit(TOPIC,m).catch(()=>{});return}
    const g=[m.x,m.y,m.z,m.h,m.s,m.m,m.c,m.b],key=JSON.stringify(g);if(key===sent)return;sent=key;room.presence({g}).catch(()=>{sent=''});
  };
  const state=(q,g)=>net.receive(q.peer,{k:'me',x:g[0],y:g[1],z:g[2],h:g[3],s:g[4],m:g[5],c:g[6],b:g[7]});
  const all=list=>{
    const me=list.find(q=>q.sameTab);if(!me)return;if(!net.link)net.attach({id:me.peer,send});
    const now=new Set();
    for(const q of list){
      const d=q.presence||{};if(q.sameTab||q.kind!=='viewer'||!Array.isArray(d.g)||Array.isArray(d.p))continue; // d.p = inside the house
      now.add(q.peer);state(q,d.g);
      const name=q.by&&hang.names[q.by]||d.n,key=name+JSON.stringify(d.l||0);
      if(looks.get(q.peer)!==key&&key.length<1200){looks.set(q.peer,key);net.receive(q.peer,{k:'look',look:{...hang.look(d.l),name}})}
    }
    for(const id of ids)if(!now.has(id)){net.drop(id);looks.delete(id)}
    ids=now;
  };
  const end=()=>{clearInterval(timer);net.detach()};
  room.onPeers(c=>all(c.peers),end);
  room.on(TOPIC,m=>{if(!m.sameTab&&m.kind==='viewer'&&ids.has(m.peer)&&m.data?.k!=='me'&&m.data?.k!=='look')net.receive(m.peer,m.data)},()=>{});
  timer=setInterval(()=>{if(room.connected())all(room.peers())},4000); // someone standing still sends nothing new; keep them on the street
}
export function safeLook(l){const o=cleanLook(l);o.height=Math.min(2.05,Math.max(1.05,o.height));o.build=Math.min(1,Math.max(0,o.build));return o}
