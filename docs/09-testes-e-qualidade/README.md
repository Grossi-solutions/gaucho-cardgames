# Ciclo 9 — Testes e qualidade

Arquivos: `tests/simular.js`, `tests/ui/cdp.js`, `tests/ui/*.js`.

## 1. Simulação dos motores (`tests/simular.js`)
```
node tests/simular.js
```
Joga partidas completas só com bots, chamando os motores diretamente, sem mesa e sem espera:
- **Truco:** 300 partidas para cada tamanho de mesa (2, 4, 6, 8, 10), alternando alvo 12/24/30 e flor ligada ou desligada. Total de 1.500.
- **Fodinha:** 150 partidas para cada tamanho de 2 a 10 jogadores, com vidas de 1 a 7 e as duas regras de empate. Total de 1.350.

O script falha se o jogo travar (ninguém para agir fora de uma pausa), se passar de 200 mil passos ou se um bot fizer jogada inválida. No fim, imprime quantas vezes cada tipo de jogada apareceu, para conferir que **todos os caminhos foram exercitados**: truco, retruco, vale4, envido, real, falta, flor, contraflor, resto, achico, quero, naoquero e bid. Tempo típico: poucos segundos.

## 2. Testes no navegador (`tests/ui/`)
Um driver mínimo do **Chrome DevTools Protocol** (`cdp.js`) abre o Chrome headless, emula celular (toque, viewport) e roda um roteiro. Usa o `fetch` e o `WebSocket` nativos do Node 22 ou mais novo, sem Puppeteer.

```
iniciar.bat            (ou: node server.js)
node tests/ui/cdp.js truco-celular.js
node tests/ui/cdp.js online.js
node tests/ui/cdp.js memoria.js
```
Variáveis: `BASE` (padrão `http://localhost:8080`) e `CHROME` (caminho do `chrome.exe`). As capturas vão para `tests/ui/capturas/`, que fica fora do controle de versão. O driver imprime todo erro ou exceção de console da página.

| Roteiro | Verifica |
|---|---|
| `truco-celular.js` | Início → sala → partida de truco a 390×800. Joga como humano (toca duas vezes na carta, responde quero), usa o chat e o botão de truco |
| `online.js` | Dono da mesa no Chrome e um 2º jogador via WebSocket em Node: entrar pelo código, sentar, chat com HTML (que precisa aparecer escapado), jogar, **cair e reconectar** no mesmo assento |
| `tamanho-cartas.js` | Tamanho das cartas e mesa ampliada: truco com 4 no celular, truco com 6 num notebook 1366×768, Fodinha com 10 na rodada da testa. Imprime `--tc`, `--pc`, `--bc` e `--hc` |
| `memoria.js` | Truco com 10 jogadores por cerca de 45 s. Mede heap JS, nós DOM e listeners |

Durante o desenvolvimento também foram rodados roteiros pontuais (Fodinha com 10 jogadores em pé e deitado, abertura via `file://` sem servidor) que não foram versionados.

## Resultados registrados
- Simulações: 2.850 partidas sem travamento e sem jogada inválida.
- Navegador: nenhum erro de JavaScript nos roteiros.
- Memória: **cerca de 1,0 MB de heap JS**, cerca de 3.400 nós DOM (a maioria é o sprite das 40 cartas) e 39 listeners, numa mesa de 10.
- Chat: `<b>` enviado por um jogador aparece como texto (`&lt;b&gt;`).
- Reconexão: o jogador voltou à mesma mesa e ao mesmo assento com o jogo em andamento.
- `iniciar.bat`: subiu o servidor (`/api/ping` → `galpao ok`, `/` → 200) com os acentos corretos.

## Bugs encontrados e corrigidos

| Sintoma | Causa | Correção |
|---|---|---|
| Duas abas viravam o mesmo jogador | Token em `localStorage` (compartilhado entre abas) | Token em `sessionStorage` |
| Assentos sobrepostos com 10 jogadores no celular em pé | Distribuição por ângulo na elipse | Distribuição por comprimento de arco + assentos compactos (`.seats.many`) |
| Mesa espremida no celular deitado | Mão embaixo roubava altura | Layout em grade: mesa à esquerda, mão à direita |
| "Faço 0!" aparecia como "Faço o!" | Georgia usa algarismos antigos | `font-variant-numeric: lining-nums` |
| Pílula escura no rodapé | Toast vazio só deslocado | Toast com `opacity`/`visibility` ocultos |
| "Truco!." no status | Rótulo já terminava em "!" | Remove o "!" final ao compor a frase |
| Erro ao "sentar" no próprio lugar | Validação tratava o lugar como ocupado | No-op quando o lugar já é do jogador |
| Cartas pequenas demais na mesa (relato do usuário) | `--tc` a 15% da mesa, cartas da testa de 26–34 px, índices de canto pequenos | Mesa a 22%, testa a 80% disso e levada para a frente do jogador, índices 40% maiores, escala ajustável no menu |
| Cartas ainda pequenas (2º relato do usuário) | 22% da mesa ainda era pouco no celular e no notebook | 30% da mesa, posição que respeita o bloco do assento, assentos acima das cartas, **mesa ampliada** ao tocar |
| Cartas jogadas na Fodinha "piscando" ou translúcidas | A chave de animação incluía a contagem de cartas e mudava a cada jogada | A chave passou a ser rodada + assento + carta |
| Simulação "travada" no 1º teste | `cat >` sem heredoc esperando stdin (erro do script de teste, não do jogo) | Corrigido no script |

## Pendências e próximos passos
- Arte e modelos no Blender e no VectorCraft quando os MCPs estiverem conectados (ciclo 5).
- Testes de unidade das regras de borda (empates de vaza, envido em empate, falta envido) com RNG fixo (`opts.rng`).
- Testes em aparelhos Android reais, incluindo WebView antiga e Firefox Android.
- Bots com memória de cartas e sinais entre parceiros (ciclo 3).
- Moderação na mesa (expulsar, silenciar) e mesas com senha (ciclo 4).
