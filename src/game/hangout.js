// The hangout: who is here, live chat, a saved board on the wall. Works alone; other people light it up when the page can reach them.
// Position, pose and the last few chat lines travel in room presence (the one thing everyone admitted may send). The board is one db document per person.
import * as THREE from 'three';
import {cityPlayers,safeLook} from './lobby.js';
import {cleanLook} from '../../shared/online.js';
import {createCharacter,DEFAULT_LOOK} from '../people/character.js';
import {Animator} from '../people/anim.js';
const CHAT=160,NOTE=180,KEEP=6,MINE=10,BOARD='bridge.city.board.1';
const COLORS=['#ffe08a','#ffc2b0','#c9ecc0','#bfe0ff','#e6cdf7'];
const bytes=o=>new TextEncoder().encode(JSON.stringify(o)).length;
// text from other people: one line, no control or invisible marks, capped
export const clean=(s,n)=>typeof s==='string'?Array.from(s.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu,' ').replace(/\s+/g,' ').trim()).slice(0,n).join(''):'';
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):null;
const hex=/^#[0-9a-f]{6}$/i,word=/^[a-z]{1,12}$/;
const LOOK=['kid','rags','topText','topBadge','socks','skin','hairStyle','hairColor','beard','beardColor','eyes','height','build','body','top','topColor','bottom','bottomColor','shoes','shoeColor','hat','hatColor','glasses'];
const ago=t=>{const m=(Date.now()-t)/6e4;return m<1?'now':m<60?Math.floor(m)+' min ago':m<1440?Math.floor(m/60)+' h ago':new Date(t).toLocaleDateString('en-CA',{month:'short',day:'numeric'})};
const css=`
.hang{z-index:40;--pad:14px}.hang button{pointer-events:auto}.hang .bar{position:absolute;top:var(--pad);right:var(--pad);display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:60vw}
.hang .bar button{background:#19182ddd}.hang .room{position:absolute;top:var(--pad);left:var(--pad);padding:11px 16px;max-width:34vw}.hang .room strong{font:italic 800 21px/1.15 Georgia,serif;display:block}
.hang .chat{position:absolute;left:var(--pad);bottom:var(--pad);width:min(360px,calc(100vw - 2*var(--pad)));max-height:min(420px,56dvh);display:flex;flex-direction:column;padding:12px 14px;pointer-events:auto;gap:8px}
.hang .who{display:flex;flex-wrap:wrap;gap:6px;max-height:64px;overflow:auto}.hang .who span{font-size:13px;padding:2px 9px;border-radius:9px;background:#ffffff14}.hang .who span.in{background:#82ead82e}
.hang .log{overflow:auto;overscroll-behavior:contain;font-size:14px;font-weight:500;user-select:text;display:grid;gap:4px;min-height:40px;align-content:end}.hang .log p{margin:0;overflow-wrap:anywhere}.hang .log b{color:var(--gold)}.hang .log .me b{color:var(--mint)}.hang .log .note{color:#d9cfd6}
.hang form{display:flex;gap:7px}.hang input,.hang textarea{flex:1;min-width:0;font:500 16px system-ui;color:var(--paper);background:#241f33;border:1px solid #ffdebf55;border-radius:9px;padding:9px 11px;user-select:text;pointer-events:auto}
.hang .hint{position:absolute;bottom:calc(var(--pad) + 6px);left:50%;transform:translateX(-50%);padding:9px 16px;color:var(--gold);width:max-content}
.hang .wall{position:absolute;inset:0;background:#171729ae;pointer-events:auto;display:grid;place-items:center;z-index:3}.hang .wall section{width:min(94vw,680px);max-height:90dvh;display:flex;flex-direction:column;gap:12px;padding:22px}
.hang .wall h2{margin:0}.hang .wall header{display:flex;justify-content:space-between;align-items:center}.hang .notes{overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.hang .notes article{color:#2b2420;border-radius:4px;padding:11px 12px;overflow-wrap:anywhere;user-select:text;font-weight:500}.hang .notes footer{font-size:12px;margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:6px}.hang .notes footer button{padding:3px 8px;font-size:12px}
.hang .state{margin:0;font-size:13px;color:#e4d9dd}.hang .walk{display:none;position:absolute;bottom:22px;left:22px;width:112px;height:112px;border-radius:50%;border:2px solid #fff2df55;background:#19182d50;touch-action:none;pointer-events:auto;place-items:center}.hang .walk i{width:47px;height:47px;border-radius:50%;background:#ffdaab88}
.hang .openchat{display:none}
@media (max-width:760px),(pointer:coarse){.hang{--pad:10px}.hang .walk{display:grid}.hang .room{padding:8px 12px;max-width:38vw}.hang .room strong{font-size:16px}.hang .bar{max-width:56vw}.hang .bar button{padding:11px 12px;font-size:13px}.hang .openchat{display:block}
.hang .hint{bottom:150px}.hang .chat{z-index:2;max-height:50dvh;width:auto;right:var(--pad)}.hang:not(.talking) .chat{left:150px;padding:9px 11px;max-height:112px;pointer-events:none}.hang:not(.talking) .chat form,.hang:not(.talking) .chat .who{display:none}.hang:not(.talking) .chat .log{overflow:hidden}.hang.talking .walk,.hang.talking .hint{display:none}}
`;
const html=`<style>${css}</style>
<div class="room glass"><div class="tag">The hangout</div><strong></strong></div>
<div class="bar"><button data-do="sit">Sit</button><button data-do="lights">Lights</button><button data-do="board">Board</button><button class="openchat" data-do="chat">Chat</button><button data-do="leave">Leave</button></div>
<div class="hint glass" hidden></div>
<div class="walk"><i></i></div>
<div class="chat glass"><div class="who"></div><div class="log" role="log" aria-live="polite"></div><form><input maxlength="${CHAT}" placeholder="Say something" aria-label="Say something" enterkeyhint="send" autocomplete="off"><button class="primary">Send</button></form></div>
<div class="wall" hidden><section class="glass"><header><h2>The board</h2><button data-do="shut">Close</button></header><p class="state"></p><form><input maxlength="${NOTE}" placeholder="Leave a note" aria-label="Leave a note" autocomplete="off"><button class="primary">Post</button></form><div class="notes"></div></section></div>`;
// name tag with the last line above it, drawn on a sprite so walls hide it
function makeTag(){const c=document.createElement('canvas');c.width=512;c.height=256;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));s.scale.set(1.3,.65,1);s.center.set(.5,0);s.renderOrder=5;return{c,t,s,key:''}}
function wrap(g,text,w,max){const out=[];let line='';for(const word of text.split(' ')){let q=word;while(g.measureText(q).width>w){let n=q.length-1;while(n>1&&g.measureText(q.slice(0,n)).width>w)n--;if(line){out.push(line);line=''}out.push(q.slice(0,n));q=q.slice(n)}const t=line?line+' '+q:q;if(g.measureText(t).width>w){out.push(line);line=q}else line=t}if(line)out.push(line);if(out.length>max){out.length=max;out[max-1]=out[max-1].replace(/.{1,2}$/,'')+'…'}return out}
function drawTag(tag,name,line){const key=name+'\n'+line;if(tag.key===key)return;tag.key=key;const g=tag.c.getContext('2d');g.clearRect(0,0,512,256);g.textAlign='center';g.textBaseline='middle';
  g.font='700 34px system-ui';const n=wrap(g,name,420,1)[0]||'Someone',w=g.measureText(n).width+36;g.fillStyle='rgba(21,23,41,.82)';g.beginPath();g.roundRect(256-w/2,204,w,48,16);g.fill();g.fillStyle='#ffcb86';g.fillText(n,256,229);
  if(line){g.font='500 32px system-ui';const l=wrap(g,line,440,4),h=l.length*40+24,W=Math.max(...l.map(q=>g.measureText(q).width))+44;g.fillStyle='#fff5de';g.beginPath();g.roundRect(256-W/2,194-h,W,h,18);g.fill();g.fillStyle='#221d2b';l.forEach((q,i)=>g.fillText(q,256,194-h+32+i*40))}tag.t.needsUpdate=true}
