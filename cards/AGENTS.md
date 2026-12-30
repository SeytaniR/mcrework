# Magic Etheria — AGENTS.md

Regras obrigatórias e mapa de trabalho para qualquer desenvolvedor ou IA que atuar em `web/cards/`.

## Regras Inegociáveis
1. **Zero Emojis Unicode:** proibido usar emojis em HTML, CSS, JS, JSON, Markdown ou Canvas PixiJS. Use sempre ícones pintados em `assets/icons/` e `assets/ui/`.
2. **60 FPS GPU-Only:** todo `@keyframes` em `styles.css` só pode animar `transform` e `opacity` (nunca `box-shadow` ou `filter`). Partículas de Canvas/WebGL devem usar Object Pooling.
3. **Cache-busting consistente (`?v=X.Y.Z`):** todos os imports ESM internos (`./*.js`, `./core/*.js`, `./net/*.js`, `./services/*.js`, `../src/*.js`), CSS e referências versionadas nos HTMLs devem usar exatamente a mesma versão para preservar singletons (`cardState`, `sound`, `db`, `i18n`).
4. **Offline-first:** PixiJS é servido localmente de `vendor/pixi.min.js`. Não reintroduza dependência de CDN externo para libs críticas.
5. **Segurança:** nunca grave chaves de API, tokens ou credenciais dentro do repositório.
6. **Fronteira de escopo:** não altere arquivos do repositório raiz `mcrework` fora de `web/cards/`.
7. **Verificação obrigatória antes de commit:** sempre execute `node web/cards/tests/run.js` (ou `npm test` dentro de `web/cards/`) e garanta saída `0`.

## Mapa do Projeto (`web/cards/`)
- `index.html` — Rota do Jogador (`/cards/`)
- `gm/index.html` — Rota GM Sandbox (`/cards/gm/`) com spawner e cheats em tempo real
- `admin/index.html`, `admin/admin.js`, `admin/admin.css` — Rota Admin Studio (`/cards/admin/`)
- `vendor/pixi.min.js` — PixiJS v7.3.2 embutido offline
- `manifest.json` — Manifesto PWA standalone portrait
- `capacitor.config.json` — Configuração base para empacotamento Android / Google Play (`.aab`)
- `data/cards_db.json` — Banco de dados dirigido por dados (343 cartas, 3 arenas, sinergias, vínculos)
- `data/locales/pt-BR.json`, `data/locales/en-US.json` — Dicionários de tradução (i18n)
- `assets/audio/bgm_menu.mp3`, `assets/audio/bgm_battle.mp3` — Trilhas orquestrais
- `assets/audio/voices/` — 42 clipes de voz (`14 perfis x 3 eventos`) + base `en-US/`
- `src/core/SeededRng.js` — RNG determinístico (Mulberry32) sem DOM/PixiJS
- `src/core/BattleRules.js` — Motor puro e headless de regras do duelo (multiplayer-ready)
- `src/net/MatchTransport.js` — Interface de rede (`LocalMatchTransport` / `WebSocketMatchTransport`)
- `src/services/StorageAdapter.js` — Abstração de persistência (`LocalStorageAdapter` / `RemoteApiStorageAdapter`)
- `src/i18n.js` — Sistema multi-idioma com fallback e aplicação automática em `data-i18n`
- `src/db.js` — Loader unificado do banco + resolução de paths entre rotas
- `src/state.js` — Estado persistente do jogador/GM usando `storageAdapter`
- `src/audio.js` — Áudio híbrido (SFX procedural multicamadas + BGM streaming crossfade + vozes single-channel anti-corte + suporte a locales)
- `src/vfx.js` — Efeitos 60 FPS do lobby e cometa orbital do logo
- `src/assets.js` — Pré-carregamento seguro por rota e loader dinâmico GM
- `src/duelEngine.js` — Renderizador 2.5D PixiJS + orquestração visual do duelo
- `src/ui.js` — Controlador de interface portrait, modais, boosters, filtros e i18n
- `src/main.js` — Ponto de entrada unificado (Jogador e GM)
- `docs/` — Documentação viva (`ARCHITECTURE.md`, `GAME_DESIGN.md`, `DATA_SCHEMA.md`, `CHANGELOG.md`)
- `tests/run.js` — Auditoria estática + testes unitários do motor headless e i18n

## Fluxo de Deploy
1. Executar `node web/cards/tests/run.js` (0 falhas).
2. Commit e push em `main` (`git add web/cards/`).
3. Publicar `HEAD:web/cards/` na branch `gh-pages` sob `cards/`.
4. Verificar `HTTP 200` e versão no ar em `https://seytanir.github.io/mcrework/cards/`.
