# Documentação de arquitetura — Galpão das Cartas

Anotações da construção do jogo, organizadas pelos ciclos de produção na ordem em que foram feitos. Cada ciclo registra o objetivo, as decisões tomadas (e por quê), as interfaces que os outros ciclos usam e as limitações conhecidas.

| Ciclo | Documento | Entregou |
|---|---|---|
| 1 | [Pesquisa e regras](01-pesquisa-e-regras/README.md) | Regras oficiais levantadas, conflitos entre fontes e regras de mesa escolhidas |
| 2 | [Motores de jogo](02-motores-de-jogo/README.md) | `deck.js`, `truco.js`, `fodinha.js`: estado, jogadas legais, pontuação |
| 3 | [Bots](03-bots/README.md) | `bots.js`: IA que decide só com a visão do próprio assento |
| 4 | [Mesa e chat](04-mesa-e-chat/README.md) | `table.js`: assentos, espectadores, comandos, chat, bots, temporizadores |
| 5 | [Arte e ativos](05-arte-e-ativos/README.md) | Baralho espanhol em SVG gerado, logo, ícones |
| 6 | [Interface](06-interface/README.md) | `index.html`, `app.css`, `app.js`, `rules.js`: telas e layout responsivo |
| 7 | [Rede e servidor](07-rede-e-servidor/README.md) | `net.js` e `server.js`: modo local, WebSocket próprio, sessões, reconexão |
| 8 | [PWA e distribuição](08-pwa-e-distribuicao/README.md) | Manifesto, service worker, `iniciar.bat`, publicação |
| 9 | [Testes e qualidade](09-testes-e-qualidade/README.md) | Simulações, testes no navegador, bugs achados, pendências |

## Visão geral

```
            ┌──────────────────────── navegador ────────────────────────┐
            │  index.html + css/app.css                                  │
            │  js/client/app.js  (telas, render, entrada do usuário)     │
            │        │ send(msg) / on(msg)                               │
            │  js/client/net.js ── LocalConn ──► GC.Table (no aparelho)  │
            │                  └── OnlineConn ──► WebSocket ──┐          │
            └─────────────────────────────────────────────────│──────────┘
                                                              ▼
            ┌──────────────────────── server.js (Node) ─────────────────┐
            │  HTTP estático + WebSocket RFC 6455 + sessões/mesas        │
            │        └──► GC.Table (uma por mesa)                        │
            └────────────────────────────────────────────────────────────┘

  js/shared/ (mesmo código no navegador e no Node)
     table.js ──► truco.js / fodinha.js ──► deck.js
         └──────► bots.js
```

Princípios que valem para todos os ciclos:

1. **Uma só implementação das regras.** Os arquivos de `js/shared/` usam um wrapper UMD (`module.exports` no Node, `window.GC.*` no navegador). O modo offline e o servidor rodam exatamente o mesmo código.
2. **O motor é a autoridade.** O cliente nunca calcula o resultado. Ele envia uma intenção (`{t:'act', action}`), e o motor valida contra `legal(seat)` e devolve a visão de cada assento.
3. **Cada assento só vê o que pode ver.** `view(seat)` filtra mãos alheias. Na rede, cada jogador recebe só a própria visão.
4. **Sem dependências e sem build.** HTML, CSS e JavaScript puros, e só módulos nativos no Node. A sintaxe evita recursos que WebViews antigas de Android não têm (sem `?.`, `??` ou módulos ES).
5. **Pouca memória.** As cartas são um único sprite SVG reutilizado por `<use>`, a tela é redesenhada só em pequenas áreas e o chat tem histórico limitado.
