// The page as a player gets it: loads, menu, start, no errors. Pictures in test/out
const L = require('./lib.cjs');
L.run(async b => {
 const f = L.build(),
  p = L.watch(await b.newPage({viewport: {width: 960, height: 540}})),
  t0 = Date.now();
 const say = s => console.log(s, ((Date.now() - t0) / 1000).toFixed(1) + 's');
 const ready = () => p.waitForFunction(() => document.getElementById('wait').hidden, null, {timeout: 150000});
 await p.goto('file://' + f);
 await p.waitForTimeout(1200);
 await ready();
 say('menu ready');
 await p.screenshot({path: L.OUT + 'menu.png', timeout: 90000});
 await p.evaluate(() => document.getElementById('go').click());
 await ready();
 say('start ready');
 await p.waitForTimeout(4000);
 await p.screenshot({path: L.OUT + 'start.png', timeout: 90000});
 say('done');
});
