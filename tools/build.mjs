import {build,transformSync} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync,cpSync,readdirSync,rmSync} from 'fs';import {execFileSync} from 'child_process';import path from 'path';
const strict=process.argv.includes('--ship'),root=process.cwd();
// one three for everyone (three/webgpu shares its core classes). While builders are at work: a graphics-2 file that is missing counts as empty, one that does not parse is read from the last commit.
const g2={name:'g2',setup(b){b.onResolve({filter:/^three$/},a=>b.resolve('three/webgpu',{resolveDir:root,kind:a.kind}));if(strict)return;
  b.onResolve({filter:/^\.\.?\/.*\.js$/},a=>{const f=path.resolve(a.resolveDir,a.path);if(!existsSync(f)&&f.includes('/src/')){console.log('MISSING',path.relative(root,f),'<-',path.relative(root,a.importer));return{path:f,namespace:'empty'}}});
  b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:'export{}'}));
  b.onLoad({filter:/\/src\/.*\.js$/},a=>{const c=readFileSync(a.path,'utf8');try{transformSync(c);return{contents:c}}catch(e){const rel=path.relative(root,a.path);console.log('BROKEN',rel,e.message.split('\n')[1]||'');try{return{contents:execFileSync('git',['show','HEAD:'+rel],{encoding:'utf8',maxBuffer:3e7})}}catch{return{contents:'export{}'}}}})}};
// PUBLIC=1: a build for a page anybody can open. Leaves out what belongs to private people: the family house, the kid character, the detailed school.
const only=(c,a,b)=>{if(!c.includes(a))throw new Error('public build: text not found: '+a.slice(0,50));return c.replace(a,b)};
const PUB={name:'public',setup(b){if(!process.env.PUBLIC)return;b.onResolve({filter:/game\/home\.js$|^\.\/home\.js$/},a=>({path:path.resolve('src/game/home-public.js')}));
  b.onLoad({filter:/\/src\/(people\/character|world\/school|game\/menu|game\/hud|vehicles\/models)\.js$/},a=>{let c=readFileSync(a.path,'utf8');
    if(a.path.endsWith('character.js')){const i=c.indexOf('export const BECKETT = {'),j=c.indexOf('};',i);if(i<0||j<0)throw Error('PUBLIC: no BECKETT in character.js');c=c.slice(0,i)+'export const BECKETT = DEFAULT_LOOK;'+c.slice(j+2)}
    if(a.path.endsWith('school.js'))c=only(c,'if(!this.b){this.off=true;return}','this.off=true;this.exit={x:6990,z:-1990,heading:0};return;');
    if(a.path.endsWith('menu.js'))c=only(only(c,"look.kid?'Beckett':'Carter'","'Carter'"),'[BECKETT,DEFAULT_LOOK]','[DEFAULT_LOOK]');
    if(a.path.endsWith('models.js'))c=only(c,"const EXT='.bin'","const EXT='.json'");
    if(a.path.endsWith('hud.js'))c=only(c,"'Beckett'","'Carter'");return{contents:c}})}};
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!process.argv.includes('--dev'),format:'esm',target:'es2022',write:false,legalComments:'none',logLevel:'error',loader:{'.json':'json'},plugins:[PUB,g2]});
let js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
const city=readFileSync('data/city.bin.gz').toString('base64');
const [a,b]=readFileSync('src/shell.html','utf8').split('<!--CITY-->');const [c,d]=b.split('<!--GAME-->');
const html=a+city+c+js+d+'\n<!--\n'+readFileSync('docs/LICENSES.txt','utf8').replace(/--+/g,'-')+'\n-->\n';
const O=process.env.OUT||'out/index.html';mkdirSync(path.dirname(O),{recursive:true});writeFileSync(O,html);if(O==='out/index.html'){copyFileSync('data/meewasin-x.html','out/meewasin-x.html');if(existsSync('assets')){const C='out/assets/cars/';rmSync(C,{recursive:true,force:true});cpSync('assets','out/assets',{recursive:true});
  // public pages: the car models as base64 text in .json (see EXT in src/vehicles/models.js)
  if(process.env.PUBLIC)for(const f of readdirSync(C))if(f.endsWith('.bin')){writeFileSync(C+f.slice(0,-3)+'json',JSON.stringify(readFileSync(C+f).toString('base64')));rmSync(C+f)}}}console.log(O,(html.length/1048576).toFixed(2)+' MB','js',(js.length/1024|0)+' KB');
