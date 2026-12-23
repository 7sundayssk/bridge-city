import {build} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!process.argv.includes('--dev'),format:'esm',target:'es2022',write:false,legalComments:'none',logLevel:'error'});
let js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
const city=readFileSync('data/city.bin.gz').toString('base64');
const [a,b]=readFileSync('src/shell.html','utf8').split('<!--CITY-->');const [c,d]=b.split('<!--GAME-->');
const html=a+city+c+js+d+'\n<!--\n'+readFileSync('docs/LICENSES.txt','utf8').replace(/--+/g,'-')+'\n-->\n';
mkdirSync('out',{recursive:true});writeFileSync(process.env.OUT||'out/index.html',html);copyFileSync('data/meewasin-x.html','out/meewasin-x.html');console.log('out/index.html',(html.length/1048576).toFixed(2)+' MB','js',(js.length/1024|0)+' KB');
