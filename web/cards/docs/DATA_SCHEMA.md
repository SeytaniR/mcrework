# Data Schema — Magic Etheria (`v5.0.0`)

## `data/cards_db.json`
```json
{
  "config": {
    "starterGold": 350,
    "starterCrystals": 500,
    "playerHp": 24,
    "startMana": 2,
    "maxMana": 8,
    "minDeck": 8,
    "maxDeck": 12,
    "maxHand": 5,
    "packCost": 200,
    "packCards": 3,
    "dropRates": { "R": 50, "SR": 32, "SSR": 12, "SPELL": 6 }
  },
  "skills": { "keywords": [], "battlecries": [], "deathrattles": [], "spells": [] },
  "synergies": { "factions": [], "roles": [], "combos": [], "bonds": [] },
  "arenas": [],
  "cards": []
}
```

### Contrato de Carta (`cards[]`)
- `id` (string, único)
- `name` (string)
- `kind`: `"unit"` | `"spell"`
- `rarity`: `"R"` | `"SR"` | `"SSR"` | `"SPELL"`
- `role`: `"tank"` | `"bruiser"` | `"assassin"` | `"marksman"` | `"mage"` | `"support"`
- `faction`: `"celestial"` | `"draconic"` | `"shadow"` | `"feral"` | `"arcane"` | `"mecha"`
- `cost`, `atk`, `hp` (number)
- `keywords` (array de IDs de keyword)
- `art` (path relativo a `web/cards/`)
- `spriteId`, `spriteType` (`"char"` | `"monster"`), `targetH`, `anchor`
- `voiceProfile` (string opcional para sobrescrever o mapeamento automático em `src/audio.js`)
- `combo` (string opcional)
- `enabled` (boolean, default `true`)

## `data/locales/<lang>.json`
Arquivos suportados atualmente: `pt-BR.json` e `en-US.json`.
Cada arquivo contém as mesmas seções:
- `nav`, `top`, `lobby`, `deck`, `packs`, `duel`, `settings`, `roles`, `keywords`, `factions`, `arenas`
- `cards` (opcional por idioma): `{ "<cardId>": { "name": "...", "desc": "..." } }`, com fallback automático para `cards_db.json`.

## Convenção de Vozes Localizadas
- Padrão (`pt-BR`): `assets/audio/voices/<profile>_<event>.mp3`
- Idiomas adicionais (ex.: `en-US`): `assets/audio/voices/en-US/<profile>_<event>.mp3`
- Perfis neutros (`mon_draconic`, `mon_feral`) são compartilhados entre idiomas.
- Enquanto um idioma não estiver em `voiceInstalledLocales` (`src/audio.js`), o jogo usa `pt-BR` sem disparar requisições 404.
