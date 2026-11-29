/* Arte vetorial do baralho espanhol (40 cartas + verso), gerada uma única vez como
   sprite SVG inline. Cada carta na tela é só um <use> — leve em RAM e nítido em qualquer DPI. */
(function (root) {
  'use strict';
  var GC = root.GC = root.GC || {};
  var Deck = GC.Deck;

  var INK = { oros: '#9a6a00', copas: '#a3241b', espadas: '#1f4f92', bastos: '#3d6b1f' };
  var GAPS = { oros: 1, copas: 2, espadas: 3, bastos: 4 }; // "pintas" no friso do baralho espanhol

  var SUIT_SYMBOLS =
    '<symbol id="su-oros" viewBox="0 0 40 40">' +
      '<circle cx="20" cy="20" r="18" fill="#f2c230" stroke="#8a5a00" stroke-width="2"/>' +
      '<circle cx="20" cy="20" r="12.5" fill="#e3a51b" stroke="#8a5a00" stroke-width="1.2"/>' +
      '<g stroke="#8a5a00" stroke-width="1.5" stroke-linecap="round">' +
        '<path d="M20 9v4M20 27v4M9 20h4M27 20h4M12.2 12.2l2.8 2.8M25 25l2.8 2.8M27.8 12.2L25 15M15 25l-2.8 2.8"/></g>' +
      '<circle cx="20" cy="20" r="4" fill="#c0392b" stroke="#8a5a00" stroke-width="1"/>' +
    '</symbol>' +
    '<symbol id="su-copas" viewBox="0 0 40 40">' +
      '<path d="M6.5 4.5h27c0 10.5-5.2 16.8-13.5 17.6C11.7 21.3 6.5 15 6.5 4.5z" fill="#d23a2f" stroke="#6e1410" stroke-width="1.6"/>' +
      '<path d="M7 5.2h26" stroke="#f2c230" stroke-width="3"/>' +
      '<path d="M12 10c1 5 3.5 8 7 9" stroke="#ff8a7a" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M17 22h6l-1 8h-4z" fill="#f2c230" stroke="#8a5a00" stroke-width="1"/>' +
      '<path d="M9.5 37c0-4.5 4.5-7 10.5-7s10.5 2.5 10.5 7z" fill="#d23a2f" stroke="#6e1410" stroke-width="1.6"/>' +
    '</symbol>' +
    '<symbol id="su-espadas" viewBox="0 0 40 40">' +
      '<path d="M20 1l3.6 6-.6 20h-6l-.6-20z" fill="#a9c6ee" stroke="#1d3f73" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M20 4v22" stroke="#1d3f73" stroke-width=".8"/>' +
      '<path d="M8 26.5h24c-1.5 4-4.5 3.6-7 3.2H15c-2.5.4-5.5.8-7-3.2z" fill="#f2c230" stroke="#8a5a00" stroke-width="1.2"/>' +
      '<rect x="17.4" y="29.8" width="5.2" height="6" rx="1" fill="#2b5fae" stroke="#1d3f73"/>' +
      '<circle cx="20" cy="37.4" r="2.4" fill="#f2c230" stroke="#8a5a00"/>' +
    '</symbol>' +
    '<symbol id="su-bastos" viewBox="0 0 40 40">' +
      '<path d="M15 38.5h10l3-30c-.6-5-4-7-8-7-4.6.4-8 3-8 7.5z" fill="#a8652b" stroke="#4a2a0c" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M18 6c-2 4-2 10-1 16" stroke="#cf8a4a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="22.5" cy="14" r="2" fill="#5e3412"/><circle cx="18" cy="23" r="1.9" fill="#5e3412"/><circle cx="22" cy="30.5" r="1.6" fill="#5e3412"/>' +
      '<path d="M27.5 11c5.5-3.5 8.5-.5 9 2-4.5 2.5-7 1.5-9-2z" fill="#3e8e3a" stroke="#1f4d1d" stroke-width="1"/>' +
      '<path d="M13 19c-5-2.5-8 .2-8.5 2.8 4.6 1.8 7 .6 8.5-2.8z" fill="#3e8e3a" stroke="#1f4d1d" stroke-width="1"/>' +
    '</symbol>';

  var PIPS = {
    1: [[30, 45]],
    2: [[30, 24], [30, 66]],
    3: [[30, 21], [30, 45], [30, 69]],
    4: [[21, 24], [39, 24], [21, 66], [39, 66]],
    5: [[21, 22], [39, 22], [30, 45], [21, 68], [39, 68]],
    6: [[21, 21], [39, 21], [21, 45], [39, 45], [21, 69], [39, 69]],
    7: [[21, 19], [39, 19], [30, 32], [21, 46], [39, 46], [21, 71], [39, 71]]
  };

  function use(id, x, y, w, h, extra) {
    return '<use href="#' + id + '" xlink:href="#' + id + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (extra || '') + '/>';
  }

  function frame(s) {
    var ink = INK[s], g = GAPS[s], out = '<rect x="4" y="4" width="52" height="82" rx="3" fill="none" stroke="' + ink + '" stroke-width="1.3"/>';
    var w = 3, sp = 5, start = 30 - ((g - 1) * sp) / 2;
    for (var i = 0; i < g; i++) {
      var cx = start + i * sp - w / 2;
      out += '<rect x="' + cx + '" y="2.5" width="' + w + '" height="3" fill="#fbf6e9"/>';
      out += '<rect x="' + cx + '" y="84.5" width="' + w + '" height="3" fill="#fbf6e9"/>';
    }
    return out;
  }

  function figure(r, s) {
    var ink = INK[s], skin = '#f1c9a0', out = '<rect x="9" y="13" width="42" height="64" rx="3" fill="' + ink + '" fill-opacity=".09"/>';
    if (r === 11) {
      // Cavalo: cavalo + cavaleiro
      out += '<path d="M14 76l5-20c2-8 7-12 14-13l8-2c4 0 5 4 3 7l-6 3-1 25z" fill="#8b5a2b" stroke="#3a2210" stroke-width="1.2"/>' +
        '<path d="M33 43c-3 5-4 9-4 14" stroke="#3a2210" stroke-width="1.6" fill="none"/>' +
        '<circle cx="40" cy="45" r="1.2" fill="#111"/>' +
        '<path d="M22 50c2-6 4-12 8-15h4c3 3 3 8 2 12z" fill="' + ink + '" stroke="#222" stroke-width="1"/>' +
        '<circle cx="31" cy="29" r="5.2" fill="' + skin + '" stroke="#6b4a2a" stroke-width="1"/>' +
        '<path d="M25.5 26.5c2-5 9-5 11 0z" fill="#2b2b2b"/>' +
        use('su-' + s, 37, 18, 12, 12);
    } else {
      out += '<path d="M20 76l3-27c1-4 4-6 7-6s6 2 7 6l3 27z" fill="' + ink + '" stroke="#222" stroke-width="1.1"/>' +
        '<path d="M24 58h12" stroke="#f2c230" stroke-width="2"/>' +
        '<circle cx="30" cy="36" r="6.2" fill="' + skin + '" stroke="#6b4a2a" stroke-width="1"/>';
      if (r === 12) {
        out += '<path d="M23.5 30.5l1.5-7 3 4 2-5 2 5 3-4 1.5 7z" fill="#f2c230" stroke="#8a5a00" stroke-width="1"/>' +
          '<path d="M24.5 38c1 6 10 6 11 0-2 1.5-9 1.5-11 0z" fill="#e8e2d6" stroke="#8d8576" stroke-width=".8"/>' +
          '<path d="M16 50c4-2 6-2 8 0M44 50c-4-2-6-2-8 0" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
      } else {
        out += '<path d="M23 32c0-6 4-8 7-8s8 1 8 7c-3-2-12-2-15 1z" fill="#2b5fae" stroke="#163464" stroke-width="1"/>' +
          '<path d="M36.5 27l5-4" stroke="#c0392b" stroke-width="1.6" stroke-linecap="round"/>';
      }
      out += use('su-' + s, r === 12 ? 36 : 35, 44, 13, 13);
    }
    return out;
  }

  function cardSymbol(c) {
    var ink = INK[c.s], label = c.r === 1 ? '1' : String(c.r);
    var body = '<rect x=".5" y=".5" width="59" height="89" rx="5" fill="#fbf6e9" stroke="#a99b7c"/>' + frame(c.s);
    // índice grande nos cantos (desenhado por último, por cima das figuras)
    var idx = '<text x="8.6" y="16" font-size="' + (label.length > 1 ? 11.5 : 13.5) + '" font-weight="800" font-family="Georgia,serif" text-anchor="middle" fill="' + ink + '">' + label + '</text>';
    var corners = idx + '<g transform="rotate(180 30 45)">' + idx + '</g>';
    if (c.r <= 7) {
      var big = c.r === 1, sz = big ? 32 : 14;
      PIPS[c.r].forEach(function (p) { body += use('su-' + c.s, p[0] - sz / 2, p[1] - sz / 2, sz, sz); });
      if (big && (c.id === '1e' || c.id === '1b')) // ases bravos com moldura de destaque
        body += '<ellipse cx="30" cy="45" rx="21" ry="25" fill="none" stroke="#c9a227" stroke-width="1.2" stroke-dasharray="2 2"/>';
    } else body += figure(c.r, c.s);
    return '<symbol id="c-' + c.id + '" viewBox="0 0 60 90">' + body + corners + '</symbol>';
  }

  var BACK =
    '<pattern id="bkp" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="8" height="8" fill="#8e1b1b"/><rect width="4" height="4" fill="#a8282a"/></pattern>' +
    '<symbol id="c-back" viewBox="0 0 60 90">' +
      '<rect x=".5" y=".5" width="59" height="89" rx="5" fill="#fbf6e9" stroke="#a99b7c"/>' +
      '<rect x="4" y="4" width="52" height="82" rx="3" fill="url(#bkp)" stroke="#5a0f0f"/>' +
      '<ellipse cx="30" cy="45" rx="15" ry="20" fill="#fbf6e9" stroke="#c9a227" stroke-width="1.5"/>' +
      // cuia de chimarrão com bomba
      '<path d="M22 42c0 9 3.5 14 8 14s8-5 8-14z" fill="#6b8e23" stroke="#33470f" stroke-width="1.2"/>' +
      '<path d="M22 42h16" stroke="#c9a227" stroke-width="2"/>' +
      '<path d="M33 43l5-15" stroke="#b8b8b8" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M25.5 44.5c.3 4 1.5 7 3 8.5" stroke="#9cc24a" stroke-width="1.2" fill="none"/>' +
    '</symbol>' +
    '<symbol id="c-blind" viewBox="0 0 60 90">' +
      '<use href="#c-back" xlink:href="#c-back" width="60" height="90"/>' +
      '<circle cx="30" cy="45" r="11" fill="#1b1b1b" fill-opacity=".75"/>' +
      '<text x="30" y="50.5" font-size="15" font-weight="700" text-anchor="middle" fill="#ffd54a" font-family="Georgia,serif">?</text>' +
    '</symbol>';

  function inject() {
    if (document.getElementById('gc-sprite')) return;
    var syms = SUIT_SYMBOLS + BACK;
    Deck.newDeck().forEach(function (c) { syms += cardSymbol(c); });
    var div = document.createElement('div');
    div.innerHTML = '<svg id="gc-sprite" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>' + syms + '</defs></svg>';
    document.body.insertBefore(div.firstChild, document.body.firstChild);
  }

  // HTML de uma carta. id: '7e' | null (verso) | 'X' (carta cega)
  function html(id, cls, attrs) {
    var sym = id === 'X' ? 'blind' : (id ? id : 'back');
    var title = id && id !== 'X' ? Deck.cardName(id) : (id === 'X' ? 'Sua carta (na testa)' : 'Carta virada');
    return '<div class="card ' + (cls || '') + '"' + (attrs || '') + ' title="' + title + '"><svg viewBox="0 0 60 90" aria-label="' + title + '"><use href="#c-' + sym + '" xlink:href="#c-' + sym + '"/></svg></div>';
  }

  function suitIcon(s, size) {
    size = size || 18;
    return '<svg class="suit-ico" width="' + size + '" height="' + size + '" viewBox="0 0 40 40"><use href="#su-' + s + '" xlink:href="#su-' + s + '"/></svg>';
  }

  GC.Cards = { inject: inject, html: html, suitIcon: suitIcon };
})(typeof self !== 'undefined' ? self : this);
