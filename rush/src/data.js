// Etheria Rush — Curated Etheria Campus Data
// STRICT FILTER: 100% of heroes (12/12) and monsters/bosses (31/31) have verified
// 4-frame distinct walk/run spritesheets in BOTH dir 0 (South) and dir 4 (North).
// Zero sliding/hopping models.

export const ROLE_LABELS = {
  tank: "Tanque",
  bruiser: "Lutador",
  assassin: "Assassino",
  mage: "Mago",
  marksman: "Atirador",
  healer: "Curandeiro",
  control: "Controle"
};

export const HEROES_DB = [
  {
    id: "paladino",
    name: "Paladino",
    title: "Guardião Solar",
    charId: "PC_MALE_000011",
    portrait: "assets/avatars/paladino.png",
    anchor: [0.5, 0.91],
    role: "tank",
    line: "front",
    rarity: "SR",
    starter: true,
    attackRange: 58,
    moveSpeed: 98,
    attackInterval: 1.15,
    projColor: null,
    baseStats: { hp: 1140, atk: 70, def: 48 },
    ult: {
      name: "Égide Solar",
      desc: "Concede escudo (34% HP) a todos os aliados e atordoa inimigos próximos por 2s.",
      icon: "../assets/skills/icons/100150.png",
      effectId: 301,
      type: "shield_stun",
      power: 1.6
    }
  },
  {
    id: "mago",
    name: "Mago",
    title: "Arquimago Arcano",
    charId: "PC_MALE_000012",
    portrait: "assets/avatars/mago.png",
    anchor: [0.5, 0.88],
    role: "mage",
    line: "back",
    rarity: "SR",
    starter: true,
    attackRange: 235,
    moveSpeed: 94,
    attackInterval: 1.32,
    projColor: 0xf97316,
    baseStats: { hp: 640, atk: 118, def: 20 },
    ult: {
      name: "Chuva de Meteoros",
      desc: "Explode todos os inimigos na arena com fogo arcano massivo (300% ATK).",
      icon: "../assets/skills/icons/100165.png",
      effectId: 410,
      type: "aoe_nuke",
      power: 3.0
    }
  },
  {
    id: "cacadora",
    name: "Caçadora",
    title: "Arqueira do Vento",
    charId: "PC_FEMALE_000013",
    portrait: "assets/avatars/cacadora.png",
    anchor: [0.5, 0.85],
    role: "marksman",
    line: "back",
    rarity: "R",
    starter: true,
    attackRange: 245,
    moveSpeed: 104,
    attackInterval: 0.92,
    projColor: 0x38bdf8,
    baseStats: { hp: 610, atk: 100, def: 19 },
    ult: {
      name: "Rajada Fantasma",
      desc: "Dispara 5 flechas perfurantes de crítico garantido no inimigo mais forte.",
      icon: "../assets/skills/icons/100156.png",
      effectId: 302,
      type: "multi_shot",
      power: 1.15
    }
  },
  {
    id: "curandeira",
    name: "Curandeira",
    title: "Clériga Celestial",
    charId: "PC_FEMALE_000012",
    portrait: "assets/avatars/curandeira.png",
    anchor: [0.5, 0.85],
    role: "healer",
    line: "back",
    rarity: "SR",
    starter: true,
    attackRange: 215,
    moveSpeed: 94,
    attackInterval: 1.4,
    projColor: 0x34d399,
    baseStats: { hp: 695, atk: 82, def: 24 },
    ult: {
      name: "Bênção Celestial",
      desc: "Cura fortemente todos os aliados e aumenta a velocidade de ataque por 6s.",
      icon: "../assets/skills/icons/100151.png",
      effectId: 10,
      type: "team_heal_haste",
      power: 3.1
    }
  },
  {
    id: "guerreira",
    name: "Guerreira",
    title: "Valquíria Sagrada",
    charId: "PC_FEMALE_000011",
    portrait: "assets/avatars/guerreira.png",
    anchor: [0.5, 0.91],
    role: "bruiser",
    line: "front",
    rarity: "SSR",
    starter: false,
    attackRange: 60,
    moveSpeed: 108,
    attackInterval: 0.96,
    projColor: null,
    baseStats: { hp: 1040, atk: 122, def: 38 },
    ult: {
      name: "Fúria Valquíria",
      desc: "Golpe circular em todos ao redor (290% ATK) recuperando 45% do dano como vida.",
      icon: "../assets/skills/icons/100152.png",
      effectId: 427,
      type: "cleave_lifesteal",
      power: 2.9
    }
  },
  {
    id: "espadachim",
    name: "Espadachim",
    title: "Lâmina Veloz",
    charId: "PC_MALE_000014",
    portrait: "assets/avatars/espadachim.png",
    anchor: [0.5, 0.88],
    role: "bruiser",
    line: "front",
    rarity: "SR",
    starter: false,
    attackRange: 60,
    moveSpeed: 112,
    attackInterval: 0.92,
    projColor: null,
    baseStats: { hp: 920, atk: 112, def: 30 },
    ult: {
      name: "Corte Relâmpago",
      desc: "Desfere uma onda de cortes em todos os inimigos recuperando 45% do dano em vida.",
      icon: "../assets/skills/icons/100157.png",
      effectId: 10008,
      type: "cleave_lifesteal",
      power: 2.55
    }
  },
  {
    id: "lanceiro",
    name: "Lanceiro",
    title: "Sentinela de Aço",
    charId: "PC_MALE_000013",
    portrait: "assets/avatars/lanceiro.png",
    anchor: [0.5, 0.88],
    role: "tank",
    line: "front",
    rarity: "R",
    starter: false,
    attackRange: 68,
    moveSpeed: 100,
    attackInterval: 1.08,
    projColor: null,
    baseStats: { hp: 1060, atk: 78, def: 40 },
    ult: {
      name: "Investida de Lança",
      desc: "Varre a arena causando dano em área e atordoando todos os inimigos por 2.5s.",
      icon: "../assets/skills/icons/100154.png",
      effectId: 301,
      type: "aoe_stun",
      power: 2.1
    }
  },
  {
    id: "ladina",
    name: "Ladina",
    title: "Sombra Ágil",
    charId: "PC_FEMALE_000014",
    portrait: "assets/avatars/ladina.png",
    anchor: [0.5, 0.85],
    role: "assassin",
    line: "front",
    rarity: "SR",
    starter: false,
    attackRange: 54,
    moveSpeed: 128,
    attackInterval: 0.82,
    projColor: null,
    baseStats: { hp: 760, atk: 122, def: 24 },
    ult: {
      name: "Golpe Furtivo",
      desc: "Teleporta até o inimigo de maior ATK e desfere 3 ataques críticos seguidos.",
      icon: "../assets/skills/icons/100159.png",
      effectId: 10008,
      type: "assassin_blink",
      power: 1.48
    }
  },
  {
    id: "assassina",
    name: "Assassina",
    title: "Lorde das Sombras",
    charId: "PC_FEMALE_000015",
    portrait: "assets/avatars/assassina.png",
    anchor: [0.5, 0.85],
    role: "assassin",
    line: "front",
    rarity: "SSR",
    starter: false,
    attackRange: 54,
    moveSpeed: 134,
    attackInterval: 0.78,
    projColor: null,
    baseStats: { hp: 820, atk: 140, def: 26 },
    ult: {
      name: "Dança das Sombras",
      desc: "Teleporta até o inimigo de maior ATK e desfere 3 golpes críticos devastadores.",
      icon: "../assets/skills/icons/100160.png",
      effectId: 427,
      type: "assassin_blink",
      power: 1.68
    }
  },
  {
    id: "atirador",
    name: "Atirador",
    title: "Mestre Mecatrônico",
    charId: "PC_MALE_000015",
    portrait: "assets/avatars/atirador.png",
    anchor: [0.5, 0.88],
    role: "control",
    line: "back",
    rarity: "SSR",
    starter: false,
    attackRange: 245,
    moveSpeed: 96,
    attackInterval: 1.1,
    projColor: 0xfacc15,
    baseStats: { hp: 740, atk: 124, def: 28 },
    ult: {
      name: "Bombardeio Orbital",
      desc: "Atinge todos os inimigos com explosão orbital (260% ATK) e atordoa por 2.5s.",
      icon: "../assets/skills/icons/100158.png",
      effectId: 425,
      type: "aoe_stun",
      power: 2.6
    }
  },
  {
    id: "barda",
    name: "Barda",
    title: "Voz do Crepúsculo",
    charId: "PC_FEMALE_000016",
    portrait: "assets/avatars/barda.png",
    anchor: [0.5, 0.85],
    role: "healer",
    line: "back",
    rarity: "SR",
    starter: false,
    attackRange: 215,
    moveSpeed: 96,
    attackInterval: 1.36,
    projColor: 0xfde047,
    baseStats: { hp: 720, atk: 88, def: 26 },
    ult: {
      name: "Sinfonia de Luz",
      desc: "Cura todos os aliados e castiga todos os inimigos com luz sagrada (190% ATK).",
      icon: "../assets/skills/icons/100155.png",
      effectId: 303,
      type: "heal_and_smite",
      power: 2.0
    }
  },
  {
    id: "necromante",
    name: "Necromante",
    title: "Soberano do Véu",
    charId: "PC_MALE_000016",
    portrait: "assets/avatars/necromante.png",
    anchor: [0.5, 0.88],
    role: "mage",
    line: "back",
    rarity: "SSR",
    starter: false,
    attackRange: 230,
    moveSpeed: 94,
    attackInterval: 1.24,
    projColor: 0xa855f7,
    baseStats: { hp: 690, atk: 130, def: 24 },
    ult: {
      name: "Tempestade do Véu",
      desc: "Causa dano glacial/astral em área (265% ATK) e congela inimigos por 3.2s.",
      icon: "../assets/skills/icons/100153.png",
      effectId: 14,
      type: "aoe_freeze",
      power: 2.65
    }
  }
];

