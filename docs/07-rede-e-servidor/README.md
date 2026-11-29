# Ciclo 7 — Rede e servidor

Arquivos: `js/client/net.js`, `server.js`.

## Objetivo
Permitir mesas de até 10 pessoas em aparelhos diferentes sem depender de bibliotecas, serviços externos ou build. Ao mesmo tempo, o modo contra bots deve funcionar sem servidor nenhum.

## Duas conexões, uma interface (`net.js`)
As duas classes têm `send(msg)`, `on(fn)`, `close()` e `mode`.

- **`LocalConn`**: cria uma `GC.Table` dentro do próprio navegador. Intercepta `create`, `leave` e `rename`, e o resto vai para `table.handle('me', msg)`. As respostas chegam por `setTimeout(0)`, assíncronas como na rede, para que a interface não perceba diferença.
- **`OnlineConn`**: WebSocket nativo para `ws(s)://<host>/<caminho>/ws`. Faz fila de envio enquanto conecta e reconecta com espera exponencial (0,8 s × 1,6ⁿ, até 10 s). Na abertura envia `hello` com nome e token.
- **`probe()`**: faz `GET api/ping` e espera a resposta `galpao ok`. Se a página veio do `server.js`, as funções online aparecem. Se veio de `file://` ou de outro servidor, o jogo fica só offline.

## Identidade e reconexão
- O cliente gera um **token secreto por aba** (`sessionStorage`). Recarregar a página mantém o lugar, e duas abas contam como dois jogadores. Com `localStorage`, duas abas viravam o mesmo jogador (bug do ciclo 9).
- O servidor associa o token a uma sessão com um **id público aleatório** diferente do token. Os outros clientes só veem o id, então não podem se passar pelo dono do token.
- Quando o socket cai, a mesa marca o jogador como desconectado e o bot joga por ele. Ele tem **5 minutos** (`GRACE_MS`) para voltar. Um `hello` com o mesmo token reconecta na mesma mesa e no mesmo assento. Se o tempo acabar, ele sai da mesa.
- Se o mesmo token abre outra conexão, a antiga é fechada com o código 4000.

## Protocolo (JSON por mensagem de texto)

Do cliente para o servidor:

| `t` | Campos | Uso |
|---|---|---|
| `hello` | `name`, `token` | Abre ou retoma a sessão |
| `rename` | `name` | Atualiza o nome |
| `list` | — | Pede a lista de mesas públicas |
| `create` | `game`, `opts` | Cria uma mesa (sai da atual) |
| `join` | `code` | Entra numa mesa (4 caracteres sem 0/O/1/I) |
| `leave` | — | Sai da mesa |
| `chat`, `act`, `sit`, `stand`, `bot`, `fill`, `opts`, `start`, `lobby` | — | Repassados à `Table` (ciclo 4) |

Do servidor para o cliente: `welcome {id}`, `rooms {rooms}`, `state {you, room, view}`, `chatlog {chat}`, `chat {msg}`, `call {seat, text, key}`, `error {msg}`, `left`.

A lista de mesas é enviada a cada 2 s, só para quem está fora de uma mesa e só se mudou.

## Servidor (`server.js`)
**HTTP estático:**
- Lista branca de pastas (`/`, `css`, `js/shared`, `js/client`, `assets`) e de extensões (pelo tipo MIME).
- Bloqueia `..`, arquivos ocultos e o próprio `server.js`.
- Todos os arquivos vão com `Cache-Control: no-cache` e `Last-Modified`. O navegador sempre pergunta se o arquivo mudou e recebe `304` quando não mudou. Antes, JS e CSS tinham `max-age=3600`, e o navegador podia ficar até 1 hora com a versão antiga depois de uma atualização.
- `X-Content-Type-Options: nosniff`.

**WebSocket implementado à mão (RFC 6455)**, sem dependências:
- Handshake: `Sec-WebSocket-Accept = base64(sha1(key + GUID))`.
- Leitura de quadros com comprimento de 7, 16 ou 64 bits. Exige máscara do cliente. Junta fragmentos (opcode 0).
- Responde ping com pong. Close fecha a conexão.
- Envio sem máscara, com o cabeçalho de tamanho adequado.

**Proteções:**

| Limite | Valor |
|---|---|
| Quadro | 16 KB |
| Buffer de entrada | 64 KB |
| Mensagens por cliente | 60 a cada 5 s (o excesso é descartado) |
| Conexões | 500 |
| Mesas | 200 |
| Membros por mesa | 30 |
| Saída pendente | conexão derrubada acima de 2 MB (cliente travado) |

- **Batimento:** um ping a cada 25 s. Quem não respondeu ao anterior é derrubado (celular que perdeu o sinal).
- **Limpeza:** sessões sem conexão e sem mesa somem após 1 h.

**Configuração:** `PORT` (padrão 8080) e `HOST` (padrão `0.0.0.0`). Ao subir, o servidor mostra os IPs da rede local.

## Publicar na internet
Qualquer hospedagem com Node 16 ou mais novo serve: `node server.js` atrás de um proxy HTTPS, com o upgrade de WebSocket liberado em `/ws`. O cliente usa `wss://` automaticamente quando a página é HTTPS. O servidor guarda tudo em memória e roda num processo só. Para escalar a vários processos, as mesas teriam de ir para um armazenamento compartilhado, o que não está no escopo atual.
