// Opens the game in a browser without a screen. First once: bash test/setup.sh
const {chromium} = require('playwright'),
 path = require('path'),
 fs = require('fs'),
 {execFileSync} = require('child_process');
const ROOT = path.join(__dirname, '..'),
 OUT = (exports.OUT = path.join(__dirname, 'out') + path.sep),
 WAIT = 120000;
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
let bad = 0;
/** something is wrong: say it once, and the test ends with a red cross */
const fail = (exports.fail = t => {
 bad++;
 console.log('FAIL ' + t);
});
/** every error of the page counts */
const watch = (exports.watch = p => {
 const seen = new Set();
 const once = (t, f) => {
  t = t.slice(0, 500);
  if (seen.has(t) || /GPU stall|KHR_parallel/.test(t)) return;
  seen.add(t);
  f(t);
 };
 p.on('pageerror', e => once(String(e.stack), fail));
 p.on('console', m => {
  if (m.type() === 'error') once(m.text(), fail);
  else if (m.type() === 'warning') once('warning: ' + m.text(), t => console.log(t));
 });
 return p;
});
/** the debug page: window.rig holds the whole game. rig.tick(1/60,[input,...]) steps it, rig.pose(ms,1/60) moves cameras and bodies, rig.render(ms,1/60) draws */
exports.page = async (b, w = 800, h = 450) => {
 const p = watch(await b.newPage({viewport: {width: w, height: h}}));
 p.setDefaultTimeout(WAIT);
 await p.goto('file://' + OUT + 'game.html#debug-still');
 await p.waitForFunction(() => window.rig, null, {timeout: WAIT});
 return p;
};
/** runs a test: closes the browser, says how it went */
exports.run = async f => {
 let b;
 try {
  b = await exports.open();
  await f(b);
 } catch (e) {
  fail(e.message.slice(0, 600));
 }
 await b?.close();
 console.log(bad ? `RED: ${bad} wrong` : 'GREEN');
 process.exit(bad ? 1 : 0);
};
