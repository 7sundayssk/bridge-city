// Lobby screen, chat, name tags, crew panel. Everything other players typed goes in as plain text, never as HTML.
import {CHAT_MAX,CODE,EMOTES,NAME_MAX,QUESTS,cleanText} from '../../shared/online.js'
const css=`
.bc.net{z-index:34}.bc.net.menuing{z-index:60;pointer-events:auto;overflow:auto;display:grid;align-items:center;justify-items:start;padding:12px clamp(12px,5vw,84px);background:linear-gradient(90deg,#07100ce0,#07100c70 55%,#07100c1f)}
.net .pill{position:absolute;top:var(--gap);left:50%;transform:translateX(-50%);display:flex;gap:9px;align-items:center;padding:7px 13px;border-radius:3px;font:700 15px/1.2 var(--lab);letter-spacing:.05em;pointer-events:auto;white-space:nowrap;background:#0b1612d0}
.net .dot{display:inline-block;width:10px;height:10px;border-radius:50%;flex:none;background:#6fd397}
.net kbd{font-size:12px;box-shadow:none;background:#ffffff24;color:var(--paper)}
.net .chatbox{position:absolute;left:var(--gap);bottom:calc(var(--gap) + clamp(196px,20vw,316px)/1.42 + 92px);width:min(380px,44vw)}
.net .log{display:flex;flex-direction:column;justify-content:flex-end;gap:3px;max-height:26vh;overflow:hidden;font-size:14px;font-weight:500;overflow-wrap:anywhere}
.net .log div{transition:opacity .5s;background:#07100cb0;border-radius:3px;padding:3px 9px;width:fit-content;max-width:100%}
.net .log b{margin-right:6px}.net .log .sys{color:var(--dim)}
.net .log.open{overflow-y:auto;pointer-events:auto;max-height:34vh;justify-content:flex-start}.net .log.open div{opacity:1!important}
.net .chatbox form{display:flex;gap:6px;margin-top:7px;pointer-events:auto}
.net input[type=text]{flex:1;border:0;border-bottom:2px solid #ffffff3d;border-radius:3px 3px 0 0;color:var(--paper);background:#ffffff14;padding:11px 12px;user-select:text;-webkit-user-select:text;font-weight:600}.net .chatbox input[type=text]{background:#0b1612f0}
.net input[type=text]:focus{border-color:var(--gold);outline:0}.net input::placeholder{color:#b7c3ba99}
.net .tags{position:absolute;inset:0;overflow:hidden}
.net .nametag{position:absolute;left:0;top:0;text-align:center;font:700 16px/1.2 var(--lab);letter-spacing:.03em;text-shadow:0 1px 2px #000,0 0 8px #000b;will-change:transform;white-space:nowrap}
.net .nametag>div{transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:3px}
.net .bubble{background:var(--paper);color:var(--ink);border-radius:4px;padding:6px 11px;max-width:230px;white-space:normal;overflow-wrap:anywhere;text-shadow:none;font:600 14px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;letter-spacing:0}
.net .who{display:flex;gap:6px;align-items:center}
.net .crewpanel{position:absolute;top:calc(var(--gap) + 44px);left:50%;transform:translateX(-50%);width:min(820px,94vw);max-height:78dvh;overflow:auto;padding:22px;pointer-events:auto;display:grid;grid-template-columns:1fr 1.25fr;gap:26px;scrollbar-width:thin;scrollbar-color:#ffffff40 #0000}
.net .crewpanel h3{margin:0 0 9px;font:900 28px/1 var(--disp);text-transform:uppercase}.net .row{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:1px solid var(--line)}
.net .row .grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:600}.net .row button,.net .crewpanel button{padding:7px 13px;font-size:15px}
.net .quest{padding:9px 0;border-top:1px solid var(--line)}.net .quest p{margin:2px 0;font-size:13px;color:var(--dim)}.net .quest .row{border:0;padding:3px 0}
.net .emotes{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7px;border-top:1px solid #ffffff38;padding-top:14px}
.net .invite{position:absolute;right:var(--gap);top:calc(var(--gap) + 118px);padding:12px 18px;max-width:290px;pointer-events:auto;font-size:14px;font-weight:600;box-shadow:inset 4px 0 var(--mint);animation:bcSideIn .4s}@keyframes bcSideIn{from{opacity:0;transform:translateX(24px)}}.net .invite button{margin-top:9px;padding:8px 16px}
.net .touchchat{display:none}
.net .lobby{width:min(600px,100%);max-height:94dvh;overflow:auto;padding:clamp(16px,3.4vw,34px);scrollbar-width:thin;scrollbar-color:#ffffff40 #0000;animation:bcSideL .4s}@keyframes bcSideL{from{opacity:0;transform:translateX(-24px)}}.net .lobby h2{margin:4px 0 16px}
.net .lobby .row{min-height:52px;font-size:16px}.net .lobby .row button{min-width:84px;padding:9px 14px;font-size:17px}.net .lobby .row .tag{color:var(--dim);letter-spacing:.05em;font-size:15px}
.net .lobby .err{color:#ffb09f;min-height:1.3em;margin:8px 0;font-size:14px;font-weight:600}.net .lobby .note{font-size:12px;color:var(--dim);margin:14px 0 0;line-height:1.5}
.net .lobby .field{display:flex;gap:8px;margin:9px 0;align-items:stretch}.net .lobby .field button{font-size:18px;padding:12px 18px}.net .lobby .field .primary{flex:1}.net .lobby h3{margin:20px 0 6px;font:700 15px/1.2 var(--lab);letter-spacing:.13em;text-transform:uppercase;color:var(--gold)}
@media(any-pointer:coarse){.net .touchchat{display:inline-block}.net kbd{display:none}.net .chatbox{bottom:338px;width:min(300px,60vw)}.net .invite{top:154px}.net .touchchat{padding:6px 12px;font-size:13px}}
@media(any-pointer:coarse) and (max-width:680px){body.online .bc .say{bottom:64%}.net .chatbox{bottom:404px}.net .log{max-height:15vh}}
@media(max-width:680px),(max-height:510px){.net .pill{left:auto;right:calc(var(--gap) + 54px);transform:none;top:calc(var(--gap) + 116px);font-size:13px;padding:6px 11px}.net .crewpanel{grid-template-columns:1fr;top:10px;max-height:94dvh;z-index:3}.net .log{font-size:13px;max-height:20vh}.net .lobby .field{flex-wrap:wrap}.net .lobby .field input{min-width:60%}}
@media(any-pointer:coarse) and (max-height:520px){.net .pill{top:106px}.net .chatbox{bottom:auto;top:96px;width:38vw}.net .log{max-height:24vh}}
body.online .bc label:has([name=hour]){display:none}
`
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls) e.className=cls;if(text!==undefined) e.textContent=text;return e}
const button=(text,fn,cls)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
const dot=c=>{const d=el('i','dot');d.style.background=c;return d}
export class NetUI {
  constructor(net) {
    this.net=net;this.tags=new Map();this.lines=[];this.said=new Map()
    const root=this.root=el('div','bc net');root.hidden=true;const st=el('style');st.textContent=css;document.head.append(st)
    this.pill=el('div','pill glass');this.pill.onclick=()=>this.panel(!this.crew)
    this.tagLayer=el('div','tags')
    const box=el('div','chatbox');this.log=el('div','log');this.form=el('form');this.form.hidden=true
    this.input=el('input');this.input.type='text';this.input.maxLength=CHAT_MAX;this.input.placeholder='Say something to the lobby';this.input.autocomplete='off';this.input.setAttribute('aria-label','Chat message')
    this.form.append(this.input,Object.assign(el('button','primary','Send'),{type:'submit'}));box.append(this.log,this.form)
    this.form.onsubmit=e=>{e.preventDefault();const text=cleanText(this.input.value,CHAT_MAX);if(text) net.send({t:'chat',text});this.type(false)}
    this.input.onblur=()=>setTimeout(()=>{if(document.activeElement!==this.input) this.type(false)},150)
    this.card=el('div','invite glass');this.card.hidden=true
    root.append(this.tagLayer,box,this.pill,this.card);document.body.append(root)
    addEventListener('keydown',e=>this.key(e),true)
  }
  get typing() {return !this.form.hidden}
  key(e) {
    const {net}=this,{ctx}=net
    if(!net.on||ctx.menuOpen||ctx.duel?.active||ctx.duel?.listing) return
    const own=()=>{e.preventDefault();e.stopImmediatePropagation()}
    if(this.typing) {if(e.code==='Escape') {own();this.type(false)} return}
    if(e.target?.closest?.('input,select,textarea')||e.repeat||e.ctrlKey||e.metaKey||e.altKey) return
    if(this.crew&&['Tab','Escape','KeyJ'].includes(e.code)) {own();return this.panel(false)}
    if(ctx.paused) return
    if(e.code==='Enter'||e.code==='NumpadEnter') {if(e.target?.closest?.('button')) return;own();this.type(true)}
    else if(e.code==='Tab') {own();this.panel(true)}
    else if(e.code==='KeyJ') {own();const i=net.quest.invite();if(i) net.quest.join(i.id);else this.panel(true)}
    else if(/^Digit[1-6]$/.test(e.code)) {own();net.doEmote(EMOTES[e.code.at(-1)-1])}
  }
  type(on) {
    if(on===this.typing) return
    this.form.hidden=!on;this.log.classList.toggle('open',on)
    if(on) {this.net.ctx.input.reset();this.input.value='';this.input.focus();this.log.scrollTop=1e6} else {this.input.blur();this.stale=true}
  }
  open(first) {
    this.root.hidden=false;document.body.classList.add('online');this.dirty=true;this.pillText=null
    if(!first) return
    this.log.replaceChildren();this.lines=[];const {net}=this
    this.system('You’re in '+net.lobby+' as '+net.me+'. Enter to chat, Tab for crew and quests, 1–6 to emote.')
    if(net.where.crew) this.system(net.players.size?'Your crew code is '+net.where.crew:'You’re first here. Share the code '+net.where.crew+' with your friends.')
  }
  close() {this.panel(false);this.type(false);for(const t of this.tags.values()) t.root.remove();this.tags.clear();this.root.hidden=true;document.body.classList.remove('online')}
  toast(text,sub) {this.net.ctx.hud.toast(text,sub)}
  status(text) {this.pillText=text;this.dirty=true}
  line(node) {this.log.append(node);this.lines.push({node,at:performance.now()});while(this.lines.length>60) this.lines.shift().node.remove();if(this.typing) this.log.scrollTop=1e6;this.stale=true}
  system(text) {this.line(el('div','sys',text))}
  chat(id,name,text) {
    const d=el('div'),b=el('b','',name);b.style.color=id===this.net.id?'#f3b94f':'#8fdcb0';d.append(b,text);this.line(d)
    this.said.set(id,{text,until:performance.now()+3500+text.length*55})
  }