export const HERO_MAP = Object.fromEntries(HEROES_DB.map(h => [h.id, h]));

// 31 STRICTLY VERIFIED REAL-WALK ETHERIA CAMPUS MONSTERS & BOSSES
export const ENEMIES_DB = {
  // Normal / Elite (22)
  creature_000020: {
    id: "creature_000020",
    name: "Civeta da Neve",
    thumb: "../assets/monsters/creature_000020/thumb.webp",
    atlas: "../assets/monsters/creature_000020/atlas.json",
    anchor: [0.5, 0.76],
    targetH: 68,
    ranged: false,
    projColor: null,
    hp: 310,
    atk: 34,
    def: 10,
    range: 48,
    speed: 86,
    attackInterval: 1.4
  },
  creature_001069: {
    id: "creature_001069",
    name: "Gato Feérico Ilusório",
    thumb: "../assets/monsters/creature_001069/thumb.webp",
    atlas: "../assets/monsters/creature_001069/atlas.json",
    anchor: [0.5, 0.70],
    targetH: 72,
    ranged: false,
    projColor: null,
    hp: 340,
    atk: 38,
    def: 11,
    range: 50,
    speed: 92,
    attackInterval: 1.32
  },
  creature_200127: {
    id: "creature_200127",
    name: "Noviço Celestial",
    thumb: "../assets/monsters/creature_200127/thumb.webp",
    atlas: "../assets/monsters/creature_200127/atlas.json",
    anchor: [0.5, 0.92],
    targetH: 76,
    ranged: true,
    projColor: 0xfde047,
    hp: 270,
    atk: 44,
    def: 9,
    range: 205,
    speed: 78,
    attackInterval: 1.46
  },
  creature_100006: {
    id: "creature_100006",
    name: "Espírito Silvestre",
    thumb: "../assets/monsters/creature_100006/thumb.webp",
    atlas: "../assets/monsters/creature_100006/atlas.json",
    anchor: [0.5, 0.85],
    targetH: 74,
    ranged: false,
    projColor: null,
    hp: 390,
    atk: 42,
    def: 13,
    range: 52,
    speed: 86,
    attackInterval: 1.35
  },
  creature_001105: {
    id: "creature_001105",
    name: "Caranguejo Blindado",
    thumb: "../assets/monsters/creature_001105/thumb.webp",
    atlas: "../assets/monsters/creature_001105/atlas.json",
    anchor: [0.5, 0.76],
    targetH: 78,
    ranged: false,
    projColor: null,
    hp: 540,
    atk: 40,
    def: 24,
    range: 52,
    speed: 68,
    attackInterval: 1.55
  },
  creature_001207: {
    id: "creature_001207",
    name: "Minion da Horda",
    thumb: "../assets/monsters/creature_001207/thumb.webp",
    atlas: "../assets/monsters/creature_001207/atlas.json",
    anchor: [0.5, 0.86],
    targetH: 80,
    ranged: false,
    projColor: null,
    hp: 460,
    atk: 48,
    def: 16,
    range: 54,
    speed: 88,
    attackInterval: 1.3
  },
  creature_200169: {
    id: "creature_200169",
    name: "Golem de Argila",
    thumb: "../assets/monsters/creature_200169/thumb.webp",
    atlas: "../assets/monsters/creature_200169/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 86,
    ranged: false,
    projColor: null,
    hp: 660,
    atk: 48,
    def: 28,
    range: 56,
    speed: 64,
    attackInterval: 1.58
  },
  creature_000021: {
    id: "creature_000021",
    name: "Ovelha-Tigre",
    thumb: "../assets/monsters/creature_000021/thumb.webp",
    atlas: "../assets/monsters/creature_000021/atlas.json",
    anchor: [0.5, 0.75],
    targetH: 78,
    ranged: false,
    projColor: null,
    hp: 440,
    atk: 54,
    def: 15,
    range: 52,
    speed: 96,
    attackInterval: 1.24
  },
  creature_100007: {
    id: "creature_100007",
    name: "Enfermeira Trix",
    thumb: "../assets/monsters/creature_100007/thumb.webp",
    atlas: "../assets/monsters/creature_100007/atlas.json",
    anchor: [0.5, 0.90],
    targetH: 78,
    ranged: true,
    projColor: 0xf472b6,
    hp: 310,
    atk: 52,
    def: 11,
    range: 210,
    speed: 82,
    attackInterval: 1.38
  },
  creature_100009: {
    id: "creature_100009",
    name: "Demônio Abacaxi",
    thumb: "../assets/monsters/creature_100009/thumb.webp",
    atlas: "../assets/monsters/creature_100009/atlas.json",
    anchor: [0.5, 0.90],
    targetH: 70,
    ranged: true,
    projColor: 0xfb923c,
    hp: 330,
    atk: 56,
    def: 12,
    range: 205,
    speed: 84,
    attackInterval: 1.36
  },
  creature_100017: {
    id: "creature_100017",
    name: "Momo",
    thumb: "../assets/monsters/creature_100017/thumb.webp",
    atlas: "../assets/monsters/creature_100017/atlas.json",
    anchor: [0.5, 0.83],
    targetH: 78,
    ranged: false,
    projColor: null,
    hp: 490,
    atk: 52,
    def: 18,
    range: 52,
    speed: 92,
    attackInterval: 1.28
  },
  creature_200263: {
    id: "creature_200263",
    name: "Viajante do Véu",
    thumb: "../assets/monsters/creature_200263/thumb.webp",
    atlas: "../assets/monsters/creature_200263/atlas.json",
    anchor: [0.5, 0.73],
    targetH: 84,
    ranged: false,
    projColor: null,
    hp: 480,
    atk: 58,
    def: 16,
    range: 54,
    speed: 94,
    attackInterval: 1.22
  },
  creature_001211: {
    id: "creature_001211",
    name: "Orc Vursak",
    thumb: "../assets/monsters/creature_001211/thumb.webp",
    atlas: "../assets/monsters/creature_001211/atlas.json",
    anchor: [0.5, 0.78],
    targetH: 86,
    ranged: false,
    projColor: null,
    hp: 610,
    atk: 62,
    def: 22,
    range: 56,
    speed: 82,
    attackInterval: 1.32
  },
  creature_200173: {
    id: "creature_200173",
    name: "Viper",
    thumb: "../assets/monsters/creature_200173/thumb.webp",
    atlas: "../assets/monsters/creature_200173/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 80,
    ranged: false,
    projColor: null,
    hp: 470,
    atk: 66,
    def: 15,
    range: 54,
    speed: 106,
    attackInterval: 1.12
  },
  creature_200181: {
    id: "creature_200181",
    name: "Azazel",
    thumb: "../assets/monsters/creature_200181/thumb.webp",
    atlas: "../assets/monsters/creature_200181/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 78,
    ranged: false,
    projColor: null,
    hp: 490,
    atk: 68,
    def: 16,
    range: 54,
    speed: 108,
    attackInterval: 1.12
  },
  creature_200187: {
    id: "creature_200187",
    name: "Fuxbal",
    thumb: "../assets/monsters/creature_200187/thumb.webp",
    atlas: "../assets/monsters/creature_200187/atlas.json",
    anchor: [0.5, 0.86],
    targetH: 78,
    ranged: false,
    projColor: null,
    hp: 530,
    atk: 60,
    def: 20,
    range: 52,
    speed: 90,
    attackInterval: 1.26
  },
  creature_200177: {
    id: "creature_200177",
    name: "Teddy",
    thumb: "../assets/monsters/creature_200177/thumb.webp",
    atlas: "../assets/monsters/creature_200177/atlas.json",
    anchor: [0.5, 0.96],
    targetH: 76,
    ranged: false,
    projColor: null,
    hp: 690,
    atk: 54,
    def: 28,
    range: 52,
    speed: 74,
    attackInterval: 1.42
  },
  creature_200220: {
    id: "creature_200220",
    name: "Bruxa Negra",
    thumb: "../assets/monsters/creature_200220/thumb.webp",
    atlas: "../assets/monsters/creature_200220/atlas.json",
    anchor: [0.5, 0.83],
    targetH: 80,
    ranged: true,
    projColor: 0xa855f7,
    hp: 360,
    atk: 68,
    def: 12,
    range: 220,
    speed: 82,
    attackInterval: 1.34
  },
  creature_200200: {
    id: "creature_200200",
    name: "Domadora Scarlett",
    thumb: "../assets/monsters/creature_200200/thumb.webp",
    atlas: "../assets/monsters/creature_200200/atlas.json",
    anchor: [0.5, 0.72],
    targetH: 86,
    ranged: true,
    projColor: 0xfb7185,
    hp: 390,
    atk: 72,
    def: 14,
    range: 215,
    speed: 84,
    attackInterval: 1.3
  },
  creature_200179: {
    id: "creature_200179",
    name: "Abbadon",
    thumb: "../assets/monsters/creature_200179/thumb.webp",
    atlas: "../assets/monsters/creature_200179/atlas.json",
    anchor: [0.5, 0.94],
    targetH: 86,
    ranged: false,
    projColor: null,
    hp: 680,
    atk: 72,
    def: 25,
    range: 56,
    speed: 84,
    attackInterval: 1.32
  },
  creature_001205: {
    id: "creature_001205",
    name: "Arcanjo Rafael",
    thumb: "../assets/monsters/creature_001205/thumb.webp",
    atlas: "../assets/monsters/creature_001205/atlas.json",
    anchor: [0.5, 0.78],
    targetH: 86,
    ranged: false,
    projColor: null,
    hp: 640,
    atk: 76,
    def: 24,
    range: 58,
    speed: 92,
    attackInterval: 1.24
  },
  creature_100041: {
    id: "creature_100041",
    name: "Mestre Wukong",
    thumb: "../assets/monsters/creature_100041/thumb.webp",
    atlas: "../assets/monsters/creature_100041/atlas.json",
    anchor: [0.5, 0.84],
    targetH: 90,
    ranged: false,
    projColor: null,
    hp: 700,
    atk: 80,
    def: 26,
    range: 60,
    speed: 102,
    attackInterval: 1.15
  },
  // BOSSES (9)
  creature_000005: {
    id: "creature_000005",
    name: "Ent Guardião",
    thumb: "../assets/monsters/creature_000005/thumb.webp",
    atlas: "../assets/monsters/creature_000005/atlas.json",
    anchor: [0.5, 0.93],
    targetH: 118,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 2150,
    atk: 78,
    def: 26,
    range: 70,
    speed: 62,
    attackInterval: 1.55,
    bossEffectId: 404
  },
  creature_001213: {
    id: "creature_001213",
    name: "Orc Maoak",
    thumb: "../assets/monsters/creature_001213/thumb.webp",
    atlas: "../assets/monsters/creature_001213/atlas.json",
    anchor: [0.5, 0.85],
    targetH: 120,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 2450,
    atk: 92,
    def: 28,
    range: 68,
    speed: 74,
    attackInterval: 1.38,
    bossEffectId: 301
  },
  creature_001094: {
    id: "creature_001094",
    name: "Dragão Divino",
    thumb: "../assets/monsters/creature_001094/thumb.webp",
    atlas: "../assets/monsters/creature_001094/atlas.json",
    anchor: [0.5, 0.92],
    targetH: 118,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 2900,
    atk: 106,
    def: 32,
    range: 72,
    speed: 80,
    attackInterval: 1.34,
    bossEffectId: 410
  },
  creature_100001: {
    id: "creature_100001",
    name: "Minotauro Dourado",
    thumb: "../assets/monsters/creature_100001/thumb.webp",
    atlas: "../assets/monsters/creature_100001/atlas.json",
    anchor: [0.5, 0.93],
    targetH: 122,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 3450,
    atk: 116,
    def: 36,
    range: 74,
    speed: 74,
    attackInterval: 1.4,
    bossEffectId: 425
  },
  creature_200185: {
    id: "creature_200185",
    name: "Valquíria do Norte",
    thumb: "../assets/monsters/creature_200185/thumb.webp",
    atlas: "../assets/monsters/creature_200185/atlas.json",
    anchor: [0.5, 0.84],
    targetH: 112,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 3200,
    atk: 114,
    def: 32,
    range: 66,
    speed: 88,
    attackInterval: 1.28,
    bossEffectId: 14
  },
  creature_200171: {
    id: "creature_200171",
    name: "General Rebelde",
    thumb: "../assets/monsters/creature_200171/thumb.webp",
    atlas: "../assets/monsters/creature_200171/atlas.json",
    anchor: [0.5, 0.90],
    targetH: 122,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 3900,
    atk: 124,
    def: 38,
    range: 72,
    speed: 78,
    attackInterval: 1.36,
    bossEffectId: 427
  },
  creature_100057: {
    id: "creature_100057",
    name: "Thor",
    thumb: "../assets/monsters/creature_100057/thumb.webp",
    atlas: "../assets/monsters/creature_100057/atlas.json",
    anchor: [0.5, 0.86],
    targetH: 116,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 4300,
    atk: 134,
    def: 38,
    range: 70,
    speed: 82,
    attackInterval: 1.32,
    bossEffectId: 425
  },
  creature_100059: {
    id: "creature_100059",
    name: "Loki",
    thumb: "../assets/monsters/creature_100059/thumb.webp",
    atlas: "../assets/monsters/creature_100059/atlas.json",
    anchor: [0.5, 0.81],
    targetH: 116,
    boss: true,
    ranged: true,
    projColor: 0x34d399,
    hp: 4100,
    atk: 142,
    def: 34,
    range: 205,
    speed: 86,
    attackInterval: 1.3,
    bossEffectId: 303
  },
  creature_200124: {
    id: "creature_200124",
    name: "Dragão Celeste",
    thumb: "../assets/monsters/creature_200124/thumb.webp",
    atlas: "../assets/monsters/creature_200124/atlas.json",
    anchor: [0.5, 0.99],
    targetH: 124,
    boss: true,
    ranged: true,
    projColor: 0x38bdf8,
    hp: 5300,
    atk: 150,
    def: 42,
    range: 200,
    speed: 78,
    attackInterval: 1.36,
    bossEffectId: 410
  }
};

