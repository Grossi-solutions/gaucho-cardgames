# Ciclo 8 — PWA e distribuição

Arquivos: `manifest.webmanifest`, `sw.js`, `iniciar.bat`, `package.json`, `README.md`.

## Formas de rodar

| Forma | Como | O que funciona |
|---|---|---|
| Arquivo local | Abrir `index.html` | Só contra bots |
| Atalho Windows | Dois cliques em `iniciar.bat` | Servidor + navegador aberto. Online na rede local |
| Linha de comando | `node server.js` ou `npm start` | Igual ao atalho |
| App no Android | Chrome → "Adicionar à tela inicial" | Tela cheia. Contra bots funciona offline |

## `iniciar.bat`
- Usa `chcp 65001` para os acentos saírem certos no console e `cd /d "%~dp0"` para funcionar de qualquer lugar.
- Aceita a porta como argumento: `iniciar.bat 3000` (o padrão é 8080).
- Procura o Node com `where node`. **Sem Node**, abre `index.html` no modo offline e mostra o link de instalação.
- Abre o navegador 2 s depois, num `cmd` minimizado separado, enquanto o servidor roda na janela principal. Fechar a janela encerra o servidor.
- `NO_BROWSER=1` impede a abertura do navegador (útil em testes automatizados).
- Se o servidor parar (porta ocupada, `EADDRINUSE`), mostra a dica e espera com `pause`.
- O arquivo precisa ter **quebras de linha CRLF** e UTF-8 sem BOM. Rótulos e `goto` falham com LF puro.

## PWA
- **Manifesto:** nome, `display: standalone`, cores do tema, ícones PNG 192 e 512 (`any maskable`) e SVG.
- **Service worker** (`sw.js`, cache atual `galpao-v4`):
  - Na instalação, pré-carrega todos os arquivos do jogo.
  - Estratégia **rede primeiro, cache como reserva**: atualizações aparecem logo, e sem rede o jogo abre do cache. O `fetch` usa `{cache: 'no-cache'}` para não pegar uma cópia velha do cache HTTP.
  - Ignora `/api/` e tudo o que não é GET. O WebSocket não passa pelo service worker.
  - O registro só acontece em `http(s)`, porque o service worker não existe em `file://`.
- **Versão nos endereços:** o `index.html` carrega `css/app.css?v=N` e `js/...?v=N`. Como o `index.html` sempre foi buscado de novo a cada abertura, trocar o `N` obriga o navegador a baixar JS e CSS novos, mesmo que esteja com cópias antigas guardadas (aconteceu: o usuário viu uma versão de horas antes). No modo offline, o service worker procura no cache ignorando o `?v` (`ignoreSearch`). **A cada mudança em JS ou CSS, suba o `?v=` no `index.html` e a versão do cache no `sw.js`.**
- **Ao adicionar arquivos novos ao jogo**, inclua-os em `FILES` no `sw.js` e troque a versão do cache (`galpao-v5`…).

## Rede local (Wi-Fi)
O servidor escuta em `0.0.0.0` e lista os IPv4 de todas as interfaces. Em casa, normalmente vale o `192.168.x.x`. Endereços de VPN (por exemplo `26.x` do Radmin ou `10.x`) também aparecem e servem para jogar por VPN. Na primeira execução, o Firewall do Windows pode pedir permissão para o Node aceitar conexões. Sem essa permissão, os celulares não conectam.

## Observação sobre HTTPS
Em HTTP numa rede local tudo funciona, mas o Chrome só oferece a instalação completa do PWA e algumas APIs (como `clipboard`) em contexto seguro (`https` ou `localhost`). O botão Convidar tem alternativa: usa `navigator.share` e, sem ele, um `prompt` com o link.