  // ---- crew and quest panel
  panel(on) {
    if(on===!!this.crew) return
    const {input}=this.net.ctx
    if(!on) {this.crew.remove();this.crew=null;input.setBlocked(false);return}
    this.crew=el('section','crewpanel glass');this.root.append(this.crew);input.setBlocked(true);this.drawPanel()
  }
  drawPanel() {
    const {net,crew}=this,left=el('div'),right=el('div'),Q=net.quest.q
    left.append(el('h3','',net.lobby+' · '+(net.players.size+1)))
    const people=[{id:net.id,name:net.me+' (you)',color:net.color,done:net.done},...net.players.values()]
    for(const p of people) {
      const row=el('div','row'),name=el('span','grow',p.name+(p.away?' · away':'')+(p.done?' · '+p.done+(p.done>1?' quests':' quest'):''));row.append(dot(p.color),name)
      if(p.id!==net.id) row.append(button('Cab over',()=>{this.panel(false);net.cabTo(p.id)}),button(net.muted.has(p.id)?'Unmute':'Mute',()=>{net.muted.has(p.id)?net.muted.delete(p.id):net.muted.add(p.id);this.dirty=true}))
      left.append(row)
    }
    const end=el('div','row')
    if(net.where.crew) end.append(button('Copy invite link',async e=>{const b=e.target;try {await navigator.clipboard.writeText('https://sevensundays.ca/bridge-city?crew='+net.where.crew);b.textContent='Copied'} catch {b.textContent='Code: '+net.where.crew}}))
    end.append(button('Leave lobby',()=>{net.leave();this.toast('You left the lobby','Playing solo')}));left.append(end)
    right.append(el('h3','','Crew quests'))
    if(Q) {
      const d=el('div','quest'),row=el('div','row');d.append(el('strong','',Q.name),el('p','','Crew: '+Q.crew.map(i=>net.nameOf(i)).join(', ')))
      if(Q.phase==='forming'&&Q.host===net.id) row.append(button('Start now',()=>{this.panel(false);net.quest.go()},'primary'))
      row.append(button('Leave quest',()=>net.quest.leave()));d.append(row);right.append(d)
    }
    for(const b of net.board) if(b.open&&b.id!==Q?.id) {
      const d=el('div','quest'),row=el('div','row');row.append(el('span','grow',b.name+' · with '+b.crew.map(i=>net.nameOf(i)).join(', ')))
      if(!Q) row.append(button('Join',()=>{this.panel(false);net.quest.join(b.id)},'primary'));d.append(row);right.append(d)
    }
    if(!Q) for(const q of QUESTS) {
      const d=el('div','quest'),row=el('div','row');row.append(el('span','grow',q.name),el('span','tag',(q.min>1?q.min+'+ players · ':'')+'$'+q.reward),button('Start',()=>{this.panel(false);net.quest.start(q.id)}));d.append(row,el('p','',q.blurb));right.append(d)
    }
    const emotes=el('div','emotes');EMOTES.forEach((e,i)=>emotes.append(button((i+1)+' · '+e[0].toUpperCase()+e.slice(1),()=>{this.panel(false);net.doEmote(e)})))
    const head=el('div','row');head.style.border=0;head.append(left.firstChild,button('Close',()=>this.panel(false)));head.firstChild.className='grow';left.prepend(head)
    const top=crew.scrollTop;crew.replaceChildren(left,right,emotes);crew.scrollTop=top
  }

