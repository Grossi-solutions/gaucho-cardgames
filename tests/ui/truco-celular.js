// Truco local, celular retrato
module.exports = async ({ open, sleep }) => {
  const p = await open(390, 800, true);
  await p.go('' + (process.env.BASE || 'http://localhost:8080') + '/');
  await p.shot('01-home');
  await p.ev(`document.getElementById('nameInput').value='Matheus'; document.querySelector('[data-game=truco] [data-act=solo]').click()`);
  await sleep(600);
  await p.shot('02-room');
  await p.ev(`document.getElementById('startBtn').click()`);
  await sleep(2500);
  await p.shot('03-game');
  // joga algumas mãos: quando for minha vez, toca 2x a primeira carta jogável ou responde quero
  for (let i = 0; i < 40; i++) {
    const s = await p.ev(`(function(){
      var q=document.querySelector('#actions [data-a=quero]'); if(q){q.click();return 'quero';}
      var c=document.querySelector('#hand .card:not(.dim)'); if(c && document.querySelector('#hand.myturn')){c.click(); c=document.querySelector('#hand .card.sel'); if(c) c.click(); return 'play';}
      return document.getElementById('statusLine').textContent;})()`);
    if (i === 6) await p.shot('04-midgame');
    await sleep(700);
  }
  await p.ev(`document.getElementById('chatBtn').click()`);
  await p.ev(`document.getElementById('chatInput').value='Buenas, gurizada!'; document.getElementById('chatForm').requestSubmit()`);
  await sleep(3000);
  await p.shot('05-chat');
  await p.ev(`document.getElementById('chatClose').click()`);
  await p.ev(`document.querySelector('#actions [data-a=truco]') && document.querySelector('#actions [data-a=truco]').click()`);
  await sleep(400);
  await p.shot('06-truco-call');
};
