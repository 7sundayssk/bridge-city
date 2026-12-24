// The house for public builds (PUBLIC=1 node tools/build.mjs): there is none. Same outside shape as home.js, so the rest of the game needs no special cases.
const none=()=>{};
export class Home{
  constructor(){this.inside=false;this.moving=false;this.house=null;this.hang={lobby:none,drawBoard:none,heard:none,note:none,crowd:none,update:none};
    this.fade=document.createElement('div');this.fade.style.cssText='position:fixed;inset:0;z-index:60;background:#120e0c;opacity:0;pointer-events:none;transition:opacity .3s';document.body.append(this.fade)}
  static clearLot(){}
  onMenu(){}
  async black(on){this.fade.style.opacity=on?1:0;await new Promise(r=>setTimeout(r,on?320:60))}
  async enter(){return false}
  async leave(){}
  tick(){}
  update(){}
}
