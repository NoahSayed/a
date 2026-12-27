const L = require('./lib.cjs');
(async () => {
 const [n = 1, st = 0, file = 'shot.png'] = process.argv.slice(2);
 L.build();
 const b = await L.open(),
  p = await L.page(b, 1600, 900);
 await p.evaluate(
  ([n, st]) => {
   rig.join(Array.from({length: n}, (_, i) => 'p' + i));
   document.getElementById('menu').hidden = true;
   rig.start(st);
   for (let i = 0; i < 60; i++)
    rig.tick(
     1 / 60,
     Array.from({length: n}, () => rig.none())
    );
   rig.settle();
   for (let i = 0; i < 4; i++) rig.render(5000 + i * 300, 1 / 60);
  },
  [+n, +st]
 );
 await p.screenshot({path: L.OUT + file});
 console.log('picture: test/out/' + file);
 await b.close();
})().catch(e => {
 console.log('FAIL', e.message.slice(0, 400));
 process.exit(1);
});
