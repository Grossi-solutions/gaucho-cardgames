#!/usr/bin/env node
/* Galpão das Cartas — servidor de mesas multijogador.
   Zero dependências: só módulos nativos do Node (http, crypto, fs).
   Serve os arquivos do jogo e um WebSocket (RFC 6455) em /ws.
   Uso:  node server.js          (porta 8080)
         PORT=3000 node server.js                                         */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const Table = require('./js/shared/table.js');

const PORT = parseInt(process.env.PORT, 10) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const MAX_CLIENTS = 500;
const MAX_FRAME = 16 * 1024;
const GRACE_MS = 5 * 60 * 1000; // tempo para reconectar antes de perder o lugar

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};
const PUBLIC_DIRS = ['', 'css', 'js', 'js/shared', 'js/client', 'assets'];

// ------------------------------------------------------------------ HTTP
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith('/api/ping')) {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    return res.end('galpao ok');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (p === '/' || p === '') p = '/index.html';
  const rel = path.posix.normalize(p).replace(/^\/+/, '');
  const ext = path.extname(rel).toLowerCase();
  const dir = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
  if (rel.includes('..') || !MIME[ext] || PUBLIC_DIRS.indexOf(dir) < 0 || rel === 'server.js' || /(^|\/)\./.test(rel)) {
    res.writeHead(404); return res.end('Não encontrado');
  }
  const file = path.join(ROOT, rel);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Não encontrado'); }
    // Sempre revalida (no-cache + Last-Modified): atualizações aparecem na hora, sem baixar de novo o que não mudou.
    const mtime = new Date(Math.floor(st.mtimeMs / 1000) * 1000);
    const since = Date.parse(req.headers['if-modified-since'] || '');
    if (!isNaN(since) && since >= mtime.getTime()) { res.writeHead(304, { 'Cache-Control': 'no-cache' }); return res.end(); }
    res.writeHead(200, {
      'Content-Type': MIME[ext], 'Content-Length': st.size,
      'Cache-Control': 'no-cache', 'Last-Modified': mtime.toUTCString(),
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
});

// ------------------------------------------------------------- WebSocket
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const clients = new Set();

class WsClient {
  constructor(socket) {
    this.socket = socket;
    this.buf = Buffer.alloc(0);
    this.frags = null;
    this.alive = true;
    this.session = null;
    this.msgTimes = [];
    socket.setNoDelay(true);
    socket.on('data', (d) => this.onData(d));
    socket.on('close', () => this.onClose());
    socket.on('error', () => socket.destroy());
  }
  onData(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (this.buf.length > MAX_FRAME * 4) return this.close(1009);
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0, op = b[0] & 0x0f, masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; const big = b.readBigUInt64BE(2); if (big > BigInt(MAX_FRAME)) return this.close(1009); len = Number(big); off = 10; }
      if (len > MAX_FRAME) return this.close(1009);
      if (!masked) return this.close(1002);
      if (b.length < off + 4 + len) return;
      const mask = b.slice(off, off + 4), data = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) data[i] = b[off + 4 + i] ^ mask[i & 3];
      this.buf = b.slice(off + 4 + len);
      if (op === 0x8) return this.close(1000);
      if (op === 0x9) { this.frame(0xA, data); continue; }
      if (op === 0xA) { this.alive = true; continue; }
      if (op === 0x1) { if (fin) this.onText(data.toString('utf8')); else this.frags = [data]; continue; }
      if (op === 0x0 && this.frags) {
        this.frags.push(data);
        if (Buffer.concat(this.frags).length > MAX_FRAME) return this.close(1009);
        if (fin) { const all = Buffer.concat(this.frags); this.frags = null; this.onText(all.toString('utf8')); }
        continue;
      }
      // binário ou opcode desconhecido: ignorar
    }
  }
  frame(op, payload) {
    if (this.socket.destroyed) return;
    const len = payload.length;
    let head;
    if (len < 126) { head = Buffer.from([0x80 | op, len]); }
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    if (this.socket.writableLength > 2 * 1024 * 1024) { this.socket.destroy(); return; } // cliente travado
    this.socket.write(Buffer.concat([head, payload]));
  }
  send(obj) { this.frame(0x1, Buffer.from(JSON.stringify(obj), 'utf8')); }
  close(code) {
    const p = Buffer.alloc(2); p.writeUInt16BE(code || 1000, 0);
    this.frame(0x8, p);
    this.socket.end();
    setTimeout(() => this.socket.destroy(), 1000).unref();
  }
  onText(txt) {
    const now = Date.now();
    this.msgTimes = this.msgTimes.filter((t) => now - t < 5000);
    if (this.msgTimes.length > 60) return; // flood: descarta
    this.msgTimes.push(now);
    let m;
    try { m = JSON.parse(txt); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    try { handle(this, m); } catch (e) { console.error('erro ao tratar mensagem', e); }
  }
  onClose() {
    clients.delete(this);
    const s = this.session;
    if (s && s.client === this) {
      s.client = null;
      s.lastSeen = Date.now();
      const t = s.room && rooms.get(s.room);
      if (t) {
        t.disconnect(s.id);
        s.graceTimer = setTimeout(() => {
          if (s.client) return;
          const t2 = s.room && rooms.get(s.room);
          if (t2) t2.leave(s.id);
          s.room = null;
        }, GRACE_MS);
      }
    }
  }
}

