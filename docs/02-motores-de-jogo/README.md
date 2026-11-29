# Ciclo 2 — Motores de jogo

Arquivos: `js/shared/deck.js`, `js/shared/truco.js`, `js/shared/fodinha.js`.

## Objetivo
Implementar as regras do ciclo 1 como máquinas de estado puras: sem DOM, sem rede e sem `setTimeout`. Elas rodam igual no navegador e no Node e podem ser testadas em massa.

## Baralho (`deck.js`)
- Carta = `{ r, s, id }`. Naipes `oros | copas | espadas | bastos`. Valores `1–7, 10, 11, 12`.
- O `id` é compacto: valor + inicial do naipe (`'1e'` Espadão, `'7o'`, `'12c'`, `'1b'`). É o que trafega na rede.
- `fromId`, `shuffle(arr, rng)` (Fisher–Yates, com RNG injetável) e `cardName` ("Cavalo de Copas").

## Contrato comum dos motores
A mesa (ciclo 4) só conhece esta interface. Um jogo novo precisa apenas implementá-la.

| Membro | Papel |
|---|---|
| `new Game(names, opts)` | Cria o jogo. `names.length` define o número de assentos |
| `start()` | Zera placar e começa a 1ª mão ou rodada |
| `phase` | `'play'`, `'bid'` (só Fodinha), `'trickEnd'`, `'handEnd'`/`'roundEnd'`, `'over'` |
| `toAct()` | Lista de assentos que devem agir agora (sempre 0 ou 1 assento) |
| `legal(seat)` | Jogadas válidas para o assento, como objetos `{a: 'play', card}`, `{a: 'truco'}`, `{a: 'bid', n}` etc. |
| `act(seat, action)` | Valida contra `legal` e aplica. Lança `Error` se a jogada for inválida |
| `advanceDelay` / `advance()` | Pausa de exibição (fim de vaza, fim de mão). A mesa espera `advanceDelay` ms e chama `advance()` |
| `view(seat)` | Fotografia serializável do que o assento pode ver (`seat = -1` para espectador) |
| `events` | Fila de anúncios (`{seat, text, call, key}`) que a mesa transforma em chat e balões |

O motor não conhece tempo real. Toda pausa é só uma indicação (`advanceDelay`), e quem espera é a mesa. Por isso a simulação roda milhares de partidas por segundo.

## Truco (`truco.js`)

**Força** (`power(id)`): tabela de 14 níveis (Espadão = 14 … 4 = 1). Carta coberta vale 0.

**Times:** `seat % 2`. Com os assentos alternados, o próximo jogador é sempre adversário. Isso torna trivial escolher quem responde a um canto: `(caller + 1) % n`.

**Estado de uma mão:** `hands`, `orig` (mãos originais, usadas no envido e na flor depois que as cartas já foram jogadas), `tricks[{lead, plays, result, winner}]`, `results` (time vencedor ou −1 para parda), `turn`, `trucoLevel`, `trucoOwner` (time com direito de subir), `envidoState` (`open | closed | done`), `florSung`, `florDone`.

**Pilha de cantos (`pending`):** apenas um canto fica aberto por vez, e ele bloqueia o turno normal:
- `{type:'truco', level, caller, responder}`
- `{type:'envido', calls:[...], caller, responder, resume}`
- `{type:'flor', stage:'flor'|'contra'|'resto'|'resto2', caller, responder, resume, opp}`

`resume` guarda um truco suspenso. Quando o envido ou a flor interrompem um truco ("o envido está primeiro"), o truco volta a ficar pendente depois que eles se resolvem. Subir uma aposta troca `caller` e `responder`.

**Fluxo de uma vaza:** `playCard` registra a carta. Quando todos jogaram, calcula a maior força. Se a carta mais forte pertencer aos dois times, a vaza é parda. `decide()` aplica as regras de empate. A fase passa a `trickEnd`, e `advance()` encerra a mão ou abre a próxima vaza com quem venceu.

**Pontuação:** `addScore` soma e encerra a partida na hora (`phase = 'over'`) se alguém chegar ao alvo, inclusive no meio da mão por envido ou flor.

**Visão** (`view`): mão própria, contagem das mãos alheias, vazas (cartas cobertas sem `id`), canto pendente, envido e flor revelados (`shown`), `myEnvido` e `myFlor` para ajudar o jogador, `legal` e `toAct`. No fim da mão (`handEnd`/`over`) inclui `reveal` com as cartas que sobraram.

## Fodinha (`fodinha.js`)

**Força:** `powerWith(manilha)` devolve uma função. Manilha = `100 + peso do naipe`. As demais cartas valem o índice na ordem `4…3`.

**Rodada:** `newRound` calcula quantas cartas dar (sobe e desce), dá as cartas só aos vivos, vira a carta e define a manilha. Os palpites vão de quem está depois do pé até o pé. `forbiddenBid()` é o valor proibido para o pé.

**Vaza:** `resolveTrick` aplica `tie: 'anula'` (cartas de mesma força que não são manilha se cancelam) ou `'ultima'`. Se ninguém levar, quem abriu a vaza abre a próxima.

**Fim de rodada:** cada um perde `|palpite − feitas|`. Quem chega a ≤ 0 é eliminado. Com ≤ 1 vivo, `winners` define o vencedor ou o empate.

**Carta na testa:** quando `cards === 1` nas fases de palpite e jogo, `view` troca a própria mão por `'X'` e envia `others` com as cartas de todos os outros. A jogada legal é `{a:'play', card:'X'}`, e o motor traduz para a carta real.

## Limitações conhecidas
- O RNG padrão é `Math.random`. Para reproduzir uma partida, injete `opts.rng`.
- Não há "mão de 11" nem sinais de truco, porque nenhuma fonte os cita para o gaudério.
