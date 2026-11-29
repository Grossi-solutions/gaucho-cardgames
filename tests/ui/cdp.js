// Uso: node tests/ui/cdp.js <roteiro.js>   (servidor rodando; BASE=http://localhost:8080; CHROME=caminho do chrome.exe)
// Mini driver CDP: node cdp.js <script.js> ; script exports async (t) => {...}
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const SP = path.join(__dirname, 'capturas');
fs.mkdirSync(SP, { recursive: true });
const CH = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9300 + Math.floor(Math.random() * 500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const prof = path.join(SP, 'prof' + port);
  const proc = spawn(CH, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + port, '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) { try { targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); if (targets.find(t => t.type === 'page')) break; } catch (e) {} await sleep(200); }
  const pages = [];
  async function open(w, h, mobile) {
    let tg;
    if (!pages.length) tg = targets.find(t => t.type === 'page');
    else tg = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
    const ws = new WebSocket(tg.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 0; const pend = {}; const errs = [];
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
      if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push(m.params.args.map(a => a.value || a.description).join(' '));
    };
    const cmd = (method, params) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    await cmd('Runtime.enable'); await cmd('Page.enable');
    await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
    if (mobile) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
    const p = {
      cmd, errs,
      size: (w2, h2) => cmd('Emulation.setDeviceMetricsOverride', { width: w2, height: h2, deviceScaleFactor: 1, mobile: !!mobile }),
      go: async (url) => { await cmd('Page.navigate', { url }); await sleep(1500); },
      ev: async (expr) => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; },
      shot: async (name) => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SP, name + '.png'), Buffer.from(r.result.data, 'base64')); console.log('shot', name); },
    };
    pages.push(p);
    return p;
  }
  try { await require(path.resolve(__dirname, process.argv[2]))({ open, sleep }); }
  catch (e) { console.error('FALHA', e); }
  for (const p of pages) if (p.errs.length) console.log('ERROS NA PÁGINA:', p.errs);
  proc.kill();
  process.exit(0);
})();