  update(dt) {
    const {net}=this,{ctx}=net,now=performance.now(),hide=ctx.menuOpen||ctx.paused||!!ctx.duel?.active
    if(this.root.hidden!==hide) {this.root.hidden=hide;if(hide) {this.type(false);if(this.crew) {this.crew.remove();this.crew=null}}}
    if(hide) return
    this.drawTags(now)
    if((this.slow=(this.slow??0)-dt)>0&&!this.dirty&&!this.stale) return
    this.slow=.25
    for(const l of this.lines) l.node.style.opacity=now-l.at<9000?1:0
    this.stale=false
    const inv=net.quest.invite(),left=inv&&inv.id!==this.inviteId
    if(inv) {if(left) {this.inviteId=inv.id;this.card.replaceChildren(el('div','tag','Crew quest'),el('div','',net.nameOf(inv.host)+' needs a crew for '+inv.name),button('J · Join',()=>net.quest.join(inv.id),'primary'))}} else this.inviteId=null
    this.card.hidden=!inv
    if(!this.dirty) return
    this.dirty=false
    const chat=button('Chat',e=>{e.stopPropagation();this.type(true)},'touchchat')
    if(net.ws?.readyState===1) this.pillText=null
    const d=el('i','dot');if(this.pillText) d.style.background='#f3b94f'
    this.pill.replaceChildren(d,el('span','',this.pillText??net.lobby+' · '+(net.players.size+1)+' online'),el('kbd','','Tab'),chat)
    if(this.crew) this.drawPanel()
  }
  // Name, colour and last words float over each player's head.
  drawTags(now) {
    const {net}=this,{ctx}=net,cam=ctx.camera,w=innerWidth,h=innerHeight,v=this.v??=ctx.player.pos.clone()
    for(const [id,t] of this.tags) if(id!==net.id&&!net.players.has(id)) {t.root.remove();this.tags.delete(id)}
    const place=(id,name,color,group,scale,show)=>{
      let t=this.tags.get(id)
      const say=this.said.get(id),words=say&&say.until>now&&!net.muted.has(id)?say.text:''
      if(!show||(id===net.id&&!words)) {if(t) t.root.hidden=true;return}
      if(!t) {t={root:el('div','nametag'),inner:el('div'),bubble:el('div','bubble'),who:el('div','who')};t.who.append(dot(color),el('span','',name));t.inner.append(t.bubble,t.who);t.root.append(t.inner);this.tagLayer.append(t.root);this.tags.set(id,t);if(id===net.id) t.who.hidden=true}
      v.copy(group.position);v.y+=t.top??2;const d=v.distanceTo(cam.position)
      if((t.look=(t.look??0)-1)<0) {t.look=12;t.top=group.userData.low??1.95*scale;t.blocked=d>4&&ctx.world.raycast(cam.position.x,cam.position.y,cam.position.z,v.x,v.y,v.z)<1}
      v.project(cam)
      t.root.hidden=v.z>1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.2||d>90||t.blocked
      if(t.root.hidden) return
      t.root.style.transform=`translate(${((v.x+1)*w/2).toFixed(1)}px,${((1-v.y)*h/2).toFixed(1)}px)`;t.root.style.opacity=d>60?(90-d)/30:1
      if(t.words!==words) {t.words=words;t.bubble.textContent=words;t.bubble.hidden=!words}
    }
    for(const r of net.players.values()) {r.char.group.userData.low=r.mode==='ragdoll'?.75:r.mode==='sit'||r.mode==='drive'?1.5:undefined;place(r.id,r.name,r.color,r.char.group,r.char.scale,r.char.group.visible)}
    place(net.id,net.me,net.color,ctx.player.char.group,ctx.player.char.scale,true)
  }

