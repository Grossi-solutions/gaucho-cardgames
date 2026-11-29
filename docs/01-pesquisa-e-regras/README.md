# Ciclo 1 — Pesquisa e regras

## Objetivo
Implementar o Truco Gaúcho e a Fodinha "pelas regras oficiais da internet", com baralho espanhol e mesas de até 10 pessoas.

## Fontes consultadas
- [Jogatina — Truco Gaudério](https://www.jogatina.com/regras-como-jogar-truco-gauderio.html): ranking, empates de vaza, valores de truco e envido.
- [Truco Online — truco gaúcho](https://trucoonline.app.br/blog/truco-espanhol-gauderio): partida de 24 (malas/boas), flor, empate de envido.
- [Regulamento CBTG / MTG-PC (anexo)](https://www.mtgpc.com.br/documentos/11/20240613122303_3718.pdf): truco/retruco/vale quatro e valores de recusa.
- [Wikipedia — Truco](https://en.wikipedia.org/wiki/Truco): nomes regionais ("Espadão").
- [Copag — Fodinha](https://wap.copag.com.br/a-copag/jogo-fodinha-saiba-como-jogar-esse-jogo-de-cartas) e [Portal do Jogador — Fodinha](https://portaldojogador.com/conheca-o-jogo-fodinha/): palpites, vidas, carta na testa.
- O link `weboteco.wordpress.com/.../truco-regulamento` estava fora do ar (404).

## Truco Gaúcho — o que é consenso
- 40 cartas (sem 8, 9 e curingas).
- Ordem: 1♠ Espadão > 1 de paus (Basto) > 7♠ > 7 de ouros > 3 > 2 > ases falsos (copas e ouros) > 12 > 11 > 10 > setes falsos (copas e paus) > 6 > 5 > 4.
- Melhor de 3 vazas. A mão vale 1, Truco 2, Retruco 3, Vale quatro 4. Quem foge entrega o valor anterior. Só o time que aceitou pode subir.
- Envido: duas cartas do mesmo naipe somam +20, figuras valem 0, máximo 33. Envido 2 (recusa 1), Real envido +3, Falta envido = o que falta ao líder.
- Flor: três do mesmo naipe, vale 3 e anula o envido. Contra-flor 6. Contra-flor ao resto vale a falta.
- Partida a 24 tentos (12 "ruins" + 12 "boas"), com variante a 12.

## Conflitos entre fontes e decisões tomadas

| Ponto | Divergência | Decisão (onde está no código) |
|---|---|---|
| Empate nas 3 vazas | Jogatina: ganha o mão. Truco Online: ninguém pontua | Ganha o time do mão (`TrucoGame.decide`) |
| Empates não cobertos (1ª+3ª, 2ª+3ª) | Nenhuma fonte trata | Parda na 3ª com 1ª decidida: vale a 1ª. 1ª parda: vale a próxima decidida (`decide`) |
| Quando pedir truco | "Na sua vez" ou "a qualquer momento" | Na sua vez, antes de jogar (`legal`) |
| Real envido direto | 5 ou "+3" | Soma por canto: E=2, R=3. Real direto aceito = 3, recusado = 1 (`resolveEnvido`) |
| Recusa de canto acumulado | Varia | Soma dos cantos anteriores ao último, mínimo 1 |
| Falta envido | Diferença para o líder ou fechar as malas | `target − maior placar` (mínimo 1) (`falta`) |
| Flor contra flor | Valores de recusa variam | Achico = 4 para quem cantou. Recusar contra-flor = 4. Recusar "ao resto" após contra = 6 |
| Flor de parceiros | Não especificado | Sem disputa: 3 pontos por flor do time, contadas automaticamente |
| Quem responde a um canto | Qualquer adversário (mesa real) | O próximo adversário em ordem responde o 1º canto. Numa subida, responde quem fez o canto anterior. Assim só uma pessoa age por vez, o que simplifica a rede e os bots |
| Envido em 4 jogadores | Jogatina: só os dois "pés" | Qualquer um, na sua vez, antes de jogar a 1ª carta |
| Jogadores | Fontes: 2 ou 4 (e 6 no costume) | 2/4/6 oficiais. **8 e 10 como variante de galpão** (exigência de mesa até 10), sempre com times alternados |
| Carta coberta | Jogatina: vale zero | Permitida da 2ª vaza em diante, força 0 |

## Fodinha — decisões

| Ponto | Divergência | Decisão |
|---|---|---|
| Baralho | 40 ou 48 cartas | 40 (espanhol tradicional, coerente com o truco) |
| Ordem | — | 4 5 6 7 10 11 12 1 2 3 |
| Manilha | Naipes não especificados | Valor seguinte à vira, em ciclo (vira 3 → manilha 4). Paus (Zap) > Copas > Espadas (Espadilha) > Ouros (Pica-fumo), como no truco com vira |
| Vidas iniciais | 12 (Copag), 3–5 (outros) | 5, ajustável de 1 a 15 |
| Progressão de cartas | Sobe ou desce | Começa em 1, sobe até o máximo e volta a descer, repetindo. Máximo = `min(opção, ⌊39 / vivos⌋)`, padrão 7 |
| Rodada de 1 carta | Copag: na testa | Na testa: vê as dos outros, não a sua |
| Restrição do pé | Costume popular | Quem deu as cartas fala por último e não pode fechar a soma |
| Cartas iguais na vaza | Não especificado | Padrão: se anulam ("embuchada"). Se todas se anularem, ninguém leva. Opção: a última jogada vence |
| Fim com todos zerados | Não especificado | Vence quem ficou com mais vidas (pode haver empate) |

Todas as decisões aparecem para o jogador na tela **Regras** (`js/client/rules.js`) e no `README.md` da raiz.
