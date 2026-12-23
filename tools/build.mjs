import {build,transformSync} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync,cpSync} from 'fs';import {execFileSync} from 'child_process';import path from 'path';
const strict=process.argv.includes('--ship'),root=process.cwd();
// one three for everyone (three/webgpu shares its core classes). While builders are at work: a graphics-2 file that is missing counts as empty, one that does not parse is read from the last commit.
const g2={name:'g2',setup(b){b.onResolve({filter:/^three$/},a=>b.resolve('three/webgpu',{resolveDir:root,kind:a.kind}));if(strict)return;
  b.onResolve({filter:/^\.\.?\/.*\.js$/},a=>{const f=path.resolve(a.resolveDir,a.path);if(!existsSync(f)&&f.includes('/src/')){console.log('MISSING',path.relative(root,f),'<-',path.relative(root,a.importer));return{path:f,namespace:'empty'}}});
  b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:'export{}'}));
  b.onLoad({filter:/\/src\/.*\.js$/},a=>{const c=readFileSync(a.path,'utf8');try{transformSync(c);return{contents:c}}catch(e){const rel=path.relative(root,a.path);console.log('BROKEN',rel,e.message.split('\n')[1]||'');try{return{contents:execFileSync('git',['show','HEAD:'+rel],{encoding:'utf8',maxBuffer:3e7})}}catch{return{contents:'export{}'}}}})}};
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!process.argv.includes('--dev'),format:'esm',target:'es2022',write:false,legalComments:'none',logLevel:'error',loader:{'.json':'json'},plugins:[g2]});
let js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
const city=readFileSync('data/city.bin.gz').toString('base64');
const [a,b]=readFileSync('src/shell.html','utf8').split('<!--CITY-->');const [c,d]=b.split('<!--GAME-->');
const html=a+city+c+js+d+'\n<!--\n'+readFileSync('docs/LICENSES.txt','utf8').replace(/--+/g,'-')+'\n-->\n';
const O=process.env.OUT||'out/index.html';mkdirSync(path.dirname(O),{recursive:true});writeFileSync(O,html);if(O==='out/index.html'){copyFileSync('data/meewasin-x.html','out/meewasin-x.html');if(existsSync('assets'))cpSync('assets','out/assets',{recursive:true})}console.log(O,(html.length/1048576).toFixed(2)+' MB','js',(js.length/1024|0)+' KB');