export const CHAPTERS = [
  { id: 1, name: "Subúrbios de Izumo", badge: "Cap. 1" },
  { id: 2, name: "Terras do Sol & Sakura", badge: "Cap. 2" },
  { id: 3, name: "Picos Glaciais & Ruínas", badge: "Cap. 3" },
  { id: 4, name: "Fronteira do Véu", badge: "Cap. 4" }
];

export const CAMPAIGN_STAGES = [
  // CHAPTER 1 — Subúrbios de Izumo
  {
    id: "1-1",
    chapter: 1,
    name: "Vila Izumo",
    mapId: 1,
    mapBg: "../assets/maps/map_1/bg.jpg",
    recPower: 650,
    scale: 0.7,
    rewards: { gold: 180, xp: 140, crystals: 60 },
    waves: [
      ["creature_000020", "creature_000020", "creature_001069"],
      ["creature_000020", "creature_001069", "creature_200127"],
      ["creature_100006", "creature_000020", "creature_001069", "creature_200127"]
    ]
  },
  {
    id: "1-2",
    chapter: 1,
    name: "Subúrbio Leste",
    mapId: 2,
    mapBg: "../assets/maps/map_2/bg.jpg",
    recPower: 860,
    scale: 0.86,
    rewards: { gold: 240, xp: 190, crystals: 70 },
    waves: [
      ["creature_001069", "creature_100006", "creature_200127"],
      ["creature_001105", "creature_000020", "creature_100007"],
      ["creature_001105", "creature_001207", "creature_200127", "creature_100007"]
    ]
  },
  {
    id: "1-3",
    chapter: 1,
    name: "Pantanal das Nuvens",
    mapId: 3,
    mapBg: "../assets/maps/map_3/bg.jpg",
    recPower: 1120,
    scale: 1.06,
    rewards: { gold: 320, xp: 250, crystals: 85 },
    waves: [
      ["creature_001207", "creature_000021", "creature_100009"],
      ["creature_200169", "creature_100017", "creature_100007"],
      ["creature_200169", "creature_001207", "creature_000021", "creature_100009"]
    ]
  },
  {
    id: "1-4",
    chapter: 1,
    name: "Floresta Adormecida",
    mapId: 27,
    mapBg: "../assets/maps/map_27/bg.jpg",
    recPower: 1400,
    scale: 1.24,
    rewards: { gold: 460, xp: 340, crystals: 130 },
    waves: [
      ["creature_100006", "creature_001105", "creature_100009"],
      ["creature_100017", "creature_000021", "creature_100007"],
      ["creature_000005", "creature_100006", "creature_100009"]
    ],
    isBoss: true
  },

  // CHAPTER 2 — Terras do Sol & Sakura
  {
    id: "2-1",
    chapter: 2,
    name: "Lago Sol Norte",
    mapId: 15,
    mapBg: "../assets/maps/map_15/bg.jpg",
    recPower: 1750,
    scale: 1.5,
    rewards: { gold: 520, xp: 400, crystals: 90 },
    waves: [
      ["creature_001105", "creature_001207", "creature_200127"],
      ["creature_001105", "creature_100017", "creature_100007", "creature_100009"],
      ["creature_200169", "creature_200263", "creature_100007", "creature_100009"]
    ]
  },
  {
    id: "2-2",
    chapter: 2,
    name: "Sakura Dançante",
    mapId: 34,
    mapBg: "../assets/maps/map_34/bg.jpg",
    recPower: 2100,
    scale: 1.75,
    rewards: { gold: 640, xp: 480, crystals: 105 },
    waves: [
      ["creature_001069", "creature_000021", "creature_200220"],
      ["creature_200263", "creature_100017", "creature_200220", "creature_100007"],
      ["creature_200177", "creature_200173", "creature_200220", "creature_200200"]
    ]
  },
  {
    id: "2-3",
    chapter: 2,
    name: "Caminho do Bambu",
    mapId: 7,
    mapBg: "../assets/maps/map_7/bg.jpg",
    recPower: 2550,
    scale: 2.02,
    rewards: { gold: 780, xp: 580, crystals: 120 },
    waves: [
      ["creature_001211", "creature_001207", "creature_100009"],
      ["creature_001211", "creature_200173", "creature_200220"],
      ["creature_001213", "creature_001211", "creature_001207"]
    ],
    isBoss: true
  },
  {
    id: "2-4",
    chapter: 2,
    name: "Oasis do Céu",
    mapId: 40,
    mapBg: "../assets/maps/map_40/bg.jpg",
    recPower: 3050,
    scale: 2.34,
    rewards: { gold: 1020, xp: 750, crystals: 175 },
    waves: [
      ["creature_001205", "creature_200127", "creature_200200"],
      ["creature_200187", "creature_200181", "creature_200220", "creature_200127"],
      ["creature_001094", "creature_001205", "creature_200200"]
    ],
    isBoss: true
  },

  // CHAPTER 3 — Picos Glaciais & Ruínas
  {
    id: "3-1",
    chapter: 3,
    name: "Duo-La Neve",
    mapId: 33,
    mapBg: "../assets/maps/map_33/bg.jpg",
    recPower: 3650,
    scale: 2.7,
    rewards: { gold: 1180, xp: 880, crystals: 135 },
    waves: [
      ["creature_000020", "creature_000021", "creature_200220", "creature_100007"],
      ["creature_200177", "creature_200263", "creature_200200", "creature_100009"],
      ["creature_200177", "creature_001211", "creature_200173", "creature_200220"]
    ]
  },
  {
    id: "3-2",
    chapter: 3,
    name: "Campo da Rocha Gelada",
    mapId: 35,
    mapBg: "../assets/maps/map_35/bg.jpg",
    recPower: 4250,
    scale: 3.05,
    rewards: { gold: 1420, xp: 1050, crystals: 160 },
    waves: [
      ["creature_200169", "creature_200181", "creature_200200"],
      ["creature_200179", "creature_200187", "creature_200220"],
      ["creature_200185", "creature_001205", "creature_200220"]
    ],
    isBoss: true
  },
  {
    id: "3-3",
    chapter: 3,
    name: "Antigas Ruínas",
    mapId: 62,
    mapBg: "../assets/maps/map_62/bg.jpg",
    recPower: 4950,
    scale: 3.45,
    rewards: { gold: 1700, xp: 1280, crystals: 185 },
    waves: [
      ["creature_200169", "creature_200179", "creature_200220", "creature_200200"],
      ["creature_100041", "creature_200173", "creature_200200"],
      ["creature_100001", "creature_200179", "creature_200220"]
    ],
    isBoss: true
  },
  {
    id: "3-4",
    chapter: 3,
    name: "Abismo Polar",
    mapId: 43,
    mapBg: "../assets/maps/map_43/bg.jpg",
    recPower: 5750,
    scale: 3.9,
    rewards: { gold: 2150, xp: 1580, crystals: 230 },
    waves: [
      ["creature_001211", "creature_200179", "creature_200220", "creature_100009"],
      ["creature_100041", "creature_200181", "creature_200200"],
      ["creature_200171", "creature_001211", "creature_200220"]
    ],
    isBoss: true
  },

  // CHAPTER 4 — Fronteira do Véu
  {
    id: "4-1",
    chapter: 4,
    name: "Pantanal Proibido",
    mapId: 41,
    mapBg: "../assets/maps/map_41/bg.jpg",
    recPower: 6500,
    scale: 4.3,
    rewards: { gold: 2350, xp: 1750, crystals: 210 },
    waves: [
      ["creature_200263", "creature_200173", "creature_200220", "creature_100009"],
      ["creature_200179", "creature_200187", "creature_200200", "creature_200220"],
      ["creature_200179", "creature_200181", "creature_100041", "creature_200220"]
    ]
  },
  {
    id: "4-2",
    chapter: 4,
    name: "Caminho dos Raivosos",
    mapId: 42,
    mapBg: "../assets/maps/map_42/bg.jpg",
    recPower: 7400,
    scale: 4.8,
    rewards: { gold: 2700, xp: 2050, crystals: 260 },
    waves: [
      ["creature_200187", "creature_200181", "creature_200200"],
      ["creature_001205", "creature_100041", "creature_200220"],
      ["creature_100057", "creature_001205", "creature_200200"]
    ],
    isBoss: true
  },
  {
    id: "4-3",
    chapter: 4,
    name: "Terra da Luz Perdida",
    mapId: 36,
    mapBg: "../assets/maps/map_36/bg.jpg",
    recPower: 8400,
    scale: 5.35,
    rewards: { gold: 3100, xp: 2400, crystals: 300 },
    waves: [
      ["creature_200263", "creature_200179", "creature_200220", "creature_200127"],
      ["creature_100041", "creature_001205", "creature_200200"],
      ["creature_100059", "creature_200181", "creature_200220"]
    ],
    isBoss: true
  },
  {
    id: "4-4",
    chapter: 4,
    name: "Cidadela de Dong Xuen",
    mapId: 9,
    mapBg: "../assets/maps/map_9/bg.jpg",
    recPower: 9600,
    scale: 6.0,
    rewards: { gold: 4000, xp: 3000, crystals: 450 },
    waves: [
      ["creature_001205", "creature_100041", "creature_200220", "creature_200200"],
      ["creature_200179", "creature_200171", "creature_200200"],
      ["creature_200124", "creature_001205", "creature_200220"]
    ],
    isBoss: true
  }
];

