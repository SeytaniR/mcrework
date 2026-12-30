# Arquitetura — Magic Etheria (`v5.0.0`)

A base de `web/cards/` segue uma separação clara em camadas para permitir evolução segura para **Multiplayer PvP Autoritativo** e **Google Play (Capacitor Android)** sem reescrever a interface nem o renderizador PixiJS.

## Camadas
1. **Core Puro (`src/core/`)** — Zero DOM, zero PixiJS. Roda em navegador e Node.js.
   - `SeededRng.js`: gerador pseudo-aleatório determinístico (Mulberry32) para embaralhamento e replays.
   - `BattleRules.js`: criação de estado da partida, validação de jogadas/ataques (mana, slot, `taunt`), cálculo de dano (`divine_shield`, `venom`), cálculo de sinergias (`factions`, `roles`, `bonds`) e pipeline `applyCommand(state, cmd, cardLookup) -> { ok, events }`.
2. **Transporte de Partida (`src/net/MatchTransport.js`)**
   - `LocalMatchTransport`: executa `BattleRules` localmente (PvE offline e testes).
   - `WebSocketMatchTransport`: cliente WebSocket pronto para servidor autoritativo (`{ type: "CMD", matchId, seq, payload }`), com fila de reconexão.
3. **Persistência (`src/services/StorageAdapter.js`)**
   - `LocalStorageAdapter`: camada sobre `localStorage` com fallback em memória.
   - `RemoteApiStorageAdapter`: esqueleto offline-first pronto para sincronização em nuvem (Supabase / API REST / Play Games).
4. **Internacionalização (`src/i18n.js` + `data/locales/*.json`)**
   - `t(key, params)` com interpolação, fallback para `pt-BR`, helpers de entidades (`tRole`, `tKeyword`, `tFaction`, `tCardName`, `tCardDesc`, `tArenaName`) e `applyDomI18n()`.
5. **Áudio Híbrido (`src/audio.js`)**
   - SFX procedural multicamadas (ruído branco/rosa, FM metálico, compressor, reverb sintético isolado) com override opcional por `.mp3`/`.ogg`.
   - BGM em streaming (`HTMLAudioElement`) com crossfade suave, pause ao minimizar e ducking.
   - Vozes em canal único com prioridade anti-corte (`SSR summon: 4`, `summon: 3`, `attack: 2`, `death: 1`), preload por baralho e suporte a pastas por idioma (`assets/audio/voices/<locale>/`).
6. **Renderização 2.5D e UI (`src/duelEngine.js`, `src/vfx.js`, `src/ui.js`)**
   - PixiJS v7.3.2 servido localmente de `vendor/pixi.min.js`.
   - Arquitetura híbrida: carta-pedestal em perspectiva no chão (`boardLayer`), sprite 2.5D sempre vivo (`unitLayer`) e HUD frontal nítido (`unitHudLayer`).
   - Empilhamento de camadas do duelo: `bgLayer -> atmosphereLayer -> scorchLayer -> ambientLayer -> pedestalLayer -> aimLayer -> boardLayer -> unitLayer -> unitHudLayer -> projLayer -> vfxLayer -> vfxAddLayer -> textLayer -> flashOverlay`.

## Fluxo Alvo para Multiplayer Autoritativo
```mermaid
flowchart LR
  UI["UI / Toque do Jogador"] --> T["MatchTransport"]
  T -->|"Offline (PvE)"| L["LocalMatchTransport"]
  T -->|"Online (PvP)"| WS["WebSocketMatchTransport"]
  L --> BR["BattleRules + SeededRng"]
  WS --> SRV["Servidor Node/Go (BattleRules)"]
  BR --> EV["Eventos (UNIT_SUMMONED, DAMAGE_DEALT, ...)"]
  SRV --> EV
  EV --> R["DuelEngine / PixiJS 2.5D + Audio"]
```
