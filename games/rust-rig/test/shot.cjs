// A picture of the game: node test/shot.cjs <players> <stage 0 to 3> <file.png> [seconds the bot plays first]
const L = require('./lib.cjs'),
 fs = require('fs');
L.run(async b => {
 const [n = 1, st = 0, file = 'shot.png', secs = 0] = process.argv.slice(2);
 L.build();
 const p = await L.page(b, 1280, 720);
 await p.evaluate(fs.readFileSync(__dirname + '/bot.js', 'utf8'));
 await p.evaluate(
  ([n, st, secs]) => {
   rig.GPU.soft = false;
   document.getElementById('menu').hidden = true;
   if (secs) bot(n, st, secs);
   else {
    rig.join(Array.from({length: n}, (_, i) => 'p' + i));
    rig.start(st);
    for (let i = 0; i < 60; i++) {
     rig.tick(
      1 / 60,
      Array.from({length: n}, () => rig.none())
     );
    }
   }
   rig.settle();
   for (let i = 0; i < 4; i++) rig.render(performance.now() + i * 17, 1 / 60);
  },
  [+n, +st, +secs]
 );
 await p.screenshot({path: L.OUT + file});
 console.log('picture: test/out/' + file);
});
