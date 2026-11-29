/* Baralho espanhol tradicional de 40 cartas (sem 8, 9 e curingas).
   Módulo compartilhado: roda no navegador (global GC.Deck) e no Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.GC = root.GC || {}; root.GC.Deck = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SUITS = ['oros', 'copas', 'espadas', 'bastos'];
  var SUIT_PT = { oros: 'Ouros', copas: 'Copas', espadas: 'Espadas', bastos: 'Paus' };
  var RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  var RANK_PT = { 1: 'Ás', 10: 'Sota', 11: 'Cavalo', 12: 'Rei' };

  function makeCard(r, s) { return { r: r, s: s, id: r + s.charAt(0) }; }

  function newDeck() {
    var d = [];
    for (var i = 0; i < SUITS.length; i++)
      for (var j = 0; j < RANKS.length; j++) d.push(makeCard(RANKS[j], SUITS[i]));
    return d;
  }

  var BY_ID = {};
  newDeck().forEach(function (c) { BY_ID[c.id] = c; });

  function fromId(id) { return BY_ID[id] || null; }

  function shuffle(arr, rng) {
    rng = rng || Math.random;
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function cardName(c) {
    if (typeof c === 'string') c = fromId(c);
    if (!c) return '?';
    return (RANK_PT[c.r] || String(c.r)) + ' de ' + SUIT_PT[c.s];
  }

  return {
    SUITS: SUITS, SUIT_PT: SUIT_PT, RANKS: RANKS, RANK_PT: RANK_PT,
    newDeck: newDeck, fromId: fromId, shuffle: shuffle, cardName: cardName
  };
});
