import {build} from 'esbuild';import {readFileSync,writeFileSync} from 'node:fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2022',write:false,legalComments:'none',loader:{'.webp':'dataurl'}});
const js=r.outputFiles[0].text.replaceAll('</script','<\\/script'),html=readFileSync('src/shell.html','utf8');
writeFileSync(process.argv[2]||'index.html',html.replace('<!--GAME-->',()=>`<script>${js}</script>`));console.log('built',Math.round(js.length/1024)+' KB');