export class Hangout{
  constructor(ctx,home){
    this.ctx=ctx;this.home=home;this.people=new Map();this.lines=[];this.seen=new Map();this.said=[];this.n=0;this.lastSay=0;this.names={};this.posts=new Map();this.sent='';this.sendT=0;this.uid=null;this.boardOK=false;this.boardErr='';
    const r=this.root=document.createElement('div');r.className='bc hang';r.hidden=true;r.innerHTML=html;document.body.append(r);const $=this.$=q=>r.querySelector(q);
    r.onclick=e=>{const b=e.target.closest('[data-do]');if(b)this.act(b.dataset.do)};
    $('.chat form').onsubmit=e=>{e.preventDefault();const i=$('.chat input');if(this.say(i.value))i.value=''};
    $('.wall form').onsubmit=async e=>{e.preventDefault();const i=$('.wall input');if(await this.post(i.value))i.value=''};
    for(const f of r.querySelectorAll('input'))f.addEventListener('focus',()=>this.home.house?.joy([0,0]));
    addEventListener('keydown',e=>{if(r.hidden||e.metaKey||e.ctrlKey||e.altKey)return;const typing=e.target?.closest?.('input,textarea');if(e.key==='Escape'){if(!$('.wall').hidden)this.act('shut');else if(typing)typing.blur();else r.classList.remove('talking');return}
      if(typing||!$('.wall').hidden)return;const k=e.key.toLowerCase();if(k==='enter'||k==='t'){e.preventDefault();this.act('chat')}else if(k==='b')this.act('board'),e.preventDefault();else if(k==='l')this.act('lights');else if(k==='g'||k==='e')this.use()});
    this.stick($('.walk'));this.note('You have the place to yourself for now.');
    this.local();this.connect()
  }
  stick(el){const k=el.firstElementChild;let id=null;const mv=e=>{const q=el.getBoundingClientRect();let x=(e.clientX-q.left)/q.width*2-1,y=(e.clientY-q.top)/q.height*2-1;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}this.home.house?.joy([x,y]);k.style.transform=`translate(${x*36}px,${y*36}px)`};
    el.onpointerdown=e=>{id=e.pointerId;el.setPointerCapture(id);mv(e)};el.onpointermove=e=>{if(e.pointerId===id)mv(e)};el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{id=null;this.home.house?.joy([0,0]);k.style.transform=''}}
  // ---- connection
  async connect(){
    const C=globalThis.claude;if(!C?.use)return this.alone();
    const use=n=>Promise.resolve().then(()=>C.use(n)).catch(()=>null);
    const [room,db,user]=await Promise.all([use('room'),use('db'),use('user')]);this.room=room;this.user=user;
    this.uid=await user?.id?.()??null;this.owner=await user?.isOwner?.()??false;this.canWrite=await user?.can?.('data.write')??null;
    if(room){room.onPeers(c=>this.peers(c.peers),()=>{this.room=null;this.peers([]);this.alone()});room.onConnection(v=>{this.on=v;this.who()},()=>{});this.sent='';this.push();cityPlayers(room,this)}else this.alone();
    if(db){this.db=db;const late=setTimeout(()=>{this.boardErr='The board can’t be reached yet.';this.drawBoard()},10000);
      db.collection('board').onSnapshot(s=>{if(s.metadata.fromCache&&s.empty)return;if(!s.metadata.fromCache){clearTimeout(late);this.boardOK=true;this.boardErr=''}this.posts=new Map();for(const d of s.docs){const l=d.data()?.posts;if(Array.isArray(l))this.posts.set(d.id,l.slice(-MINE).map(p=>({i:clean(String(p?.i??''),24),t:num(p?.t,0,Date.now()+6e4)??0,m:clean(p?.m,NOTE)})).filter(p=>p.m&&p.i))}this.resolve();this.drawBoard()},()=>{clearTimeout(late);this.boardErr='The board can’t be reached right now.';this.boardOK=false;this.drawBoard()})}
    this.drawBoard()
  }
  alone(){this.off=true;this.who();this.note('It’s just you in here for now. Look around, have a seat, or leave a note on the board. Chat with your lobby out on the street.')}
  // The online lobby (src/net/net.js) carries the house too: who is inside, the lobby's chat, and a wall that lasts as long as the lobby.
  lobby(net){
    if(net===this.net&&!net)return;const was=this.net;this.net=net;this.off=!net;this.sent='';this.boardErr='';this.seenAt=0;
    this.room=net?{presence:async q=>net.send({t:'in',p:q.p})}:null;
    if(!net){this.peers([]);this.note('You left the lobby. It’s just you in here now.')}else if(!was){this.lines=[];this.note('Everyone in '+net.lobby+' can read what you say here. The board is shared too.')}
    this.push();this.drawBoard()}
  crowd(net){const now=performance.now();if(now-(this.seenAt||0)<(this.home.inside?100:1000))return;this.seenAt=now;
    this.peers([...net.players.values()].filter(r=>!r.away).map(r=>({peer:r.id,kind:'viewer',presence:{n:r.name,l:cleanLook(r.char.look),p:r.room}})))}
  heard(id,text){const p=this.people.get(id),m=clean(text,CHAT);if(id===this.net.id)return this.add({mine:true,t:Date.now(),m});
    this.add({peer:id,nick:p?.nick??this.net.nameOf(id),t:Date.now(),m});if(p){p.line=m;p.lineT=performance.now();this.tag(p)}}
  local(){let l=[];try{l=JSON.parse(localStorage.getItem(BOARD))||[]}catch{}this.mine=Array.isArray(l)?l:[]}
  async resolve(){const ids=[...new Set([...this.posts.keys(),...[...this.people.values()].map(p=>p.by).filter(Boolean),...(this.uid?[this.uid]:[])])];if(!this.user||!ids.length)return;const p=await this.user.profiles(ids);let ch=false;for(const id of ids){const n=clean(p[id]?.name,28);if(n&&this.names[id]!==n){this.names[id]=n;ch=true}}if(ch){this.who();this.drawBoard();this.drawLog();for(const q of this.people.values())this.tag(q)}}
  look(l){return safeLook(l)}
  name(p){return p.by&&this.names[p.by]||p.nick||'Someone'}
  // ---- everyone else
  peers(list){
    const here=new Set();
    for(const q of list){if(q.sameTab||q.kind!=='viewer')continue;here.add(q.peer);const d=q.presence||{};let p=this.people.get(q.peer);if(!p){if(this.people.size>=24)continue;p={peer:q.peer,x:0,y:0,z:0,yaw:0,speed:0,line:'',lineT:0,fresh:true};this.people.set(q.peer,p)}
      p.by=q.by;p.nick=clean(d.n,24);const a=Array.isArray(d.p)?d.p:null,v=a&&[num(a[0],-20,30),num(a[1],-3,4),num(a[2],-32,20),num(a[3],-1e4,1e4)];const inn=!!v&&!v.includes(null);
      if(inn){p.to=v;p.sit=a[4]===1;if(!p.in||p.fresh){[p.x,p.y,p.z,p.yaw]=v}}p.in=inn;
      const lk=JSON.stringify(d.l||0);if(inn&&p.lk!==lk&&lk.length<900){p.lk=lk;p.look=safeLook(d.l);if(p.char)p.char.setLook(p.look)}
      if(Array.isArray(d.s))for(const m of d.s.slice(-KEEP)){const i=num(m?.i,0,1e9),t=clean(m?.m,CHAT);if(i===null||!t||i<=(this.seen.get(q.peer)??-1))continue;this.seen.set(q.peer,i);const at=Math.min(Date.now(),num(m.t,0,Date.now()+6e4)??Date.now());this.add({peer:q.peer,by:q.by,nick:p.nick,t:at,m:t});if(Date.now()-at<2e4){p.line=t;p.lineT=performance.now()}}
      p.fresh=false;this.tag(p)}
    for(const[k,p]of this.people)if(!here.has(k)){this.drop(p);this.people.delete(k)}
    this.who();this.resolve()
  }
  drop(p){if(!p.char)return;p.g.removeFromParent();p.char.dispose();p.tag.t.dispose();p.tag.s.material.dispose();p.char=null}
  tag(p){if(p.tag)drawTag(p.tag,this.name(p),performance.now()-p.lineT<9000?p.line:'')}
  place(house){this.house=house;this.drawBoard()}
  avatars(dt){
    const {scene,SEATS}=this.house;for(const s of SEATS)s.taken=false;const now=performance.now();
    for(const p of this.people.values()){
      if(!p.in){this.drop(p);continue}
      if(!p.char){p.char=createCharacter(p.look||DEFAULT_LOOK,{lod:0});p.anim=new Animator(p.char);p.tag=makeTag();p.g=new THREE.Group();p.g.add(p.char.group,p.tag.s);p.char.mesh.castShadow=false;scene.add(p.g);this.tag(p)}
      const k=1-Math.exp(-dt*9),ox=p.x,oz=p.z;const[x,y,z,yaw]=p.to;if(Math.hypot(x-p.x,z-p.z)>4){p.x=x;p.y=y;p.z=z}else{p.x+=(x-p.x)*k;p.y+=(y-p.y)*k;p.z+=(z-p.z)*k}p.yaw+=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw))*k;
      p.speed+=(Math.min(5,Math.hypot(p.x-ox,p.z-oz)/Math.max(dt,.001))-p.speed)*k;p.g.position.set(p.x,p.y,p.z);p.char.group.rotation.y=p.yaw;
      p.anim.update(dt,{mode:p.sit?'sit':'foot',speed:p.sit?0:p.speed,vy:0,grounded:true,turn:0});p.tag.s.position.y=p.sit?1.42*p.char.scale:p.char.look.height+.12;
      if(p.line&&now-p.lineT>9000){p.line='';this.tag(p)}
      if(p.sit)for(const s of SEATS)if(Math.hypot(s.x-x,s.z-z)<.35&&Math.abs(s.y-y)<.5)s.taken=true}
  }
  // ---- me
  push(){const r=this.room;if(!r)return;const h=this.home.inside&&this.house,l=this.ctx.player.look||{},look={};for(const k of LOOK)look[k]=l[k];
    const patch={n:clean(l.name,24),l:look,s:this.said,p:h?[h.me.x,h.me.y,h.me.z,Math.atan2(Math.sin(h.me.yaw),Math.cos(h.me.yaw))].map(v=>+v.toFixed(2)).concat(h.sitting?1:0):null};
    const key=JSON.stringify(patch);if(key===this.sent)return;this.sent=key;r.presence(patch).catch(()=>{this.sent=''})}
  say(text){const m=clean(text,CHAT);if(!m)return false;if(Date.now()-this.lastSay<700)return false;this.lastSay=Date.now();if(this.net){this.net.send({t:'chat',text:m});return true}
    this.said=[...this.said,{i:++this.n,t:Date.now(),m}].slice(-KEEP);while(bytes(this.said)>2600)this.said=this.said.slice(1);this.add({mine:true,t:Date.now(),m});this.push();return true}
  add(l){this.lines.push(l);this.lines.sort((a,b)=>a.t-b.t);if(this.lines.length>120)this.lines.splice(0,this.lines.length-120);this.drawLog()}
  note(m){this.lines.push({note:true,t:Date.now(),m});this.drawLog()}
  drawLog(){const el=this.$('.log'),end=el.scrollHeight-el.scrollTop-el.clientHeight<40;el.replaceChildren(...this.lines.map(l=>{const p=document.createElement('p');if(l.note){p.className='note';p.textContent=l.m;return p}if(l.mine)p.className='me';const b=document.createElement('b');b.textContent=(l.mine?'You':this.name(l))+'  ';p.append(b,l.m);return p}));if(end)el.scrollTop=el.scrollHeight}
  who(){const el=this.$('.who'),mk=(t,i)=>{const s=document.createElement('span');s.textContent=t;if(i)s.className='in';return s};const l=[...this.people.values()];el.replaceChildren(mk('You',true),...l.sort((a,b)=>b.in-a.in).map(p=>mk(this.name(p)+(p.in?'':' · out in the city'),p.in)))}
  // ---- the board
  all(){const o=[];if(this.net){const off=this.net.offset+performance.now()-Date.now();for(const p of this.net.pins)if(!this.net.muted.has(p.by))o.push({i:p.i,t:p.t-off,m:clean(p.text,NOTE),nick:p.name,mine:p.by===this.net.id})}else if(this.db)for(const[by,l]of this.posts)for(const p of l)o.push({...p,by,mine:by===this.uid});else for(const p of this.mine)o.push({i:String(p.i),t:p.t,m:clean(p.m,NOTE),mine:true});return o.sort((a,b)=>b.t-a.t)}
  async save(by,list){if(!this.db){this.mine=list;try{localStorage.setItem(BOARD,JSON.stringify(list))}catch{}return}
    const d=this.db.doc('board/'+by);if(list.length)await d.set({posts:list});else await d.delete()}
  async post(text){const m=clean(text,NOTE);if(!m||this.saving)return false;if(this.net){this.net.send({t:'pin',text:m});return true}
    if(this.db&&(!this.boardOK||!this.uid)){this.boardErr=this.uid?'The board can’t be reached yet. Your note is still in the box.':'You can read the board. Posting needs a signed-in person invited to this page.';this.drawBoard();return false}
    this.saving=true;const old=this.db?this.posts.get(this.uid)||[]:this.mine;let ok=true;try{await this.save(this.uid,[...old,{i:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:Date.now(),m}].slice(-MINE));this.boardErr=''}catch(e){ok=false;this.boardErr=e?.code==='invalid_argument'?'You can read the board, but this page was shared with you as view only.':'That didn’t save. Try again in a moment.'}this.saving=false;this.drawBoard();return ok}
  async remove(p){if(this.net)return this.net.send({t:'unpin',i:p.i});if(this.saving)return;this.saving=true;try{const old=this.db?this.posts.get(p.by)||[]:this.mine;await this.save(p.by,old.filter(q=>String(q.i)!==p.i))}catch{this.boardErr='That didn’t come down. Try again in a moment.'}this.saving=false;this.drawBoard()}
  drawBoard(){
    const l=this.all(),who=p=>p.mine?'You':p.by&&this.names[p.by]||p.nick||'Someone';
    this.$('.state').textContent=this.boardErr||(this.net?'Your lobby shares this board. Notes come down when everyone has left.':this.db?'Notes stay up for everyone who can open this page. Each person keeps their last '+MINE+'.':'Notes here are saved on this device only.');
    this.$('.notes').replaceChildren(...l.slice(0,60).map((p,i)=>{const a=document.createElement('article');a.style.background=COLORS[p.t%5];const t=document.createElement('div');t.textContent=p.m;const f=document.createElement('footer'),s=document.createElement('span');s.textContent=who(p)+' · '+ago(p.t);f.append(s);if(p.mine||this.owner&&this.db){const b=document.createElement('button');b.textContent='Take down';b.onclick=()=>this.remove(p);f.append(b)}a.append(t,f);return a}));
    if(!this.house)return;const c=this.house.boardCanvas,g=c.getContext('2d'),W=c.width,H=c.height;g.fillStyle='#b98d5c';g.fillRect(0,0,W,H);for(let i=0;i<2600;i++){g.fillStyle=i%2?'#a77c4c':'#c79c6b';g.fillRect((i*7919)%W,(i*104729)%H,3,3)}
    g.textAlign='left';g.textBaseline='middle';g.fillStyle='#fff5de';g.fillRect(34,24,330,74);g.fillStyle='#2b2420';g.font='italic 800 44px Georgia,serif';g.fillText('The board',58,63);
    if(!l.length){g.fillStyle='#fff5de';g.fillRect(390,270,500,120);g.fillStyle='#2b2420';g.font='500 32px system-ui';g.textAlign='center';g.fillText('Nothing up yet. Leave a note.',640,330)}
    l.slice(0,8).forEach((p,i)=>{const x=34+(i%4)*306,y=122+(i/4|0)*274,w=292,h=256;g.save();g.translate(x+w/2,y+h/2);g.rotate((((p.t/1000|0)%5)-2)*.008);g.fillStyle='rgba(40,20,10,.3)';g.fillRect(-w/2+5,-h/2+6,w,h);g.fillStyle=COLORS[p.t%5];g.fillRect(-w/2,-h/2,w,h);g.fillStyle='#c4452f';g.beginPath();g.arc(0,-h/2+14,8,0,7);g.fill();g.fillStyle='#2b2420';g.textAlign='left';g.font='600 27px system-ui';wrap(g,p.m,w-36,5).forEach((q,k)=>g.fillText(q,-w/2+18,-h/2+48+k*34));g.font='500 20px system-ui';g.fillStyle='#5d4c40';g.fillText(wrap(g,who(p)+' · '+ago(p.t),w-36,1)[0],-w/2+18,h/2-22);g.restore()});
    this.house.boardTex.needsUpdate=true}
  // ---- buttons
  atBoard(){const h=this.house,b=h.BOARD.stand;return Math.abs(h.me.y-b[1])<.7&&Math.hypot(h.me.x-h.BOARD.x,h.me.z-h.BOARD.z)<4.2&&Math.sin(h.me.yaw)>.75&&!h.sitting}
  get boardOpen(){return!this.$('.wall').hidden}
  use(){const h=this.house;if(h.sitting)h.stand();else if(this.atBoard())this.act('board');else h.sit()}
  act(a){const h=this.house,r=this.root;if(a==='sit'){if(h.sitting)h.stand();else if(!h.sit())this.hint('Walk up to a couch or chair first')}
    else if(a==='lights')h.lights.on=!h.lights.on;else if(a==='board'){this.$('.wall').hidden=false;h.joy([0,0]);this.drawBoard();if(!this.home.phone)this.$('.wall input').focus()}else if(a==='shut'){this.$('.wall').hidden=true;document.activeElement?.blur?.()}
    else if(a==='chat'){r.classList.toggle('talking',!r.classList.contains('talking')||!this.home.phone);if(r.classList.contains('talking'))this.$('.chat input').focus();this.$('.log').scrollTop=1e6}else if(a==='leave')this.home.leave()}
  hint(t){this.tip=t;this.tipT=performance.now()+2500}
  open(){document.exitPointerLock?.();this.root.hidden=false;this.root.classList.remove('talking');this.$('.log').scrollTop=1e6;this.drawBoard();this.push()}
  close(){this.root.hidden=true;this.$('.wall').hidden=true;document.activeElement?.blur?.();for(const p of this.people.values())this.drop(p);this.push()}
  update(dt){
    this.sendT-=dt;if(this.sendT<=0){this.sendT=this.home.inside?.1:3;this.push()}
    if(!this.home.inside)return;const h=this.house;this.avatars(dt);
    if((this.uiT=(this.uiT||0)-dt)>0)return;this.uiT=.15;const set=(q,t)=>{const e=this.$(q);if(e.textContent!==t)e.textContent=t};set('.room strong',h.here);set('[data-do=sit]',h.sitting?'Stand':'Sit');
    const ph=this.home.phone,t=performance.now()<this.tipT?this.tip:h.sitting?(ph?'':'Enter to talk  ·  G to stand'):this.atBoard()?(ph?'Tap Board to leave a note':'G to use the board'):h.nearSeat()?(ph?'':'G to sit'):'';this.$('.hint').hidden=!t;set('.hint',this.padOn?t.replace(/G (?=to )/g,'Y '):t)}
}
