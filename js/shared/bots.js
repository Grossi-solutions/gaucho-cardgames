/* Inteligência dos bots — decide apenas com a visão do próprio assento (sem trapaça). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./deck.js'), require('./truco.js'), require('./fodinha.js'));
  else { root.GC = root.GC || {}; root.GC.Bots = factory(root.GC.Deck, root.GC.Truco, root.GC.Fodinha); }
})(typeof self !== 'undefined' ? self : this, function (Deck, Truco, Fodinha) {
  'use strict';

  var R = Math.random;
  function find(L, a) { for (var i = 0; i < L.length; i++) if (L[i].a === a) return L[i]; return null; }
  function pick(L, names) { for (var i = 0; i < names.length; i++) { var x = find(L, names[i]); if (x) return x; } return null; }

  // ------------------------- TRUCO -------------------------
  function trucoStrength(v) {
    var me = v.teamOf[v.seat], ps = v.hand.map(Truco.power);
    if (!ps.length) return 0.3;
    var top = Math.max.apply(null, ps) / 14, avg = ps.reduce(function (a, b) { return a + b; }, 0) / ps.length / 14;
    var won = 0, lost = 0;
    v.results.forEach(function (r) { if (r === me) won++; else if (r !== -1) lost++; });
    var s = 0.55 * top + 0.3 * avg + 0.3 * won - 0.35 * lost;
    // situação da vaza corrente
    var t = v.tricks[v.tricks.length - 1];
    if (t && t.plays.length) {
      var best = tableBest(v, t);
      if (best.team === me) s += 0.1;
      else if (Math.max.apply(null, ps) <= best.pw) s -= 0.2;
    }
    if (v.n > 2) s += 0.06;
    return s;
  }

  function tableBest(v, t) {
    var best = -1, team = null;
    t.plays.forEach(function (p) {
      var pw = p.hidden ? 0 : Truco.power(p.id);
      var tm = v.teamOf[p.seat];
      if (pw > best) { best = pw; team = tm; } else if (pw === best && tm !== team) team = -1;
    });
    return { pw: best, team: team };
  }

  function trucoPlay(v, L) {
    var me = v.teamOf[v.seat];
    var cards = v.hand.slice().sort(function (a, b) { return Truco.power(a) - Truco.power(b); });
    var lo = cards[0], hi = cards[cards.length - 1];
    var t = v.tricks[v.tricks.length - 1], ti = v.tricks.length - 1;
    var playOf = function (id) { return { a: 'play', card: id }; };
    if (!t.plays.length) {
      if (ti === 0) return playOf(Truco.power(hi) >= 12 || cards.length < 3 ? hi : cards[1]);
      return playOf(Truco.power(hi) >= 9 ? hi : lo);
    }
    var best = tableBest(v, t);
    var last = t.plays.length === v.n - 1;
    if (best.team === me && (last || best.pw >= 10)) return playOf(lo);
    for (var i = 0; i < cards.length; i++) if (Truco.power(cards[i]) > best.pw) return playOf(cards[i]);
    var wonFirst = v.results[0] === me;
    for (i = 0; i < cards.length; i++)
      if (Truco.power(cards[i]) === best.pw && best.team !== me && (wonFirst || ti === 0)) return playOf(cards[i]);
    if (ti > 0 && find(L, 'play') && L.some(function (l) { return l.hidden; }) && R() < 0.3)
      return { a: 'play', card: lo, hidden: true };
    return playOf(lo);
  }

  function truco(v) {
    var L = v.legal;
    if (!L.length) return null;
    var p = v.pending, e = v.myEnvido || 0, x;
    var fv = v.myFlor ? Truco.florOf(v.myOrig) : 0;
    if (find(L, 'flor')) return { a: 'flor' };
    if (p && p.type === 'flor') {
      if (p.stage === 'flor') return fv >= 32 ? pick(L, ['resto', 'contraflor']) : fv >= 28 ? { a: 'contraflor' } : { a: 'achico' };
      if (p.stage === 'contra') return fv >= 33 ? pick(L, ['resto', 'quero']) : fv >= 29 ? { a: 'quero' } : { a: 'naoquero' };
      return fv >= 31 ? { a: 'quero' } : { a: 'naoquero' };
    }
    if (p && p.type === 'envido') {
      if (p.calls.indexOf('falta') >= 0) return { a: e >= 30 ? 'quero' : 'naoquero' };
      if (e >= 32 && (x = pick(L, R() < 0.3 ? ['falta'] : ['real', 'falta']))) return x;
      if (e >= 27) return { a: 'quero' };
      if (e >= 24 && p.calls.length === 1 && R() < 0.35) return { a: 'quero' };
      return { a: 'naoquero' };
    }
    var s = trucoStrength(v);
    if (p && p.type === 'truco') {
      if (find(L, 'envido') && e >= 27) return e >= 31 ? pick(L, ['real', 'envido']) : { a: 'envido' };
      var raise = pick(L, ['retruco', 'vale4']);
      if (raise && s > 0.85 + (p.level - 2) * 0.08) return raise;
      if (s > 0.5 + (p.level - 2) * 0.06 || R() < 0.12) return { a: 'quero' };
      return { a: 'naoquero' };
    }
    // minha vez, sem pedido pendente
    if (find(L, 'envido')) {
      if (e >= 31 && R() < 0.8) return R() < 0.25 ? { a: 'falta' } : { a: 'real' };
      if (e >= 27 && R() < 0.8) return { a: 'envido' };
      if (e < 20 && R() < 0.05) return { a: 'envido' }; // blefe
    }
    var call = pick(L, ['truco', 'retruco', 'vale4']);
    if (call && (s > 0.78 || R() < 0.05)) return call;
    if (find(L, 'play')) return trucoPlay(v, L);
    return L[0];
  }

  // ------------------------- FODINHA -------------------------
  function fodinha(v) {
    var L = v.legal;
    if (!L.length) return null;
    var pw = Fodinha.powerWith(v.manilha);
    var alive = v.alive.filter(Boolean).length;
    var seen = {};
    seen[v.vira] = true;
    v.hand.forEach(function (id) { seen[id] = true; });
    if (v.others) v.others.forEach(function (h) { if (h) h.forEach(function (id) { seen[id] = true; }); });
    var unseen = Deck.newDeck().map(function (c) { return c.id; }).filter(function (id) { return !seen[id]; });

    if (L[0].a === 'bid') {
      var est;
      if (v.blind) {
        var bestOther = -1;
        v.others.forEach(function (h) { if (h && h.length) bestOther = Math.max(bestOther, pw(h[0])); });
        var stronger = unseen.filter(function (id) { return pw(id) > bestOther; }).length;
        est = stronger / Math.max(1, unseen.length) > 0.5 ? 1 : 0;
      } else {
        est = 0;
        v.hand.forEach(function (id) {
          var weaker = unseen.filter(function (u) { return pw(u) < pw(id); }).length / Math.max(1, unseen.length);
          est += Math.pow(weaker, alive - 1);
        });
        est = Math.round(est + (R() - 0.5) * 0.4);
      }
      var bestBid = L[0];
      L.forEach(function (l) { if (Math.abs(l.n - est) < Math.abs(bestBid.n - est)) bestBid = l; });
      return bestBid;
    }

    if (v.blind) return L[0];
    var need = v.bids[v.seat] - v.made[v.seat];
    var cards = v.hand.slice().sort(function (a, b) { return pw(a) - pw(b); });
    var plays = v.trick ? v.trick.plays : [];
    var cnt = {}, best = -1;
    plays.forEach(function (p) { var x = pw(p.id); cnt[x] = (cnt[x] || 0) + 1; });
    plays.forEach(function (p) { var x = pw(p.id); if ((v.tie !== 'anula' || cnt[x] === 1) && x > best) best = x; });
    var playOf = function (id) { return { a: 'play', card: id }; };
    if (need > 0) {
      if (!plays.length) return playOf(cards[cards.length - 1]);
      for (var i = 0; i < cards.length; i++) if (pw(cards[i]) > best) return playOf(cards[i]);
      return playOf(cards[0]);
    }
    if (!plays.length) return playOf(cards[0]);
    for (i = cards.length - 1; i >= 0; i--) if (pw(cards[i]) < best || (v.tie === 'anula' && cnt[pw(cards[i])])) return playOf(cards[i]);
    return playOf(cards[0]);
  }

  // Frases gaúchas para o chat dos bots
  var PHRASES = {
    win: ['Bah, essa foi de mão cheia!', 'Tri legal, tchê!', 'Toma-lhe!', 'Vamo que vamo, gurizada!', 'Isso que é carta de macho!'],
    lose: ['Barbaridade...', 'Que mão de alpargata!', 'Tá loco, tchê!', 'Me passa o chimarrão que eu preciso pensar.', 'Bueno, faz parte.'],
    call: ['Te prepara, índio velho!', 'Agora a cobra vai fumar!', 'Não te achica!', 'Bah, vou pagar pra ver!'],
    greet: ['Buenas, tchê!', 'Bah, que mesa linda!', 'Bom jogo a todos, gurizada!', 'Opa, cheguei pra jogar!']
  };
  function phrase(kind) { var a = PHRASES[kind] || PHRASES.greet; return a[Math.floor(R() * a.length)]; }

  var NAMES = ['Tio Bento', 'Dona Chica', 'Juca Peão', 'Guri Lauro', 'Tia Zulmira', 'Neco Tropeiro', 'Dona Rosa',
    'Seu Ataliba', 'Prenda Lia', 'Bagual Tião', 'Vô Fermino', 'Paisano Zeca'];

  return { truco: truco, fodinha: fodinha, phrase: phrase, NAMES: NAMES, PHRASES: PHRASES };
});
