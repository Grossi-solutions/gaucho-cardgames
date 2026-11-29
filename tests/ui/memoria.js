module.exports = async ({ open, sleep }) => {
  const p = await open(390, 800, true);
  await p.go('' + (process.env.BASE || 'http://localhost:8080') + '/');
  await p.ev(`document.querySelector('[data-game=truco] [data-act=solo]').click()`);
  await sleep(400);
  await p.ev(`var s=document.querySelector('[data-opt=players]'); s.value='10'; s.dispatchEvent(new Event('change'))`);
  await sleep(300);
  await p.ev(`document.getElementById('startBtn').click()`);
  for (let i = 0; i < 90; i++) {
    await p.ev(`(function(){var q=document.querySelector('#actions [data-a=quero]'); if(q){q.click();return;} var c=document.querySelector('#hand.myturn .card:not(.dim)'); if(c){c.click(); c=document.querySelector('#hand .card.sel'); if(c) c.click();}})()`);
    await sleep(500);
  }
  await p.shot('40-truco10');
  await p.cmd('Performance.enable');
  await p.cmd('HeapProfiler.collectGarbage');
  const m = (await p.cmd('Performance.getMetrics')).result.metrics;
  const g = (k) => (m.find(x => x.name === k) || {}).value;
  console.log('JS heap usado: ' + (g('JSHeapUsedSize') / 1048576).toFixed(2) + ' MB, nós DOM: ' + g('Nodes') + ', listeners: ' + g('JSEventListeners'));
  console.log('placar:', await p.ev(`document.getElementById('scoreBox').textContent`));
};
