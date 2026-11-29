/* Conexões: modo local (mesa roda no próprio aparelho, sem internet) e
   modo online (WebSocket nativo com o servidor server.js). Mesma interface nos dois. */
(function (root) {
  'use strict';
  var GC = root.GC = root.GC || {};

  function Emitter() { this.fns = []; }
  Emitter.prototype.on = function (fn) { this.fns.push(fn); };
  Emitter.prototype.emit = function (m) { this.fns.forEach(function (f) { try { f(m); } catch (e) { console.error(e); } }); };

  // ---------- Local ----------
  function LocalConn(name) {
    Emitter.call(this);
    this.mode = 'local';
    this.name = name;
    this.table = null;
  }
  LocalConn.prototype = Object.create(Emitter.prototype);
  LocalConn.prototype.send = function (msg) {
    var self = this;
    if (msg.t === 'create') {
      if (this.table) this.table.destroy();
      var o = msg.opts || {};
      o.turnTime = 0; o.isPublic = false;
      this.table = new GC.Table({
        code: 'LOCAL', game: msg.game, opts: o,
        send: function (id, m) { setTimeout(function () { self.emit(m); }, 0); }
      });
      this.table.join('me', this.name);
      if (msg.autoFill) { this.table.fillBots('me'); this.table.flush(); }
      return;
    }
    if (msg.t === 'leave') {
      if (this.table) this.table.destroy();
      this.table = null;
      this.emit({ t: 'left' });
      return;
    }
    if (msg.t === 'rename') { this.name = msg.name; return; }
    if (this.table) this.table.handle('me', msg);
  };
  LocalConn.prototype.close = function () { if (this.table) this.table.destroy(); this.table = null; };

  // ---------- Online ----------
  // Token por aba (sessionStorage): recarregar a página reconecta no mesmo lugar,
  // e duas abas/aparelhos são jogadores diferentes.
  var memToken = null;
  function token() {
    var t = memToken;
    try { t = t || sessionStorage.getItem('gc_token'); } catch (e) { /* sem storage */ }
    if (!t) {
      t = '';
      for (var i = 0; i < 24; i++) t += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36));
      try { sessionStorage.setItem('gc_token', t); } catch (e2) { /* ok */ }
    }
    memToken = t;
    return t;
  }

  function OnlineConn(url, name) {
    Emitter.call(this);
    this.mode = 'online';
    this.url = url;
    this.name = name;
    this.queue = [];
    this.closed = false;
    this.retry = 0;
    this.ready = false;
    this.connect();
  }
  OnlineConn.prototype = Object.create(Emitter.prototype);
  OnlineConn.prototype.connect = function () {
    var self = this, ws;
    try { ws = new WebSocket(this.url); } catch (e) { this.emit({ t: 'net', status: 'down' }); return; }
    this.ws = ws;
    ws.onopen = function () {
      self.retry = 0;
      self.ready = true;
      ws.send(JSON.stringify({ t: 'hello', name: self.name, token: token() }));
      while (self.queue.length) ws.send(self.queue.shift());
      self.emit({ t: 'net', status: 'up' });
    };
    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      self.emit(m);
    };
    ws.onclose = function () {
      self.ready = false;
      if (self.closed) return;
      self.emit({ t: 'net', status: 'down' });
      var d = Math.min(10000, 800 * Math.pow(1.6, self.retry++));
      setTimeout(function () { if (!self.closed) self.connect(); }, d);
    };
    ws.onerror = function () { /* onclose cuida */ };
  };
  OnlineConn.prototype.send = function (msg) {
    var s = JSON.stringify(msg);
    if (this.ready && this.ws.readyState === 1) this.ws.send(s);
    else if (this.queue.length < 50) this.queue.push(s);
  };
  OnlineConn.prototype.close = function () { this.closed = true; if (this.ws) this.ws.close(); };

  // Testa se a página foi servida pelo server.js (que expõe /api/ping)
  function probe(cb) {
    if (!/^https?:$/.test(location.protocol)) return cb(false);
    var done = false, x = new XMLHttpRequest();
    var fin = function (ok) { if (!done) { done = true; cb(ok); } };
    try {
      x.open('GET', 'api/ping', true);
      x.timeout = 2500;
      x.onload = function () { fin(x.status === 200 && x.responseText.indexOf('galpao') >= 0); };
      x.onerror = x.ontimeout = function () { fin(false); };
      x.send();
    } catch (e) { fin(false); }
  }

  function wsUrl() {
    var base = location.pathname.replace(/[^\/]*$/, '');
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + base + 'ws';
  }

  GC.Net = { LocalConn: LocalConn, OnlineConn: OnlineConn, probe: probe, wsUrl: wsUrl };
})(typeof self !== 'undefined' ? self : this);