export const TOWER_MAPS = [
  { id: 1, bg: "../assets/maps/map_1/bg.jpg" },
  { id: 2, bg: "../assets/maps/map_2/bg.jpg" },
  { id: 3, bg: "../assets/maps/map_3/bg.jpg" },
  { id: 7, bg: "../assets/maps/map_7/bg.jpg" },
  { id: 9, bg: "../assets/maps/map_9/bg.jpg" },
  { id: 14, bg: "../assets/maps/map_14/bg.jpg" },
  { id: 15, bg: "../assets/maps/map_15/bg.jpg" },
  { id: 22, bg: "../assets/maps/map_22/bg.jpg" },
  { id: 27, bg: "../assets/maps/map_27/bg.jpg" },
  { id: 34, bg: "../assets/maps/map_34/bg.jpg" },
  { id: 40, bg: "../assets/maps/map_40/bg.jpg" },
  { id: 43, bg: "../assets/maps/map_43/bg.jpg" },
  { id: 62, bg: "../assets/maps/map_62/bg.jpg" }
];

const TOWER_POOL_MELEE = [
  "creature_000020", "creature_001069", "creature_100006", "creature_001105",
  "creature_001207", "creature_200169", "creature_000021", "creature_100017",
  "creature_200263", "creature_001211", "creature_200173", "creature_200181",
  "creature_200187", "creature_200177", "creature_200179", "creature_001205",
  "creature_100041"
];
const TOWER_POOL_RANGED = [
  "creature_200127", "creature_100007", "creature_100009", "creature_200220", "creature_200200"
];
const TOWER_BOSSES = [
  "creature_000005", "creature_001213", "creature_001094", "creature_200185",
  "creature_100001", "creature_200171", "creature_100057", "creature_100059",
  "creature_200124"
];

