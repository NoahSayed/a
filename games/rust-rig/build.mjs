import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
const r = await build({
 entryPoints: ['src/main.js'],
 bundle: true,
 minify: true,
 format: 'iife',
 target: 'es2022',
 write: false,
 legalComments: 'none',
 loader: {'.webp': 'dataurl'}
});
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'),
 font = n =>
  `@font-face{font-family:"Barlow Condensed";font-weight:${n};font-display:block;src:url(data:font/woff2;base64,${readFileSync(`assets/font/barlow-condensed-latin-${n}-normal.woff2`).toString('base64')}) format("woff2")}`,
 html = readFileSync('src/shell.html', 'utf8').replace('/*FONT*/', () => font(500) + font(700));
writeFileSync(
 process.argv[2] || 'index.html',
 html.replace('<!--GAME-->', () => `<script>${js}</script>`)
);
console.log('built', Math.round(js.length / 1024) + ' KB');
