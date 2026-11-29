# Ciclo 3 — Bots

Arquivo: `js/shared/bots.js`.

## Objetivo
Preencher lugares vazios, jogar no lugar de quem caiu ou estourou o tempo e permitir o treino offline. A regra principal é **não trapacear**: o bot recebe só `view(seat)`, a mesma visão que um humano naquele assento teria.

## Interface
- `Bots.truco(view)` e `Bots.fodinha(view)` devolvem uma jogada de `view.legal`.
- A mesa (`Table.autoPlay`) protege contra erros: se a jogada for inválida ou a função lançar erro, usa `legal[0]`.
- `Bots.phrase(kind)` devolve frases gaúchas para o chat (`win`, `lose`, `call`, `greet`).
- `Bots.NAMES` são os nomes regionais sorteados para os bots.

## Truco — heurística
- **Força da mão** (`trucoStrength`): combina a maior carta, a média das cartas restantes, as vazas ganhas e perdidas, a situação da vaza atual e um bônus por ter parceiro. O resultado é um número de 0 a cerca de 1,2.
- **Flor:** sempre canta. Nas disputas, decide pelo valor da flor (≥ 32 vai ao resto, ≥ 28 contra-flor, abaixo disso se achica).
- **Envido:** canta com 27 ou mais (real ou falta com 31 ou mais) e às vezes blefa com pouco. Aceita com 27 ou mais. A falta só com 30 ou mais.
- **Truco:** pede com força acima de 0,78 ou num blefe de 5%. Responde com quero, sobe ou foge conforme limites que crescem com o nível da aposta, e tem 12% de chance de aceitar por blefe.
- **Escolha da carta:** se abre a 1ª vaza, joga uma carta média (ou a maior, se for manilha). Se o parceiro já está ganhando, joga a menor. Senão, joga a menor carta que vence a mesa. Empata quando a parda favorece o time. Da 2ª vaza em diante, às vezes joga coberta a carta que não serve.

## Fodinha — heurística
- **Palpite com cartas visíveis:** para cada carta, conta a fração de cartas desconhecidas mais fracas e eleva à potência `(vivos − 1)`. Isso aproxima a chance de ela ser a maior da vaza. Soma os valores e arredonda, com um pouco de ruído.
- **Carta na testa:** olha a maior carta entre os outros e calcula a chance de a carta escondida ser mais forte. Pede 1 se essa chance passar de 50%.
- **Restrição do pé:** escolhe o palpite permitido mais próximo da estimativa.
- **Jogo:** se ainda precisa de vazas, vence com a menor carta suficiente (ou joga a maior, se abre a vaza). Se já cumpriu, joga a maior carta que não vence. Leva em conta que cartas iguais se anulam.

## Personalidade no chat
A mesa faz o bot comentar em cerca de 35% dos fins de mão (ganhou ou perdeu), cumprimentar no início e responder a saudações ("buenas", "oi"…) com 100% de chance. Outras mensagens recebem resposta em 15% das vezes.

## Pontos de melhoria
- Não há memória de cartas já saídas entre vazas no truco. Um bot que contasse cartas seria mais forte.
- Bots parceiros não trocam sinais.
- Os limites foram ajustados na mão. Um ajuste fino poderia rodar o `tests/simular.js` com estatísticas de vitória.