server.on('upgrade', (req, socket) => {
  const u = new URL(req.url, 'http://x');
  const key = req.headers['sec-websocket-key'];
  if (!u.pathname.endsWith('/ws') || !key || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || clients.size >= MAX_CLIENTS) {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    return;
  }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  clients.add(new WsClient(socket));
});

// batimento: derruba conexões mortas (celular que perdeu sinal)
setInterval(() => {
  for (const c of clients) {
    if (!c.alive) { c.socket.destroy(); continue; }
    c.alive = false;
    c.frame(0x9, Buffer.alloc(0));
  }
}, 25000).unref();

// ------------------------------------------------------- Sessões e mesas
const sessions = new Map();   // token -> sessão
const byId = new Map();       // id público -> sessão
const rooms = new Map();      // código -> Table
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
}

function sendTo(id, msg) {
  const s = byId.get(id);
  if (s && s.client) s.client.send(msg);
}

function cleanName(n) { return Table.cleanText(n, 20) || 'Gaúcho'; }

function roomList() {
  return Array.from(rooms.values()).map((t) => t.publicInfo()).filter((r) => r.isPublic).slice(0, 50);
}
let lastListJson = '';
setInterval(() => {
  const list = roomList(), j = JSON.stringify(list);
  if (j === lastListJson) return;
  lastListJson = j;
  for (const s of sessions.values()) if (s.client && !s.room) s.client.send({ t: 'rooms', rooms: list });
}, 2000).unref();

function leaveRoom(s) {
  const t = s.room && rooms.get(s.room);
  s.room = null;
  if (t) t.leave(s.id);
}

function handle(c, m) {
  if (m.t === 'hello') {
    const tok = typeof m.token === 'string' && /^[a-z0-9]{16,40}$/.test(m.token) ? m.token : crypto.randomBytes(12).toString('hex');
    let s = sessions.get(tok);
    if (!s) {
      s = { token: tok, id: crypto.randomBytes(6).toString('hex'), name: cleanName(m.name), client: null, room: null };
      sessions.set(tok, s);
      byId.set(s.id, s);
    }
    if (s.client && s.client !== c) s.client.close(4000); // abriu em outra aba/aparelho
    if (s.graceTimer) { clearTimeout(s.graceTimer); s.graceTimer = null; }
    s.client = c;
    c.session = s;
    if (m.name) s.name = cleanName(m.name);
    c.send({ t: 'welcome', id: s.id });
    const t = s.room && rooms.get(s.room);
    if (t && t.members[s.id]) t.join(s.id, s.name); // reconexão
    else { s.room = null; c.send({ t: 'rooms', rooms: roomList() }); }
    return;
  }
  const s = c.session;
  if (!s) return;
  switch (m.t) {
    case 'rename': s.name = cleanName(m.name); return;
    case 'list': return c.send({ t: 'rooms', rooms: roomList() });
    case 'create': {
      leaveRoom(s);
      if (rooms.size >= 200) return c.send({ t: 'error', msg: 'Servidor cheio, tente mais tarde.' });
      const code = newCode();
      const t = new Table({
        code, game: m.game, opts: m.opts || {}, send: sendTo,
        onEmpty: () => { rooms.delete(code); }
      });
      rooms.set(code, t);
      s.room = code;
      t.join(s.id, s.name);
      return;
    }
    case 'join': {
      const code = String(m.code || '').toUpperCase();
      const t = rooms.get(code);
      if (!t) return c.send({ t: 'error', msg: 'Mesa ' + code + ' não encontrada.' });
      if (s.room !== code) leaveRoom(s);
      s.room = code;
      const err = t.join(s.id, s.name);
      if (err) { s.room = null; c.send({ t: 'error', msg: err }); }
      return;
    }
    case 'leave':
      leaveRoom(s);
      c.send({ t: 'left' });
      c.send({ t: 'rooms', rooms: roomList() });
      return;
    default: {
      const t = s.room && rooms.get(s.room);
      if (t) t.handle(s.id, m);
    }
  }
}

// limpeza de sessões esquecidas
setInterval(() => {
  const now = Date.now();
  for (const [tok, s] of sessions) {
    if (!s.client && !s.room && now - (s.lastSeen || now) > 3600 * 1000) { sessions.delete(tok); byId.delete(s.id); }
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log('\n  Galpão das Cartas rodando!\n');
  console.log('  Neste computador:  http://localhost:' + PORT);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const n of nets[name] || []) {
      if (n.family === 'IPv4' && !n.internal) console.log('  Na rede (celular): http://' + n.address + ':' + PORT);
    }
  }
  console.log('\n  Ctrl+C para encerrar.\n');
});
