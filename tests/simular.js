// Simula milhares de partidas só com bots para achar travamentos e jogadas inválidas. Uso: node tests/simular.js
const path = require('path');
const root = path.resolve(__dirname, '..');
const Truco = require(root + '/js/shared/truco.js');
const Fod = require(root + '/js/shared/fodinha.js');
const Bots = require(root + '/js/shared/bots.js');
const stats = {};
function run(G, bot, n, opts) {
  const names = Array.from({length:n}, (_, i) => 'P' + i);
  const g = new G.Game(names, opts); g.start();
  let steps = 0;
  while (g.phase !== 'over' && steps < 200000) {
    steps++;
    if (g.advanceDelay > 0 && g.phase !== 'play' && g.phase !== 'bid') { g.advance(); continue; }
    const a = g.toAct(); if (!a.length) throw new Error('stuck ' + g.phase);
    const s = a[0]; const v = g.view(s); const act = bot(v);
    stats[act.a] = (stats[act.a]||0)+1;
    g.act(s, act);
    g.events.length = 0;
  }
  if (g.phase !== 'over') throw new Error('no end');
}
for (const n of [2,4,6,8,10]) for (let i=0;i<300;i++) run(Truco, Bots.truco, n, {target: [12,24,30][i%3], flor: i%2===0});
console.log('truco ok');
for (let n=2;n<=10;n++) for (let i=0;i<150;i++) run(Fod, Bots.fodinha, n, {lives: 1+(i%7), tie: i%2?'ultima':'anula'});
console.log('fodinha ok', JSON.stringify(stats));
