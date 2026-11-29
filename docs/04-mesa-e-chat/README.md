# Ciclo 4 — Mesa e chat

Arquivo: `js/shared/table.js` (classe `Table`).

## Objetivo
Uma camada que transforma um motor de regras numa **mesa jogável**: até 10 lugares, espectadores, dono da mesa, opções, bots, temporizador, chat e envio do estado a cada participante. A mesma classe roda no aparelho (modo offline) e no servidor (uma instância por mesa).

## Construção
```js
new Table({ code, game: 'truco'|'fodinha', opts, send(memberId, msg), onEmpty() })
```
A mesa não sabe nada de rede. Ela só chama `send(id, msg)`. No modo local, `send` entrega a mensagem à interface com `setTimeout(0)`. No servidor, `send` escreve no WebSocket do jogador.

## Modelo
- `members{id → {name, connected, chatTimes}}`: todos na sala, sentados ou assistindo (até 30).
- `seats[n]`: `null`, `{kind:'human', id, name}` ou `{kind:'bot', name}`.
- `hostId`: o primeiro a entrar. Se ele sair, o próximo membro vira dono.
- `status`: `lobby → playing → over → (lobby | playing)`.
- `opts` (sempre validados por `validOpts`): `players` (par no truco), `target` 12/24/30, `flor`, `lives`, `maxCards`, `tie`, `turnTime` (0–120 s), `isPublic`.

## Comandos aceitos (`handle(id, msg)`)

| `msg.t` | Quem | Efeito |
|---|---|---|
| `chat` | todos | Mensagem (até 200 caracteres, sem caracteres de controle, até 6 a cada 8 s) |
| `sit` / `stand` | todos, no lobby | Troca de lugar ou levanta |
| `bot` | dono, no lobby | Põe ou tira um bot do assento |
| `fill` | dono, no lobby | Completa os lugares vazios com bots |
| `opts` | dono, no lobby | Muda as opções e redimensiona os assentos |
| `start` | dono | Começa a partida ou a revanche (exige todos os lugares preenchidos) |
| `lobby` | dono | Encerra e volta à sala |
| `act` | jogador sentado | Repassa a jogada ao motor (`engine.act`) |

Erros voltam só para quem errou, como `{t:'error', msg}`.

## Ciclo de atualização (`flush`)
Depois de qualquer mudança:
1. **`drainEvents`** esvazia `engine.events`. Cantos viram `{t:'call'}` (balão na mesa) e linha de chat. Avisos viram mensagens de sistema.
2. **`schedule`** decide o próximo passo:
   - Se a partida acabou, marca `status = 'over'`.
   - Se `advanceDelay > 0`, agenda `engine.advance()`.
   - Se a vez é de um bot, ou de um humano desconectado, agenda `autoPlay`. O bot espera 0,65–1,55 s, e o desconectado 2,5 s.
   - Se a vez é de um humano e `turnTime > 0`, agenda a jogada automática e registra o prazo.
3. **`broadcastState`** envia a cada membro conectado `{t:'state', you, room, view}`, onde `view = engine.view(assento)` (−1 para quem assiste) mais `turnLeft` em ms.

O estado é sempre enviado inteiro, sem diferenças entre versões. Isso funciona porque uma visão tem poucos kB e simplifica a reconexão: o cliente se recupera com a próxima mensagem.

## Entrada, saída e queda
- `join(id, name)`: um membro novo senta automaticamente no lobby. Se o membro já existia, é uma reconexão. Nos dois casos recebe `{t:'chatlog'}` com o histórico.
- `disconnect(id)`: o lugar continua dele, mas o bot joga por ele.
- `leave(id)`: no lobby, o lugar fica vazio. Durante o jogo, o lugar vira o bot "Nome (bot)". Se ninguém sobrar, a mesa é destruída (`onEmpty`).

## Chat
- O histórico guarda as últimas 80 mensagens: `{id, ts, from, name, seat, text, sys?, call?, bot?}`.
- O texto é limpo no servidor (`cleanText`) e mostrado com `textContent` no cliente, nunca como HTML.
- Bots comentam fins de mão e respondem saudações (ver ciclo 3).

## Limitações
- Não há expulsão (kick) nem mesa com senha. Uma mesa privada (`isPublic = false`) só esconde a mesa da lista.
- O espectador entra a qualquer momento, mas só senta na próxima partida, a partir do lobby.
