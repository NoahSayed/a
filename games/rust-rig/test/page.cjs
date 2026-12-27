const L = require('./lib.cjs');
(async () => {
 const f = L.build(),
  b = await L.open(),
  p = L.watch(await b.newPage({viewport: {width: 960, height: 540}})),
  t0 = Date.now(),
  say = s => console.log(s, ((Date.now() - t0) / 1000).toFixed(1) + 's'),
  ready = () => p.waitForFunction(() => document.getElementById('wait').hidden, null, {timeout: 90000});
 await p.goto('file://' + f);
 await p.waitForTimeout(1200);
 await ready();
 say('menu ready');
 await p.screenshot({path: L.OUT + 'menu.png', timeout: 60000});
 await p.evaluate(() => document.getElementById('go').click());
 await ready();
 say('start ready');
 await p.waitForTimeout(4000);
 await p.screenshot({path: L.OUT + 'start.png', timeout: 60000});
 say('done');
 await b.close();
})().catch(e => {
 console.log('FAIL', e.message.slice(0, 400));
 process.exit(1);
});
