/* Motor da Fodinha ("Faz quantas?") com baralho espanhol de 40 cartas — regra gaúcha.
   Ordem: 4 5 6 7 10 11 12 1 2 3; manilha = carta seguinte à vira;
   naipes das manilhas: Paus (zap) > Copas > Espadas > Ouros.
   Rodada de 1 carta: carta "na testa" (vê as dos outros, não a sua). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./deck.js'));
  else { root.GC = root.GC || {}; root.GC.Fodinha = factory(root.GC.Deck); }
})(typeof self !== 'undefined' ? self : this, function (Deck) {
  'use strict';

  var ORDER = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];
  var MANILHA_SUIT = { bastos: 4, copas: 3, espadas: 2, oros: 1 };
  var MANILHA_NAME = { bastos: 'Zap', copas: 'Copas', espadas: 'Espadilha', oros: 'Pica-fumo' };

  function powerWith(manilha) {
    return function (id) {
      var c = Deck.fromId(id);
      if (!c) return -1;
      if (c.r === manilha) return 100 + MANILHA_SUIT[c.s];
      return ORDER.indexOf(c.r);
    };
  }

  function FodinhaGame(names, opts) {
    opts = opts || {};
    this.n = names.length;
    if (this.n < 2 || this.n > 10) throw new Error('Fodinha: 2 a 10 jogadores');
    this.names = names.slice();
    this.opts = {
      lives: opts.lives || 5,
      maxCards: opts.maxCards || 7,
      tie: opts.tie === 'ultima' ? 'ultima' : 'anula'
    };
    this.rng = opts.rng || Math.random;
    this.events = [];
    this.phase = 'idle';
    this.advanceDelay = 0;
  }
  var P = FodinhaGame.prototype;

  P.info = function (text) { this.events.push({ seat: -1, text: text }); };
  P.say = function (seat, text) { this.events.push({ seat: seat, call: true, text: text }); };

  P.aliveCount = function () { return this.alive.filter(Boolean).length; };
  P.nextAlive = function (seat) {
    for (var i = 1; i <= this.n; i++) { var s = (seat + i) % this.n; if (this.alive[s]) return s; }
    return seat;
  };

  P.start = function () {
    var n = this.n;
    this.lives = []; this.alive = [];
    for (var i = 0; i < n; i++) { this.lives.push(this.opts.lives); this.alive.push(true); }
    this.dealer = Math.floor(this.rng() * n);
    this.cards = 0; this.dir = 1; this.roundNo = 0;
    this.winners = null; this.lastRound = null;
    this.newRound();
  };

  P.maxCards = function () {
    return Math.max(1, Math.min(this.opts.maxCards, Math.floor(39 / this.aliveCount())));
  };

  P.newRound = function () {
    var max = this.maxCards(), next;
    if (this.cards === 0) { next = 1; this.dir = 1; }
    else {
      next = this.cards + this.dir;
      if (next > max) { this.dir = -1; next = Math.max(1, max - 1); }
      if (next < 1) { this.dir = 1; next = Math.min(2, max); }
    }
    this.cards = Math.min(next, max);
    this.roundNo++;
    this.dealer = this.nextAlive(this.dealer);
    var deck = Deck.shuffle(Deck.newDeck(), this.rng), self = this;
    this.hands = [];
    for (var s = 0; s < this.n; s++)
      this.hands.push(this.alive[s] ? deck.splice(0, this.cards).map(function (c) { return c.id; }) : []);
    var vira = deck.pop();
    this.vira = vira.id;
    this.manilha = ORDER[(ORDER.indexOf(vira.r) + 1) % ORDER.length];
    this.power = powerWith(this.manilha);
    this.bids = this.names.map(function () { return null; });
    this.made = this.names.map(function () { return 0; });
    this.first = this.nextAlive(this.dealer);
    this.turn = this.first;
    this.trick = { lead: this.first, plays: [] };
    this.lastTrick = null;
    this.phase = 'bid';
    this.advanceDelay = 0;
    this.info('Rodada ' + this.roundNo + ' — ' + this.cards + (this.cards > 1 ? ' cartas' : ' carta (na testa!)') +
      '. Vira: ' + Deck.cardName(this.vira) + ' → manilha: ' + (Deck.RANK_PT[this.manilha] || this.manilha) + '. ' +
      this.names[this.dealer] + ' dá as cartas.');
    void self;
  };

  P.blind = function () { return this.cards === 1 && (this.phase === 'bid' || this.phase === 'play'); };

  P.toAct = function () {
    return (this.phase === 'bid' || this.phase === 'play') ? [this.turn] : [];
  };

  P.forbiddenBid = function () {
    var sum = 0, self = this;
    this.bids.forEach(function (b, s) { if (b !== null && s !== self.dealer) sum += b; });
    return this.cards - sum; // valor proibido para o "pé" (quem deu as cartas)
  };

  P.legal = function (seat) {
    var L = [];
    if (seat < 0 || this.turn !== seat) return L;
    if (this.phase === 'bid') {
      var forb = seat === this.dealer ? this.forbiddenBid() : -1;
      for (var b = 0; b <= this.cards; b++) if (b !== forb) L.push({ a: 'bid', n: b });
    } else if (this.phase === 'play') {
      if (this.blind()) L.push({ a: 'play', card: 'X' });
      else this.hands[seat].forEach(function (id) { L.push({ a: 'play', card: id }); });
    }
    return L;
  };

  P.act = function (seat, act) {
    var ok = act && this.legal(seat).some(function (l) {
      return l.a === act.a && (l.a === 'bid' ? l.n === act.n : l.card === act.card);
    });
    if (!ok) throw new Error('Jogada inválida');
    if (act.a === 'bid') {
      this.bids[seat] = act.n;
      this.say(seat, 'Faço ' + act.n + '!');
      if (seat === this.dealer) { this.phase = 'play'; this.turn = this.first; this.info('Somatório: ' + this.bidSum() + ' de ' + this.cards + '.'); }
      else this.turn = this.nextAlive(seat);
      return;
    }
    var id = act.card === 'X' ? this.hands[seat][0] : act.card;
    var h = this.hands[seat];
    h.splice(h.indexOf(id), 1);
    this.trick.plays.push({ seat: seat, id: id });
    if (this.trick.plays.length < this.aliveCount()) { this.turn = this.nextAlive(seat); return; }
    this.resolveTrick();
  };

  P.bidSum = function () { return this.bids.reduce(function (a, b) { return a + (b || 0); }, 0); };

  P.resolveTrick = function () {
    var self = this, plays = this.trick.plays, count = {}, winner = null;
    plays.forEach(function (p) { var pw = self.power(p.id); count[pw] = (count[pw] || 0) + 1; p.pw = pw; });
    if (this.opts.tie === 'anula') {
      var best = -1;
      plays.forEach(function (p) {
        p.cancelled = count[p.pw] > 1;
        if (!p.cancelled && p.pw > best) { best = p.pw; winner = p.seat; }
      });
    } else {
      var top = -1;
      plays.forEach(function (p) { if (p.pw >= top) { top = p.pw; winner = p.seat; } });
    }
    this.trick.winner = winner;
    if (winner !== null) {
      this.made[winner]++;
      this.trick.nextLead = winner;
      this.info('Vaza para ' + this.names[winner] + '.');
    } else {
      this.trick.nextLead = this.trick.lead;
      this.info('Cartas empatadas se anularam — vaza embuchada, ninguém faz.');
    }
    this.lastTrick = this.trick;
    this.phase = 'trickEnd';
    this.advanceDelay = 1500;
  };

  P.advance = function () {
    if (this.phase === 'trickEnd') {
      var empty = this.hands.every(function (h) { return h.length === 0; });
      if (empty) return this.endRound();
      this.trick = { lead: this.lastTrick.nextLead, plays: [] };
      this.turn = this.trick.lead;
      this.phase = 'play';
      this.advanceDelay = 0;
    } else if (this.phase === 'roundEnd') {
      this.newRound();
    }
  };

  P.endRound = function () {
    var self = this, rows = [], died = [];
    for (var s = 0; s < this.n; s++) {
      if (!this.alive[s]) continue;
      var lost = Math.abs(this.bids[s] - this.made[s]);
      var before = this.lives[s];
      this.lives[s] -= lost;
      rows.push({ seat: s, bid: this.bids[s], made: this.made[s], lost: lost, lives: this.lives[s] });
      if (lost) this.info(this.names[s] + ' pediu ' + this.bids[s] + ', fez ' + this.made[s] + ' → perde ' + lost + (lost > 1 ? ' vidas' : ' vida') + '.');
      if (this.lives[s] <= 0) died.push({ seat: s, before: before, after: this.lives[s] });
    }
    died.forEach(function (d) { self.alive[d.seat] = false; self.info('☠ ' + self.names[d.seat] + ' foi eliminado!'); });
    this.lastRound = { rows: rows, died: died.map(function (d) { return d.seat; }) };
    var left = this.aliveCount();
    if (left <= 1) {
      if (left === 1) this.winners = [this.alive.indexOf(true)];
      else {
        var max = Math.max.apply(null, died.map(function (d) { return d.after; }));
        this.winners = died.filter(function (d) { return d.after === max; }).map(function (d) { return d.seat; });
      }
      this.phase = 'over';
      this.advanceDelay = 0;
      this.info('Fim de jogo! ' + this.winners.map(function (s) { return self.names[s]; }).join(' e ') + (this.winners.length > 1 ? ' empataram.' : ' venceu!'));
      return;
    }
    this.phase = 'roundEnd';
    this.advanceDelay = 3200;
  };

  P.view = function (seat) {
    var self = this, blind = this.blind();
    var trick = this.phase === 'trickEnd' ? this.lastTrick : this.trick;
    var others = null;
    if (blind) {
      others = this.hands.map(function (h, s) { return s === seat ? null : h.slice(); });
    }
    return {
      game: 'fodinha', seat: seat, n: this.n, names: this.names,
      lives: this.lives.slice(), alive: this.alive.slice(), maxLives: this.opts.lives,
      dealer: this.dealer, turn: this.turn, phase: this.phase, roundNo: this.roundNo,
      cards: this.cards, vira: this.vira, manilha: this.manilha, blind: blind,
      bids: this.bids.slice(), made: this.made.slice(),
      forbidden: this.phase === 'bid' ? this.forbiddenBid() : null,
      hand: seat >= 0 && this.alive[seat] ? (blind ? this.hands[seat].map(function () { return 'X'; }) : this.hands[seat].slice()) : [],
      others: others,
      counts: this.hands.map(function (h) { return h.length; }),
      trick: trick ? {
        lead: trick.lead, winner: trick.winner === undefined ? null : trick.winner, done: this.phase === 'trickEnd',
        plays: trick.plays.map(function (p) { return { seat: p.seat, id: p.id, cancelled: !!p.cancelled }; })
      } : null,
      legal: this.legal(seat), toAct: this.toAct(),
      lastRound: this.lastRound, winners: this.winners, tie: this.opts.tie
    };
  };

  return { Game: FodinhaGame, ORDER: ORDER, MANILHA_SUIT: MANILHA_SUIT, MANILHA_NAME: MANILHA_NAME, powerWith: powerWith };
});
