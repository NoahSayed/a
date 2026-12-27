// The main menu on five screens: every button has to be on the screen without scrolling, and big enough for a thumb on a phone.
// Pictures in test/out/menu_<size>.png. node test/menu.cjs [size,size]
const L = require('./lib.cjs');
const SIZES = {'1920x1080': {}, '1280x720': {}, '960x540': {}, '844x390': {touch: true}, '390x844': {touch: true}};
L.run(async b => {
 L.build();
 const pick = process.argv[2] ? process.argv[2].split(',') : Object.keys(SIZES);
 for (const name of pick) {
  const [w, h] = name.split('x').map(Number),
   touch = !!SIZES[name]?.touch,
   c = await b.newContext({viewport: {width: w, height: h}, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1}),
   p = L.watch(await c.newPage());
  p.setDefaultTimeout(120000);
  await p.goto('file://' + L.OUT + 'game.html#debug-still');
  await p.waitForFunction(() => window.rig && !document.getElementById('menu').hidden);
  await p.evaluate(() => {
   rig.settle();
   for (let i = 0; i < 2; i++) rig.render(5000 + i * 300, 1 / 60);
  });
  const r = await p.evaluate(() => {
   const m = document.getElementById('menu'),
    out = [];
   for (const e of m.querySelectorAll('button, #need, #soft, #slots, .logo')) {
    const q = e.getBoundingClientRect(),
     st = getComputedStyle(e);
    if (!q.width || st.visibility === 'hidden') continue;
    out.push({
     n: (e.id || e.dataset.p || e.className.baseVal || e.className) + ' "' + (e.tagName === 'svg' ? 'logo' : e.textContent.trim().slice(0, 28)) + '"',
     b: e.tagName === 'BUTTON',
     x: Math.round(q.left),
     y: Math.round(q.top),
     w: Math.round(q.width),
     h: Math.round(q.height)
    });
   }
   return {out, scroll: m.scrollHeight - m.clientHeight, wide: m.scrollWidth - m.clientWidth};
  });
  await p.screenshot({path: L.OUT + 'menu_' + name + '.png'});
  const buttons = r.out.filter(o => o.b),
   off = r.out.filter(o => o.x < 0 || o.y < 0 || o.x + o.w > w || o.y + o.h > h),
   small = touch ? buttons.filter(o => o.h < 40) : [];
  console.log(name, buttons.length + ' buttons', 'scroll ' + r.scroll, 'too wide ' + r.wide);
  if (buttons.length < 4) L.fail(name + ': only ' + buttons.length + ' buttons');
  for (const o of off) L.fail(`${name}: off the screen: ${o.n} at ${o.x}, ${o.y}, ${o.w} x ${o.h}`);
  for (const o of small) L.fail(`${name}: too small for a thumb: ${o.n} ${o.h} high`);
  // two buttons must not lie on each other
  for (const [i, o] of buttons.entries())
   for (const q of buttons.slice(i + 1))
    if (o.x < q.x + q.w - 1 && q.x < o.x + o.w - 1 && o.y < q.y + q.h - 1 && q.y < o.y + o.h - 1) L.fail(`${name}: ${o.n} lies on ${q.n}`);
  await c.close();
 }
});
