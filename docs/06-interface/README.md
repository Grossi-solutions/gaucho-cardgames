# Ciclo 6 — Interface

Arquivos: `index.html`, `css/app.css`, `js/client/app.js`, `js/client/rules.js`.

## Requisitos que guiaram o desenho
- Funcionar em qualquer navegador e sistema, **sem bibliotecas**.
- Ficar bom no **Android**, em pé e deitado, e usar **pouca RAM**.
- Suportar mesas de 2 a 10 jogadores e ter chat em ambos os jogos.

## Telas (`<section class="screen">`)
1. **Início** (`#home`): nome do jogador (salvo em `localStorage`), cartões dos jogos com "Jogar com bots", "Criar mesa online" e "Regras", estado do servidor, entrada por código e lista de mesas públicas. Os elementos `.online-only` e `.offline-only` aparecem conforme `body.no-server`.
2. **Sala** (`#room`): opções da mesa (editáveis só pelo dono), lista de lugares com sentar, +Bot e tirar, quem está assistindo, botões de completar e começar, e o código com o botão Convidar.
3. **Jogo** (`#game`): barra com placar, a mesa (`.table-wrap` com feltro, assentos, cartas jogadas, balões e o letreiro do chat) e a área do jogador (status, ações e mão).

Painéis sobrepostos: o **chat** (`<aside>` deslizante, fixo à direita em telas de 1100 px ou mais), o **modal** (regras, menu, fim de jogo) e o **toast** (avisos e erros).

## Fluxo de dados no cliente
`app.js` guarda um único objeto `S` (conexão, sala, visão, seleção, não lidas). Toda mensagem `state` substitui `S.room` e `S.view` e chama `renderRoom()` ou `renderGame()`. Não há estado de jogo duplicado no cliente: a interface é sempre função da última visão recebida.

O render reescreve só blocos pequenos (`#seats`, `#center`, `#hand`, `#actions`, `#scoreBox`, `#statusLine`). Para não repetir a animação de "carta entrando" a cada render, `S.seen` guarda as cartas já animadas.

## Posição dos assentos
`computeSeats(n, W, H)` distribui os assentos com **espaçamento igual ao longo do perímetro** de uma elipse (amostrada em 720 pontos, por comprimento de arco) em pixels reais. Com espaçamento por ângulo, os assentos se amontoavam nas laterais em telas de celular em pé. O jogador local fica sempre embaixo, e a ordem segue no **sentido anti-horário**, como se joga no Sul: o próximo a jogar fica à direita. O resultado fica em cache por `(n, largura, altura)`.

As cartas jogadas aparecem entre o centro e o dono da carta (fator 0,42 até 4 jogadores e 0,5 acima disso). Assim se vê quem jogou o quê.

## Tamanhos responsivos
`sizeVars()` define quatro variáveis CSS a cada render ou redimensionamento:
- `--tc`, a carta na mesa: cerca de **30% do menor lado da mesa**, com a altura da carta limitada a 40% da altura da mesa (assim, em monitores largos e baixos, a carta não cobre o jogador de cima) (fator 1,15 com 2 jogadores, 1 com até 4, 0,85 com até 6 e 0,7 com mais), entre 48 e 200 px. A primeira versão usava 15% e a segunda 22%, e nas duas o usuário não conseguia enxergar as cartas.
- `--pc`, a carta da testa da Fodinha e as cartas reveladas no fim da mão: 80% de `--tc`.
- `--bc`, os versos que indicam quantas cartas cada adversário tem: **50% de `--tc`** (28 a 84 px), sobrepostos em 60%. Na versão antiga ficavam com cerca de 20 px, e o usuário mal os enxergava.
- `--hc`, a carta na mão: as cartas ficam **sobrepostas em leque**, e de cada uma aparece a fração `--hv` (74% com até 3 cartas, 60% com até 5, 50% com mais), sempre incluindo o canto com o número. A largura é `largura da mão ÷ (1 + (cartas − 1) × hv)`, limitada a 20% da altura da tela (36% com o celular deitado) e a 190 px. No celular em pé, uma mão de 3 cartas tem cerca de 148 px (antes eram 102).

Os quatro tamanhos são multiplicados pela **escala escolhida pelo jogador** em Menu → "Cartas: Médias / Grandes / Enormes" (0,85, 1 ou 1,25, salva em `localStorage` como `gc_scale`).

