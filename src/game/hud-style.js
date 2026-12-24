// One look for every screen: condensed bold display type, clean text, Seven Sundays green (#263b32), prairie gold.
// "BC Display" and "BC Label" are system fonts, picked in src/shell.html.
export default `
.bc{--ink:#0b1511;--green:#263b32;--gold:#f3b94f;--mint:#8fdcb0;--paper:#f7f2e6;--dim:#b7c3ba;--red:#ff5d4a;--line:#ffffff1f;
--disp:"BC Display","Avenir Next Condensed",Bahnschrift,"Roboto Condensed","sans-serif-condensed","Arial Narrow",Impact,sans-serif;
--lab:"BC Label","Avenir Next Condensed",Bahnschrift,"Roboto Condensed","sans-serif-condensed","Arial Narrow",sans-serif;
--gap:clamp(14px,2.2vw,40px);--glass:linear-gradient(180deg,#15261ff0,#0b1612f2);--ease:cubic-bezier(.2,.8,.2,1);
color:var(--paper);font:500 15px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;position:fixed;inset:0;z-index:30;pointer-events:none;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.bc *{box-sizing:border-box}.bc [hidden],.bc[hidden]{display:none!important}
.bc button,.bc select,.bc input{font:inherit;accent-color:var(--gold);min-width:0;touch-action:manipulation}
.bc button,.bc select{border:0;border-radius:3px;color:var(--paper);background:#ffffff17;padding:10px 18px;cursor:pointer;transition:background .14s,color .14s,transform .14s var(--ease)}
.bc button{font:700 17px/1.15 var(--lab);letter-spacing:.045em;text-transform:uppercase}
.bc button:hover,.bc button:focus-visible{background:var(--paper);color:var(--ink);outline:0}
.bc button:focus-visible,.bc select:focus-visible,.bc input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.bc button:active{transform:scale(.97)}
.bc .primary{background:var(--gold);color:var(--ink)}
.bc .primary:hover,.bc .primary:focus-visible{background:#ffd37f}
.bc button:disabled{opacity:.42;cursor:default;background:#ffffff12;color:var(--paper);transform:none}
.bc .tag{font:700 13px/1.2 var(--lab);text-transform:uppercase;letter-spacing:.13em;color:var(--gold)}
.bc .glass{background:var(--glass);border-radius:4px;box-shadow:0 10px 34px #02080566,inset 0 1px #ffffff14}
.bc h2{font:900 clamp(34px,4.4vw,54px)/.95 var(--disp);text-transform:uppercase;letter-spacing:-.005em;margin:5px 0 20px}
.bc kbd{display:inline-grid;place-items:center;min-width:1.75em;height:1.75em;padding:0 .42em;border-radius:4px;background:var(--paper);color:var(--ink);font:700 15px/1 var(--lab);text-transform:none;letter-spacing:.02em;box-shadow:0 2px #a9a18e;vertical-align:middle}
.bc kbd.pad{border-radius:50%;width:1.75em;padding:0;color:#fff;box-shadow:0 0 0 2px #0b1511,0 0 0 3px #ffffff70}
.bc kbd.pad.A{background:#3f9b46}.bc kbd.pad.B{background:#cf3b35}.bc kbd.pad.X{background:#2c6fc0}.bc kbd.pad.Y{background:#dfa71c}
.bc input[type=range]{appearance:none;-webkit-appearance:none;background:none;height:26px;width:100%;cursor:pointer;margin:0}
.bc input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:#ffffff33}
.bc input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:#ffffff33}
.bc input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:22px;margin-top:-9px;border-radius:2px;background:var(--gold);box-shadow:0 0 0 3px #0f1d17}
.bc input[type=range]::-moz-range-thumb{width:10px;height:22px;border:0;border-radius:2px;background:var(--gold);box-shadow:0 0 0 3px #0f1d17}
.bc input[type=checkbox]{appearance:none;-webkit-appearance:none;width:46px;height:24px;border-radius:12px;background:#ffffff2b;position:relative;cursor:pointer;margin:0;justify-self:end;transition:background .15s}
.bc input[type=checkbox]:after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:var(--paper);transition:transform .18s var(--ease)}
.bc input[type=checkbox]:checked{background:var(--gold)}.bc input[type=checkbox]:checked:after{transform:translateX(22px);background:var(--ink)}
.bc select{appearance:none;-webkit-appearance:none;width:100%;padding:8px 30px 8px 12px;font-weight:600;background:#ffffff14 linear-gradient(45deg,#0000 50%,var(--gold) 50%) no-repeat right 15px center/6px 6px;background-image:linear-gradient(45deg,#0000 50%,var(--gold) 50%),linear-gradient(-45deg,#0000 50%,var(--gold) 50%);background-position:right 16px center,right 11px center;background-size:5px 5px;background-repeat:no-repeat}
.bc select:hover{background-color:#ffffff26}.bc select option{color:#0b1511;background:#f7f2e6}

.bc .stats{position:absolute;right:var(--gap);top:var(--gap);display:grid;justify-items:end;gap:5px;text-shadow:0 1px 2px #000a,0 2px 14px #0009}
.bc .stats .cash{font:900 clamp(30px,2.9vw,44px)/.9 var(--disp);letter-spacing:.005em}
.bc .stats .clock{font:700 19px/1 var(--lab);letter-spacing:.07em}.bc .stats:before{content:"";position:absolute;z-index:-1;inset:-70px -70px -40px -130px;background:radial-gradient(closest-side at 62% 44%,#07100c5c,#07100c2e 50%,#07100c00)}
.bc .stars{display:flex;gap:4px;align-items:center;margin-top:5px;transition:opacity .4s,transform .4s var(--ease);filter:drop-shadow(0 1px 4px #000a)}
.bc .stars.calm{opacity:0;transform:translateX(14px)}
.bc .stars span{font:700 13px/1 var(--lab);letter-spacing:.13em;text-transform:uppercase;margin-right:6px}
.bc .stars i{width:26px;height:26px;background:#0a1310b8;clip-path:polygon(50% 0,62% 34%,98% 35%,69% 57%,80% 92%,50% 71%,20% 92%,31% 57%,2% 35%,38% 34%)}
.bc .stars i.on{background:var(--gold);animation:bcPop .35s var(--ease)}
.bc .stats .search{color:var(--paper)}
.bc .seek i.on{animation:bcPulse .5s steps(2,jump-none) infinite alternate}
@keyframes bcPulse{from{background:var(--gold)}to{background:#f7f2e6}}@keyframes bcPop{from{transform:scale(1.9);opacity:0}}
@keyframes bcIn{from{opacity:0;transform:translateX(-22px)}}@keyframes bcDrop{from{opacity:0;transform:translate(-50%,-14px)}}

.bc .objective{position:absolute;left:var(--gap);top:var(--gap);width:min(430px,50vw);padding:13px 60px 15px 18px;background:linear-gradient(90deg,#0b1612e8,#0b1612b8 55%,#0b161200);border-radius:0;box-shadow:inset 4px 0 var(--gold);animation:bcIn .45s var(--ease)}
.bc .objective .goal{font-size:clamp(15px,1.25vw,19px);line-height:1.32;font-weight:600;margin-top:4px;text-shadow:0 1px 3px #0008}
.bc .timer{font:900 clamp(26px,2.4vw,38px)/1 var(--disp);color:var(--paper);margin-top:7px}.bc .timer:empty{display:none}

.bc .nav{position:absolute;bottom:var(--gap);left:var(--gap);width:clamp(196px,20vw,316px)}
.bc .mini{position:relative;display:block;width:100%;aspect-ratio:1.42;overflow:hidden;border-radius:5px 5px 0 0;background:#18231e;pointer-events:auto;cursor:pointer;touch-action:none;box-shadow:0 10px 30px #0007;isolation:isolate}
.bc .mini:after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px #0b1511cc,inset 0 0 26px #0b1511b0;background:linear-gradient(#0b1511b0,#0b151100 34%);pointer-events:none;z-index:1}
.bc .mini canvas{position:absolute;display:block;pointer-events:none}.bc .mini .pins{inset:0;width:100%;height:100%;z-index:2}
.bc .vitals{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:4px;background:#0b1511e6;border-radius:0 0 5px 5px}
.bc .vitals i{display:block;height:7px;background:#ffffff24;overflow:hidden;border-radius:1px}
.bc .vitals b{display:block;height:100%;background:#7fc79a;transform-origin:left;transition:transform .2s,background .3s}.bc .vitals i+i b{background:var(--gold)}
.bc .vitals.hurt i:first-child b{background:var(--red);animation:bcHurt .5s infinite alternate}@keyframes bcHurt{to{opacity:.45}}
.bc .place{position:absolute;bottom:calc(100% + 12px);transition:opacity .6s;width:max-content;max-width:48vw;text-shadow:0 1px 2px #000b,0 2px 16px #000b}
.bc .street{font:900 clamp(26px,2.7vw,42px)/.95 var(--disp);text-transform:uppercase;margin-top:3px}

.bc .speed{position:absolute;bottom:calc(var(--gap) - 12px);right:var(--gap);width:clamp(142px,13.5vw,204px);aspect-ratio:1;background:radial-gradient(closest-side,#0b1612d9 72%,#0b161200 100%);border-radius:50%;box-shadow:none;display:block;text-align:center}
.bc .speed svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.bc .speed path{fill:none;stroke:#ffffff30;stroke-width:9}.bc .speed .ticks{stroke-width:7;stroke:#f7f2e68c;stroke-dasharray:.5 8.59}
.bc .speed .needle{stroke:var(--gold);stroke-dasharray:0 400;transition:stroke-dasharray .12s linear}
.bc .speed b{position:absolute;left:0;right:0;top:29%;font:900 clamp(50px,5.1vw,78px)/.85 var(--disp);letter-spacing:-.01em}
.bc .speed .unit{position:absolute;left:0;right:0;top:66%;color:var(--dim);font-size:12px}
.bc .speed .gear{position:absolute;left:0;right:0;bottom:5%;font:700 20px/1 var(--lab);letter-spacing:.06em;color:var(--gold)}

.bc .center{position:absolute;left:50%;transform:translateX(-50%);text-align:center;width:max-content}
.bc .say{bottom:15.5%;max-width:min(58vw,760px);padding:7px 16px;border-radius:3px;background:#07100ca8;font-size:clamp(16px,1.42vw,23px);line-height:1.35;font-weight:500;text-shadow:0 1px 2px #000}
.bc .prompt{bottom:6%;padding:9px 20px 9px 14px;max-width:56vw;font:700 clamp(17px,1.45vw,22px)/1.25 var(--lab);letter-spacing:.035em;animation:bcRise .25s var(--ease);background:#0b1612e0}
.bc .prompt kbd{margin:-2px 0}.bc .prompt s{font-size:0;letter-spacing:.6em;text-decoration:none;display:inline-block;width:10px}
@keyframes bcRise{from{opacity:0;transform:translate(-50%,10px)}}
.bc .toast{top:17%;padding:12px 30px 13px;max-width:62vw;min-width:240px;background:linear-gradient(90deg,#0b161200,#0b1612e8 18% 82%,#0b161200);box-shadow:none;border-radius:0;animation:bcDrop .4s var(--ease)}
.bc .toast:after{content:"";display:block;width:52px;height:3px;background:var(--gold);margin:8px auto 0}
.bc .play:has(.pass:not([hidden])) .toast{opacity:0}.bc .toast .tag{display:block}.bc .toast strong{display:block;font:900 clamp(24px,2.3vw,36px)/1.02 var(--disp);text-transform:uppercase;margin-top:3px}
.bc .pass{top:25%;width:100%;padding:26px 20px 28px;background:linear-gradient(90deg,#0b161200,#0b1612e6 24% 76%,#0b161200);animation:bcDrop .5s var(--ease)}
.bc .pass .tag{font-size:clamp(14px,1.4vw,20px)}
.bc .pass strong{display:block;font:900 clamp(40px,7.4vw,112px)/.9 var(--disp);text-transform:uppercase;margin:6px 0 10px}
.bc .pass span{font:700 clamp(20px,2.3vw,34px)/1 var(--lab);color:var(--gold);letter-spacing:.03em}
.bc .cinema{position:absolute;inset:0;background:radial-gradient(ellipse at center,#0a130f66,#050a08ee);display:grid;place-content:center;text-align:center;backdrop-filter:grayscale(1) contrast(1.1) blur(2px);border-block:11vh solid #050a08;animation:bcFade .5s both var(--ease)}
.bc .cinema b{font:900 clamp(64px,13vw,210px)/.86 var(--disp);text-transform:uppercase;color:var(--paper);text-shadow:0 8px 50px #000}
.bc .cinema .tag{font-size:clamp(14px,1.7vw,24px);margin-top:16px}
@keyframes bcFade{from{opacity:0;transform:scale(1.08)}}

.bc .sheet{position:absolute;inset:0;background:linear-gradient(90deg,#08110df2,#08110dc4 60%,#08110d8c);pointer-events:auto;display:grid;place-items:center;backdrop-filter:blur(10px) saturate(.8);animation:bcVeil .2s}
@keyframes bcVeil{from{opacity:0}}
.bc .panel{padding:clamp(18px,3.4vw,36px);width:min(94vw,540px);max-height:94dvh;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff40 #0000}
.bc .panel label{display:grid;grid-template-columns:1fr 1.15fr;align-items:center;gap:12px;min-height:44px;margin:0;border-top:1px solid var(--line);font-weight:600}
.bc .panel.paused{width:min(95vw,1080px);display:grid;grid-template-rows:auto auto auto 1fr;padding-block:clamp(14px,2.4vh,30px);grid-template-columns:1fr 1.12fr;column-gap:clamp(24px,4.4vw,64px);background:none;box-shadow:none}
.bc .paused>.head{grid-column:1/-1}.bc .paused>.controls{grid-column:2;grid-row:2/span 3}.bc .paused h2{font-size:clamp(40px,min(6.4vw,11vh),84px);margin-bottom:16px}
.bc .controls{display:grid;align-content:start;font-size:14px;color:var(--dim)}
.bc .controls div{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:clamp(27px,4.1vh,34px);border-top:1px solid var(--line)}
.bc .controls span{white-space:nowrap}.bc .controls kbd{font-size:12px;box-shadow:none;background:#ffffff21;color:var(--paper);margin-left:4px}
.bc .controls p{margin:9px 0 0;font-size:12.5px;line-height:1.55;border-top:1px solid var(--line);padding-top:9px}.bc .controls strong{color:var(--gold);font-weight:600}
.bc .credit{font-size:11px;color:#b7c3ba9c;line-height:1.5;margin:14px 0 0}
.bc .actions{display:flex;flex-wrap:wrap;gap:8px}.bc .paused .actions{margin-top:22px}.bc .paused .actions button{padding:13px 26px;font-size:20px}

.bc .atlas{position:absolute;inset:0;pointer-events:auto;background:#18231e;animation:bcVeil .2s}
.bc .atlas:after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 150px #06100ccc}
.bc .bigmap{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}
.bc .maptitle,.bc .mapkeys,.bc .zoom{position:absolute;padding:14px 18px;z-index:1}
.bc .maptitle{top:var(--gap);left:var(--gap);pointer-events:none;color:var(--dim);font-size:13px}.bc .maptitle strong{display:block;font:900 clamp(28px,3vw,44px)/.95 var(--disp);text-transform:uppercase;color:var(--paper);margin:3px 0 6px}
.bc .mapkeys{left:var(--gap);bottom:var(--gap);max-width:76vw;display:flex;flex-wrap:wrap;gap:4px 18px;font:700 15px/1.3 var(--lab);letter-spacing:.05em;text-transform:uppercase}
.bc .mapkeys i{display:inline-block;width:10px;height:10px;margin-right:8px;background:var(--c);transform:rotate(45deg)}.bc .mapkeys i.o{border-radius:50%}
.bc .mapkeys .distance{color:var(--gold)}.bc .mapkeys .distance:empty{display:none}
.bc .zoom{top:var(--gap);right:var(--gap);display:grid;gap:5px;padding:6px}.bc .zoom button{padding:11px 16px}

.bc .touch{display:none;position:absolute;inset:0;touch-action:none}
@media (any-pointer:coarse){
.bc .touch{display:block}.bc .touch [data-control]{pointer-events:auto;touch-action:none;-webkit-touch-callout:none}
.bc .look{position:absolute;right:0;top:12%;height:88%;width:60%}
.bc .stick{display:grid;place-items:center;position:absolute;bottom:max(22px,env(safe-area-inset-bottom));left:22px;width:118px;height:118px;border-radius:50%;border:2px solid #ffffff52;background:radial-gradient(closest-side,#0b151170,#0b151128)}
.bc .stick i{width:50px;height:50px;background:#f7f2e6d9;border-radius:50%;box-shadow:0 3px 12px #0007}
.bc .bank{position:absolute;display:flex;justify-content:end;flex-wrap:wrap-reverse;gap:8px;width:204px;right:12px;bottom:max(18px,env(safe-area-inset-bottom))}
.bc .touch .bank button{width:62px;height:62px;padding:0;border-radius:50%;background:#0b1511a8;box-shadow:inset 0 0 0 2px #ffffff4d;font-size:15px;letter-spacing:.02em;backdrop-filter:none}
.bc .touch .bank button:active{background:var(--gold);color:var(--ink)}.bc .touch .bank [data-control=enter]{background:var(--gold);color:var(--ink);box-shadow:none}
.bc .touch .bank [data-control=interact]{box-shadow:inset 0 0 0 2px var(--gold)}
.bc .nav{bottom:158px;width:158px}.bc .speed{bottom:240px;width:112px;right:14px}.bc .speed b{font-size:40px}.bc .speed .unit{font-size:10px}.bc .speed .gear{font-size:15px}
.bc .prompt{bottom:34%;max-width:62vw}.bc .say{bottom:44%}
.bc .touchmenu{position:absolute;right:12px;top:122px;width:44px;height:44px;padding:0;display:grid;place-items:center;border-radius:50%;background:#0b1511a8}
.bc .touchmenu i{width:14px;height:16px;border-inline:5px solid currentColor}
}
@media(max-width:680px),(max-height:510px){
.bc{font-size:13px;--gap:12px}.bc .pass{top:27%}.bc .stats .cash{font-size:28px}.bc .stats .clock{font-size:15px}.bc .stars i{width:20px;height:20px}.bc .stars span{display:none}
.bc .objective{padding:9px 34px 10px 13px;width:min(430px,62vw)}.bc .toast{top:17%;max-width:92vw}.bc .say{max-width:88vw}
.bc .maptitle{max-width:60vw;padding:10px 13px}.bc .tag{font-size:12px}.bc .mapkeys{font-size:13px;padding:10px 13px}
.bc .street{font-size:24px}
}
@media(any-pointer:coarse) and (max-width:680px){.bc .prompt{bottom:352px;max-width:88vw}.bc .say{bottom:414px}.bc .speed{bottom:238px}.bc .street{font-size:21px;white-space:nowrap}}
@media(max-width:760px){.bc .panel.paused{display:block;padding:18px}.bc .paused .controls{margin-top:16px}.bc .paused .actions{position:sticky;bottom:-18px;padding:12px 0 14px;margin-top:8px;background:linear-gradient(#0b151100,#0b1511 30%)}.bc .paused .actions button{flex:1;padding:14px 10px;font-size:18px}}
@media(any-pointer:coarse) and (max-height:520px){
.bc .nav{width:132px;bottom:152px}.bc .place{display:none}.bc .speed{bottom:142px;right:12px;width:92px}.bc .speed b{font-size:32px}
.bc .stick{width:108px;height:108px}.bc .touchmenu{top:106px;width:40px;height:40px}.bc .objective{width:37vw}.bc .toast{left:52%}.bc .say{bottom:30%;max-width:50vw}.bc .prompt{bottom:12%;left:46%;max-width:36vw;font-size:15px;padding:7px 14px}
.bc .bank{width:264px}.bc .touch .bank button{width:56px;height:56px;font-size:14px}
}
@media(prefers-reduced-motion:reduce){.bc *{animation-duration:.01s!important;transition-duration:.01s!important}}
`
