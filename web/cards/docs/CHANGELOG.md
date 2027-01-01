# Changelog — Magic Etheria

## v5.2.1 — Hotfix do Construtor de DuelEngine & Validação E2E
- Corrigido crash fatal no boot da `v5.2.0` (`TypeError: Cannot read properties of undefined (reading 'splice')` em `new DuelEngine()`), causado por bloco `pendingTweens` inserido acidentalmente no construtor antes de inicializar `this.tweens`.
- Adicionada guarda defensiva `Array.isArray(this.tweens)` em `clearLayers()`.
- Adicionado teste de smoke do construtor de `DuelEngine` em `tests/run.js`.
- Validado fluxo completo ponta a ponta em Chrome Headless (lobby, Passe, Baralho, Inspetor, abertura de pacote com **Revelar Todas**, duelo, invocação, turno da `EnemyAI` e 2º duelo).

## v5.2.0 — Correção Profunda de Bugs, IA Tática & Molduras Perfeitas
- **Molduras e Placas de Nome (`frame_r.png`, `frame_sr.png`, `frame_spell.png`):** placas hexagonais metálicas esculpidas largas para alinhamento exato de nomes e palavras-chave, mantendo `frame_ssr.png` fiel ao estandarte dourado/carmesim.
- **CSS Responsivo por Raridade (`styles.css`):** `container-type: inline-size` em `.tcg-card`, coordenadas por raridade para `.tcg-art-clip`, `.tcg-foil`, `.tcg-name-bar` e `.tcg-kw-box`, escala fluida `cqw` em orbes/ícones/badges e `.hand-card-slot` ampliado (`clamp(72px, 19.5vw, 84px)`). Cache-busting automático de `assets/frames/` em `src/db.js`.
- **IA Tática Headless (`src/core/EnemyAI.js`):** escalonada por Ato (`0.55`–`1.0`), detecção exata de letal, obediência estrita a Provocar, quebra de Escudo Divino com unidade de menor ataque, combinação de Veneno contra tanques de HP alto, vantagem de Longo Alcance, conclusão de Vínculos/Sinergias e sequências inteligentes (invocar antes de buffar e ativar Combo).
- **Correções Profundas de Bugs (`duelEngine.js`, `ui.js`, `locales/*.json`):**
  - Adicionado `case "heal":` ausente em `executeSpell()` para **Cura Celestial** e suporte a `combo_buff` sem unidade em feitiços.
  - Cancelamento seguro por geração (`duelGen`) e resolução de `tweens` pendentes em `clearLayers()`.
  - Blindagem de `this.busy` com `try/finally` em `runAttackSequence()` e passagem direta em `triggerAttackAllOrEndTurn()`.
  - `drawCard()` não descarta mais carta com mão cheia e reembaralha o baralho quando esgota (`deck_reshuffled`).
  - Bloqueio de feitiços de buff no vazio pelo jogador (`hint_need_ally`).
  - Guardas contra sprites destruídos (incluindo timeout de tint em `applyUnitDamage()`).
  - `openPackFlow()`: trava contra duplo clique e botão **Revelar Todas** funcional.
  - `openCardInspector()`: eliminado conflito entre `btn.onclick` e `addEventListener`.
  - `startDuel()`: trava `duelLoading` contra duplo clique e aborta se a tela fechar durante o preload.
  - Seleção automática do Ato atual do jogador em `init()`, limpeza de bursts ao fechar modais e localização completa das dicas/banners de duelo.
- **Testes (`tests/run.js`):** novos testes unitários de `EnemyAI` e guarda de regressão garantindo cobertura de 100% dos `spellType`s de `cards_db.json`.

## v5.1.1 — Artes AAA Completas (25/25 Arenas)
- Substituídas as 8 prévias estilizadas restantes (`pantanal_proibido`, `montanhas_yunlu`, `meilin_nevada`, `vale_demonio`, `terra_guardiao`, `terra_ilusoes`, `abismo_polar`, `antigas_ruinas`) pelas artes AAA oficiais enviadas em `1125x2000` (`9:16`).
- Cada imagem foi reenquadrada individualmente para a proporção exata `7:9` do `DuelEngine` (`420x540`) e salva em `630x810` (`1.5x` retina), alinhando as fileiras `ENEMY_Y` e `PLAYER_Y` sobre a área plana de duelo de cada arena.
- `resolveAsset()` em `src/db.js` agora aplica cache-busting `?v=5.1.1` também em `assets/arenas/`.