**Onde cada carta é posta** (`cardSpot`): sobre a reta entre o assento e o centro da mesa, a uma distância que tenta encostar na borda do bloco do assento (medido no DOM). Essa distância fica limitada entre 30% e 45% do caminho até o centro. Sem esse limite, com cartas grandes, tudo se amontoava no meio. As **cartas jogadas ficam na camada de cima** (`z-index`), então o número delas nunca é coberto por avatar ou versos. Com 3 ou 4 jogadores elas podem ir até 50% do caminho para o centro, e acima disso até 45%. Com mesa cheia há alguma sobreposição de cartas, mas o canto com o número fica visível, e a carta mais recente fica por cima.

**Força das cartas** (`renderPower`, faixa `.power-strip` logo abaixo da barra, alinhada à direita): sequência da mais forte para a mais fraca em uma linha de fichas ("1🗡 › 1🌿 › 7🗡 › 7🟡 › 3 › 2 › …"). As manilhas aparecem em dourado, e passar o mouse mostra a posição e o nome. No Truco é a ordem fixa. Na Fodinha é refeita a cada vira (Zap, Copas, Espadilha, Pica-fumo e depois os demais valores). A primeira versão era um painel sobre a mesa, mas em telas largas ele cobria o jogador da direita. Como faixa própria, não cobre ninguém, e em 390 px de largura cabe numa linha (abaixo de 520 px some o rótulo "Força"). Com o celular deitado, ocupa uma linha própria da grade.

**Mesa ampliada** (`openZoom`/`zoomHtml`): tocar em qualquer ponto da mesa, ou no botão 🔍, abre um painel com as cartas grandes (70 a 130 px) e o nome de quem jogou. No Truco mostra todas as vazas da mão com o vencedor destacado, as cartas que sobraram no fim da mão e quantas cartas cada um ainda tem. Na Fodinha mostra a vira e a manilha, as cartas na testa, a vaza atual (com as anuladas) e o feito/pedido de cada um. O painel se atualiza sozinho enquanto o jogo segue.

Na rodada de 1 carta da Fodinha, a carta visível de cada adversário fica **deitada na mesa, à frente do dono** (`peekCardsHtml`, a 60% do caminho entre o centro e o assento), e não embaixo do avatar. Assim cabe um tamanho grande sem cobrir o nome dos vizinhos.

Toda carta tem altura `1,5 × largura`, sem usar `aspect-ratio`, que não existe em WebViews antigas. Com 7 a 10 jogadores, `.seats.many` compacta avatar, nome e mini cartas.

**Celular deitado** (`max-height: 500px` em paisagem): o `#game` vira uma grade com a mesa à esquerda e o status, as ações e a mão numa coluna à direita (40%).

## Interação
- **Carta:** o primeiro toque seleciona (a carta sobe), o segundo joga. Isso evita jogar sem querer no celular. Também surgem os botões "Jogar [carta]" e, no truco a partir da 2ª vaza, "Jogar coberta".
- **Ações:** botões coloridos gerados a partir de `view.legal`. Vermelho para truco, azul para envido, verde para flor, dourado para quero, cinza para não quero. Ir ao mazo pede confirmação.
- **Palpite na Fodinha:** botões de 0 até o número de cartas. O valor proibido para o pé aparece desabilitado.
- **Status:** mostra de quem é a vez, o canto pendente, "Teu envido: N", o aviso de flor e o cronômetro do tempo por jogada.
- **Balões:** os cantos aparecem sobre o assento de quem cantou, e o truco faz o celular vibrar (se houver suporte).
- **Chat:** mensagens livres e frases prontas. Com o painel fechado, um contador de não lidas aparece no botão e as duas últimas mensagens passam num letreiro sobre a mesa.

## Compatibilidade e leveza
- O JavaScript evita `?.`, `??` e módulos ES, e usa `var` e funções. Os scripts são clássicos, em ordem, sem `type="module"`, para funcionar via `file://` e em WebViews antigas.
- O CSS usa variáveis, flex e grid, `100dvh` com recuo para `100vh` e `env(safe-area-inset-*)` para telas com recorte. `prefers-reduced-motion` desliga as animações.
- APIs opcionais só são usadas quando existem: `navigator.share`, `clipboard`, `vibrate`, `requestFullscreen` (e a versão `webkit`), `serviceWorker`.
- O chat guarda no máximo 120 itens no DOM.
- Medição: cerca de **1 MB de heap JS** numa mesa de 10 jogadores (ciclo 9).

## Textos de regras
`rules.js` gera o HTML das regras com cartas reais do sprite, mostrando visualmente a ordem de força. Esse texto é a referência para o jogador das decisões do ciclo 1.
