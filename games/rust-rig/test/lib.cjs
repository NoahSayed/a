// Opens the game in a browser without a screen. First once: bash test/setup.sh
const {chromium} = require('playwright'),
 path = require('path'),
 fs = require('fs'),
 {execFileSync} = require('child_process');
const ROOT = path.join(__dirname, '..'),
 OUT = (exports.OUT = path.join(__dirname, 'out') + path.sep);
fs.mkdirSync(OUT, {recursive: true});
/** builds the game into test/out/game.html, never into index.html */
exports.build = () => {
 const f = OUT + 'game.html';
 execFileSync('node', ['build.mjs', f], {cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit']});
 return f;
};
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
exports.open = () =>
 chromium.launch({args}).catch(e => {
  const f = ['/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(f => fs.existsSync(f));
  if (!f) throw e;
  return chromium.launch({args, executablePath: f});
 });
const watch = p => {
 const seen = new Set();
 const log = t => {
  t = t.slice(0, 500);
  if (!seen.has(t) && !/GPU stall|KHR_parallel/.test(t)) {
   seen.add(t);
   console.log(t);
  }
 };
 p.on('pageerror', e => log('ERROR ' + e.stack));
 p.on('console', m => {
  if (['error', 'warning'].includes(m.type())) log('CONSOLE ' + m.text());
 });
 return p;
};
exports.watch = watch;
/** the debug page: window.rig holds the whole game. rig.tick(1/60,[input,...]) steps it, rig.pose(ms,1/60) moves cameras and bodies, rig.render(ms,1/60) draws */
exports.page = async (b, w = 800, h = 450) => {
 const p = watch(await b.newPage({viewport: {width: w, height: h}}));
 p.setDefaultTimeout(45000);
 await p.goto('file://' + OUT + 'game.html#debug-still');
 await p.waitForFunction(() => window.rig, null, {timeout: 45000});
 return p;
};
