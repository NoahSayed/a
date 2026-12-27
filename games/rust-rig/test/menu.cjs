// The main menu on seven screens, with the warning about the graphics card showing: everything has to be on the screen without
// scrolling, nothing on top of something else, and big enough for a thumb on a phone. A phone gets no start button until there is
// a controller or a keyboard. Pictures in test/out/menu_<size>.png.
// node test/menu.cjs [size,size]   put a t behind a size for a phone: 844x390t
const L = require('./lib.cjs');
const ALL = '1920x1080,1280x720,1366x620,960x540,844x390t,750x342t,390x664t';
L.run(async b => {
 L.build();
 for (const name of (process.argv[2] || ALL).split(',')) {
  const touch = name.endsWith('t'),
   [w, h] = name.replace('t', '').split('x').map(Number),
   c = await b.newContext({viewport: {width: w, height: h}, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1}),
   p = L.watch(await c.newPage());
  p.setDefaultTimeout(120000);
  await p.goto('file://' + L.OUT + 'game.html#debug-still');
  await p.waitForFunction(() => window.rig && !document.getElementById('menu').hidden);
  /** measures the menu, must: what has to be there, not: what must not */
  const look = async (when, must, not) => {
   const r = await p.evaluate(t => {
    if (!t) document.getElementById('soft').hidden = false;
    rig.settle();
    for (let i = 0; i < 2; i++) rig.render(5000 + i * 300, 1 / 60);
    const m = document.getElementById('menu'),
     out = [];
    for (const e of m.querySelectorAll('button, #need, #soft, #slots, #info, #sum, .logo')) {
     const q = e.getBoundingClientRect();
     if (!q.width || !q.height || getComputedStyle(e).visibility === 'hidden') continue;
     out.push({
      id: e.id || e.dataset.p || 'logo',
      button: e.tagName === 'BUTTON',
      x: Math.round(q.left),
      y: Math.round(q.top),
      w: Math.round(q.width),
      h: Math.round(q.height)
     });
    }
    return {out, scroll: m.scrollHeight - m.clientHeight, wide: m.scrollWidth - m.clientWidth};
   }, touch);
   await p.screenshot({path: L.OUT + 'menu_' + name + when + '.png'});
   const bad = t => L.fail(name + when + ': ' + t),
    say = o => `${o.id} (${o.x}, ${o.y}, ${o.w} x ${o.h})`,
    has = id => r.out.some(o => o.id === id),
    B = r.out.filter(o => o.button);
   console.log(name + when, B.map(o => o.id).join(' '), 'lowest ' + Math.max(...r.out.map(o => o.y + o.h)));
   if (r.scroll > 0 || r.wide > 0) bad(`has to be scrolled, ${r.scroll} down, ${r.wide} across`);
   for (const id of ['logo', 'set', 'ctl', ...must]) if (!has(id)) bad(id + ' is missing');
   for (const id of not) if (has(id)) bad(id + ' must not be there');
   for (const o of r.out) if (o.x < 0 || o.y < 0 || o.x + o.w > w || o.y + o.h > h) bad('off the screen: ' + say(o));
   if (touch) for (const o of B) if (o.h < 44) bad('too small for a thumb: ' + say(o));
   r.out.forEach((o, i) => {
    for (const q of r.out.slice(i + 1))
     if (o.x < q.x + q.w - 1 && q.x < o.x + o.w - 1 && o.y < q.y + q.h - 1 && q.y < o.y + o.h - 1) bad(`${say(o)} lies on ${say(q)}`);
   });
  };
  const full = ['go', 'sum', 'trip', 'slots', 'info'];
  if (touch) {
   await look('', ['need', 'watch'], full);
   // a key on a real keyboard (or a button on a controller) brings the start button
   await p.keyboard.press('Shift');
   await look('_keys', full, ['need', 'watch']);
  } else await look('', [...full, 'soft'], ['need', 'watch']);
  await c.close();
 }
});
