// Etheria Rush — Curated Game Data using verified mcrework assets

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
    id: "aldric",
    name: "Aldric",
    title: "Paladino Solar",
    charId: "PC_MALE_000011",
    portrait: "../assets/portraits/pc_male_000001.png",
    anchor: [0.5, 0.91],
    role: "tank",
    line: "front",
    rarity: "SR",
    starter: true,
    attackRange: 58,
    moveSpeed: 98,
    attackInterval: 1.15,
    projColor: null,
    baseStats: { hp: 1120, atk: 68, def: 46 },
    ult: {
      name: "Égide Divina",
      desc: "Concede escudo (32% HP) a todos os aliados e atordoa inimigos próximos por 2s.",
      icon: "../assets/skills/icons/100150.png",
      effectId: 301,
      type: "shield_stun",
      power: 1.6
    }
  },
  {
    id: "lyra",
    name: "Lyra",
    title: "Arquimaga Estelar",
    charId: "PC_FEMALE_000012",
    portrait: "../assets/portraits/pc_female_000002.png",
    anchor: [0.5, 0.85],
    role: "mage",
    line: "back",
    rarity: "SR",
    starter: true,
    attackRange: 230,
    moveSpeed: 92,
    attackInterval: 1.32,
    projColor: 0xf97316,
    baseStats: { hp: 640, atk: 116, def: 20 },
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
    id: "kaelen",
    name: "Kaelen",
    title: "Franco-Atiradora",
    charId: "PC_FEMALE_000013",
    portrait: "../assets/portraits/pc_female_000003.png",
    anchor: [0.5, 0.85],
    role: "marksman",
    line: "back",
    rarity: "R",
    starter: true,
    attackRange: 245,
    moveSpeed: 102,
    attackInterval: 0.92,
    projColor: 0x38bdf8,
    baseStats: { hp: 610, atk: 98, def: 19 },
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
    id: "seraphina",
    name: "Seraphina",
    title: "Suma Sacerdotisa",
    charId: "PC_FEMALE_000014",
    portrait: "../assets/portraits/pc_female_000004.png",
    anchor: [0.5, 0.85],
    role: "healer",
    line: "back",
    rarity: "SR",
    starter: true,
    attackRange: 215,
    moveSpeed: 94,
    attackInterval: 1.4,
    projColor: 0x34d399,
    baseStats: { hp: 690, atk: 80, def: 24 },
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
    id: "vex",
    name: "Vex",
    title: "Lorde das Sombras",
    charId: "PC_FEMALE_000016",
    portrait: "../assets/portraits/pc_female_000006.png",
    anchor: [0.5, 0.85],
    role: "assassin",
    line: "front",
    rarity: "SSR",
    starter: false,
    attackRange: 54,
    moveSpeed: 132,
    attackInterval: 0.78,
    projColor: null,
    baseStats: { hp: 810, atk: 138, def: 26 },
    ult: {
      name: "Dança da Lâmina",
      desc: "Teleporta até o inimigo de maior ATK e desfere 3 golpes críticos devastadores.",
      icon: "../assets/skills/icons/100157.png",
      effectId: 10008,
      type: "assassin_blink",
      power: 1.65
    }
  },
  {
    id: "darius",
    name: "Darius",
    title: "Mestre Mecatrônico",
    charId: "PC_MALE_000015",
    portrait: "../assets/portraits/pc_male_000005.png",
    anchor: [0.5, 0.88],
    role: "control",
    line: "back",
    rarity: "SSR",
    starter: false,
    attackRange: 235,
    moveSpeed: 96,
    attackInterval: 1.12,
    projColor: 0xfacc15,
    baseStats: { hp: 740, atk: 122, def: 28 },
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
    id: "valeria",
    name: "Valeria",
    title: "Valquíria Sagrada",
    charId: "PC_FEMALE_000011",
    portrait: "../assets/portraits/pc_female_000001.png",
    anchor: [0.5, 0.91],
    role: "bruiser",
    line: "front",
    rarity: "SSR",
    starter: false,
    attackRange: 60,
    moveSpeed: 108,
    attackInterval: 0.96,
    projColor: null,
    baseStats: { hp: 1020, atk: 120, def: 38 },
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
    id: "orin",
    name: "Orin",
    title: "Arquimago Glacial",
    charId: "PC_MALE_000012",
    portrait: "../assets/portraits/pc_male_000002.png",
    anchor: [0.5, 0.88],
    role: "mage",
    line: "back",
    rarity: "SR",
    starter: false,
    attackRange: 230,
    moveSpeed: 94,
    attackInterval: 1.26,
    projColor: 0x7dd3fc,
    baseStats: { hp: 660, atk: 112, def: 22 },
    ult: {
      name: "Tempestade Polar",
      desc: "Causa dano glacial em área (245% ATK) e congela inimigos por 3.2s.",
      icon: "../assets/skills/icons/100153.png",
      effectId: 14,
      type: "aoe_freeze",
      power: 2.45
    }
  },
  {
    id: "ronan",
    name: "Ronan",
    title: "Caçador Carmesim",
    charId: "PC_MALE_000013",
    portrait: "../assets/portraits/pc_male_000003.png",
    anchor: [0.5, 0.88],
    role: "marksman",
    line: "back",
    rarity: "R",
    starter: false,
    attackRange: 245,
    moveSpeed: 102,
    attackInterval: 0.94,
    projColor: 0xfb7185,
    baseStats: { hp: 630, atk: 102, def: 20 },
    ult: {
      name: "Tiro Certeiro",
      desc: "Dispara um feixe perfurante no alvo (320% ATK) e eleva crítico da equipe.",
      icon: "../assets/skills/icons/100154.png",
      effectId: 22,
      type: "snipe_crit",
      power: 3.2
    }
  },
  {
    id: "theron",
    name: "Theron",
    title: "Sumo Clérigo",
    charId: "PC_MALE_000014",
    portrait: "../assets/portraits/pc_male_000004.png",
    anchor: [0.5, 0.88],
    role: "healer",
    line: "back",
    rarity: "SR",
    starter: false,
    attackRange: 215,
    moveSpeed: 94,
    attackInterval: 1.38,
    projColor: 0xfde047,
    baseStats: { hp: 720, atk: 86, def: 26 },
    ult: {
      name: "Julgamento de Luz",
      desc: "Cura todos os aliados e castiga todos os inimigos com luz sagrada (190% ATK).",
      icon: "../assets/skills/icons/100155.png",
      effectId: 303,
      type: "heal_and_smite",
      power: 2.0
    }
  }
];

