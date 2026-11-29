/* Textos de regras exibidos no jogo. */
(function (root) {
  'use strict';
  var GC = root.GC = root.GC || {};

  function row(label, ids) {
    return '<div class="rank-row"><span>' + label + '</span>' + ids.map(function (id) { return GC.Cards.html(id); }).join('') + '</div>';
  }

  function truco() {
    return '<h2>Truco Gaúcho (Gaudério)</h2>' +
      '<p>Baralho espanhol de 40 cartas (sem 8, 9 e curingas). Joga-se em duplas frente a frente (2x2), no mano a mano (1x1) ou em trios (3x3). ' +
      'Nesta mesa também dá para jogar 4x4 e 5x5 como variante de galpão. Os parceiros sentam alternados. Cada um recebe 3 cartas.</p>' +
      '<h3>Força das cartas (da maior para a menor)</h3>' +
      row('1º Espadão', ['1e']) + row('2º Basto', ['1b']) + row('3º Sete de espadas', ['7e']) + row('4º Sete de ouros', ['7o']) +
      row('Treses', ['3e', '3b', '3o', '3c']) + row('Dois', ['2e', '2b', '2o', '2c']) + row('Ases falsos', ['1c', '1o']) +
      row('Reis', ['12e']) + row('Cavalos', ['11e']) + row('Sotas', ['10e']) + row('Setes falsos', ['7c', '7b']) +
      row('6, 5 e 4', ['6e', '5e', '4e']) +
      '<p>Cartas de mesmo valor empatam ("parda").</p>' +
      '<h3>A mão</h3><p>Vence a mão quem ganhar 2 das 3 vazas. Começa o jogador à direita de quem deu as cartas (o "mão").</p>' +
      '<ul><li>Empatou a 1ª: leva quem ganhar a 2ª.</li><li>Empatou a 2ª (ou a 3ª): leva quem ganhou a 1ª.</li>' +
      '<li>Empataram a 1ª e a 2ª: decide a 3ª. Empataram as três: ganha o time do mão.</li>' +
      '<li>Da 2ª vaza em diante pode-se jogar carta coberta (virada), que não vale nada.</li></ul>' +
      '<h3>Truco</h3><p>A mão vale 1 ponto. Na tua vez podes pedir <b>Truco</b> (2). O adversário responde Quero, Não quero ou sobe: ' +
      '<b>Retruco</b> (3) e <b>Vale quatro</b> (4). Quem foge entrega o valor anterior (1, 2 ou 3). Só o time que aceitou pode subir a aposta. ' +
      'Ir ao <b>mazo</b> entrega a mão pelo valor atual.</p>' +
      '<h3>Envido</h3><p>Só na 1ª vaza, antes de jogar tua carta. Soma de duas cartas do mesmo naipe + 20 (figuras valem 0); ' +
      'sem par de naipe vale a maior carta. Máximo 33. Empate: ganha quem é mão.</p>' +
      '<table><tr><th>Canto</th><th>Querido</th><th>Não querido</th></tr>' +
      '<tr><td>Envido</td><td>2</td><td>1</td></tr><tr><td>Envido + Envido</td><td>4</td><td>2</td></tr>' +
      '<tr><td>Real envido</td><td>3</td><td>1</td></tr><tr><td>Envido + Real</td><td>5</td><td>2</td></tr>' +
      '<tr><td>Envido + Envido + Real</td><td>7</td><td>4</td></tr>' +
      '<tr><td>Falta envido</td><td>o que falta ao líder para fechar</td><td>soma anterior (mín. 1)</td></tr></table>' +
      '<p>"O envido está primeiro": se pedirem truco na 1ª vaza, quem responde ainda pode cantar envido antes.</p>' +
      '<h3>Flor (opcional)</h3><p>Três cartas do mesmo naipe. Deve ser cantada antes de jogar a 1ª carta e anula o envido. ' +
      'Sem flor adversária: 3 pontos por flor. Se o outro time também tem flor: <b>Com flor me achico</b> (cantor leva 4), ' +
      '<b>Contra-flor</b> (vencedor leva 6) ou <b>Contra-flor ao resto</b> (vencedor leva a falta). Não querer a contra-flor entrega 4; não querer o resto após a contra entrega 6.</p>' +
      '<h3>Pontuação</h3><p>Partida até 24 tentos (12 "ruins" + 12 "boas"); opcional 12 ou 30. Pontos de envido e flor contam na hora.</p>';
  }

  function fodinha() {
    return '<h2>Fodinha ("Faz quantas?")</h2>' +
      '<p>Baralho espanhol de 40 cartas, de 2 a 10 jogadores. Cada um começa com 5 vidas (ajustável). Vence o último que sobrar vivo.</p>' +
      '<h3>Ordem das cartas</h3>' +
      row('Menor → maior', ['4c', '5c', '6c', '7c', '10c', '11c', '12c', '1c', '2c', '3c']) +
      '<p>Depois de dar as cartas, vira-se uma carta (a <b>vira</b>). A <b>manilha</b> é o valor seguinte (vira 7 → manilha Sota; vira 3 → manilha 4). ' +
      'As manilhas são as cartas mais fortes, nesta ordem de naipe:</p>' +
      row('Zap > Copas > Espadilha > Pica-fumo', ['5b', '5c', '5e', '5o']) +
      '<h3>Rodadas</h3><ul><li>A 1ª rodada é de 1 carta; depois 2, 3… até o máximo (limitado pelo baralho e pela opção da mesa) e volta descendo, e assim por diante.</li>' +
      '<li>Na rodada de <b>1 carta</b>, a carta vai "na testa": tu vês a carta de todos, menos a tua.</li>' +
      '<li>Cada um diz quantas vazas vai fazer, começando à direita de quem deu. Quem deu (o "pé") fala por último e <b>não pode</b> fazer a soma dos palpites fechar com o número de cartas.</li>' +
      '<li>Cartas iguais na mesma vaza (que não sejam manilha) se anulam ("embuchadas"); ganha a maior que sobrar. Se todas se anularem, ninguém leva a vaza. ' +
      '(Opção da mesa: a última carta igual jogada vence.)</li>' +
      '<li>Ao fim, cada um perde tantas vidas quanto a diferença entre o que pediu e o que fez.</li></ul>' +
      '<p>Quem fica sem vidas está fora. Se os últimos saírem juntos, vence quem ficou com mais vidas (pode haver empate).</p>';
  }

  GC.Rules = { truco: truco, fodinha: fodinha };
})(typeof self !== 'undefined' ? self : this);
