/* Mesa de jogo: assentos (até 10), espectadores, chat, bots, temporizadores.
   É a mesma classe no modo offline (navegador) e no servidor (Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./truco.js'), require('./fodinha.js'), require('./bots.js'));
  else { root.GC = root.GC || {}; root.GC.Table = factory(root.GC.Truco, root.GC.Fodinha, root.GC.Bots); }
})(typeof self !== 'undefined' ? self : this, function (Truco, Fodinha, Bots) {
  'use strict';

  var MAX_CHAT = 80, MAX_MEMBERS = 30;
  var GAMES = { truco: Truco, fodinha: Fodinha };

  function clampInt(v, lo, hi, def) {
    v = parseInt(v, 10);
    if (isNaN(v)) return def;
    return Math.max(lo, Math.min(hi, v));
  }

  function cleanText(t, max) {
    return String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function Table(cfg) {
    this.code = cfg.code;
    this.game = cfg.game === 'fodinha' ? 'fodinha' : 'truco';
    this.send = cfg.send;
    this.onEmpty = cfg.onEmpty || function () {};
    this.hostId = null;
    this.members = {};
    this.chat = [];
    this.chatSeq = 0;
    this.status = 'lobby';
    this.engine = null;
    this.timer = null;
    this.turnTimer = null;
    this.deadline = 0;
    this.opts = this.validOpts(cfg.opts || {});
    this.seats = [];
    this.resizeSeats();
  }
  var P = Table.prototype;

  P.validOpts = function (o) {
    var g = this.game, prev = this.opts || {};
    var players = clampInt(o.players != null ? o.players : prev.players, 2, 10, g === 'truco' ? 4 : 4);
    if (g === 'truco' && players % 2) players += players < 10 ? 1 : -1;
    var target = clampInt(o.target != null ? o.target : prev.target, 12, 30, 24);
    if ([12, 24, 30].indexOf(target) < 0) target = 24;
    return {
      players: players,
      target: target,
      flor: o.flor != null ? !!o.flor : (prev.flor != null ? prev.flor : true),
      lives: clampInt(o.lives != null ? o.lives : prev.lives, 1, 15, 5),
      maxCards: clampInt(o.maxCards != null ? o.maxCards : prev.maxCards, 1, 9, 7),
      tie: (o.tie || prev.tie) === 'ultima' ? 'ultima' : 'anula',
      turnTime: clampInt(o.turnTime != null ? o.turnTime : prev.turnTime, 0, 120, 0),
      isPublic: o.isPublic != null ? !!o.isPublic : (prev.isPublic != null ? prev.isPublic : true)
    };
  };

  P.resizeSeats = function () {
    var n = this.opts.players;
    while (this.seats.length < n) this.seats.push(null);
    while (this.seats.length > n) {
      var s = this.seats.pop();
      if (s && s.kind === 'human') this.autoSeat(s.id);
    }
  };

  P.seatOf = function (id) {
    for (var i = 0; i < this.seats.length; i++) { var s = this.seats[i]; if (s && s.kind === 'human' && s.id === id) return i; }
    return -1;
  };

  P.autoSeat = function (id) {
    var m = this.members[id];
    if (!m || this.seatOf(id) >= 0) return;
    for (var i = 0; i < this.seats.length; i++) {
      if (!this.seats[i]) { this.seats[i] = { kind: 'human', id: id, name: m.name }; return; }
    }
  };

  P.botName = function () {
    var used = {}, self = this;
    this.seats.forEach(function (s) { if (s) used[s.name] = true; });
    Object.keys(this.members).forEach(function (k) { used[self.members[k].name] = true; });
    var free = Bots.NAMES.filter(function (n) { return !used[n]; });
    return free.length ? free[Math.floor(Math.random() * free.length)] : 'Bot ' + Math.floor(Math.random() * 99);
  };

  P.humanCount = function () {
    var self = this;
    return Object.keys(this.members).filter(function (k) { return self.members[k].connected; }).length;
  };

  // ---------------- membros ----------------
  P.join = function (id, name) {
    var m = this.members[id];
    if (!m && Object.keys(this.members).length >= MAX_MEMBERS) return 'Mesa lotada.';
    name = cleanText(name, 20) || 'Gaúcho';
    if (!m) {
      this.members[id] = m = { id: id, name: name, connected: true, chatTimes: [] };
      if (!this.hostId) this.hostId = id;
      if (this.status === 'lobby') this.autoSeat(id);
      this.sys(name + ' chegou na mesa.');
    } else {
      m.connected = true;
      m.name = name;
      var si = this.seatOf(id);
      if (si >= 0) this.seats[si].name = name;
    }
    this.send(id, { t: 'chatlog', chat: this.chat });
    this.flush();
    return null;
  };

  P.leave = function (id) {
    var m = this.members[id];
    if (!m) return;
    var si = this.seatOf(id);
    if (si >= 0) {
      if (this.status === 'lobby') this.seats[si] = null;
      else this.seats[si] = { kind: 'bot', name: m.name + ' (bot)' };
    }
    delete this.members[id];
    this.sys(m.name + ' saiu da mesa.');
    if (this.hostId === id) {
      var ks = Object.keys(this.members);
      this.hostId = ks.length ? ks[0] : null;
    }
    if (!Object.keys(this.members).length) { this.destroy(); this.onEmpty(); return; }
    this.flush();
  };

  P.disconnect = function (id) {
    var m = this.members[id];
    if (!m) return;
    m.connected = false;
    this.sys(m.name + ' caiu da conexão (o bot joga por ele até voltar).');
    this.flush();
  };

  // ---------------- chat ----------------
  P.pushChat = function (msg) {
    msg.id = ++this.chatSeq;
    msg.ts = Date.now();
    this.chat.push(msg);
    if (this.chat.length > MAX_CHAT) this.chat.shift();
    this.broadcast({ t: 'chat', msg: msg });
  };
  P.sys = function (text) { this.pushChat({ sys: true, text: text }); };

  P.userChat = function (id, text) {
    var m = this.members[id];
    text = cleanText(text, 200);
    if (!m || !text) return;
    var now = Date.now();
    m.chatTimes = m.chatTimes.filter(function (t) { return now - t < 8000; });
    if (m.chatTimes.length >= 6) { this.send(id, { t: 'error', msg: 'Calma, tchê! Muitas mensagens seguidas.' }); return; }
    m.chatTimes.push(now);
    this.pushChat({ from: id, name: m.name, seat: this.seatOf(id), text: text });
    this.maybeBotReply(text);
  };

  P.botSeats = function () {
    var r = [];
    this.seats.forEach(function (s, i) { if (s && s.kind === 'bot') r.push(i); });
    return r;
  };

  P.botSay = function (seat, text) {
    var s = this.seats[seat];
    if (!s || s.kind !== 'bot') return;
    this.pushChat({ from: 'bot', name: s.name, seat: seat, text: text, bot: true });
  };

  P.maybeBotReply = function (text) {
    var bots = this.botSeats(), self = this;
    if (!bots.length) return;
    var greet = /\b(buenas|bom dia|boa tarde|boa noite|oi|ol[aá]|e a[ií])\b/i.test(text);
    if (!greet && Math.random() > 0.15) return;
    var seat = bots[Math.floor(Math.random() * bots.length)];
    setTimeout(function () { if (self.seats[seat]) self.botSay(seat, Bots.phrase(greet ? 'greet' : (Math.random() < 0.5 ? 'call' : 'lose'))); }, 1200 + Math.random() * 1500);
  };

  // ---------------- comandos ----------------
  P.isHost = function (id) { return id === this.hostId; };

  P.handle = function (id, msg) {
    if (!this.members[id] || !msg) return;
    var err = null;
    try {
      switch (msg.t) {
        case 'chat': return this.userChat(id, msg.text);
        case 'act': err = this.doAct(id, msg.action); break;
        case 'sit': err = this.sit(id, msg.seat); break;
        case 'stand':
          if (this.status !== 'lobby') err = 'Não dá para levantar no meio do jogo.';
          else { var si = this.seatOf(id); if (si >= 0) this.seats[si] = null; }
          break;
        case 'bot': err = this.toggleBot(id, msg.seat); break;
        case 'fill': err = this.fillBots(id); break;
        case 'opts': err = this.setOpts(id, msg.opts || {}); break;
        case 'start': err = this.startGame(id); break;
        case 'lobby':
          if (!this.isHost(id)) err = 'Só o dono da mesa pode fazer isso.';
          else this.toLobby();
          break;
        default: return;
      }
    } catch (e) { err = e.message || String(e); }
    if (err) this.send(id, { t: 'error', msg: err });
    else this.flush();
  };

  P.sit = function (id, seat) {
    if (this.status !== 'lobby') return 'O jogo já começou — assista e aguarde a próxima partida.';
    seat = parseInt(seat, 10);
    if (!(seat >= 0 && seat < this.seats.length)) return 'Assento inválido.';
    var s = this.seats[seat];
    if (s && s.kind === 'human' && s.id === id) return null;
    if (s && s.kind === 'human') return 'Esse lugar já está ocupado.';
    var cur = this.seatOf(id);
    if (cur >= 0) this.seats[cur] = null;
    this.seats[seat] = { kind: 'human', id: id, name: this.members[id].name };
    return null;
  };

  P.toggleBot = function (id, seat) {
    if (!this.isHost(id)) return 'Só o dono da mesa pode adicionar bots.';
    if (this.status !== 'lobby') return 'Só antes de começar.';
    seat = parseInt(seat, 10);
    if (!(seat >= 0 && seat < this.seats.length)) return 'Assento inválido.';
    var s = this.seats[seat];
    if (s && s.kind === 'human') return 'Lugar ocupado por um jogador.';
    this.seats[seat] = s ? null : { kind: 'bot', name: this.botName() };
    return null;
  };

  P.fillBots = function (id) {
    if (!this.isHost(id)) return 'Só o dono da mesa pode adicionar bots.';
    if (this.status !== 'lobby') return 'Só antes de começar.';
    for (var i = 0; i < this.seats.length; i++) if (!this.seats[i]) this.seats[i] = { kind: 'bot', name: this.botName() };
    return null;
  };

  P.setOpts = function (id, o) {
    if (!this.isHost(id)) return 'Só o dono da mesa muda as regras.';
    if (this.status !== 'lobby') return 'Só antes de começar.';
    this.opts = this.validOpts(o);
    this.resizeSeats();
    return null;
  };

  P.startGame = function (id) {
    if (!this.isHost(id)) return 'Só o dono da mesa pode começar.';
    if (this.status === 'playing') return 'Já está em jogo.';
    if (this.seats.some(function (s) { return !s; })) return 'Preencha todos os lugares (jogadores ou bots).';
    var names = this.seats.map(function (s) { return s.name; });
    var o = this.opts;
    this.engine = new GAMES[this.game].Game(names, { target: o.target, flor: o.flor, lives: o.lives, maxCards: o.maxCards, tie: o.tie });
    this.status = 'playing';
    this.sys('Partida de ' + (this.game === 'truco' ? 'Truco Gaúcho' : 'Fodinha') + ' começou! Boa sorte, gurizada.');
    this.engine.start();
    var bots = this.botSeats(), self = this;
    if (bots.length && Math.random() < 0.7) {
      var b = bots[Math.floor(Math.random() * bots.length)];
      setTimeout(function () { self.botSay(b, Bots.phrase('greet')); }, 900);
    }
    return null;
  };

  P.toLobby = function () {
    this.clearTimers();
    this.status = 'lobby';
    this.engine = null;
    var self = this;
    // devolve assentos de bots que eram humanos desconectados
    this.seats = this.seats.map(function (s) {
      if (s && s.kind === 'human' && !self.members[s.id]) return null;
      return s;
    });
  };

  P.doAct = function (id, action) {
    if (this.status !== 'playing' || !this.engine) return 'Nenhum jogo em andamento.';
    var seat = this.seatOf(id);
    if (seat < 0) return 'Você está assistindo.';
    this.engine.act(seat, action);
    return null;
  };

  // ---------------- ciclo do jogo ----------------
  P.clearTimers = function () {
    if (this.timer) clearTimeout(this.timer);
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.timer = this.turnTimer = null;
    this.deadline = 0;
  };

  P.destroy = function () { this.clearTimers(); this.destroyed = true; };

  P.drainEvents = function () {
    if (!this.engine) return;
    var evs = this.engine.events, self = this;
    this.engine.events = [];
    evs.forEach(function (ev) {
      if (ev.call) {
        var s = self.seats[ev.seat];
        self.broadcast({ t: 'call', seat: ev.seat, text: ev.text, key: ev.key || null });
        self.pushChat({ sys: true, call: true, seat: ev.seat, name: s ? s.name : '', text: ev.text });
      } else self.sys(ev.text);
    });
  };

  P.flush = function () {
    if (this.destroyed) return;
    this.drainEvents();
    this.schedule();
    this.broadcastState();
  };

  P.schedule = function () {
    var self = this, e = this.engine;
    this.clearTimers();
    if (this.status !== 'playing' || !e) return;
    if (e.phase === 'over') {
      this.status = 'over';
      this.endComment();
      return;
    }
    if (e.advanceDelay > 0) {
      if (e.phase === 'handEnd' || e.phase === 'roundEnd') this.endComment();
      this.timer = setTimeout(function () { self.timer = null; e.advance(); self.flush(); }, e.advanceDelay);
      return;
    }
    var actors = e.toAct();
    if (!actors.length) return;
    var seat = actors[0], s = this.seats[seat];
    var auto = !s || s.kind === 'bot' || !this.members[s.id] || !this.members[s.id].connected;
    if (auto) {
      var d = (s && s.kind === 'bot') ? 650 + Math.random() * 900 : 2500;
      this.timer = setTimeout(function () { self.timer = null; self.autoPlay(seat); }, d);
    } else if (this.opts.turnTime > 0) {
      this.deadline = Date.now() + this.opts.turnTime * 1000;
      this.turnTimer = setTimeout(function () {
        self.turnTimer = null;
        self.sys('Tempo esgotado para ' + s.name + ' — jogada automática.');
        self.autoPlay(seat);
      }, this.opts.turnTime * 1000);
    }
  };

  P.autoPlay = function (seat) {
    var e = this.engine;
    if (!e || this.status !== 'playing') return;
    if (e.toAct().indexOf(seat) < 0) return;
    var v = e.view(seat), a = null;
    try { a = Bots[this.game](v); } catch (err) { a = null; }
    try { e.act(seat, a || v.legal[0]); }
    catch (err2) { if (v.legal[0]) e.act(seat, v.legal[0]); }
    this.flush();
  };

  P.endComment = function () {
    if (this.commented === this.engine.handNo + ':' + this.engine.roundNo + ':' + this.engine.phase) return;
    this.commented = this.engine.handNo + ':' + this.engine.roundNo + ':' + this.engine.phase;
    var bots = this.botSeats(), e = this.engine, self = this;
    if (!bots.length || Math.random() > 0.35) return;
    var seat = bots[Math.floor(Math.random() * bots.length)], kind = 'lose';
    if (this.game === 'truco') {
      var team = e.phase === 'over' ? e.winner : (e.lastHand ? e.lastHand.team : null);
      kind = team === seat % 2 ? 'win' : 'lose';
    } else if (e.lastRound) {
      var row = e.lastRound.rows.filter(function (r) { return r.seat === seat; })[0];
      kind = row && row.lost === 0 ? 'win' : 'lose';
    }
    setTimeout(function () { self.botSay(seat, Bots.phrase(kind)); }, 500 + Math.random() * 800);
  };

  // ---------------- envio ----------------
  P.roomInfo = function () {
    var self = this;
    return {
      code: this.code, game: this.game, opts: this.opts, hostId: this.hostId, status: this.status,
      seats: this.seats.map(function (s) {
        if (!s) return null;
        var m = s.kind === 'human' ? self.members[s.id] : null;
        return { kind: s.kind, id: s.id || null, name: s.name, connected: s.kind === 'bot' || !!(m && m.connected) };
      }),
      members: Object.keys(this.members).map(function (k) {
        var m = self.members[k];
        return { id: m.id, name: m.name, connected: m.connected, seat: self.seatOf(m.id) };
      })
    };
  };

  P.publicInfo = function () {
    var humans = this.seats.filter(function (s) { return s && s.kind === 'human'; }).length;
    return {
      code: this.code, game: this.game, status: this.status, players: this.opts.players,
      humans: humans, free: this.seats.filter(function (s) { return !s; }).length,
      host: this.members[this.hostId] ? this.members[this.hostId].name : '', isPublic: this.opts.isPublic
    };
  };

  P.broadcast = function (msg) {
    for (var k in this.members) if (this.members[k].connected) this.send(k, msg);
  };

  P.broadcastState = function () {
    var room = this.roomInfo(), e = this.engine, now = Date.now();
    for (var k in this.members) {
      if (!this.members[k].connected) continue;
      var seat = this.seatOf(k), view = null;
      if (e) {
        view = e.view(seat);
        view.turnLeft = this.deadline ? Math.max(0, this.deadline - now) : 0;
      }
      this.send(k, { t: 'state', you: k, room: room, view: view });
    }
  };

  Table.cleanText = cleanText;
  return Table;
});