export function generateTowerStage(floor) {
  const mapObj = TOWER_MAPS[(floor - 1) % TOWER_MAPS.length];
  const isBoss = floor % 3 === 0;
  const pick = (arr, seed) => arr[(seed * 7 + floor * 3) % arr.length];
  const scale = Number((0.7 + floor * 0.24 + Math.pow(floor, 1.15) * 0.04).toFixed(2));
  const w1 = [pick(TOWER_POOL_MELEE, 1), pick(TOWER_POOL_MELEE, 2), pick(TOWER_POOL_RANGED, 3)];
  const w2 = [pick(TOWER_POOL_MELEE, 4), pick(TOWER_POOL_MELEE, 5), pick(TOWER_POOL_RANGED, 6), pick(TOWER_POOL_RANGED, 7)];
  const w3 = isBoss
    ? [TOWER_BOSSES[(Math.floor(floor / 3) - 1) % TOWER_BOSSES.length], pick(TOWER_POOL_MELEE, 8), pick(TOWER_POOL_RANGED, 9)]
    : [pick(TOWER_POOL_MELEE, 10), pick(TOWER_POOL_MELEE, 11), pick(TOWER_POOL_RANGED, 12), pick(TOWER_POOL_RANGED, 13)];

  return {
    id: `tower-${floor}`,
    isTower: true,
    floor,
    name: `Torre · Andar ${floor}`,
    mapId: mapObj.id,
    mapBg: mapObj.bg,
    recPower: Math.round(700 * Math.pow(1.18, floor - 1)),
    scale,
    isBoss,
    rewards: {
      gold: 160 + floor * 75,
      xp: 120 + floor * 55,
      crystals: isBoss ? 120 + floor * 12 : 45 + floor * 6
    },
    waves: [w1, w2, w3]
  };
}

export const COMMON_VFX_IDS = [10001, 10008, 301, 302, 10];
