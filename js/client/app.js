/* Interface do Galpão das Cartas. JavaScript puro, sem bibliotecas. */
(function () {
  'use strict';
  var GC = window.GC, Cards = GC.Cards, Deck = GC.Deck;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initials(n) { var p = String(n || '?').replace(/\(bot\)/, '').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var GAME_NAME = { truco: 'Truco Gaúcho', fodinha: 'Fodinha' };
  var ACT_LABEL = {
    truco: 'Truco!', retruco: 'Retruco!', vale4: 'Vale quatro!', envido: 'Envido', real: 'Real envido', falta: 'Falta envido',
    flor: 'Flor!', contraflor: 'Contra-flor', resto: 'Contra-flor ao resto', achico: 'Me achico', quero: 'Quero!', naoquero: 'Não quero', mazo: 'Ir ao mazo'
  };
  var QUICK = ['Buenas!', 'Bah, tchê!', 'Barbaridade!', 'Tri legal!', 'Tá loco!', 'Boa, parceiro!', 'Que mão de alpargata!',
    'Me passa o chimarrão', 'Não te achica!', 'Bueno…', 'Bom jogo, gurizada!', 'Essa doeu!'];

  var S = {
    name: store('gc_name') || '', local: null, online: null, conn: null, hasServer: false,
    room: null, view: null, you: null, screen: 'home', sel: null, unread: 0,
    seen: {}, overKey: null, optsKey: null, rooms: [],
    cardScale: parseFloat(store('gc_scale')) || 1
  };
  var SCALES = [[0.85, 'Médias'], [1, 'Grandes'], [1.25, 'Enormes']];

  // ======================= INICIALIZAÇÃO =======================
  function init() {
    Cards.inject();
    $('nameInput').value = S.name;
    $('nameInput').addEventListener('change', function () { S.name = cleanName(); store('gc_name', S.name); if (S.online) S.online.send({ t: 'rename', name: S.name }); });
    $('artTruco').innerHTML = fan(['1e', '1b', '7e', '7o']);
    $('artFodinha').innerHTML = fan(['3c', 'X', '12o', '5b']);

    Array.prototype.forEach.call(document.querySelectorAll('.game-card'), function (card) {
      var game = card.getAttribute('data-game');
      card.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('button') : null;
        if (!b) return;
        var act = b.getAttribute('data-act');
        if (act === 'rules') return showRules(game);
        if (act === 'solo') return startLocal(game);
        if (act === 'host') return hostOnline(game);
      });
    });
    $('joinBtn').addEventListener('click', function () { joinOnline($('codeInput').value); });
    $('codeInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinOnline($('codeInput').value); });
    $('roomBack').addEventListener('click', leaveTable);
    $('shareBtn').addEventListener('click', share);
    $('fillBtn').addEventListener('click', function () { send({ t: 'fill' }); });
    $('startBtn').addEventListener('click', function () {
      if (S.conn && S.conn.mode === 'local') send({ t: 'fill' });
      send({ t: 'start' });
    });
    $('gameMenuBtn').addEventListener('click', gameMenu);
    $('chatBtn').addEventListener('click', toggleChat);
    $('zoomBtn').addEventListener('click', openZoom);
    $('tableWrap').addEventListener('click', openZoom);
    $('powerBox').addEventListener('click', function (e) {
      e.stopPropagation();
      if (!e.target.closest || !e.target.closest('h4')) return;
      store('gc_pw', store('gc_pw') === '0' ? '1' : '0');
      if (S.view) renderPower(S.view);
    });
    $('chatClose').addEventListener('click', toggleChat);
    $('chatForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = $('chatInput').value.trim();
      if (t) send({ t: 'chat', text: t });
      $('chatInput').value = '';
    });
    $('quick').innerHTML = QUICK.map(function (q) { return '<button type="button">' + esc(q) + '</button>'; }).join('');
    $('quick').addEventListener('click', function (e) { if (e.target.tagName === 'BUTTON') send({ t: 'chat', text: e.target.textContent }); });
    $('hand').addEventListener('click', onHandClick);
    $('actions').addEventListener('click', onActionClick);
    $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });

    // botão de chat também na sala
    var rb = document.createElement('button');
    rb.className = 'icon-btn chat-toggle'; rb.id = 'roomChatBtn'; rb.setAttribute('aria-label', 'Chat');
    rb.innerHTML = '&#128172;<span class="badge" id="roomChatBadge"></span>';
    rb.addEventListener('click', toggleChat);
    document.querySelector('#room .bar').appendChild(rb);

    var raf = null;
    window.addEventListener('resize', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = null; if (S.screen === 'game') renderGame(); });
    });
    setInterval(tickTimer, 1000);

    GC.Net.probe(function (ok) {
      S.hasServer = ok;
      document.body.classList.toggle('no-server', !ok);
      if (ok) connectOnline();
      else setNet('off');
      var m = /[?&]mesa=([A-Za-z0-9]{4,5})/.exec(location.search);
      if (m && ok) joinOnline(m[1]);
    });

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* opcional */ });
    }
  }

  function fan(ids) {
    return ids.map(function (id, i) { return Cards.html(id, '', ' style="left:' + (i * 34) + 'px;transform:rotate(' + ((i - 1.5) * 7) + 'deg)"'); }).join('');
  }

  function cleanName() {
    var n = $('nameInput').value.replace(/\s+/g, ' ').trim().slice(0, 20);
    return n || 'Gaúcho';
  }
  function needName() {
    S.name = cleanName(); store('gc_name', S.name); $('nameInput').value = S.name;
    return S.name;
  }

  // ======================= CONEXÕES =======================
  function attach(conn) { conn.on(function (m) { onMsg(conn, m); }); }

  function connectOnline() {
    S.online = new GC.Net.OnlineConn(GC.Net.wsUrl(), S.name || 'Gaúcho');
    attach(S.online);
    S.online.send({ t: 'list' });
  }

  function startLocal(game) {
    needName();
    if (!S.local) { S.local = new GC.Net.LocalConn(S.name); attach(S.local); }
    S.local.name = S.name;
    if (S.conn && S.conn !== S.local) S.conn.send({ t: 'leave' });
    S.conn = S.local;
    resetTable();
    S.local.send({ t: 'create', game: game, opts: { players: game === 'truco' ? 4 : 5 } });
  }

  function hostOnline(game) {
    if (!S.online) return toast('Servidor indisponível.');
    needName();
    S.online.send({ t: 'rename', name: S.name });
    S.conn = S.online;
    resetTable();
    S.online.send({ t: 'create', game: game, opts: { players: game === 'truco' ? 4 : 5, turnTime: 45 } });
  }

  function joinOnline(code) {
    code = String(code || '').trim().toUpperCase();
    if (!S.online) return toast('Servidor indisponível.');
    if (!/^[A-Z0-9]{4,5}$/.test(code)) return toast('Código inválido.');
    needName();
    S.online.send({ t: 'rename', name: S.name });
    S.conn = S.online;
    resetTable();
    S.online.send({ t: 'join', code: code });
  }

  function send(m) { if (S.conn) S.conn.send(m); }

  function leaveTable() {
    if (S.conn) S.conn.send({ t: 'leave' });
    S.conn = null;
    S.room = S.view = null;
    closeModal();
    show('home');
    if (S.online) S.online.send({ t: 'list' });
    if (history.replaceState && location.search) history.replaceState(null, '', location.pathname);
  }

  function resetTable() {
    S.room = S.view = null; S.sel = null; S.seen = {}; S.overKey = null; S.optsKey = null; S.unread = 0;
    $('chatLog').innerHTML = '';
    updateBadge();
  }

  function setNet(st) {
    var dot = $('netDot'), txt = $('netText');
    dot.className = 'dot ' + (st === 'up' ? 'up' : st === 'down' ? 'down' : '');
    txt.textContent = st === 'up' ? 'Servidor conectado — jogue online com a gurizada' :
      st === 'down' ? 'Reconectando ao servidor…' : 'Modo offline (sem servidor)';
  }

  // ======================= MENSAGENS =======================
  function onMsg(conn, m) {
    if (m.t === 'net') return setNet(m.status);
    if (m.t === 'rooms') { S.rooms = m.rooms || []; return renderRooms(); }
    if (conn !== S.conn) {
      // reconexão: servidor devolveu o estado de uma mesa em que eu estava
      if (m.t === 'state' && conn === S.online && !S.conn) { S.conn = conn; }
      else return;
    }
    switch (m.t) {
      case 'state':
        S.room = m.room; S.view = m.view; S.you = m.you;
        if (S.room.status === 'lobby') { closeModalIfOver(); show('room'); renderRoom(); }
        else { if (S.view && S.view.phase !== 'over') closeModalIfOver(); show('game'); renderGame(); }
        break;
      case 'chatlog':
        $('chatLog').innerHTML = '';
        (m.chat || []).forEach(function (c) { addChat(c, true); });
        break;
      case 'chat': addChat(m.msg, false); break;
      case 'call': bubble(m.seat, m.text, m.key); break;
      case 'error': toast(m.msg); break;
      case 'left': S.conn = null; S.room = S.view = null; show('home'); break;
      case 'gone': toast(m.msg || 'A mesa foi fechada.'); S.conn = null; show('home'); break;
    }
  }

  function show(id) {
    if (S.screen === id) return;
    S.screen = id;
    Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { s.classList.toggle('active', s.id === id); });
    document.body.classList.toggle('in-table', id !== 'home');
    if (id === 'home') $('chat').classList.remove('open');
  }

  function renderRooms() {
    var ul = $('roomList');
    var list = S.rooms.filter(function (r) { return r.isPublic; });
    if (!list.length) { ul.innerHTML = '<li class="empty">Nenhuma mesa aberta. Cria a tua!</li>'; return; }
    ul.innerHTML = list.map(function (r) {
      return '<li><span><b>' + esc(GAME_NAME[r.game]) + '</b> · ' + esc(r.host) + '<br><small>' + r.humans + ' jogador(es) · ' +
        (r.status === 'lobby' ? r.free + ' lugar(es) livre(s)' : 'em jogo (assistir)') + '</small></span>' +
        '<button class="btn small" data-code="' + esc(r.code) + '">' + (r.status === 'lobby' ? 'Entrar' : 'Assistir') + '</button></li>';
    }).join('');
    Array.prototype.forEach.call(ul.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () { joinOnline(b.getAttribute('data-code')); });
    });
  }

  // ======================= SALA =======================
  function isHost() { return S.room && S.room.hostId === S.you; }

  function optsForm() {
    var r = S.room, o = r.opts, host = isHost(), dis = host ? '' : ' disabled', html = '';
    function sel(name, label, values) {
      return '<label>' + label + '<select data-opt="' + name + '"' + dis + '>' + values.map(function (v) {
        return '<option value="' + v[0] + '"' + (String(o[name]) === String(v[0]) ? ' selected' : '') + '>' + v[1] + '</option>';
      }).join('') + '</select></label>';
    }
    function chk(name, label) {
      return '<label class="chk"><input type="checkbox" data-opt="' + name + '"' + (o[name] ? ' checked' : '') + dis + '>' + label + '</label>';
    }
    if (r.game === 'truco') {
      html += sel('players', 'Jogadores', [[2, '2 — mano a mano'], [4, '4 — duplas'], [6, '6 — trios'], [8, '8 — 4x4 (variante)'], [10, '10 — 5x5 (variante)']]);
      html += sel('target', 'Partida até', [[12, '12 tentos'], [24, '24 tentos'], [30, '30 tentos']]);
      html += chk('flor', 'Jogar com flor');
    } else {
      var pl = []; for (var i = 2; i <= 10; i++) pl.push([i, i + ' jogadores']);
      html += sel('players', 'Jogadores', pl);
      html += sel('lives', 'Vidas', [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [10, '10'], [12, '12'], [15, '15']]);
      html += sel('maxCards', 'Máx. de cartas', [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [9, '9']]);
      html += sel('tie', 'Cartas iguais', [['anula', 'Se anulam'], ['ultima', 'Última vence']]);
    }
    if (S.conn && S.conn.mode === 'online') {
      html += sel('turnTime', 'Tempo por jogada', [[0, 'Sem limite'], [20, '20 s'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']]);
      html += chk('isPublic', 'Mesa pública');
    }
    return html;
  }

  function renderRoom() {
    var r = S.room, local = S.conn && S.conn.mode === 'local';
    $('roomTitle').textContent = GAME_NAME[r.game] + (local ? ' · treino com bots' : ' · mesa online');
    $('roomCode').textContent = local ? '' : r.code;
    $('shareBtn').hidden = local;
    var ok = JSON.stringify(r.opts) + r.hostId;
    if (ok !== S.optsKey) {
      S.optsKey = ok;
      $('optsBox').innerHTML = optsForm();
      Array.prototype.forEach.call($('optsBox').querySelectorAll('[data-opt]'), function (el) {
        el.addEventListener('change', function () {
          var o = {}; o[el.getAttribute('data-opt')] = el.type === 'checkbox' ? el.checked : (isNaN(+el.value) ? el.value : +el.value);
          send({ t: 'opts', opts: o });
        });
      });
    }
    var host = isHost(), me = S.you;
    var mySeat = -1;
    r.seats.forEach(function (s, i) { if (s && s.kind === 'human' && s.id === me) mySeat = i; });
    $('seatList').innerHTML = r.seats.map(function (s, i) {
      var team = r.game === 'truco' ? ' t' + (i % 2) : '';
      var cls = (s && s.id === me ? ' me' : '') + team;
      var label = r.game === 'truco' ? 'Time ' + (i % 2 ? 'B' : 'A') + ' · lugar ' + (i + 1) : 'Lugar ' + (i + 1);
      var btns = '';
      if (!s) {
        btns += '<button class="btn small" data-sit="' + i + '">Sentar</button>';
        if (host) btns += '<button class="btn small" data-bot="' + i + '">+ Bot</button>';
      } else if (s.kind === 'bot') {
        if (host) btns += '<button class="btn small ghost" data-bot="' + i + '">Tirar</button>';
        if (!local) btns += '<button class="btn small" data-sit="' + i + '">Sentar</button>';
      }
      var nm = s ? esc(s.name) + (s.id === me ? ' (tu)' : '') : '<i style="color:#9c8b72">livre</i>';
      var av = s ? '<div class="av' + (s.kind === 'bot' ? ' bot' : '') + (s.connected ? '' : ' off') + team + '">' + (s.kind === 'bot' ? '🤖' : esc(initials(s.name))) + '</div>' : '<div class="av">·</div>';
      return '<li class="' + cls + '">' + av + '<div class="nm">' + nm + '<small>' + label + (s && s.id === r.hostId ? ' · dono' : '') + '</small></div>' + btns + '</li>';
    }).join('');
    Array.prototype.forEach.call($('seatList').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        if (b.hasAttribute('data-sit')) send({ t: 'sit', seat: +b.getAttribute('data-sit') });
        else send({ t: 'bot', seat: +b.getAttribute('data-bot') });
      });
    });
    var specs = r.members.filter(function (m) { return m.seat < 0; }).map(function (m) { return esc(m.name); });
    var empty = r.seats.filter(function (s) { return !s; }).length;
    $('fillBtn').hidden = !host || local || !empty;
    $('startBtn').hidden = !host;
    $('startBtn').disabled = !local && empty > 0;
    var hostName = (r.members.filter(function (m) { return m.id === r.hostId; })[0] || {}).name || '';
    $('roomHint').innerHTML = (host ? (local ? 'Lugares vazios viram bots ao começar.' : (empty ? 'Faltam ' + empty + ' lugar(es). Chama a gurizada pelo código ou completa com bots.' : 'Tudo pronto!'))
      : 'Aguardando ' + esc(hostName) + ' começar a partida.' + (mySeat < 0 ? ' Escolhe um lugar livre para sentar.' : '')) +
      (specs.length ? '<br>Assistindo: ' + specs.join(', ') : '');
  }

  function share() {
    if (!S.room) return;
    var url = location.origin + location.pathname + '?mesa=' + S.room.code;
    var text = 'Bah, vem jogar ' + GAME_NAME[S.room.game] + ' comigo! Mesa ' + S.room.code;
    if (navigator.share) { navigator.share({ title: 'Galpão das Cartas', text: text, url: url }).catch(function () {}); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(function () { toast('Link copiado!'); }, function () { prompt('Copie o link:', url); });
    } else prompt('Copie o link da mesa:', url);
  }

  // ======================= JOGO: layout =======================
  // Assentos distribuídos com espaçamento igual ao longo da borda da mesa (elipse),
  // começando embaixo (eu) e seguindo no sentido anti-horário: o próximo fica à direita.
  var posCache = { key: '', pts: null };
  function computeSeats(n, W, H) {
    var rx = Math.min(0.41 * W, W / 2 - 50), ry = Math.min(0.39 * H, H / 2 - 42), N = 720, px = [], py = [], cum = [0], L = 0, j;
    for (j = 0; j <= N; j++) {
      var a = (90 - j * 360 / N) * Math.PI / 180;
      px.push(rx * Math.cos(a)); py.push(ry * Math.sin(a));
      if (j) { L += Math.sqrt(Math.pow(px[j] - px[j - 1], 2) + Math.pow(py[j] - py[j - 1], 2)); cum.push(L); }
    }
    var pts = [];
    for (var k = 0, jj = 0; k < n; k++) {
      var target = k / n * L;
      while (jj < N && cum[jj] < target) jj++;
      pts.push({ x: 50 + px[jj] / W * 100, y: 50 + py[jj] / H * 100 });
    }
    return pts;
  }
  function seatPos(i, n, base) {
    var wrap = $('tableWrap'), W = wrap.clientWidth || 360, H = wrap.clientHeight || 400;
    var key = n + ':' + W + ':' + H;
    if (posCache.key !== key) { posCache.key = key; posCache.pts = computeSeats(n, W, H); }
    var k = (i - base + n) % n, p = posCache.pts[k];
    return { x: p.x, y: p.y, k: k };
  }

  function baseSeat() { return S.view && S.view.seat >= 0 ? S.view.seat : 0; }

  function sizeVars(v) {
    var wrap = $('tableWrap'), W = wrap.clientWidth || window.innerWidth, H = wrap.clientHeight || window.innerHeight * 0.5;
    var n = v.n, f = n <= 2 ? 1.15 : n <= 4 ? 1 : n <= 6 ? 0.85 : 0.7, sc = S.cardScale;
    // carta na mesa: ~30% do menor lado da mesa, ajustável pelo jogador (menu)
    var tc = Math.max(48, Math.min(200, Math.min(W, H) * 0.30 * f * sc));
    var pc = Math.max(42, Math.min(140, tc * 0.8));  // carta da testa / cartas reveladas
    var bc = Math.max(22, Math.min(54, tc * 0.34));  // versos das mãos adversárias
    S.tcPx = tc; S.pcPx = pc;
    // Mão: cartas grandes e sobrepostas em leque (fica à vista a fração hv de cada uma, com o índice do canto)
    var hn = Math.max(3, v.hand.length);
    var hv = hn <= 3 ? 0.74 : hn <= 5 ? 0.6 : 0.5;
    var landscapeLow = window.innerHeight <= 500 && window.innerWidth > window.innerHeight;
    var handW = Math.max(200, ($('hand').clientWidth || window.innerWidth) - 12);
    var span = 1 + (hn - 1) * hv;
    var hc = landscapeLow ?
      Math.max(56, Math.min(150 * sc, handW / span, window.innerHeight * 0.36 * sc)) :
      Math.max(64, Math.min(190 * sc, handW / span, window.innerHeight * 0.2 * sc));
    var g = $('game');
    g.style.setProperty('--tc', tc.toFixed(0) + 'px');
    g.style.setProperty('--pc', pc.toFixed(0) + 'px');
    g.style.setProperty('--bc', bc.toFixed(0) + 'px');
    g.style.setProperty('--hc', hc.toFixed(0) + 'px');
    g.style.setProperty('--hv', String(hv));
    $('seats').classList.toggle('many', n > 6);
  }

  // ======================= JOGO: render =======================
  function renderGame() {
    var v = S.view, r = S.room;
    if (!v || !r) return;
    sizeVars(v);
    if (v.game === 'truco') renderTruco(v, r); else renderFodinha(v, r);
    renderPower(v);
    renderHand(v);
    renderActions(v);
    checkOver(v, r);
    if (S.modalKind === 'zoom') $('modalBody').innerHTML = zoomHtml(v);
  }

  function seatHtml(v, r, i, extra, info) {
    var base = baseSeat(), p = seatPos(i, v.n, base), s = r.seats[i] || {};
    var turn = v.toAct && v.toAct.indexOf(i) >= 0;
    var team = v.game === 'truco' ? ' t' + (i % 2) : '';
    var cls = 'seat' + (turn ? ' turn' : '') + (extra.dead ? ' dead' : '');
    var chips = '';
    if (v.dealer === i) chips += '<span class="chip d" title="Deu as cartas">D</span>';
    if (v.game === 'truco' && v.mao === i) chips += '<span class="chip m" title="Mão">M</span>';
    return '<div class="' + cls + '" style="left:' + p.x.toFixed(1) + '%;top:' + p.y.toFixed(1) + '%">' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="av' + (s.kind === 'bot' ? ' bot' : '') + (s.connected === false ? ' off' : '') + team + '">' + (s.kind === 'bot' ? '🤖' : esc(initials(v.names[i]))) + '</div>' +
      '<div class="nm">' + esc(v.names[i]) + (i === v.seat ? ' (tu)' : '') + '</div>' +
      (info ? '<div class="inf">' + info + '</div>' : '') + (extra.html || '') + '</div>';
  }

  function backs(n) {
    var h = '';
    for (var i = 0; i < Math.min(n, 4); i++) h += Cards.html(null);
    return '<div class="backs">' + h + (n > 4 ? '<span class="inf">×' + n + '</span>' : '') + '</div>';
  }

  // Centro da carta à frente do jogador: encosta na borda do bloco do assento (medido no DOM),
  // na direção do centro da mesa, para não cobrir avatar, nome nem versos.
  function cardSpot(i, n, base, cw) {
    var wrap = $('tableWrap'), W = wrap.clientWidth || 360, H = wrap.clientHeight || 400;
    var p = seatPos(i, n, base), sx = p.x / 100 * W, sy = p.y / 100 * H;
    var dx = W / 2 - sx, dy = H / 2 - sy, L = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= L; dy /= L;
    var el = $('seats').children[i];
    var hw = el ? el.offsetWidth / 2 : 46, hh = el ? el.offsetHeight / 2 : 40;
    var ext = Math.abs(dx) * hw + Math.abs(dy) * hh + Math.abs(dx) * cw / 2 + Math.abs(dy) * cw * 0.75 + 6;
    var dist = Math.max(L * 0.3, Math.min(L * (n <= 4 ? 0.5 : 0.45), ext)); // perto do dono, sem amontoar no centro
    return { x: (sx + dx * dist) / W * 100, y: (sy + dy * dist) / H * 100 };
  }

  function playedCardsHtml(v, plays, opts) {
    var base = baseSeat(), html = '';
    plays.forEach(function (p, idx) {
      var sp = cardSpot(p.seat, v.n, base, S.tcPx || 70);
      var x = sp.x, y = sp.y;
      var key = (opts.key || '') + p.seat + (p.id || 'h');
      var cls = (S.seen[key] ? '' : 'enter') + (opts.win === p.seat ? ' win' : '') + (p.cancelled ? ' cancel' : '');
      S.seen[key] = 1;
      html += Cards.html(p.hidden ? null : p.id, cls, ' style="left:' + x.toFixed(1) + '%;top:' + y.toFixed(1) + '%;z-index:' + (idx + 1) + '"');
    });
    return html;
  }

  // Rodada de 1 carta: a carta (visível) de cada adversário fica deitada na mesa à frente dele
  function peekCardsHtml(v) {
    var base = baseSeat(), html = '';
    v.others.forEach(function (h, i) {
      if (!h || !h.length || !v.alive[i]) return;
      var sp = cardSpot(i, v.n, base, S.pcPx || 50);
      html += Cards.html(h[0], 'peek-card', ' style="left:' + sp.x.toFixed(1) + '%;top:' + sp.y.toFixed(1) + '%"');
    });
    return html;
  }

  // ======================= FORÇA DAS CARTAS (canto superior direito) =======================
  var SUIT_ORDER = ['espadas', 'bastos', 'oros', 'copas'];
  function powerRows(v) {
    var rows = [];
    if (v.game === 'truco') {
      rows.push({ r: 1, s: ['espadas'], t: 'Espadão', hot: 1 }, { r: 1, s: ['bastos'], t: 'Basto', hot: 1 },
        { r: 7, s: ['espadas'], t: 'Sete de espadas', hot: 1 }, { r: 7, s: ['oros'], t: 'Sete de ouros', hot: 1 },
        { r: 3, s: SUIT_ORDER, t: 'Treses' }, { r: 2, s: SUIT_ORDER, t: 'Dois' }, { r: 1, s: ['copas', 'oros'], t: 'Ases falsos' },
        { r: 12, s: SUIT_ORDER, t: 'Reis' }, { r: 11, s: SUIT_ORDER, t: 'Cavalos' }, { r: 10, s: SUIT_ORDER, t: 'Sotas' },
        { r: 7, s: ['copas', 'bastos'], t: 'Setes falsos' }, { r: 6, s: SUIT_ORDER, t: '' }, { r: 5, s: SUIT_ORDER, t: '' }, { r: 4, s: SUIT_ORDER, t: '' });
    } else {
      var m = v.manilha, MN = GC.Fodinha.MANILHA_NAME;
      ['bastos', 'copas', 'espadas', 'oros'].forEach(function (su) { rows.push({ r: m, s: [su], t: MN[su], hot: 1 }); });
      GC.Fodinha.ORDER.slice().reverse().forEach(function (r) { if (r !== m) rows.push({ r: r, s: SUIT_ORDER, t: '' }); });
    }
    return rows;
  }
  function renderPower(v) {
    var box = $('powerBox'), closed = store('gc_pw') === '0';
    var key = v.game + ':' + (v.manilha || '') + ':' + closed;
    if (box.getAttribute('data-k') === key) return;
    box.setAttribute('data-k', key);
    box.className = 'powerbox' + (closed ? ' closed' : '');
    var rows = powerRows(v);
    box.innerHTML = '<h4 title="Mostrar/ocultar">Força das cartas ' + (closed ? '▸' : '▾') + '</h4><ol>' + rows.map(function (x, i) {
      var many = x.s.length === 4;
      return '<li class="' + (x.hot ? 'hot' : '') + '"><span class="o">' + (i + 1) + '</span><span class="r">' + x.r + '</span>' +
        (many ? '<span class="any">qualquer</span>' : x.s.map(function (su) { return Cards.suitIcon(su, 14); }).join('')) +
        (x.t ? '<small>' + esc(x.t) + '</small>' : '') + '</li>';
    }).join('') + '</ol>';
  }

  // ======================= MESA AMPLIADA =======================
  function openZoom() {
    if (!S.view || S.screen !== 'game') return;
    modal(zoomHtml(S.view), [{ label: 'Voltar à mesa', cls: 'primary' }]);
    S.modalKind = 'zoom';
  }

  function zoomHtml(v) {
    var per = window.innerWidth < 520 ? 3 : 5;
    var avail = Math.min(window.innerWidth, 640) - 70;
    var w = Math.round(Math.max(70, Math.min(130, avail / Math.min(Math.max(v.n, 2), per) - 12)));
    function item(id, label, cls, note) {
      return '<div class="zitem ' + (cls || '') + '">' + Cards.html(id, '', ' style="--w:' + w + 'px"') +
        '<span>' + esc(label) + (note ? '<br><b>' + esc(note) + '</b>' : '') + '</span></div>';
    }
    var h = '<h2>Mesa ampliada</h2>', any = false;
    if (v.game === 'truco') {
      var mt = myTeam(v);
      var tl = function (t) { return v.seat < 0 ? (t ? 'Time B' : 'Time A') : (t === mt ? 'Nós' : 'Eles'); };
      v.tricks.forEach(function (t, i) {
        if (!t.plays.length) return;
        any = true;
        var res = t.result === null || t.result === undefined ? ' — em jogo' : t.result === -1 ? ' — parda' : ' — ' + tl(t.result);
        h += '<h3>Vaza ' + (i + 1) + res + '</h3><div class="zrow">' + t.plays.map(function (p) {
          return item(p.hidden ? null : p.id, v.names[p.seat], p.seat === t.winner ? 'zwin' : '', p.hidden ? 'coberta' : '');
        }).join('') + '</div>';
      });
      if (v.reveal) {
        var rest = '';
        v.reveal.forEach(function (cards, s) { cards.forEach(function (id) { rest += item(id, v.names[s]); }); });
        if (rest) { any = true; h += '<h3>Cartas que sobraram</h3><div class="zrow">' + rest + '</div>'; }
      }
      if (!any) h += '<p>Nenhuma carta jogada ainda nesta mão.</p>';
      var opp = [];
      for (var s = 0; s < v.n; s++) if (s !== v.seat) opp.push(esc(v.names[s]) + ': ' + v.counts[s] + (v.counts[s] === 1 ? ' carta' : ' cartas'));
      h += '<p class="hint">Na mão — ' + opp.join(' · ') + '</p>';
    } else {
      h += '<div class="zrow">' + item(v.vira, 'Vira', '', 'Manilha: ' + (Deck.RANK_PT[v.manilha] || v.manilha)) + '</div>';
      if (v.blind && v.others) {
        var tes = '';
        v.others.forEach(function (c, s) { if (c && c.length && v.alive[s]) tes += item(c[0], v.names[s]); });
        if (tes) h += '<h3>Cartas na testa</h3><div class="zrow">' + tes + '</div>';
      }
      var t = v.trick;
      if (t && t.plays.length) {
        h += '<h3>Vaza ' + (t.done ? (t.winner !== null ? '— ' + esc(v.names[t.winner]) : '— embuchada') : 'em jogo') + '</h3><div class="zrow">' +
          t.plays.map(function (p) { return item(p.id, v.names[p.seat], p.cancelled ? 'zcancel' : (t.done && p.seat === t.winner ? 'zwin' : ''), p.cancelled ? 'anulada' : ''); }).join('') + '</div>';
      } else h += '<p>Nenhuma carta na vaza ainda.</p>';
      h += '<p class="hint">' + v.names.map(function (nm, i) {
        return v.alive[i] ? esc(nm) + ': ' + (v.bids[i] === null ? '?' : v.made[i] + '/' + v.bids[i]) : '';
      }).filter(Boolean).join(' · ') + '</p>';
    }
    return h;
  }

  function myTeam(v) { return v.seat >= 0 ? v.seat % 2 : 0; }

  function renderTruco(v, r) {
    var mt = myTeam(v), ot = 1 - mt;
    var tn = function (t) { return t === mt ? (v.seat >= 0 ? 'Nós' : 'Time A') : (v.seat >= 0 ? 'Eles' : 'Time B'); };
    var half = v.target === 24 ? 12 : v.target === 30 ? 15 : 0;
    var teamBox = function (t) {
      var sc = v.scores[t], lab = half ? (sc < half ? 'ruins' : 'boas') : 'tentos';
      return '<div class="sc-team t' + t + '"><div><small>' + tn(t) + '</small><b>' + sc + '</b></div><div><small>' + lab + '</small>' +
        '<div class="sc-bar"><i style="width:' + Math.min(100, sc / v.target * 100) + '%"></i></div></div></div>';
    };
    var pips = [0, 1, 2].map(function (i) {
      var x = v.results[i];
      return '<i class="' + (x === undefined ? '' : x === -1 ? 'wp' : 'w' + x) + '"></i>';
    }).join('');
    var lvl = v.trucoLevel > 1 ? ['', '', 'Truco', 'Retruco', 'Vale 4'][v.trucoLevel] : 'Vale 1';
    $('scoreBox').innerHTML = teamBox(mt) + '<div class="sc-mid"><span class="val">' + lvl + '</span><div class="pips">' + pips + '</div><span>até ' + v.target + '</span></div>' + teamBox(ot);

    var seats = '';
    for (var i = 0; i < v.n; i++) {
      var info = '', extra = {};
      if (i !== v.seat) info = '';
      var shown = v.shown.filter(function (x) { return x.seat === i; }).map(function (x) { return (x.kind === 'flor' ? 'Flor ' : 'Envido ') + x.v; });
      if (shown.length) info = esc(shown.join(' · '));
      if (v.reveal && i !== v.seat && v.reveal[i].length) extra.html = '<div class="peek backs">' + v.reveal[i].map(function (id) { return Cards.html(id); }).join('') + '</div>';
      else if (i !== v.seat) extra.html = backs(v.counts[i]);
      seats += seatHtml(v, r, i, extra, info);
    }
    $('seats').innerHTML = seats;

    var t = v.tricks[v.tricks.length - 1], center = '';
    if (t) center += playedCardsHtml(v, t.plays, { key: 'h' + v.handNo + 't' + v.tricks.length, win: v.phase === 'trickEnd' ? t.winner : null });
    if (v.phase === 'handEnd' && v.lastHand) {
      center += '<div class="center-msg"><b>' + tn(v.lastHand.team) + ' +' + v.lastHand.points + '</b>' + esc(v.lastHand.why) + '</div>';
    }
    $('center').innerHTML = center;

    // linha de status
    var st = '';
    if (v.phase === 'play') {
      var p = v.pending;
      if (p) {
        var what = p.type === 'truco' ? ACT_LABEL[['', '', 'truco', 'retruco', 'vale4'][p.level]] :
          p.type === 'envido' ? p.calls.map(function (c) { return ACT_LABEL[c]; }).join(' + ') :
          ({ flor: 'Flor', contra: 'Contra-flor', resto: 'Contra-flor ao resto', resto2: 'Contra-flor ao resto' })[p.stage];
        what = String(what).replace(/!$/, '');
        st = p.responder === v.seat ? '<b>' + esc(v.names[p.caller]) + '</b> cantou <b>' + esc(what) + '</b> — responde!' :
          esc(v.names[p.caller]) + ' cantou ' + esc(what) + '. Aguardando ' + esc(v.names[p.responder]) + '…';
      } else if (v.turn === v.seat) st = '<b>Tua vez!</b>' + (S.sel ? ' Toca de novo na carta para jogar.' : '');
      else st = 'Vez de ' + esc(v.names[v.turn]) + '…';
      if (v.seat >= 0 && v.envidoState === 'open' && v.tricks.length === 1 && v.hand.length === 3) st += ' · Teu envido: <b>' + v.myEnvido + '</b>' + (v.myFlor && v.flor ? ' · <b>Tens flor!</b>' : '');
    } else if (v.phase === 'trickEnd') st = 'Fim da vaza…';
    else if (v.phase === 'handEnd') st = 'Embaralhando…';
    if (v.seat < 0) st = '👀 Assistindo · ' + st;
    setStatus(st, v);
  }

  function renderFodinha(v, r) {
    var mn = GC.Fodinha.MANILHA_NAME;
    var manName = Deck.RANK_PT[v.manilha] || v.manilha;
    var sum = v.bids.reduce(function (a, b) { return a + (b || 0); }, 0);
    $('scoreBox').innerHTML = '<div class="sc-mid"><span class="val">Rodada ' + v.roundNo + '</span><span>' + v.cards + (v.cards > 1 ? ' cartas' : ' carta') + '</span></div>' +
      '<div class="vira-mini" style="display:flex;align-items:center;gap:6px">' + Cards.html(v.vira, '', ' style="--w:32px"') +
      '<div class="sc-mid"><span>Vira → manilha</span><span class="val">' + esc(manName) + '</span></div></div>' +
      '<div class="sc-mid"><span>Pedidas</span><span class="val">' + sum + '/' + v.cards + '</span></div>';
    void mn;

    var seats = '';
    for (var i = 0; i < v.n; i++) {
      var extra = { dead: !v.alive[i] }, info;
      if (!v.alive[i]) info = '☠ fora';
      else {
        info = '♥' + Math.max(0, v.lives[i]);
        if (v.bids[i] !== null) info += ' · ' + v.made[i] + '/' + v.bids[i];
      }
      // na rodada da testa a carta de cada um fica na mesa, à frente dele (ver abaixo)
      if (v.alive[i] && i !== v.seat && v.counts[i] && !v.blind) extra.html = backs(v.counts[i]);
      seats += seatHtml(v, r, i, extra, info);
    }
    $('seats').innerHTML = seats;

    var center = '', t = v.trick;
    if (v.blind && v.others) center += peekCardsHtml(v);
    if (t) center += playedCardsHtml(v, t.plays, { key: 'r' + v.roundNo + ':', win: t.done ? t.winner : null });
    if (v.phase === 'roundEnd' && v.lastRound) {
      var lost = v.lastRound.rows.filter(function (x) { return x.lost; });
      center += '<div class="center-msg"><b>Fim da rodada</b>' + (lost.length ? lost.map(function (x) {
        return esc(v.names[x.seat]) + ' −' + x.lost;
      }).join(' · ') : 'Ninguém perdeu vida!') + '</div>';
    }
    $('center').innerHTML = center;

    var st = '';
    if (v.phase === 'bid') {
      if (v.turn === v.seat) st = '<b>Faz quantas?</b>' + (v.seat === v.dealer ? ' Tu és o pé: não podes pedir <b>' + v.forbidden + '</b>.' : '') + (v.blind ? ' (tua carta está na testa!)' : '');
      else st = esc(v.names[v.turn]) + ' está pensando quantas faz…';
    } else if (v.phase === 'play') {
      st = v.turn === v.seat ? '<b>Tua vez!</b> Pediste ' + v.bids[v.seat] + ', fizeste ' + v.made[v.seat] + '.' : 'Vez de ' + esc(v.names[v.turn]) + '…';
    } else if (v.phase === 'trickEnd') st = t && t.winner !== null ? 'Vaza para ' + esc(v.names[t.winner]) : 'Vaza embuchada!';
    else if (v.phase === 'roundEnd') st = 'Contando as vidas…';
    if (v.seat >= 0 && !v.alive[v.seat] && v.phase !== 'over') st = '☠ Foste eliminado — assistindo. ' + st;
    if (v.seat < 0) st = '👀 Assistindo · ' + st;
    setStatus(st, v);
  }

  function setStatus(html, v) {
    if (v.turnLeft && v.toAct.indexOf(v.seat) >= 0) {
      S.deadline = Date.now() + v.turnLeft;
      html += '<span class="timer" id="turnTimer">' + Math.ceil(v.turnLeft / 1000) + '</span>';
    } else S.deadline = 0;
    $('statusLine').innerHTML = html;
  }

  function tickTimer() {
    var el = $('turnTimer');
    if (el && S.deadline) el.textContent = Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000));
  }

  function playable(v, id) {
    return v.legal.some(function (l) { return l.a === 'play' && l.card === id && !l.hidden; });
  }

  function renderHand(v) {
    var h = $('hand');
    var myTurn = v.legal.some(function (l) { return l.a === 'play'; });
    h.classList.toggle('myturn', myTurn);
    if (S.sel && v.hand.indexOf(S.sel) < 0) S.sel = null;
    if (!myTurn) S.sel = null;
    if (!v.hand.length) {
      h.innerHTML = '<span class="empty">' + (v.seat < 0 ? 'Assistindo a partida' : (v.phase === 'over' ? '' : 'Sem cartas na mão')) + '</span>';
      return;
    }
    var hand = v.hand.slice();
    if (v.game === 'truco') hand.sort(function (a, b) { return GC.Truco.power(b) - GC.Truco.power(a); });
    else if (!v.blind) { var pw = GC.Fodinha.powerWith(v.manilha); hand.sort(function (a, b) { return pw(b) - pw(a); }); }
    h.innerHTML = hand.map(function (id) {
      var can = playable(v, id);
      return Cards.html(id, (S.sel === id ? 'sel' : '') + (myTurn && !can ? ' dim' : ''), ' data-id="' + id + '"');
    }).join('');
  }

  function renderActions(v) {
    var L = v.legal, html = '';
    if (v.game === 'fodinha' && v.phase === 'bid' && v.turn === v.seat) {
      for (var b = 0; b <= v.cards; b++) {
        var ok = L.some(function (l) { return l.a === 'bid' && l.n === b; });
        html += '<button class="btn a-bid' + (ok ? ' primary' : '') + '" data-bid="' + b + '"' + (ok ? '' : ' disabled title="O pé não pode fechar a soma"') + '>' + b + '</button>';
      }
    } else {
      var seenA = {};
      L.forEach(function (l) {
        if (l.a === 'play' || seenA[l.a]) return;
        seenA[l.a] = 1;
        html += '<button class="btn a-' + l.a + '" data-a="' + l.a + '">' + ACT_LABEL[l.a] + '</button>';
      });
      if (S.sel && L.some(function (l) { return l.a === 'play' && l.hidden && l.card === S.sel; }))
        html = '<button class="btn" data-cover="1">Jogar coberta</button>' + html;
      if (S.sel) html = '<button class="btn primary" data-playsel="1">' + (S.sel === 'X' ? 'Jogar a carta da testa' : 'Jogar ' + esc(Deck.cardName(S.sel))) + '</button>' + html;
    }
    $('actions').innerHTML = html;
  }

  function onHandClick(e) {
    var el = e.target.closest ? e.target.closest('.card') : null;
    if (!el || !S.view) return;
    var id = el.getAttribute('data-id'), v = S.view;
    if (!playable(v, id)) return;
    if (S.sel === id) { S.sel = null; send({ t: 'act', action: { a: 'play', card: id } }); }
    else S.sel = id;
    renderHand(v); renderActions(v);
  }

  function onActionClick(e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || b.disabled || !S.view) return;
    if (b.hasAttribute('data-bid')) return send({ t: 'act', action: { a: 'bid', n: +b.getAttribute('data-bid') } });
    if (b.hasAttribute('data-playsel')) { var id = S.sel; S.sel = null; return send({ t: 'act', action: { a: 'play', card: id } }); }
    if (b.hasAttribute('data-cover')) { var id2 = S.sel; S.sel = null; return send({ t: 'act', action: { a: 'play', card: id2, hidden: true } }); }
    var a = b.getAttribute('data-a');
    if (a === 'mazo' && !confirm('Ir ao mazo e entregar a mão?')) return;
    send({ t: 'act', action: { a: a } });
  }

  // ======================= BALÕES / CHAT =======================
  function bubble(seat, text, key) {
    if (S.screen !== 'game' || !S.view) return;
    var p = seatPos(seat, S.view.n, baseSeat());
    var d = document.createElement('div');
    var cls = /truco|retruco|vale4/.test(key || '') ? ' hot' : /envido|real|falta/.test(key || '') ? ' env' : /flor|resto|achico/.test(key || '') ? ' flor' : '';
    d.className = 'bubble' + cls;
    d.style.left = Math.max(12, Math.min(88, p.x)) + '%';
    d.style.top = Math.max(16, p.y) + '%';
    d.textContent = text;
    $('bubbles').appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2300);
    if (navigator.vibrate && (cls === ' hot') && S.view.pending && S.view.seat >= 0) { try { navigator.vibrate(60); } catch (e) { /* ok */ } }
  }

  function addChat(m, bulk) {
    var log = $('chatLog'), li = document.createElement('li');
    var mine = m.from && m.from === S.you;
    li.className = (m.sys ? 'sys' : '') + (m.call ? ' call' : '') + (mine ? ' mine' : '') + (S.room && S.room.game === 'truco' && m.seat >= 0 && m.seat % 2 ? ' t1' : '');
    var d = new Date(m.ts || Date.now()), hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (m.call) li.textContent = (m.name ? m.name + ': ' : '') + m.text;
    else if (m.sys) li.textContent = m.text;
    else {
      var w = document.createElement('span'); w.className = 'who'; w.textContent = m.name + (m.bot ? ' 🤖' : '') + ':';
      li.appendChild(w); li.appendChild(document.createTextNode(m.text));
    }
    var tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = hh; li.appendChild(tm);
    var atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.appendChild(li);
    while (log.children.length > 120) log.removeChild(log.firstChild);
    if (atBottom || bulk || mine) log.scrollTop = log.scrollHeight;
    if (bulk) return;
    var open = $('chat').classList.contains('open') || (window.innerWidth >= 1100 && S.screen !== 'home');
    if (!m.sys && !open && !mine) { S.unread++; updateBadge(); }
    if (!m.sys && !open && S.screen === 'game') {
      var tk = $('ticker'), div = document.createElement('div');
      var b = document.createElement('b'); b.textContent = m.name + ': ';
      div.appendChild(b); div.appendChild(document.createTextNode(m.text));
      tk.appendChild(div);
      while (tk.children.length > 2) tk.removeChild(tk.firstChild);
      setTimeout(function () { if (div.parentNode) div.parentNode.removeChild(div); }, 5000);
    }
  }

  function updateBadge() {
    ['chatBadge', 'roomChatBadge'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.textContent = S.unread > 9 ? '9+' : S.unread;
      b.classList.toggle('on', S.unread > 0);
    });
  }

  function toggleChat() {
    var c = $('chat'), open = !c.classList.contains('open');
    c.classList.toggle('open', open);
    if (open) { S.unread = 0; updateBadge(); var log = $('chatLog'); log.scrollTop = log.scrollHeight; }
  }

  // ======================= MODAIS =======================
  function modal(html, buttons) {
    $('modalBody').innerHTML = html;
    var bx = $('modalBtns');
    bx.innerHTML = '';
    (buttons || [{ label: 'Fechar' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.addEventListener('click', function () { if (!b.keep) closeModal(); if (b.fn) b.fn(); });
      bx.appendChild(el);
    });
    $('modal').hidden = false;
    $('modalBody').scrollTop = 0;
  }
  function closeModal() { $('modal').hidden = true; S.modalKind = null; }
  function closeModalIfOver() { if (S.modalKind === 'over') closeModal(); }

  function showRules(game) { modal(GC.Rules[game]()); }

  function gameMenu() {
    var btns = [
      { label: 'Regras', fn: function () { showRules(S.room.game); } },
      { label: 'Tela cheia', fn: fullscreen },
      { label: 'Cartas: ' + scaleName() + ' ▸', keep: true, fn: function () {
        var i = 0;
        SCALES.forEach(function (x, k) { if (x[0] === S.cardScale) i = k; });
        S.cardScale = SCALES[(i + 1) % SCALES.length][0];
        store('gc_scale', String(S.cardScale));
        renderGame();
        gameMenu();
      } },
      { label: 'Sair da mesa', cls: 'danger', fn: function () { if (confirm('Sair da mesa?')) leaveTable(); } },
      { label: 'Voltar ao jogo', cls: 'primary' }
    ];
    if (isHost() && S.room.status !== 'lobby')
      btns.splice(2, 0, { label: 'Encerrar e voltar à sala', fn: function () { if (confirm('Encerrar a partida para todos?')) send({ t: 'lobby' }); } });
    modal('<h2>' + esc(GAME_NAME[S.room.game]) + '</h2><p>' + (S.conn.mode === 'local' ? 'Treino offline contra bots.' : 'Mesa online ' + esc(S.room.code) + '.') + '</p>' + scoreSummary(), btns);
  }

  function scaleName() {
    for (var i = 0; i < SCALES.length; i++) if (SCALES[i][0] === S.cardScale) return SCALES[i][1];
    return 'Grandes';
  }

  function scoreSummary() {
    var v = S.view;
    if (!v) return '';
    if (v.game === 'truco') {
      var t = function (x) { var a = []; for (var s = x; s < v.n; s += 2) a.push(esc(v.names[s])); return a.join(', '); };
      return '<table><tr><th>Time</th><th>Tentos</th></tr><tr><td>A: ' + t(0) + '</td><td>' + v.scores[0] + '</td></tr><tr><td>B: ' + t(1) + '</td><td>' + v.scores[1] + '</td></tr></table>';
    }
    return '<table><tr><th>Jogador</th><th>Vidas</th></tr>' + v.names.map(function (n, i) {
      return '<tr><td>' + esc(n) + '</td><td>' + (v.alive[i] ? '♥ ' + v.lives[i] : '☠') + '</td></tr>';
    }).join('') + '</table>';
  }

  function fullscreen() {
    var d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) x.call(document);
    } else if (f) { try { var p = f.call(d); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ok */ } }
  }

  function checkOver(v, r) {
    if (v.phase !== 'over') return;
    var key = r.code + ':' + (v.handNo || v.roundNo) + ':' + JSON.stringify(v.scores || v.lives);
    if (S.overKey === key) return;
    S.overKey = key;
    var html, win;
    if (v.game === 'truco') {
      win = v.seat >= 0 ? v.winner === v.seat % 2 : null;
      html = '<h2>' + (win === null ? 'Fim de jogo' : win ? '🏆 Vitória, tchê!' : 'Bah, perdemos…') + '</h2>' + scoreSummary();
    } else {
      win = v.seat >= 0 ? v.winners.indexOf(v.seat) >= 0 : null;
      html = '<h2>' + (win ? '🏆 Ganhaste a Fodinha!' : 'Fim de jogo') + '</h2><p>Vencedor: <b>' + v.winners.map(function (s) { return esc(v.names[s]); }).join(' e ') + '</b></p>' + scoreSummary();
    }
    var btns = [];
    if (isHost()) {
      btns.push({ label: 'Revanche', cls: 'primary', fn: function () { send({ t: 'start' }); } });
      btns.push({ label: 'Voltar à sala', fn: function () { send({ t: 'lobby' }); } });
    } else html += '<p class="hint">Aguardando o dono da mesa iniciar a revanche.</p>';
    btns.push({ label: 'Sair', cls: 'danger', fn: leaveTable });
    setTimeout(function () { modal(html, btns); S.modalKind = 'over'; }, 900);
  }

  // ======================= TOAST =======================
  var toastT = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
