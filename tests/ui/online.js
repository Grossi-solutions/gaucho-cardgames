// Host no Chrome (celular) + jogador "Beto" via WebSocket em Node
module.exports = async ({ open, sleep }) => {
  const a = await open(390, 800, true);
  await a.go('' + (process.env.BASE || 'http://localhost:8080') + '/');
  await a.ev(`document.getElementById('nameInput').value='Ana'; document.querySelector('[data-game=truco] [data-act=host]').click()`);
  await sleep(800);
  const code = await a.ev(`document.getElementById('roomCode').textContent`);
  console.log('codigo', code);
  const ws = new WebSocket((process.env.BASE || 'http://localhost:8080').replace(/^http/, 'ws') + '/ws');
  let last = null, chats = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') last = m; if (m.t === 'chat') chats.push(m.msg.name + ': ' + m.msg.text); if (m.t === 'error') console.log('B erro:', m.msg); };
  await new Promise(r => ws.onopen = r);
  const send = (m) => ws.send(JSON.stringify(m));
  send({ t: 'hello', name: 'Beto', token: 'betobetobetobetobeto1234' });
  send({ t: 'join', code });
  await sleep(600);
  send({ t: 'sit', seat: 1 });
  send({ t: 'chat', text: 'Buenas, Ana! <b>teste xss</b>' });
  await sleep(500);
  await a.ev(`document.getElementById('fillBtn').click()`);
  await sleep(400);
  await a.shot('30-online-room');
  await a.ev(`document.getElementById('startBtn').click()`);
  await sleep(1500);
  let acts = 0;
  for (let i = 0; i < 60; i++) {
    if (last && last.view && last.view.legal.length) {
      const L = last.view.legal; const q = L.find(l => l.a === 'quero'); const p = L.find(l => l.a === 'play' && !l.hidden);
      send({ t: 'act', action: q || p || L[0] }); acts++; last = null;
    }
    await a.ev(`(function(){var q=document.querySelector('#actions [data-a=quero]'); if(q){q.click();return;} var c=document.querySelector('#hand.myturn .card:not(.dim)'); if(c){c.click(); c=document.querySelector('#hand .card.sel'); if(c) c.click();}})()`);
    if (i === 20) await a.shot('31-online-game');
    await sleep(500);
  }
  console.log('Beto jogou', acts, 'vezes');
  // queda de conexão do Beto e reconexão
  ws.close();
  await sleep(1500);
  await a.shot('32-beto-caiu');
  const ws2 = new WebSocket((process.env.BASE || 'http://localhost:8080').replace(/^http/, 'ws') + '/ws');
  let got = null; ws2.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') got = m; };
  await new Promise(r => ws2.onopen = r);
  ws2.send(JSON.stringify({ t: 'hello', name: 'Beto', token: 'betobetobetobetobeto1234' }));
  await sleep(1200);
  console.log('reconectou na mesa:', got && got.room.code, 'assento', got && got.view && got.view.seat, 'status', got && got.room.status);
  console.log('chat visto por Beto:', chats.slice(0, 6));
  console.log('chat na tela da Ana contém xss escapado:', await a.ev(`document.getElementById('chatLog').innerHTML.indexOf('&lt;b&gt;teste')>=0`));
  ws2.close();
};
