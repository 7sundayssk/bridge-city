export default `
.bc{--ink:#151729;--plum:#30283c;--gold:#ffcb86;--mint:#82ead8;--paper:#fff5de;color:var(--paper);font:600 15px/1.36 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;position:fixed;inset:0;z-index:30;pointer-events:none;user-select:none;font-variant-numeric:tabular-nums;--gap:clamp(14px,2.4vw,42px);--glass:linear-gradient(117deg,#17192cf2,#32273bf0)}
.bc *{box-sizing:border-box}.bc [hidden],.bc[hidden]{display:none!important}
.bc button,.bc select,.bc input{font:inherit;accent-color:var(--gold);min-width:0}
.bc button,.bc select{border:1px solid #ffefcd42;border-radius:9px;color:var(--paper);background:#302c42;padding:10px 16px;cursor:pointer}
.bc button:hover,.bc button:focus-visible{background:#56405a;outline:1px solid var(--gold)}
.bc .tag{font-size:11px;text-transform:uppercase;letter-spacing:.17em;color:var(--gold);font-weight:800}
.bc .glass{background:var(--glass);border:1px solid #ffe5c733;box-shadow:0 7px 22px #110f2538;border-radius:14px}
.bc .stats{position:absolute;right:var(--gap);top:var(--gap);text-align:right;padding:11px 16px;font-size:14px}
.bc .stars{display:flex;align-items:flex-end;justify-content:flex-end;height:19px;color:#ff9d8a}.bc .stars span{font:700 10px system-ui;letter-spacing:.09em;opacity:.75;margin-right:8px;line-height:1}.bc .stars i{width:17px;height:11px;margin-left:-2px;box-sizing:border-box;border:2px solid currentColor;border-bottom:0;border-radius:9px 9px 0 0;opacity:.38}.bc .stars i.on{background:currentColor;opacity:1}
.bc .seek{animation:bcPulse .84s ease-in-out infinite alternate}
@keyframes bcPulse{to{opacity:.4;color:#f58d99}}
.bc .cash{color:var(--mint);font-size:19px;margin-left:18px}
.bc .objective{position:absolute;left:var(--gap);top:var(--gap);max-width:min(410px,51vw);padding:13px 18px;border-left:4px solid var(--gold)}
.bc .timer{color:var(--mint);font-weight:800}
.bc .nav{position:absolute;bottom:var(--gap);left:var(--gap);width:clamp(178px,19vw,288px)}
.bc .mini{display:block;width:100%;aspect-ratio:1.32;border:2px solid #ffdeb98a;border-radius:23px;box-shadow:0 5px 24px #18132d66;pointer-events:auto;cursor:pointer;touch-action:none}
.bc .place{position:absolute;bottom:calc(100% + 10px);text-shadow:0 2px 7px #100e20,0 1px 3px #100e20;transition:opacity .6s;width:max-content;max-width:48vw}
.bc .street{font:italic 800 clamp(18px,2vw,28px)/1.1 Georgia,serif}
.bc .speed{position:absolute;bottom:var(--gap);right:var(--gap);padding:9px 19px;display:flex;align-items:center;gap:13px}
.bc .speed b{font-size:42px;line-height:1;letter-spacing:-.05em}.bc .gear{color:var(--mint);text-align:right}
.bc .center{position:absolute;left:50%;transform:translateX(-50%);text-align:center;width:max-content}
.bc .say{bottom:15%;max-width:min(55vw,690px);background:#141426df;padding:8px 16px;border-radius:7px;font-size:clamp(15px,1.31vw,21px);font-weight:500}
.bc .prompt{bottom:5%;padding:10px 18px;max-width:52vw;color:var(--gold)}
.bc .toast{top:15%;padding:13px 24px;max-width:60vw;transition:opacity .35s}
.bc .toast strong{display:block;font-size:19px}
.bc .pass{top:23%;max-width:96vw;width:620px;padding:20px;background:linear-gradient(90deg,transparent,#221c35ee 20% 80%,transparent);border-block:1px solid #ffca8655}
.bc .pass strong{display:block;font:italic bold clamp(29px,5vw,60px) Georgia;color:var(--gold)}
.bc .cinema{position:absolute;inset:0;background:radial-gradient(ellipse,#33213972,#130f23e8);display:grid;place-content:center;text-align:center;backdrop-filter:grayscale(1) blur(2px);border-block:10vh solid #100f1b;animation:bcFade .36s both}
.bc .cinema b{font:italic bold clamp(40px,8vw,120px)/1.2 Georgia;color:#ffe3c2}
.bc .cinema .tag{font-size:clamp(12px,1.5vw,21px)}
@keyframes bcFade{from{opacity:0;transform:scale(1.06)}}
.bc .sheet{position:absolute;inset:0;background:#171729ae;pointer-events:auto;display:grid;place-items:center;backdrop-filter:blur(7px)}
.bc .panel{padding:clamp(18px,4vw,38px);width:min(92vw,520px);max-height:92dvh;overflow:auto}
.bc h2{font:italic bold 34px Georgia,serif;margin:5px 0 18px}
.bc .panel label{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:10px;margin:10px 0}
.bc .panel select{padding:6px}.bc .controls{font-size:13px;color:#eadfce;line-height:1.8;margin:18px 0}
.bc .credit{font-size:11px;font-weight:500;color:#d9cfd6b8;line-height:1.5;margin:14px 0 0}
.bc .actions{display:flex;flex-wrap:wrap;gap:8px}.bc .primary{background:var(--gold);color:var(--ink);font-weight:800}
.bc .primary:hover,.bc .primary:focus-visible{background:#ffe5bc}
.bc .atlas{position:absolute;inset:0;pointer-events:auto;background:#171927}
.bc .bigmap{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}
.bc .maptitle,.bc .mapkeys,.bc .zoom{position:absolute;padding:14px 18px}
.bc .maptitle{top:var(--gap);left:var(--gap);pointer-events:none}
.bc .mapkeys{left:var(--gap);bottom:var(--gap);max-width:76vw;font-size:13px}
.bc .zoom{top:var(--gap);right:var(--gap);display:grid;gap:8px;padding:7px}
.bc .touch{display:none;position:absolute;inset:0;touch-action:none}
@media (any-pointer:coarse){
.bc .touch{display:block}.bc .touch [data-control]{pointer-events:auto;touch-action:none;-webkit-touch-callout:none}
.bc .look{position:absolute;right:0;top:12%;height:88%;width:60%}
.bc .stick{display:grid;place-items:center;position:absolute;bottom:22px;left:24px;width:112px;height:112px;border-radius:50%;border:2px solid #fff2df55;background:#19182d50}
.bc .stick i{width:47px;height:47px;background:#ffdaab88;border:1px solid #ffe9c3;border-radius:50%}
.bc .bank{position:absolute;display:flex;justify-content:end;flex-wrap:wrap-reverse;gap:7px;width:220px;right:12px;bottom:18px}
.bc .touch button{background:#19182dc9;border-radius:20px;padding:11px 14px;font-size:13px}
.bc .nav{bottom:154px;width:142px}.bc .speed{bottom:165px}.bc .prompt{bottom:34%;max-width:48vw}.bc .say{bottom:46%}
.bc .touchmenu{position:absolute;right:12px;top:95px}
}
@media(max-width:680px),(max-height:510px){
.bc{font-size:12px;--gap:10px}.bc .stats{padding:7px 9px}.bc .stars{height:15px}.bc .cash{font-size:14px;margin-left:8px}
.bc .objective{padding:8px 10px}.bc .toast{top:23%;padding:8px 14px}.bc .toast strong{font-size:15px}
.bc .speed{padding:7px 10px}.bc .speed b{font-size:30px}.bc .say{max-width:80vw}
.bc .maptitle{max-width:64vw}.bc .tag{font-size:10px}.bc .mapkeys{font-size:11px;padding:9px}
}
@media(any-pointer:coarse) and (max-height:520px){
.bc .nav{width:108px;bottom:138px}.bc .place{display:none}.bc .speed{bottom:126px;right:12px}
.bc .touchmenu{top:66px}.bc .say{bottom:32%;max-width:53vw}.bc .prompt{bottom:14%;left:44%;max-width:36vw;font-size:12px;padding:7px 12px}.bc .bank{width:275px}
}
`
