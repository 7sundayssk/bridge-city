import {DEFAULT_LOOK,BECKETT} from '../people/character.js'
import base from './hud-style.js'
const key='bridge.city.look.2', carterKey='bridge.city.look.1' // .1 holds the Carter people made before Beckett took the lead
const style=`
.bc.menu{pointer-events:auto;display:flex;align-items:center;padding:5vw;background:linear-gradient(83deg,#111328dd,transparent 75%),linear-gradient(0deg,#1a152665,transparent 42%);z-index:50}
.bc.menu.creating{justify-content:flex-end;padding:2.5vw;background:linear-gradient(270deg,#17172970,transparent 60%)}
.bc .title{max-width:min(760px,94vw);text-shadow:0 3px 18px #14132b77}
.bc .title h1{font:1000 clamp(48px,10vw,150px)/.88 system-ui;letter-spacing:-.07em;transform:skewX(-6deg);margin:22px 0 12px;color:#ffedc7}
.bc .title h1 span{display:block;color:#ffa481}
.bc .title h2{font:700 clamp(17px,2.5vw,34px) system-ui;letter-spacing:.32em;margin:0 0 28px}
.bc .keys{font-size:14px;font-weight:500;margin:20px 0 0;color:#f3e6d6}.bc .keys b{color:#ffcb86}
@media(pointer:coarse){.bc .keys{display:none}}
.bc .horizon{width:130px;height:34px;overflow:hidden;position:relative;border-bottom:3px solid #ffb080}
.bc .horizon:before{content:"";position:absolute;bottom:-32px;left:34px;width:62px;height:62px;background:repeating-linear-gradient(#ffce8a 0 5px,#ff9c7600 5px 7px);border-radius:50%}
.bc .creator{width:min(405px,44vw);padding:20px;max-height:94dvh;display:flex;flex-direction:column;backdrop-filter:blur(15px)}
.bc .creator h2{margin:2px 0 10px;font-size:27px}.bc .creator label{font-size:14px;grid-template-columns:1fr 55%}
.bc .fields{overflow:auto;overscroll-behavior:contain;padding-right:7px;scrollbar-width:thin}
.bc .fields input[type=text]{border:1px solid #ffdebf55;border-radius:6px;color:#fff4de;background:#241f33;padding:7px;user-select:text}
.bc .fields input[type=color]{width:100%;padding:0 2px;border:0;background:none;height:31px;cursor:pointer}
.bc .fields fieldset{border:0;border-top:1px solid #ffdbb72e;margin:7px 0;padding:7px 0}
.bc .fields legend{padding-right:8px}.bc .creator footer{display:flex;gap:7px;padding-top:10px}
.bc .small{font-size:12px;font-weight:500;color:#ded7dc;margin:8px 0}
.bc .crop{width:min(390px,94vw);overflow:auto;text-align:center;max-height:95dvh}
.bc .crop canvas,.bc .crop video{width:min(260px,60vw,38dvh);aspect-ratio:1;object-fit:cover;border-radius:50%;outline:2px solid var(--gold);touch-action:none;cursor:grab}
.bc .crop video{transform:scaleX(-1)}
.bc .crop .actions{justify-content:center}.bc .error{color:#ffb9a1}
@media(max-width:700px){
.bc.menu.creating{align-items:flex-end;justify-content:center;padding:8px}.bc .creator{width:100%;max-height:49dvh;padding:14px}
.bc .creator h2{font-size:21px}.bc .title h1{font-size:16vw}.bc .creator footer{padding-top:6px}
}
@media(max-height:480px) and (orientation:landscape){
.bc .creator{max-height:96dvh;width:47vw;padding:12px}.bc .title h1{font-size:15vh}.bc .creator h2{display:none}
}
`
const html=`
<section class="title">
<div class="horizon"></div><h1>BRIDGE<span>CITY</span></h1><h2>SASKATOON</h2>
<div class="actions"><button class="primary online">Play online　↗</button><button class="playgame">Play solo</button><button class="custom">Create character</button></div>
<p class="keys"><b>WASD</b> move · <b>Mouse</b> look · <b>Shift</b> run · <b>E</b> get in / out · <b>G</b> start a job · <b>K</b> fight · <b>M</b> map · <b>Esc</b> pause</p>
<p class="credit">Map data © OpenStreetMap contributors</p>
</section>
<section class="creator glass panel" hidden>
<div class="tag">Seven Sundays　/　249 2nd Ave S</div><h2>Make it yours</h2>
<div class="fields"></div>
<footer><button class="primary accept">Start playing</button><button class="cancel">Back</button></footer>
</section>
<div class="sheet photo" hidden><section class="panel crop glass">
<div class="tag">Local photo studio</div><h2>Frame your face</h2>
<video muted playsinline autoplay hidden></video>
<canvas width="384" height="384"></canvas>
<div class="tools"><p class="small">Drag to centre your face. Keep your eyes level.</p>
<label>Zoom<input class="zoomphoto" type="range" min="1" max="5" step=".01" value="1"></label>
<label>Rotate<input class="rotate" type="range" min="-180" max="180" step="1" value="0"></label></div>
<p class="error"></p>
<div class="actions"><button class="primary use">Use photo</button><button class="discard">Cancel</button></div>
</section></div>`
const groups=[
  ['Play as'],
  ['Profile',['name','Name','text'],['body','Body',['m','f']],['height','Height',[1.5,2.05,.01]],['build','Build',[0,1,.01]],['skin','Skin'],['eyes','Eyes']],
  ['Hair & accessories',['hairStyle','Hair','cowlick short fade messy long bun buzz bald'],['hairColor','Hair colour'],['beard','Beard','none stubble short full'],['beardColor','Beard colour'],['hat','Hat','none cap toque trucker'],['hatColor','Hat colour'],['glasses','Glasses','none clear shades']],
  ['Outfit',['top','Top','hoodie tee jacket parka plaid jersey'],['topColor','Top colour'],['topText','Chest text','text'],['bottom','Bottoms','jeans joggers shorts cargo'],['bottomColor','Bottom colour'],['shoes','Footwear','sneakers boots'],['shoeColor','Shoe colour']]
]
function loadLook() {
  try {return JSON.parse(localStorage.getItem(key))??{}} catch {return {}}
}
function persist(look) {
  try {
    localStorage.setItem(key,JSON.stringify({...look,faceImage:look.faceImage?.toDataURL('image/jpeg',.9)??null}))
    return true
  } catch {return false}
}
function square(image) {
  const c=document.createElement('canvas')
  c.width=c.height=384
  c.getContext('2d').drawImage(image,0,0,384,384)
  return c
}
export function showMenu(ctx,{onStart,onLook,wardrobe=false,look:initial}={}) {
  const saved=loadLook(), look={...BECKETT,...ctx.settings?.look,...saved,...initial}
  const data=typeof look.faceImage==='string'?look.faceImage:null
  if(data) look.faceImage=null
  if(typeof document==='undefined') return {look,start:()=>onStart?.(look)}
  ctx.menuOpen=true
  ctx.input?.setBlocked?.(true)
  const root=document.createElement('div')
  root.className='bc menu'
  root.innerHTML='<style>'+base+style+'</style>'+html
  document.body.append(root)
  const $=q=>root.querySelector(q)
  const fields=$('.fields'), photo=$('.photo'), canvas=$('canvas'), video=$('video')
  const zoom=$('.zoomphoto'),rotate=$('.rotate'),use=$('.use'),g=canvas.getContext('2d')
  let online=false
  let source,stream,focusX=0,focusY=0,drag=null,version=0,closed=false
  const preview=()=>{
    if(onLook) onLook({...look})
    else if(ctx.onLook) ctx.onLook({...look})
    else ctx.player?.setLook?.({...look})
    ctx.events?.emit('look',{look})
  }
  function toggle(edit) {
    root.classList.toggle('creating',edit)
    $('.creator').hidden=!edit;$('.title').hidden=edit
    ctx.creating=edit
    ctx.events?.emit('creator',{open:edit})
    if(edit) preview()
  }
  function stopCamera() {
    stream?.getTracks().forEach(track=>track.stop())
    stream=null;video.srcObject=null
  }
  function dismiss() {
    stopCamera();photo.hidden=true;source=null;drag=null;version++
  }
  function close() {
    if(closed) return
    closed=true;dismiss();root.remove()
    window.removeEventListener('keydown',keyHandler)
    window.removeEventListener('pagehide',stopCamera)
    ctx.menuOpen=ctx.creating=false
    ctx.input?.setBlocked?.(false)
    ctx.events?.emit('creator',{open:false})
  }
  function start(cancel=false) {
    if(closed || (!cancel && $('.accept').disabled)) return
    const result=cancel&&initial?initial:{...look,name:look.name.trim()||(look.kid?'Beckett':'Carter')}
    const savedOK=cancel||persist(result)
    if(ctx.settings) ctx.settings.look=result
    close();onStart?.(result)
    if(!savedOK) ctx.events?.emit('toast',{text:'Look saved for this session only',sub:'Device storage unavailable'})
  }
  function keyHandler(e) {
    if(e.key==='Escape') {
      if(!photo.hidden) dismiss()
      else if(wardrobe) start(true)
      else toggle(false)
    }
    if(e.key==='Enter' && !$('.title').hidden && e.target===document.body) start()
  }
  window.addEventListener('keydown',keyHandler)
  window.addEventListener('pagehide',stopCamera)
  root.addEventListener('click',e=>{if(e.target.closest('button')) ctx.audio?.click()})
  // Online: make a character once, then pick a lobby. The game starts only after the lobby lets you in.
  function openLobby() {
    toggle(false);$('.title').hidden=true;preview()
    ctx.net.ui.openLobby({look,saved:!!loadLook().name,onName:n=>{look.name=n;$('[name=name]').value=n;persist({...look})},onCharacter:()=>edit(true),
      onBack:()=>{online=false;toggle(false)},onPlay:()=>{look.name=ctx.net.name;start()}})
  }
  function edit(net) {online=net;$('.accept').textContent=net?'Save and pick a lobby':'Start playing';toggle(true)}
  $('.online').onclick=()=>{if(loadLook().name) {online=true;openLobby()} else {look.name='';$('[name=name]').value='';edit(true)}}
  if(new URLSearchParams(location.search).has('crew')) $('.online').textContent='Join your crew　↗'
  $('.custom').onclick=()=>edit(false)
  if(ctx.player?.mauled) {$('.custom').disabled=true;$('.custom').textContent='Look locked by the cats'}
  $('.cancel').onclick=()=>wardrobe?start(true):online&&loadLook().name?openLobby():(online=false,toggle(false))
  $('.playgame').onclick=()=>start()
  $('.accept').onclick=()=>{if(!online||wardrobe) return start();if(look.name.trim()) persist(look);openLobby()}
  if(wardrobe) {$('.accept').textContent='Wear this';$('.cancel').textContent='Cancel'}
  const inputs=[]
  function become(who) {
    let old={}
    if(who===DEFAULT_LOOK) try {old=JSON.parse(localStorage.getItem(carterKey))??{}} catch {}
    for(const k of Object.keys(look)) delete look[k]
    Object.assign(look,who,old,{faceImage:null,kid:who.kid})
    for(const refresh of inputs) refresh()
    preview()
  }
  for(const [title,...rows] of groups) {
    const group=document.createElement('fieldset')
    group.innerHTML='<legend class="tag">'+title+'</legend>'
    fields.append(group)
    for(const [k,label,options] of rows) {
      const wrap=document.createElement('label'),caption=document.createElement('span')
      const range=typeof options?.[0]==='number', select=options && !range && options!=='text'
      const el=document.createElement(select?'select':'input')
      if(select) {
        for(const v of typeof options==='string'?options.split(' '):options)
          el.add(new Option(v==='m'?'Masculine':v==='f'?'Feminine':v[0].toUpperCase()+v.slice(1),v))
      } else if(range) {
        el.type='range';[el.min,el.max,el.step]=options
      } else {
        el.type=options??'color'
        if(options==='text') el.maxLength=k==='topText'?16:28
      }
      el.name=k
      const captionText=()=>{caption.textContent=label+(k==='height'?' · '+(+el.value).toFixed(2)+' m':k==='build'?' · '+Math.round(el.value*100)+'%':'')}
      inputs.push(()=>{
        if(k==='height') [el.min,el.max]=look.kid?[1.1,1.6]:options
        el.value=look[k]??'';captionText()
      })
      inputs.at(-1)()
      el.oninput=()=>{look[k]=range?+el.value:el.value;captionText();preview()}
      wrap.append(caption,el);group.append(wrap)
    }
    if(title==='Play as') {
      const box=document.createElement('div');box.className='actions'
      for(const who of [BECKETT,DEFAULT_LOOK]) {
        const b=document.createElement('button');b.type='button';b.className='as-'+who.name.toLowerCase();b.textContent=who.name
        b.onclick=()=>become(who);box.append(b)
      }
      group.append(box)
    }
    if(title==='Profile') {
      const box=document.createElement('div')
      box.innerHTML=`<div class="actions"><button class="file">Use my photo</button><button class="camera">Camera</button><button class="remove">Remove</button></div>
      <input type="file" accept="image/*" hidden><p class="small">Your photo stays on this device. Only the crop is saved.</p><p class="error note" role="status"></p>`
      group.append(box)
    }
  }
  const file=$('[type=file]'),note=$('.note')
  function redraw() {
    if(!source) return
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
    const r=+rotate.value*Math.PI/180,s=384/Math.min(w,h)*zoom.value
    const c=Math.cos(r),sn=Math.sin(r)
    const u=Math.max(192-w*s/2,Math.min(w*s/2-192,focusX*c+focusY*sn))
    const v=Math.max(192-h*s/2,Math.min(h*s/2-192,-focusX*sn+focusY*c))
    focusX=u*c-v*sn;focusY=u*sn+v*c
    g.fillStyle=look.skin;g.fillRect(0,0,384,384)
    g.save();g.translate(192+focusX,192+focusY);g.rotate(r);g.scale(s,s)
    g.drawImage(source,-w/2,-h/2,w,h);g.restore()
  }
  function crop(image) {
    source=image;zoom.value=1;rotate.value=0;focusX=focusY=0
    photo.hidden=false;video.hidden=true;canvas.hidden=$('.tools').hidden=false
    use.textContent='Use photo';use.disabled=false;$('.crop .error').textContent=''
    redraw()
  }
  zoom.oninput=rotate.oninput=redraw
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}}
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return
    const scale=384/canvas.clientWidth
    focusX+=(e.clientX-drag.x)*scale;focusY+=(e.clientY-drag.y)*scale
    drag.x=e.clientX;drag.y=e.clientY;redraw()
  }
  canvas.onlostpointercapture=()=>{drag=null}
  $('.file').onclick=()=>{file.value='';file.click()}
  file.onchange=async()=>{
    const f=file.files?.[0]
    if(!f) return
    const id=++version,img=new Image(),url=URL.createObjectURL(f)
    try {
      img.src=url;await img.decode()
      if(id===version) {crop(img);note.textContent=''}
    } catch {note.textContent='Couldn’t open this photo. Try a JPEG or PNG.'}
    finally {URL.revokeObjectURL(url)}
  }
  $('.camera').onclick=async()=>{
    const id=++version
    photo.hidden=video.hidden=false;canvas.hidden=$('.tools').hidden=true
    use.textContent='Take photo';use.disabled=true;$('.crop .error').textContent=''
    try {
      const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
      if(id!==version) {camera.getTracks().forEach(t=>t.stop());return}
      stream=camera;video.srcObject=camera;await video.play()
      if(id===version) use.disabled=false
    } catch {
      if(id===version) {dismiss();note.textContent='Camera unavailable. Choose a photo from this device instead.'}
    }
  }
  use.onclick=()=>{
    if(stream) {
      if(!video.videoWidth) return
      const c=document.createElement('canvas')
      c.width=video.videoWidth;c.height=video.videoHeight
      const context=c.getContext('2d');context.translate(c.width,0);context.scale(-1,1);context.drawImage(video,0,0)
      stopCamera();crop(c);return
    }
    if(!source) return
    look.faceImage=square(canvas)
    dismiss();preview();note.textContent='Photo applied. Save your look to keep it.'
  }
  $('.discard').onclick=dismiss
  $('.remove').onclick=()=>{version++;look.faceImage=null;preview();note.textContent='Photo removed.'}
  toggle(wardrobe)
  if(data?.startsWith('data:image/')) {
    const img=new Image(),id=version
    $('.playgame').disabled=$('.accept').disabled=true
    const ready=()=>{$('.playgame').disabled=$('.accept').disabled=false}
    img.onload=()=>{ready();if(id===version) {look.faceImage=square(img);preview()}}
    img.onerror=()=>{ready();note.textContent='Couldn’t restore the previous photo.'}
    img.src=data
  }
  return {look,start,close,element:root}
}