## v5.1.0 — Campanha 4 Atos (25 Arenas) & Passe de Etheria (30 Níveis)
- Campanha canônica de Magic Campus organizada em 4 Atos (`Nv 1–10`, `15–40`, `41–70`, `71–140`) com 25 arenas em ordem oficial, lore completa, falas de entrada/derrota dos chefes (`bossIntro`/`bossDefeat`), desbloqueio progressivo e mapa-múndi clássico (`assets/ui/world_map_mc.jpg`).
- 22 novas artes de arena em `assets/arenas/` (14 novas arenas AAA geradas por IA + 8 prévias estilizadas dos mapas originais de Magic Campus aguardando upgrade externo, totalizando 25 arenas jogáveis).
- Passe de Etheria 100% gratuito estilo Marvel Snap com 30 níveis (`xpPerLevel: 200`, 6 pacotes grátis, cartas SR/SSR e grande prêmio Nv 30: `500 Cristais + Dragão Divino`) e 6 missões de campanha com resgate individual ou em lote.
- Nova aba **Passe** (`#view-pass`), modal de **Lore** (`#modal-lore`), modal de **Mapa-Múndi** (`#modal-world-map`), abas de Ato (`#act-tabs-row`) e indicador de recompensas pendentes (`#nav-pass-dot`) nas rotas Jogador e GM.
- Compatibilidade retroativa de saves (`freePacksCount`, `pass`), novos hooks de métricas de duelo em `src/duelEngine.js` e chaves `i18n` completas em `pt-BR.json` e `en-US.json`.
- Testes automatizados em `tests/run.js` expandidos para auditar os 4 Atos, 25 arenas, decks de 12 cartas, 30 níveis do Passe, 6 missões e o mapa-múndi.

## v5.0.0 — Fundação de Produção AAA
- Documentação viva no repositório (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/GAME_DESIGN.md`, `docs/DATA_SCHEMA.md`, `docs/CHANGELOG.md`).
- Suíte de auditoria e testes unitários headless no repositório (`tests/run.js`, `package.json`).
- Sistema multi-idioma (`src/i18n.js`, `data/locales/pt-BR.json`, `data/locales/en-US.json`) com seletor em Configurações.
- Base multi-idioma para vozes (`voiceLocale`, `voiceInstalledLocales`, `voiceNeutralProfiles`, `getVoiceUrl`, pasta `assets/audio/voices/en-US/`).
- Camadas multiplayer-ready: `src/core/SeededRng.js`, `src/core/BattleRules.js`, `src/net/MatchTransport.js`, `src/services/StorageAdapter.js`.
- PixiJS 7.3.2 embutido offline em `vendor/pixi.min.js`, `manifest.json` PWA, `capacitor.config.json` Android/Google Play e handler de botão Voltar (`backbutton`/`Escape`).

## v4.6.2 — Prioridade Anti-Corte e Ritmo de Vozes
- Sistema de prioridade em `src/audio.js` (`SSR summon: 4 > summon: 3 > attack: 2 > death: 1`), fade-out suave de `45ms`, respiro entre falas de combate, velocidade ajustada e `sleep(180)` entre ataques no "ATAQUE TOTAL".

## v4.6.1 — Dublagem Teatral Gemini TTS Studio
- 42 clipes `.mp3` (`14 perfis x 3 eventos`, `0.93 MB`) gerados via Gemini TTS com pós-processamento leve e vocalizações puras para monstros.

## v4.6.0 — Infraestrutura de Vozes & Controle Independente
- Canal único de voz em `src/audio.js`, cache de `AudioBuffer`, pré-carregamento por baralho e botão **Vozes dos Heróis** nas Configurações.

## v4.5.0 — Trilhas Sonoras Orquestrais
- Adicionadas `bgm_menu.mp3` e `bgm_battle.mp3` com streaming `HTMLAudioElement`, crossfade, ducking automático e botão **Música de Fundo**.

## v4.4.1 — Correção de Tela Preta e Áudio Mobile
- Corrigida falha na 2ª partida (limpeza de `godRays`, `mistClouds` e `scorchMarks` em `clearLayers()` + guardas em `tick()`).
- Destravamento persistente de `AudioContext`, barramento seco isolado e calibração de volume para celular.

## v4.4.0 — Pedestal Híbrido Sempre Vivo & Áudio Procedural AAA
- Modelos 2.5D ampliados (`+22%` a `+32%`), carta-pedestal em perspectiva, sprite sempre visível em *idle*, cúpula de escudo e camada `unitHudLayer`.
- Motor procedural Web Audio multicamadas com ruído branco/rosa, FM metálico, reverb `ConvolverNode`, compressor e suporte a samples.

## v4.3.1 — Cache-Busting Total & Logo Vivo
- `?v=` consistente em todos os ES modules, remoção do bloqueio `prefers-reduced-motion` no motor VFX, cometa duplo mais intenso e brilho metálico mascarado no logo.

## v4.3.0 — Logo HD + Cometa Orbital 60 FPS
- Substituído logo animado pesado por `logo_magic_etheria.webp` ultra-HD com cometa contínuo em Canvas 2D.

## v4.0.0 — Packs AAA Visuais
- Booster 3D com rasgo cinematográfico, 12/12 magias com pinturas próprias, peças de HUD esculpidas, textura pedra/bronze e 4 sprites VFX aditivos.

## v3.2.0 — Sinergias, Vínculos e Combos
- Implementados 6 Facções, 6 Sinergias de Função, 60 Combos de Turno e 10 Vínculos (`bonds`).

## v3.0.0 — Rebrand Magic Etheria
- Identidade visual Hearthstone AAA, zero emojis Unicode, fontes `Cinzel` + `Plus Jakarta Sans` e rotas Jogador / GM / Admin.
