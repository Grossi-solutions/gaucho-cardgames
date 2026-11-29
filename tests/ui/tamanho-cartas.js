// Confere o tamanho das cartas na mesa e a "mesa ampliada" (celular e notebook)
module.exports = async ({ open, sleep }) => {
  const BASE = process.env.BASE || 'http://localhost:8080';
  const play = (p) => p.ev(`(function(){if(!document.getElementById('modal').hidden) return;
    var q=document.querySelector('#actions [data-a=quero]'); if(q){q.click();return;}
    var b=document.querySelector('#actions .a-bid.primary'); if(b){b.click();return;}
    var c=document.querySelector('#hand.myturn .card:not(.dim)'); if(c){c.click(); c=document.querySelector('#hand .card.sel'); if(c) c.click();}})()`);
  const vars = (p) => p.ev(`(function(){var g=getComputedStyle(document.getElementById('game'));return ['--tc','--pc','--bc','--hc','--hv'].map(function(k){return k+'='+g.getPropertyValue(k).trim()}).join(' ')})()`);
  async function game(w, h, mobile, kind, players, name, steps) {
    const p = await open(w, h, mobile);
    await p.go(BASE + '/');
    await p.ev(`document.querySelector('[data-game=${kind}] [data-act=solo]').click()`);
    await sleep(400);
    await p.ev(`var s=document.querySelector('[data-opt=players]'); s.value='${players}'; s.dispatchEvent(new Event('change'))`);
    await sleep(300); await p.ev(`document.getElementById('startBtn').click()`);
    await sleep(1200);
    for (let i = 0; i < steps; i++) { await play(p); await sleep(650); }
    await p.shot(name);
    console.log(name, await vars(p));
    return p;
  }
  await game(1800, 842, false, 'truco', 4, 'tam-truco4-monitor', 2);
  const a = await game(390, 800, true, 'truco', 4, 'tam-truco4-celular', 7);
  await a.ev(`document.getElementById('zoomBtn').click()`); await sleep(400);
  await a.shot('tam-truco4-ampliada');
  await game(1366, 768, false, 'truco', 6, 'tam-truco6-notebook', 9);
  const d = await game(800, 360, true, 'truco', 4, 'tam-truco4-deitado', 5);
  const m = await game(390, 800, true, 'fodinha', 3, 'tam-fod3-maos', 34);
  const f = await game(360, 740, true, 'fodinha', 10, 'tam-fod10-celular', 0);
  await f.ev(`document.getElementById('tableWrap').click()`); await sleep(400);
  await f.shot('tam-fod10-ampliada');
};
