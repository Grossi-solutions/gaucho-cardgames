# Ciclo 5 — Arte e ativos

Arquivos: `js/client/cards.js`, `assets/logo.svg`, `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png`.

## Contexto
A especificação pedia ativos 3D modelados no **Blender via MCP**, itens 2D no **VectorCraft** e, se preciso, ferramentas do catálogo **ArtCraft**. Nenhuma dessas integrações estava conectada na sessão de desenvolvimento, então toda a arte foi escrita à mão em SVG. Se essas ferramentas forem conectadas, a troca é localizada: os símbolos `c-<id>` e `c-back` em `cards.js` e os arquivos de `assets/`.

## Por que SVG gerado em código
- **Memória:** as 40 cartas mais o verso existem uma única vez, como `<symbol>` num sprite inline injetado no início (`Cards.inject()`). Cada carta na tela é um `<svg><use href="#c-7e"/></svg>`. Não há imagens a decodificar nem texturas na GPU.
- **Nitidez:** as cartas ficam perfeitas em qualquer densidade de tela de Android.
- **Funciona via `file://`:** um sprite externo (`sprite.svg#id`) seria bloqueado pelo Chrome ao abrir o arquivo localmente. Por isso o sprite é inline.
- O `<use>` inclui `href` e `xlink:href` para atender navegadores antigos.

## Anatomia da carta (viewBox 60×90)
- Fundo creme `#fbf6e9` com friso colorido pelo naipe. O friso tem **"pintas"** (falhas na borda) como no baralho espanhol real: 1 em ouros, 2 em copas, 3 em espadas, 4 em paus (`frame()`).
- Índices nos cantos em Georgia negrito: 13,5 para um dígito e 11,5 para "10", "11" e "12". São desenhados **por último**, por cima das figuras. O canto de baixo é o mesmo índice girado 180° em torno do centro, e os algarismos são alinhados para o "0" não parecer "o".
- Cartas de 1 a 7: símbolos dispostos pela tabela `PIPS`. O Ás é um símbolo grande, e o Espadão e o Basto ganham uma moldura dourada tracejada (são as cartas mais fortes).
- Figuras (`figure()`): **Sota** é um pajem de boina, **Cavalo** tem cavaleiro com o naipe no alto, **Rei** tem coroa, barba e manto. Todas seguram o símbolo do naipe.
- Naipes (`SUIT_SYMBOLS`, viewBox 40×40): moeda com sol (ouros), cálice (copas), espada com guarda dourada (espadas), bastão com folhas (paus).
- **Verso** `c-back`: trama vermelha em losangos com uma cuia de chimarrão no centro.
- **Carta cega** `c-blind`: o verso com um "?", usado na rodada da carta na testa da Fodinha.

API: `Cards.html(id, classes, attrs)` (`id = null` mostra o verso, `'X'` a carta cega) e `Cards.suitIcon(naipe)`.

## Logo e ícones
- `logo.svg`: mesa redonda de feltro com três cartas em leque (ouros, espadas, copas) e uma cuia com bomba.
- `icon.svg`: a mesma composição em fundo escuro arredondado (512×512).
- Os PNGs 192 e 512 (exigidos pelo Android para instalar o PWA) foram **renderizados a partir do SVG com Chrome headless**:
  ```
  chrome --headless=new --window-size=512,512 --default-background-color=00000000 --screenshot=icon-512.png pagina-com-o-svg.html
  ```
  Ao editar `icon.svg`, gere os PNGs de novo.

## Mesa "3D"
Sem WebGL: `.felt` usa `perspective` + `rotateX(12deg)`, gradientes radiais (feltro), borda de madeira com `box-shadow` e um anel tracejado interno. As cartas e os assentos ficam fora da transformação para continuarem legíveis.

## Paleta
Couro `#20140b`, madeira `#6b4422`, feltro `#1f6a41`, ouro `#e3b04b`, creme `#f6ecd6`. Times: ouro (A) e azul `#6fb7ff` (B). Cantos: vermelho (truco), azul (envido), verde (flor).
