# Galpão das Cartas

Central de jogos gaúchos em HTML puro: **Truco Gaúcho (Gaudério)** e **Fodinha**, com baralho espanhol de 40 cartas, mesas de até 10 lugares, bots, placar e chat.

## Como jogar

**Atalho no Windows:** dê dois cliques em `iniciar.bat`. Ele sobe o servidor e abre o jogo no navegador. Se o Node.js não estiver instalado, abre o modo offline contra bots. Para outra porta: `iniciar.bat 3000`.

### Sozinho, contra bots (sem internet)
Abra `index.html` no navegador (funciona até direto do arquivo) e toque em **Jogar com bots**.

### Com amigos (multijogador)
Num computador com [Node.js](https://nodejs.org) 16 ou mais novo:

```
node server.js
```

O servidor mostra os endereços, por exemplo `http://192.168.0.10:8080`. Quem estiver na mesma rede Wi-Fi abre esse endereço no celular ou no PC.
Crie uma mesa, toque em **Convidar** para mandar o link (`?mesa=CODIGO`) ou passe o código de 4 letras. Lugares vazios podem virar bots.

- Porta: `PORT=3000 node server.js`.
- Para jogar pela internet, publique a pasta num servidor com Node (o WebSocket fica em `/ws`; atrás de HTTPS ele usa `wss://` sozinho).
- Se alguém cair, um bot joga no lugar dele até ele voltar (5 minutos para reconectar; recarregar a página reconecta).
- O dono da mesa pode definir tempo por jogada; ao esgotar, a jogada é automática.

### Instalar no Android
Abra o endereço no Chrome, menu **⋮ → Adicionar à tela inicial**. O service worker guarda os arquivos e o modo contra bots funciona offline.

## Regras implementadas

As regras completas aparecem no botão **Regras** de cada jogo. Resumo:

**Truco Gaúcho**: ordem Espadão > Basto > 7 de espadas > 7 de ouros > 3 > 2 > ases falsos > 12 > 11 > 10 > setes falsos > 6 > 5 > 4. Melhor de 3 vazas, com regras de parda (empate). Truco 2 / Retruco 3 / Vale quatro 4 (quem foge entrega o valor anterior). Envido, Real envido e Falta envido ("o envido está primeiro"). Flor, Contra-flor e Contra-flor ao resto (opcional). Partida até 24 tentos (12 ruins + 12 boas), com opção de 12 ou 30. 2, 4 ou 6 jogadores (oficial); 8 e 10 como variante, sempre com times alternados.

**Fodinha**: ordem 4-5-6-7-10-11-12-1-2-3, vira e manilha (Zap/paus > copas > espadilha/espadas > pica-fumo/ouros). Rodadas de 1 carta até o máximo e volta descendo; rodada de 1 carta "na testa"; o pé não pode fechar a soma dos palpites; perde-se a diferença entre o pedido e o feito; cartas iguais se anulam (ou "última vence", opção da mesa). De 2 a 10 jogadores, 5 vidas (ajustável).

As fontes discordam em alguns pontos (empate total de vazas, valores de recusa da flor, vidas iniciais, progressão de cartas). Onde não há consenso, a escolha está na tela de regras e algumas são opções da mesa.

## Estrutura

```
index.html            telas (início, sala, jogo), chat e modal
css/app.css           layout responsivo (retrato, paisagem, desktop)
js/shared/            roda igual no navegador e no Node
  deck.js             baralho espanhol de 40 cartas
  truco.js            motor do Truco Gaúcho
  fodinha.js          motor da Fodinha
  bots.js             IA dos bots, que só vê o próprio assento
  table.js            mesa: assentos, espectadores, chat, bots, temporizador
js/client/
  cards.js            arte vetorial das 40 cartas + verso (sprite SVG gerado)
  net.js              conexão local (offline) e WebSocket (online)
  rules.js            textos de regras
  app.js              interface
server.js             servidor HTTP + WebSocket (RFC 6455) só com módulos nativos
sw.js, manifest.webmanifest, assets/   PWA e ícones
```

A arquitetura está documentada por ciclo de produção em [docs/](docs/README.md): regras, motores, bots, mesa e chat, arte, interface, rede, distribuição e testes. Os testes ficam em `tests/` (`node tests/simular.js`).

Sem bibliotecas nem etapa de build. O servidor é a autoridade do jogo: cada cliente recebe só a própria mão, então ninguém vê as cartas dos outros pelo navegador.