export const HERO_MAP = Object.fromEntries(HEROES_DB.map(h => [h.id, h]));

export const ENEMIES_DB = {
  mushroom: {
    id: "mushroom",
    name: "Cogumelo Selvagem",
    thumb: "../assets/monsters/mushroom/thumb.webp",
    atlas: "../assets/monsters/mushroom/atlas.json",
    anchor: [0.5, 0.84],
    targetH: 64,
    ranged: false,
    projColor: null,
    hp: 300,
    atk: 34,
    def: 10,
    range: 46,
    speed: 78,
    attackInterval: 1.45
  },
  creature_000001: {
    id: "creature_000001",
    name: "Saqueador",
    thumb: "../assets/monsters/creature_000001/thumb.webp",
    atlas: "../assets/monsters/creature_000001/atlas.json",
    anchor: [0.5, 0.95],
    targetH: 76,
    ranged: false,
    projColor: null,
    hp: 390,
    atk: 42,
    def: 14,
    range: 52,
    speed: 86,
    attackInterval: 1.35
  },
  creature_000003: {
    id: "creature_000003",
    name: "Cacto Espinhoso",
    thumb: "../assets/monsters/creature_000003/thumb.webp",
    atlas: "../assets/monsters/creature_000003/atlas.json",
    anchor: [0.5, 0.95],
    targetH: 68,
    ranged: true,
    projColor: 0x4ade80,
    hp: 260,
    atk: 46,
    def: 8,
    range: 195,
    speed: 68,
    attackInterval: 1.5
  },
  creature_000009: {
    id: "creature_000009",
    name: "Polvo Venenoso",
    thumb: "../assets/monsters/creature_000009/thumb.webp",
    atlas: "../assets/monsters/creature_000009/atlas.json",
    anchor: [0.5, 0.87],
    targetH: 68,
    ranged: true,
    projColor: 0xc084fc,
    hp: 290,
    atk: 50,
    def: 10,
    range: 205,
    speed: 72,
    attackInterval: 1.48
  },
  creature_000010: {
    id: "creature_000010",
    name: "Octo-Robô",
    thumb: "../assets/monsters/creature_000010/thumb.webp",
    atlas: "../assets/monsters/creature_000010/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 72,
    ranged: true,
    projColor: 0x38bdf8,
    hp: 340,
    atk: 54,
    def: 16,
    range: 215,
    speed: 74,
    attackInterval: 1.38
  },
  creature_000011: {
    id: "creature_000011",
    name: "Sentinela Caracol",
    thumb: "../assets/monsters/creature_000011/thumb.webp",
    atlas: "../assets/monsters/creature_000011/atlas.json",
    anchor: [0.5, 0.84],
    targetH: 72,
    ranged: false,
    projColor: null,
    hp: 520,
    atk: 38,
    def: 24,
    range: 50,
    speed: 62,
    attackInterval: 1.6
  },
  creature_000012: {
    id: "creature_000012",
    name: "Capitão Concha",
    thumb: "../assets/monsters/creature_000012/thumb.webp",
    atlas: "../assets/monsters/creature_000012/atlas.json",
    anchor: [0.5, 0.77],
    targetH: 80,
    ranged: false,
    projColor: null,
    hp: 560,
    atk: 56,
    def: 22,
    range: 54,
    speed: 78,
    attackInterval: 1.32
  },
  creature_000016: {
    id: "creature_000016",
    name: "Cogumelo Rubro",
    thumb: "../assets/monsters/creature_000016/thumb.webp",
    atlas: "../assets/monsters/creature_000016/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 70,
    ranged: false,
    projColor: null,
    hp: 360,
    atk: 46,
    def: 12,
    range: 48,
    speed: 82,
    attackInterval: 1.38
  },
  creature_000018: {
    id: "creature_000018",
    name: "Guardião Rochoso",
    thumb: "../assets/monsters/creature_000018/thumb.webp",
    atlas: "../assets/monsters/creature_000018/atlas.json",
    anchor: [0.5, 0.83],
    targetH: 82,
    ranged: false,
    projColor: null,
    hp: 650,
    atk: 50,
    def: 28,
    range: 54,
    speed: 64,
    attackInterval: 1.55
  },
  creature_000020: {
    id: "creature_000020",
    name: "Gato Místico",
    thumb: "../assets/monsters/creature_000020/thumb.webp",
    atlas: "../assets/monsters/creature_000020/atlas.json",
    anchor: [0.5, 0.76],
    targetH: 70,
    ranged: true,
    projColor: 0xf472b6,
    hp: 320,
    atk: 58,
    def: 12,
    range: 205,
    speed: 88,
    attackInterval: 1.3
  },
  creature_000022: {
    id: "creature_000022",
    name: "Lobo Feroz",
    thumb: "../assets/monsters/creature_000022/thumb.webp",
    atlas: "../assets/monsters/creature_000022/atlas.json",
    anchor: [0.5, 0.83],
    targetH: 76,
    ranged: false,
    projColor: null,
    hp: 420,
    atk: 62,
    def: 15,
    range: 52,
    speed: 102,
    attackInterval: 1.18
  },
  creature_000026: {
    id: "creature_000026",
    name: "Espectro Sombrio",
    thumb: "../assets/monsters/creature_000026/thumb.webp",
    atlas: "../assets/monsters/creature_000026/atlas.json",
    anchor: [0.5, 0.87],
    targetH: 76,
    ranged: true,
    projColor: 0xa855f7,
    hp: 350,
    atk: 66,
    def: 12,
    range: 220,
    speed: 80,
    attackInterval: 1.35
  },
  creature_000036: {
    id: "creature_000036",
    name: "Guarda Dracônico",
    thumb: "../assets/monsters/creature_000036/thumb.webp",
    atlas: "../assets/monsters/creature_000036/atlas.json",
    anchor: [0.5, 0.83],
    targetH: 82,
    ranged: false,
    projColor: null,
    hp: 620,
    atk: 68,
    def: 24,
    range: 56,
    speed: 86,
    attackInterval: 1.24
  },
  // BOSSES
  creature_000005: {
    id: "creature_000005",
    name: "Ente Ancião",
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
  creature_000025: {
    id: "creature_000025",
    name: "Urso Rei",
    thumb: "../assets/monsters/creature_000025/thumb.webp",
    atlas: "../assets/monsters/creature_000025/atlas.json",
    anchor: [0.5, 0.82],
    targetH: 110,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 1900,
    atk: 82,
    def: 24,
    range: 64,
    speed: 74,
    attackInterval: 1.4,
    bossEffectId: 301
  },
  creature_000038: {
    id: "creature_000038",
    name: "Capitão Pirata",
    thumb: "../assets/monsters/creature_000038/thumb.webp",
    atlas: "../assets/monsters/creature_000038/atlas.json",
    anchor: [0.5, 0.91],
    targetH: 108,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 2500,
    atk: 94,
    def: 28,
    range: 66,
    speed: 82,
    attackInterval: 1.32,
    bossEffectId: 425
  },
  creature_000039: {
    id: "creature_000039",
    name: "General Glacial",
    thumb: "../assets/monsters/creature_000039/thumb.webp",
    atlas: "../assets/monsters/creature_000039/atlas.json",
    anchor: [0.5, 0.94],
    targetH: 122,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 3400,
    atk: 112,
    def: 34,
    range: 72,
    speed: 70,
    attackInterval: 1.42,
    bossEffectId: 14
  },
  creature_000045: {
    id: "creature_000045",
    name: "Dragão das Águas",
    thumb: "../assets/monsters/creature_000045/thumb.webp",
    atlas: "../assets/monsters/creature_000045/atlas.json",
    anchor: [0.5, 0.90],
    targetH: 124,
    boss: true,
    ranged: true,
    projColor: 0x38bdf8,
    hp: 4000,
    atk: 125,
    def: 36,
    range: 195,
    speed: 72,
    attackInterval: 1.45,
    bossEffectId: 22
  },
  creature_000048: {
    id: "creature_000048",
    name: "Dragão Imperador",
    thumb: "../assets/monsters/creature_000048/thumb.webp",
    atlas: "../assets/monsters/creature_000048/atlas.json",
    anchor: [0.5, 0.81],
    targetH: 128,
    boss: true,
    ranged: false,
    projColor: null,
    hp: 5200,
    atk: 145,
    def: 42,
    range: 76,
    speed: 76,
    attackInterval: 1.38,
    bossEffectId: 410
  }
};

export const CHAPTERS = [
  { id: 1, name: "Bosque de Xuất Vân", badge: "Cap. 1" },
  { id: 2, name: "Estrada de Lê Dương", badge: "Cap. 2" },
  { id: 3, name: "Cidadela Dracônica", badge: "Cap. 3" }
];

export const CAMPAIGN_STAGES = [
  // CHAPTER 1
  {
    id: "1-1",
    chapter: 1,
    name: "Clareira dos Cogumelos",
    mapId: 1,
    mapBg: "../assets/maps/map_1/bg.jpg",
    recPower: 650,
    scale: 0.72,
    rewards: { gold: 180, xp: 140, crystals: 60 },
    waves: [
      ["mushroom", "mushroom", "creature_000016"],
      ["mushroom", "creature_000016", "creature_000003"],
      ["creature_000011", "creature_000003", "mushroom", "creature_000016"]
    ]
  },
  {
    id: "1-2",
    chapter: 1,
    name: "Ponte do Riacho",
    mapId: 1,
    mapBg: "../assets/maps/map_1/bg.jpg",
    recPower: 850,
    scale: 0.88,
    rewards: { gold: 240, xp: 190, crystals: 70 },
    waves: [
      ["creature_000001", "mushroom", "creature_000003"],
      ["creature_000011", "creature_000001", "creature_000009"],
      ["creature_000012", "creature_000001", "creature_000009", "creature_000003"]
    ]
  },
  {
    id: "1-3",
    chapter: 1,
    name: "Altar de Vân Đài",
    mapId: 3,
    mapBg: "../assets/maps/map_3/bg.jpg",
    recPower: 1120,
    scale: 1.08,
    rewards: { gold: 320, xp: 250, crystals: 85 },
    waves: [
      ["creature_000022", "creature_000022", "creature_000020"],
      ["creature_000018", "creature_000016", "creature_000009"],
      ["creature_000025", "creature_000022", "creature_000020"]
    ],
    isBoss: true
  },
  {
    id: "1-4",
    chapter: 1,
    name: "Trono do Ente Ancião",
    mapId: 3,
    mapBg: "../assets/maps/map_3/bg.jpg",
    recPower: 1380,
    scale: 1.25,
    rewards: { gold: 450, xp: 340, crystals: 130 },
    waves: [
      ["creature_000018", "creature_000003", "creature_000003"],
      ["creature_000012", "creature_000022", "creature_000020"],
      ["creature_000005", "creature_000016", "creature_000003"]
    ],
    isBoss: true
  },
  // CHAPTER 2
  {
    id: "2-1",
    chapter: 2,
    name: "Vila de Lê Dương",
    mapId: 5,
    mapBg: "../assets/maps/map_5/bg.jpg",
    recPower: 1750,
    scale: 1.52,
    rewards: { gold: 520, xp: 400, crystals: 90 },
    waves: [
      ["creature_000001", "creature_000012", "creature_000010"],
      ["creature_000022", "creature_000018", "creature_000009", "creature_000010"],
      ["creature_000018", "creature_000022", "creature_000026", "creature_000010"]
    ]
  },
  {
    id: "2-2",
    chapter: 2,
    name: "Estrada das Sombras",
    mapId: 5,
    mapBg: "../assets/maps/map_5/bg.jpg",
    recPower: 2150,
    scale: 1.78,
    rewards: { gold: 640, xp: 480, crystals: 105 },
    waves: [
      ["creature_000022", "creature_000026", "creature_000020"],
      ["creature_000018", "creature_000012", "creature_000026", "creature_000009"],
      ["creature_000038", "creature_000001", "creature_000010"]
    ],
    isBoss: true
  },
  {
    id: "2-3",
    chapter: 2,
    name: "Passagem Antiga",
    mapId: 7,
    mapBg: "../assets/maps/map_7/bg.jpg",
    recPower: 2600,
    scale: 2.08,
    rewards: { gold: 780, xp: 580, crystals: 120 },
    waves: [
      ["creature_000036", "creature_000010", "creature_000026"],
      ["creature_000036", "creature_000018", "creature_000020", "creature_000009"],
      ["creature_000036", "creature_000036", "creature_000026", "creature_000010"]
    ]
  },
  {
    id: "2-4",
    chapter: 2,
    name: "Bastião Glacial",
    mapId: 7,
    mapBg: "../assets/maps/map_7/bg.jpg",
    recPower: 3150,
    scale: 2.42,
    rewards: { gold: 1050, xp: 760, crystals: 180 },
    waves: [
      ["creature_000018", "creature_000036", "creature_000010"],
      ["creature_000012", "creature_000022", "creature_000026", "creature_000020"],
      ["creature_000039", "creature_000036", "creature_000026"]
    ],
    isBoss: true
  },
  // CHAPTER 3
  {
    id: "3-1",
    chapter: 3,
    name: "Muralhas de Đông Huyền",
    mapId: 9,
    mapBg: "../assets/maps/map_9/bg.jpg",
    recPower: 3750,
    scale: 2.8,
    rewards: { gold: 1200, xp: 900, crystals: 140 },
    waves: [
      ["creature_000036", "creature_000022", "creature_000010", "creature_000020"],
      ["creature_000018", "creature_000036", "creature_000026", "creature_000009"],
      ["creature_000036", "creature_000036", "creature_000012", "creature_000026"]
    ]
  },
  {
    id: "3-2",
    chapter: 3,
    name: "Lago do Dragão",
    mapId: 10,
    mapBg: "../assets/maps/map_10/bg.jpg",
    recPower: 4400,
    scale: 3.15,
    rewards: { gold: 1450, xp: 1100, crystals: 165 },
    waves: [
      ["creature_000012", "creature_000009", "creature_000010", "creature_000026"],
      ["creature_000036", "creature_000018", "creature_000020", "creature_000009"],
      ["creature_000045", "creature_000012", "creature_000010"]
    ],
    isBoss: true
  },
  {
    id: "3-3",
    chapter: 3,
    name: "Jardim dos Espíritos",
    mapId: 10,
    mapBg: "../assets/maps/map_10/bg.jpg",
    recPower: 5150,
    scale: 3.6,
    rewards: { gold: 1800, xp: 1350, crystals: 190 },
    waves: [
      ["creature_000036", "creature_000036", "creature_000026", "creature_000026"],
      ["creature_000018", "creature_000022", "creature_000010", "creature_000020"],
      ["creature_000025", "creature_000038", "creature_000026"]
    ],
    isBoss: true
  },
  {
    id: "3-4",
    chapter: 3,
    name: "Cúpula do Dragão Imperador",
    mapId: 9,
    mapBg: "../assets/maps/map_9/bg.jpg",
    recPower: 6100,
    scale: 4.15,
    rewards: { gold: 2600, xp: 1900, crystals: 350 },
    waves: [
      ["creature_000036", "creature_000018", "creature_000026", "creature_000010"],
      ["creature_000038", "creature_000036", "creature_000020"],
      ["creature_000048", "creature_000036", "creature_000026"]
    ],
    isBoss: true
  }
];

export const TOWER_MAPS = [
  { id: 1, bg: "../assets/maps/map_1/bg.jpg" },
  { id: 3, bg: "../assets/maps/map_3/bg.jpg" },
  { id: 5, bg: "../assets/maps/map_5/bg.jpg" },
  { id: 7, bg: "../assets/maps/map_7/bg.jpg" },
  { id: 9, bg: "../assets/maps/map_9/bg.jpg" },
  { id: 10, bg: "../assets/maps/map_10/bg.jpg" }
];

const TOWER_POOL_MELEE = ["mushroom", "creature_000001", "creature_000011", "creature_000012", "creature_000016", "creature_000018", "creature_000022", "creature_000036"];
const TOWER_POOL_RANGED = ["creature_000003", "creature_000009", "creature_000010", "creature_000020", "creature_000026"];
const TOWER_BOSSES = ["creature_000025", "creature_000005", "creature_000038", "creature_000039", "creature_000045", "creature_000048"];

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
