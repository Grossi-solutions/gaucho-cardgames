/* Motor do Truco Gaúcho (Gaudério) — baralho espanhol de 40 cartas.
   Regras: ver README.md / tela "Regras". Times alternados (assento par x ímpar).
   2, 4 ou 6 jogadores (oficial); 8 ou 10 como variante de mesa. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./deck.js'));
  else { root.GC = root.GC || {}; root.GC.Truco = factory(root.GC.Deck); }
})(typeof self !== 'undefined' ? self : this, function (Deck) {
  'use strict';

  // Força das cartas (maior = mais forte)
  function power(id) {
    var c = Deck.fromId(id);
    if (!c) return 0;
    if (id === '1e') return 14;          // Espadão
    if (id === '1b') return 13;          // Basto (Ás de paus)
    if (id === '7e') return 12;          // Sete de espadas
    if (id === '7o') return 11;          // Sete de ouros
    switch (c.r) {
      case 3: return 10;
      case 2: return 9;
      case 1: return 8;                  // ases falsos (copas e ouros)
      case 12: return 7;
      case 11: return 6;
      case 10: return 5;
      case 7: return 4;                  // setes falsos (copas e paus)
      case 6: return 3;
      case 5: return 2;
      case 4: return 1;
    }
    return 0;
  }

  function envValue(c) { return c.r <= 7 ? c.r : 0; }

  function envidoOf(ids) {
    var cs = ids.map(Deck.fromId), best = 0, i, j;
    for (i = 0; i < cs.length; i++) best = Math.max(best, envValue(cs[i]));
    for (i = 0; i < cs.length; i++)
      for (j = i + 1; j < cs.length; j++)
        if (cs[i].s === cs[j].s) best = Math.max(best, 20 + envValue(cs[i]) + envValue(cs[j]));
    return best;
  }

  function isFlor(ids) {
    if (ids.length !== 3) return false;
    var s = ids[0].slice(-1);
    return ids[1].slice(-1) === s && ids[2].slice(-1) === s;
  }
  function florOf(ids) {
    return 20 + ids.reduce(function (a, id) { return a + envValue(Deck.fromId(id)); }, 0);
  }

  var TRUCO_NAMES = { 2: 'truco', 3: 'retruco', 4: 'vale4' };
  var CALL_TEXT = {
    truco: 'TRUCO!', retruco: 'QUERO RETRUCO!', vale4: 'QUERO VALE QUATRO!',
    envido: 'ENVIDO!', real: 'REAL ENVIDO!', falta: 'FALTA ENVIDO!',
    flor: 'FLOR!', contraflor: 'CONTRA-FLOR!', resto: 'CONTRA-FLOR AO RESTO!',
    achico: 'Com flor me achico.', quero: 'QUERO!', naoquero: 'Não quero.', mazo: 'Vou ao mazo.'
  };

  function TrucoGame(names, opts) {
    opts = opts || {};
    this.n = names.length;
    if (this.n < 2 || this.n > 10 || this.n % 2) throw new Error('Truco exige 2, 4, 6, 8 ou 10 jogadores');
    this.names = names.slice();
    this.opts = {
      target: opts.target || 24,
      flor: opts.flor !== false,
      coberta: opts.coberta !== false
    };
    this.rng = opts.rng || Math.random;
    this.scores = [0, 0];
    this.dealer = Math.floor(this.rng() * this.n);
    this.events = [];
    this.handNo = 0;
    this.phase = 'idle';
    this.winner = null;
    this.advanceDelay = 0;
  }

  var P = TrucoGame.prototype;
  P.team = function (seat) { return seat % 2; };
  P.say = function (seat, key, extra) {
    this.events.push({ seat: seat, call: true, key: key, text: CALL_TEXT[key] + (extra ? ' ' + extra : '') });
  };
  P.info = function (text) { this.events.push({ seat: -1, text: text }); };
  P.teamName = function (t) {
    var self = this, ns = [];
    for (var s = t; s < this.n; s += 2) ns.push(self.names[s]);
    return ns.join(' & ');
  };

  P.start = function () { this.scores = [0, 0]; this.winner = null; this.newHand(); };

  P.newHand = function () {
    var n = this.n, i;
    this.handNo++;
    this.dealer = (this.dealer + 1) % n;
    this.mao = (this.dealer + 1) % n;
    var deck = Deck.shuffle(Deck.newDeck(), this.rng);
    this.hands = [];
    for (i = 0; i < n; i++) this.hands.push(deck.splice(0, 3).map(function (c) { return c.id; }));
    this.orig = this.hands.map(function (h) { return h.slice(); });
    this.tricks = [{ lead: this.mao, plays: [], winner: null, result: null }];
    this.results = [];
    this.turn = this.mao;
    this.trucoLevel = 1;
    this.trucoOwner = null;
    this.pending = null;
    this.envidoState = 'open';
    this.florDone = !this.opts.flor;
    this.florSung = {};
    this.shown = [];         // pontos de envido/flor revelados nesta mão
    this.lastHand = null;
    this.handWinner = null;
    this.phase = 'play';
    this.advanceDelay = 0;
    this.info('Mão ' + this.handNo + ': ' + this.names[this.dealer] + ' deu as cartas. ' + this.names[this.mao] + ' é mão.');
  };

  P.trickIndex = function () { return this.tricks.length - 1; };
  P.hasPlayedFirst = function (seat) {
    return this.tricks[0].plays.some(function (p) { return p.seat === seat; });
  };
  P.hasFlor = function (seat) { return this.opts.flor && isFlor(this.orig[seat]); };
  P.maoOrder = function (seat) { return (seat - this.mao + this.n) % this.n; };
  P.falta = function () { return Math.max(1, this.opts.target - Math.max(this.scores[0], this.scores[1])); };

  // Janela do envido/flor para este jogador
  P.canSing = function (seat) {
    return this.trickIndex() === 0 && !this.hasPlayedFirst(seat);
  };

  P.addScore = function (team, pts, why) {
    if (this.phase === 'over') return true;
    this.scores[team] += pts;
    this.info(this.teamName(team) + ' +' + pts + ' (' + why + ')');
    if (this.scores[team] >= this.opts.target) {
      this.phase = 'over';
      this.winner = team;
      this.pending = null;
      this.advanceDelay = 0;
      this.info('Fim de jogo! Vitória de ' + this.teamName(team) + ' (' + this.scores[0] + ' x ' + this.scores[1] + ').');
      return true;
    }
    return false;
  };

  P.toAct = function () {
    if (this.phase !== 'play') return [];
    if (this.pending) return [this.pending.responder];
    return [this.turn];
  };

  P.legal = function (seat) {
    var L = [], self = this;
    if (this.phase !== 'play' || seat < 0) return L;
    var pend = this.pending, me = this.team(seat), ti = this.trickIndex();
    var floreable = !this.florDone && this.hasFlor(seat) && !this.florSung[seat] && this.canSing(seat);

    if (pend) {
      if (pend.responder !== seat) return L;
      if (pend.type === 'truco') {
        L.push({ a: 'quero' }, { a: 'naoquero' });
        if (pend.level < 4) L.push({ a: TRUCO_NAMES[pend.level + 1] });
        // "O envido está primeiro": responder ao primeiro truco com envido/flor
        if (pend.level === 2 && this.trucoLevel === 1 && this.canSing(seat)) {
          if (floreable) L.push({ a: 'flor' });
          else if (this.envidoState === 'open' && !this.anyFlorSung()) L.push({ a: 'envido' }, { a: 'real' }, { a: 'falta' });
        }
      } else if (pend.type === 'envido') {
        var c = pend.calls;
        L.push({ a: 'quero' }, { a: 'naoquero' });
        if (c.length === 1 && c[0] === 'envido') L.push({ a: 'envido' });
        if (c.indexOf('real') < 0 && c.indexOf('falta') < 0) L.push({ a: 'real' });
        if (c.indexOf('falta') < 0) L.push({ a: 'falta' });
        if (floreable) L.push({ a: 'flor' });
      } else if (pend.type === 'flor') {
        if (pend.stage === 'flor') L.push({ a: 'contraflor' }, { a: 'resto' }, { a: 'achico' });
        else if (pend.stage === 'contra') L.push({ a: 'quero' }, { a: 'resto' }, { a: 'naoquero' });
        else L.push({ a: 'quero' }, { a: 'naoquero' });
      }
      return L;
    }

    if (this.turn !== seat) return L;
    this.hands[seat].forEach(function (id) {
      L.push({ a: 'play', card: id });
      if (ti > 0 && self.opts.coberta) L.push({ a: 'play', card: id, hidden: true });
    });
    if (this.trucoLevel < 4 && (this.trucoOwner === null || this.trucoOwner === me))
      L.push({ a: TRUCO_NAMES[this.trucoLevel + 1] });
    if (floreable) L.push({ a: 'flor' });
    else if (this.envidoState === 'open' && this.trucoLevel === 1 && this.canSing(seat) && !this.anyFlorSung())
      L.push({ a: 'envido' }, { a: 'real' }, { a: 'falta' });
    L.push({ a: 'mazo' });
    return L;
  };

  P.anyFlorSung = function () { for (var k in this.florSung) return true; return false; };

  P.isLegal = function (seat, act) {
    return this.legal(seat).some(function (l) {
      return l.a === act.a && (l.a !== 'play' || (l.card === act.card && !!l.hidden === !!act.hidden));
    });
  };

  P.act = function (seat, act) {
    if (!act || !this.isLegal(seat, act)) throw new Error('Jogada inválida');
    var a = act.a;
    if (a === 'play') return this.playCard(seat, act.card, !!act.hidden);
    if (a === 'truco' || a === 'retruco' || a === 'vale4') return this.callTruco(seat, a);
    if (a === 'envido' || a === 'real' || a === 'falta') return this.callEnvido(seat, a);
    if (a === 'flor') return this.singFlor(seat);
    if (a === 'contraflor' || a === 'resto' || a === 'achico') return this.florResponse(seat, a);
    if (a === 'quero' || a === 'naoquero') return this.respond(seat, a === 'quero');
    if (a === 'mazo') {
      this.say(seat, 'mazo');
      return this.endHand(1 - this.team(seat), this.trucoLevel, this.names[seat] + ' foi ao mazo');
    }
  };

  // ---------- Truco ----------
  P.callTruco = function (seat, a) {
    var pend = this.pending;
    this.say(seat, a);
    if (pend && pend.type === 'truco') {
      this.trucoLevel = pend.level; // subir implica aceitar o anterior
      this.pending = { type: 'truco', level: pend.level + 1, caller: seat, responder: pend.caller };
    } else {
      this.pending = { type: 'truco', level: this.trucoLevel + 1, caller: seat, responder: (seat + 1) % this.n };
    }
  };

  P.respond = function (seat, yes) {
    var pend = this.pending;
    this.say(seat, yes ? 'quero' : 'naoquero');
    if (pend.type === 'truco') {
      if (yes) {
        this.trucoLevel = pend.level;
        this.trucoOwner = this.team(seat);
        this.pending = null;
        if (this.envidoState === 'open') this.envidoState = 'closed';
      } else {
        this.pending = null;
        this.endHand(this.team(pend.caller), pend.level - 1, 'truco não querido');
      }
    } else if (pend.type === 'envido') {
      this.resolveEnvido(yes);
    } else if (pend.type === 'flor') {
      this.resolveFlorContest(yes);
    }
  };

  // ---------- Envido ----------
  P.callEnvido = function (seat, a) {
    var pend = this.pending;
    this.say(seat, a);
    if (pend && pend.type === 'envido') {
      pend.calls.push(a);
      var prev = pend.caller;
      pend.caller = seat;
      pend.responder = prev;
    } else if (pend && pend.type === 'truco') {
      this.pending = { type: 'envido', calls: [a], caller: seat, responder: pend.caller, resume: pend };
      this.info('O envido está primeiro!');
    } else {
      this.pending = { type: 'envido', calls: [a], caller: seat, responder: (seat + 1) % this.n, resume: null };
    }
  };

  P.bestOfTeam = function (team, fn) {
    var best = -1, who = -1;
    for (var s = team; s < this.n; s += 2) {
      var v = fn.call(this, s);
      if (v > best || (v === best && this.maoOrder(s) < this.maoOrder(who))) { best = v; who = s; }
    }
    return { v: best, seat: who };
  };

  P.resolveEnvido = function (yes) {
    var pend = this.pending, c = pend.calls, self = this;
    var callerTeam = this.team(pend.caller);
    this.envidoState = 'done';
    this.pending = pend.resume || null;
    if (!yes) {
      var prev = 0;
      c.slice(0, -1).forEach(function (k) { prev += k === 'real' ? 3 : 2; });
      this.addScore(callerTeam, Math.max(1, prev), 'envido não querido');
      return;
    }
    var val;
    if (c.indexOf('falta') >= 0) val = this.falta();
    else { val = 0; c.forEach(function (k) { val += k === 'real' ? 3 : 2; }); }
    var envOf = function (s) { return envidoOf(self.orig[s]); };
    var b0 = this.bestOfTeam(0, envOf), b1 = this.bestOfTeam(1, envOf);
    var win;
    if (b0.v !== b1.v) win = b0.v > b1.v ? b0 : b1;
    else win = this.maoOrder(b0.seat) < this.maoOrder(b1.seat) ? b0 : b1;
    var lose = win === b0 ? b1 : b0;
    this.shown.push({ seat: b0.seat, kind: 'envido', v: b0.v }, { seat: b1.seat, kind: 'envido', v: b1.v });
    this.info(this.names[lose.seat] + ': ' + lose.v + ' de envido. ' + this.names[win.seat] + ': ' + win.v + (win.v === lose.v ? ' (empate, ganha quem é mão)' : '') + '.');
    this.addScore(this.team(win.seat), val, 'envido');
  };

  // ---------- Flor ----------
  P.singFlor = function (seat) {
    var team = this.team(seat), pend = this.pending, self = this, resume = null;
    this.say(seat, 'flor');
    if (pend && pend.type === 'envido') { resume = pend.resume || null; this.info('A flor anula o envido.'); }
    else if (pend && pend.type === 'truco') resume = pend;
    this.envidoState = 'done';
    var mine = [], opp = [];
    for (var s = 0; s < this.n; s++) {
      if (!this.hasFlor(s) || this.florSung[s]) continue;
      if (this.team(s) === team) mine.push(s);
      else if (this.canSing(s) || s === seat) opp.push(s);
    }
    mine.forEach(function (s) { self.florSung[s] = true; });
    if (!opp.length) {
      this.florDone = true;
      this.pending = resume;
      this.addScore(team, 3 * mine.length, mine.length > 1 ? mine.length + ' flores' : 'flor');
      return;
    }
    // adversário com flor: começa a disputa
    opp.sort(function (x, y) { return ((x - seat + self.n) % self.n) - ((y - seat + self.n) % self.n); });
    this.pending = { type: 'flor', stage: 'flor', caller: seat, responder: opp[0], resume: resume, opp: opp };
  };

  P.florResponse = function (seat, a) {
    var pend = this.pending, self = this;
    this.say(seat, a);
    if (pend.stage === 'flor') pend.opp.forEach(function (s) { self.florSung[s] = true; });
    if (a === 'achico') {
      this.florDone = true;
      this.pending = pend.resume;
      this.addScore(this.team(pend.caller), 4, 'flor (adversário se achicou)');
      return;
    }
    var prev = pend.caller;
    pend.stage = a === 'contraflor' ? 'contra' : (pend.stage === 'contra' ? 'resto2' : 'resto');
    pend.caller = seat;
    pend.responder = prev;
  };

  P.resolveFlorContest = function (yes) {
    var pend = this.pending, self = this;
    this.florDone = true;
    this.pending = pend.resume;
    if (!yes) {
      var pts = pend.stage === 'resto2' ? 6 : 4;
      this.addScore(this.team(pend.caller), pts, 'flor não querida');
      return;
    }
    var fOf = function (s) { return self.hasFlor(s) ? florOf(self.orig[s]) : -1; };
    var b0 = this.bestOfTeam(0, fOf), b1 = this.bestOfTeam(1, fOf);
    var win = b0.v !== b1.v ? (b0.v > b1.v ? b0 : b1) : (this.maoOrder(b0.seat) < this.maoOrder(b1.seat) ? b0 : b1);
    var lose = win === b0 ? b1 : b0;
    this.shown.push({ seat: b0.seat, kind: 'flor', v: b0.v }, { seat: b1.seat, kind: 'flor', v: b1.v });
    this.info(this.names[lose.seat] + ': flor de ' + lose.v + '. ' + this.names[win.seat] + ': flor de ' + win.v + '.');
    var val = pend.stage === 'contra' ? 6 : this.falta();
    this.addScore(this.team(win.seat), val, pend.stage === 'contra' ? 'contra-flor' : 'contra-flor ao resto');
  };

  // ---------- Cartas e vazas ----------
  P.playCard = function (seat, id, hidden) {
    var h = this.hands[seat];
    h.splice(h.indexOf(id), 1);
    var trick = this.tricks[this.trickIndex()];
    trick.plays.push({ seat: seat, id: id, hidden: hidden });
    if (this.trickIndex() === 0 && this.envidoState === 'open' && trick.plays.length === this.n) this.envidoState = 'closed';
    if (this.trickIndex() === 0 && trick.plays.length === this.n && this.florDone === false) this.florDone = true;
    if (trick.plays.length < this.n) { this.turn = (seat + 1) % this.n; return; }

    // resolve a vaza
    var best = -1, top = [], self = this;
    trick.plays.forEach(function (p) {
      var pw = p.hidden ? 0 : power(p.id);
      if (pw > best) { best = pw; top = [p]; } else if (pw === best) top.push(p);
    });
    var teams = {};
    top.forEach(function (p) { teams[self.team(p.seat)] = true; });
    var res = Object.keys(teams).length > 1 ? -1 : this.team(top[0].seat);
    trick.result = res;
    trick.winner = res === -1 ? null : top[0].seat;
    trick.nextLead = top[0].seat;
    this.results.push(res);
    this.info(res === -1 ? 'Vaza ' + this.tricks.length + ' empatada (parda).' :
      'Vaza ' + this.tricks.length + ' para ' + this.names[top[0].seat] + '.');
    this.handWinner = this.decide();
    this.phase = 'trickEnd';
    this.advanceDelay = 1400;
  };

  P.decide = function () {
    var r = this.results, mt = this.team(this.mao);
    if (r.length >= 2) {
      if (r[0] !== -1 && r[0] === r[1]) return r[0];
      if (r[0] === -1 && r[1] !== -1) return r[1];
      if (r[0] !== -1 && r[1] === -1) return r[0];
    }
    if (r.length === 3) {
      if (r[0] === -1 && r[1] === -1) return r[2] !== -1 ? r[2] : mt;
      if (r[2] === -1) return r[0];
      return r[2];
    }
    return null;
  };

  P.endHand = function (team, pts, why) {
    this.pending = null;
    this.lastHand = { team: team, points: pts, why: why };
    if (this.addScore(team, pts, why)) return;
    this.phase = 'handEnd';
    this.advanceDelay = 2600;
  };

  P.advance = function () {
    if (this.phase === 'trickEnd') {
      var t = this.tricks[this.trickIndex()];
      if (this.handWinner !== null) {
        return this.endHand(this.handWinner, this.trucoLevel, this.trucoLevel > 1 ? TRUCO_NAMES[this.trucoLevel] : 'mão');
      }
      this.tricks.push({ lead: t.nextLead, plays: [], winner: null, result: null });
      this.turn = t.nextLead;
      this.phase = 'play';
      this.advanceDelay = 0;
    } else if (this.phase === 'handEnd') {
      this.newHand();
    }
  };

  P.view = function (seat) {
    var self = this, n = this.n, pend = this.pending;
    var showAll = this.phase === 'handEnd' || this.phase === 'over';
    return {
      game: 'truco', seat: seat, n: n, names: this.names,
      teamOf: this.names.map(function (_, s) { return s % 2; }),
      scores: this.scores.slice(), target: this.opts.target, flor: this.opts.flor,
      dealer: this.dealer, mao: this.mao, turn: this.turn, phase: this.phase, handNo: this.handNo,
      hand: seat >= 0 && this.hands ? this.hands[seat].slice() : [],
      counts: this.hands ? this.hands.map(function (h) { return h.length; }) : [],
      reveal: showAll && this.hands ? this.hands.map(function (h) { return h.slice(); }) : null,
      tricks: (this.tricks || []).map(function (t) {
        return {
          lead: t.lead, result: t.result, winner: t.winner,
          plays: t.plays.map(function (p) { return { seat: p.seat, id: p.hidden ? null : p.id, hidden: p.hidden }; })
        };
      }),
      results: (this.results || []).slice(),
      trucoLevel: this.trucoLevel, trucoOwner: this.trucoOwner,
      pending: pend ? { type: pend.type, level: pend.level, calls: pend.calls ? pend.calls.slice() : null, stage: pend.stage, caller: pend.caller, responder: pend.responder } : null,
      envidoState: this.envidoState, shown: (this.shown || []).slice(),
      myEnvido: seat >= 0 && this.orig ? envidoOf(this.orig[seat]) : null,
      myFlor: seat >= 0 && this.orig ? this.hasFlor(seat) : false,
      myOrig: seat >= 0 && this.orig ? this.orig[seat].slice() : [],
      legal: this.legal(seat), toAct: this.toAct(),
      lastHand: this.lastHand, winner: this.winner
    };
  };

  return { Game: TrucoGame, power: power, envidoOf: envidoOf, florOf: florOf, isFlor: isFlor, CALL_TEXT: CALL_TEXT };
});