  // ---- the screen before you join
  openLobby({look,saved,onName,onCharacter,onBack,onPlay}) {
    const {net}=this,root=el('div','bc net menuing'),box=el('section','lobby glass');root.append(box);document.body.append(root)
    const invited=new URLSearchParams(location.search).get('crew')?.toUpperCase()
    let timer,busy=false
    const close=()=>{clearInterval(timer);removeEventListener('keydown',esc,true);root.remove()}
    const back=()=>{if(busy) return;close();onBack()}
    const esc=e=>{if(e.code==='Escape') {e.preventDefault();e.stopImmediatePropagation();back()}}
    addEventListener('keydown',esc,true)
    const err=el('p','err');err.setAttribute('role','status')
    const name=el('input');name.type='text';name.maxLength=NAME_MAX;name.placeholder='Your player name';name.value=saved?look.name??'':'';name.setAttribute('aria-label','Player name');name.autocomplete='off'
    const go=async where=>{
      if(busy) return
      const n=cleanText(name.value,NAME_MAX);if(!n) {err.textContent='Pick a player name first.';name.focus();return}
      busy=true;err.textContent='Joining…';onName(n)
      try {await net.join(where,n);close();onPlay()} catch(e) {busy=false;err.textContent=e.message;refresh()}
    }
    const who=el('div','field');who.append(name,button('Change character',()=>{if(busy) return;onName(cleanText(name.value,NAME_MAX));close();onCharacter()}))
    const list=el('div');let rows=[]
    const refresh=async()=>{
      try {rows=await net.lobbies();if(err.textContent.startsWith('The lobbies')) err.textContent=''} catch {rows=[];if(!busy) err.textContent='The lobbies can’t be reached right now. Solo play still works.'}
      list.replaceChildren(...rows.map(l=>{const r=el('div','row'),b=button(l.count>=16?'Full':'Join',()=>go({lobby:l.id}));b.disabled=l.count>=16;const d=dot(l.count?'#6fd397':'#66736b');r.append(d,el('span','grow',l.name),el('span','tag',l.count+' / 16'),b);return r}))
    }
    const quick=button('Quick join',async()=>{await refresh();const best=[...rows].filter(l=>l.count<16).sort((a,b)=>b.count-a.count)[0];if(rows.length) best?go({lobby:best.id}):err.textContent='Every lobby is full. Start a private crew instead.'},'primary')
    const code=el('input');code.type='text';code.maxLength=6;code.placeholder='Crew code';code.setAttribute('aria-label','Crew code');code.style.textTransform='uppercase';code.autocomplete='off';if(CODE.test(invited??'')) code.value=invited
    const joinCode=()=>{const c=code.value.trim().toUpperCase();CODE.test(c)?go({crew:c}):err.textContent='A crew code is 6 letters and numbers.'}
    code.onkeydown=e=>{if(e.code==='Enter') joinCode()};name.onkeydown=e=>{if(e.code==='Enter') code.value&&invited?joinCode():quick.click()}
    const make=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';go({crew:[...crypto.getRandomValues(new Uint8Array(6))].map(b=>A[b%32]).join('')})}
    const priv=el('div','field');priv.append(code,button('Join crew',joinCode,code.value?'primary':''),button('New private crew',make))
    const foot=el('div','field');foot.append(quick,button('Back',back));if(code.value) quick.className=''
    const open=[el('h3','','Open lobbies'),list],friends=[el('h3','','Friends only'),priv]
    box.append(el('div','tag','Bridge City online'),el('h2','','Pick a lobby'),who,foot,err,...(code.value?[friends,open]:[open,friends]).flat(),el('p','note','Open lobbies are public. Don’t share your real name, address, school or phone number in chat. Your face photo is never sent to other players.'))
    if(code.value) err.textContent='You’re invited to crew '+code.value+'. Pick a name, then press Join crew.'
    refresh();timer=setInterval(()=>{if(!busy) refresh()},6000);if(!name.value) name.focus()
  }
}
