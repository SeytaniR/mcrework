// Etheria Cards — Curated 2.5D Tactical Card Data
// STRICT FILTER: 100% of unit cards (heroes, creatures, bosses) have verified
// 4-frame real walk/run spritesheets in BOTH dir 0 (South) and dir 4 (North).

export const FRAMES = {
  R: "assets/frames/frame_r.png",
  SR: "assets/frames/frame_sr.png",
  SSR: "assets/frames/frame_ssr.png",
  SPELL: "assets/frames/frame_spell.png",
  BACK: "assets/frames/card_back.webp"
};

export const KW_LABELS = {
  taunt: "🛡️ Provocar",
  rush: "⚡ Ímpeto",
  ranged: "🏹 Distância",
  battlecry: "✨ Grito"
};

// 20 Collectible Cards
export const CARDS_DB = [
  // ---- 12 ETHERIA CAMPUS HERO UNITS ----
  {
    id: "paladino",
    kind: "unit",
    name: "Paladino",
    rarity: "SR",
    cost: 3,
    atk: 2,
    hp: 6,
    starter: true,
    art: "assets/avatars/paladino.png",
    spriteType: "char",
    spriteId: "PC_MALE_000011",
    anchor: [0.5, 0.91],
    targetH: 88,
    keywords: ["taunt"],
    effectId: 301,
    desc: "Provocar. Protege seu comandante e segura a linha de frente com escudo solar."
  },
  {
    id: "lanceiro",
    kind: "unit",
    name: "Lanceiro",
    rarity: "R",
    cost: 2,
    atk: 2,
    hp: 4,
    starter: true,
    art: "assets/avatars/lanceiro.png",
    spriteType: "char",
    spriteId: "PC_MALE_000013",
    anchor: [0.5, 0.88],
    targetH: 86,
    keywords: ["taunt"],
    effectId: 301,
    desc: "Provocar. Defensor versátil de baixo custo para abrir a partida."
  },
  {
    id: "espadachim",
    kind: "unit",
    name: "Espadachim",
    rarity: "SR",
    cost: 3,
    atk: 4,
    hp: 3,
    starter: true,
    art: "assets/avatars/espadachim.png",
    spriteType: "char",
    spriteId: "PC_MALE_000014",
    anchor: [0.5, 0.88],
    targetH: 86,
    keywords: ["rush"],
    effectId: 10008,
    desc: "Ímpeto. Pode se erguer e atacar imediatamente no turno em que entra!"
  },
  {
    id: "cacadora",
    kind: "unit",
    name: "Caçadora",
    rarity: "R",
    cost: 2,
    atk: 3,
    hp: 2,
    starter: true,
    art: "assets/avatars/cacadora.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000013",
    anchor: [0.5, 0.85],
    targetH: 84,
    keywords: ["ranged"],
    projColor: 0x38bdf8,
    effectId: 302,
    desc: "Distância. Dispara flechas sem receber contra-ataque corpo a corpo."
  },
  {
    id: "mago",
    kind: "unit",
    name: "Mago",
    rarity: "SR",
    cost: 4,
    atk: 4,
    hp: 4,
    starter: true,
    art: "assets/avatars/mago.png",
    spriteType: "char",
    spriteId: "PC_MALE_000012",
    anchor: [0.5, 0.88],
    targetH: 86,
    keywords: ["ranged", "battlecry"],
    battlecry: "aoe_1",
    projColor: 0xf97316,
    effectId: 410,
    desc: "Distância · Grito: Causa 1 de dano ígneo a todos os inimigos ao entrar."
  },
  {
    id: "curandeira",
    kind: "unit",
    name: "Curandeira",
    rarity: "SR",
    cost: 3,
    atk: 2,
    hp: 4,
    starter: true,
    art: "assets/avatars/curandeira.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000012",
    anchor: [0.5, 0.85],
    targetH: 84,
    keywords: ["ranged", "battlecry"],
    battlecry: "heal_cmd_3",
    projColor: 0x34d399,
    effectId: 10,
    desc: "Distância · Grito: Restaura +3 HP do seu comandante e aliados."
  },
  {
    id: "ladina",
    kind: "unit",
    name: "Ladina",
    rarity: "SR",
    cost: 2,
    atk: 3,
    hp: 2,
    starter: true,
    art: "assets/avatars/ladina.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000014",
    anchor: [0.5, 0.85],
    targetH: 84,
    keywords: ["rush"],
    effectId: 10008,
    desc: "Ímpeto. Avança pelas sombras para finalizar alvos feridos rapidamente."
  },
  {
    id: "barda",
    kind: "unit",
    name: "Barda",
    rarity: "R",
    cost: 3,
    atk: 2,
    hp: 4,
    starter: true,
    art: "assets/avatars/barda.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000016",
    anchor: [0.5, 0.85],
    targetH: 84,
    keywords: ["ranged", "battlecry"],
    battlecry: "buff_all_1",
    projColor: 0xfde047,
    effectId: 303,
    desc: "Distância · Grito: Concede +1/+1 para todas as unidades aliadas na arena."
  },
  {
    id: "guerreira",
    kind: "unit",
    name: "Guerreira",
    rarity: "SSR",
    cost: 5,
    atk: 5,
    hp: 6,
    starter: false,
    art: "assets/avatars/guerreira.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000011",
    anchor: [0.5, 0.91],
    targetH: 92,
    keywords: ["taunt", "rush"],
    effectId: 427,
    desc: "Provocar · Ímpeto. Valquíria dourada que ataca na entrada e defende o time."
  },
  {
    id: "assassina",
    kind: "unit",
    name: "Assassina",
    rarity: "SSR",
    cost: 4,
    atk: 6,
    hp: 3,
    starter: false,
    art: "assets/avatars/assassina.png",
    spriteType: "char",
    spriteId: "PC_FEMALE_000015",
    anchor: [0.5, 0.85],
    targetH: 88,
    keywords: ["rush"],
    effectId: 427,
    desc: "Ímpeto. Dano explosivo instantâneo capaz de eliminar chefes frágeis."
  },
  {
    id: "atirador",
    kind: "unit",
    name: "Atirador",
    rarity: "SSR",
    cost: 5,
    atk: 5,
    hp: 4,
    starter: false,
    art: "assets/avatars/atirador.png",
    spriteType: "char",
    spriteId: "PC_MALE_000015",
    anchor: [0.5, 0.88],
    targetH: 88,
    keywords: ["ranged", "battlecry"],
    battlecry: "snipe_3",
    projColor: 0xfacc15,
    effectId: 425,
    desc: "Distância · Grito: Dispara 3 de dano orbital no inimigo mais forte."
  },
  {
    id: "necromante",
    kind: "unit",
    name: "Necromante",
    rarity: "SSR",
    cost: 5,
    atk: 4,
    hp: 5,
    starter: false,
    art: "assets/avatars/necromante.png",
    spriteType: "char",
    spriteId: "PC_MALE_000016",
    anchor: [0.5, 0.88],
    targetH: 88,
    keywords: ["ranged", "battlecry"],
    battlecry: "aoe_2",
    projColor: 0xa855f7,
    effectId: 14,
    desc: "Distância · Grito: Libera rajada do véu causando 2 de dano em todos os inimigos."
  },

  // ---- 4 COLLECTIBLE CREATURE / BOSS UNIT CARDS ----
  {
    id: "ent_guardiao",
    kind: "unit",
    name: "Ent Guardião",
    rarity: "SR",
    cost: 4,
    atk: 3,
    hp: 8,
    starter: false,
    art: "../assets/monsters/creature_000005/thumb.webp",
    isCreatureArt: true,
    spriteType: "monster",
    spriteId: "creature_000005",
    anchor: [0.5, 0.93],
    targetH: 98,
    keywords: ["taunt"],
    effectId: 404,
    desc: "Provocar. Muralha ancestral de raízes vivas com vida colossal."
  },
  {
    id: "mestre_wukong",
    kind: "unit",
    name: "Mestre Wukong",
    rarity: "SSR",
    cost: 5,
    atk: 6,
    hp: 5,
    starter: false,
    art: "../assets/monsters/creature_100041/thumb.webp",
    isCreatureArt: true,
    spriteType: "monster",
    spriteId: "creature_100041",
    anchor: [0.5, 0.84],
    targetH: 92,
    keywords: ["rush"],
    effectId: 10008,
    desc: "Ímpeto. Mestre marcial veloz que irrompe da carta para golpear primeiro."
  },
  {
    id: "minotauro_dourado",
    kind: "unit",
    name: "Minotauro",
    rarity: "SSR",
    cost: 6,
    atk: 6,
    hp: 7,
    starter: false,
    art: "../assets/monsters/creature_100001/thumb.webp",
    isCreatureArt: true,
    spriteType: "monster",
    spriteId: "creature_100001",
    anchor: [0.5, 0.93],
    targetH: 100,
    keywords: ["taunt", "battlecry"],
    battlecry: "aoe_2",
    effectId: 425,
    desc: "Provocar · Grito: Esmaga o solo causando 2 de dano em todos os inimigos."
  },
  {
    id: "dragao_divino",
    kind: "unit",
    name: "Dragão Divino",
    rarity: "SSR",
    cost: 6,
    atk: 7,
    hp: 6,
    starter: false,
    art: "../assets/monsters/creature_001094/thumb.webp",
    isCreatureArt: true,
    spriteType: "monster",
    spriteId: "creature_001094",
    anchor: [0.5, 0.92],
    targetH: 102,
    keywords: ["rush", "battlecry"],
    battlecry: "aoe_2",
    effectId: 410,
    desc: "Ímpeto · Grito: Sopro celestial que incinera o tabuleiro inimigo (2 dano)."
  },

  // ---- 4 PAINTED SPELL CARDS ----
  {
    id: "spell_meteor",
    kind: "spell",
    name: "Meteoros",
    rarity: "SPELL",
    cost: 4,
    atk: 0,
    hp: 0,
    starter: true,
    art: "assets/spells/spell_meteor.jpg",
    effectId: 410,
    spellType: "meteor",
    desc: "Causa 3 de dano a todas as unidades inimigas e 2 ao comandante."
  },
  {
    id: "spell_heal",
    kind: "spell",
    name: "Cura Celestial",
    rarity: "SPELL",
    cost: 2,
    atk: 0,
    hp: 0,
    starter: true,
    art: "assets/spells/spell_heal.jpg",
    effectId: 10,
    spellType: "heal",
    desc: "Restaura +3 HP de todos os aliados e +4 HP do seu comandante."
  },
  {
    id: "spell_shield",
    kind: "spell",
    name: "Égide Solar",
    rarity: "SPELL",
    cost: 2,
    atk: 0,
    hp: 0,
    starter: true,
    art: "assets/spells/spell_shield.jpg",
    effectId: 301,
    spellType: "shield",
    desc: "Concede +2/+2 e Escudo de Luz para todos os seus aliados na arena."
  },
  {
    id: "spell_frost",
    kind: "spell",
    name: "Nevasca Polar",
    rarity: "SPELL",
    cost: 3,
    atk: 0,
    hp: 0,
    starter: true,
    art: "assets/spells/spell_frost.jpg",
    effectId: 14,
    spellType: "frost",
    desc: "Causa 2 de dano em todos os inimigos e os congela por 1 turno."
  }
];

export const CARD_MAP = Object.fromEntries(CARDS_DB.map(c => [c.id, c]));

// Enemy-only verified real-walk Etheria Campus creatures (used in arena decks)
export const ENEMY_CARDS_DB = {
  civeta_neve: {
    id: "civeta_neve", kind: "unit", name: "Civeta da Neve", rarity: "R", cost: 1, atk: 2, hp: 2,
    art: "../assets/monsters/creature_000020/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_000020", anchor: [0.5, 0.76], targetH: 70, keywords: [], effectId: 10008
  },
  gato_feerico: {
    id: "gato_feerico", kind: "unit", name: "Gato Feérico", rarity: "R", cost: 2, atk: 2, hp: 3,
    art: "../assets/monsters/creature_001069/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001069", anchor: [0.5, 0.70], targetH: 74, keywords: [], effectId: 10008
  },
  novico_celestial: {
    id: "novico_celestial", kind: "unit", name: "Noviço Celestial", rarity: "R", cost: 2, atk: 3, hp: 2,
    art: "../assets/monsters/creature_200127/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200127", anchor: [0.5, 0.92], targetH: 78, keywords: ["ranged"], projColor: 0xfde047, effectId: 302
  },
  espirito_silvestre: {
    id: "espirito_silvestre", kind: "unit", name: "Espírito Silvestre", rarity: "SR", cost: 3, atk: 3, hp: 4,
    art: "../assets/monsters/creature_100006/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_100006", anchor: [0.5, 0.85], targetH: 78, keywords: [], effectId: 301
  },
  caranguejo_blindado: {
    id: "caranguejo_blindado", kind: "unit", name: "Caranguejo", rarity: "SR", cost: 3, atk: 2, hp: 5,
    art: "../assets/monsters/creature_001105/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001105", anchor: [0.5, 0.76], targetH: 78, keywords: ["taunt"], effectId: 301
  },
  minion_horda: {
    id: "minion_horda", kind: "unit", name: "Minion da Horda", rarity: "R", cost: 2, atk: 3, hp: 3,
    art: "../assets/monsters/creature_001207/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001207", anchor: [0.5, 0.86], targetH: 82, keywords: [], effectId: 10008
  },
  golem_argila: {
    id: "golem_argila", kind: "unit", name: "Golem de Argila", rarity: "SR", cost: 4, atk: 2, hp: 6,
    art: "../assets/monsters/creature_200169/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200169", anchor: [0.5, 0.82], targetH: 88, keywords: ["taunt"], effectId: 404
  },
  ovelha_tigre: {
    id: "ovelha_tigre", kind: "unit", name: "Ovelha-Tigre", rarity: "SR", cost: 3, atk: 4, hp: 3,
    art: "../assets/monsters/creature_000021/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_000021", anchor: [0.5, 0.75], targetH: 80, keywords: ["rush"], effectId: 10008
  },
  enfermeira_trix: {
    id: "enfermeira_trix", kind: "unit", name: "Enfermeira Trix", rarity: "SR", cost: 3, atk: 3, hp: 3,
    art: "../assets/monsters/creature_100007/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_100007", anchor: [0.5, 0.90], targetH: 80, keywords: ["ranged"], projColor: 0xf472b6, effectId: 10
  },
  orc_vursak: {
    id: "orc_vursak", kind: "unit", name: "Orc Vursak", rarity: "SR", cost: 4, atk: 4, hp: 5,
    art: "../assets/monsters/creature_001211/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001211", anchor: [0.5, 0.78], targetH: 88, keywords: [], effectId: 301
  },
  orc_maoak: {
    id: "orc_maoak", kind: "unit", name: "Orc Maoak", rarity: "SSR", cost: 5, atk: 5, hp: 6,
    art: "../assets/monsters/creature_001213/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001213", anchor: [0.5, 0.85], targetH: 98, keywords: ["taunt"], effectId: 301
  },
  domadora_scarlett: {
    id: "domadora_scarlett", kind: "unit", name: "Scarlett", rarity: "SR", cost: 4, atk: 4, hp: 4,
    art: "../assets/monsters/creature_200200/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200200", anchor: [0.5, 0.72], targetH: 88, keywords: ["ranged"], projColor: 0xfb7185, effectId: 302
  },
  viper: {
    id: "viper", kind: "unit", name: "Viper", rarity: "SR", cost: 3, atk: 5, hp: 3,
    art: "../assets/monsters/creature_200173/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200173", anchor: [0.5, 0.82], targetH: 82, keywords: ["rush"], effectId: 10008
  },
  bruxa_negra: {
    id: "bruxa_negra", kind: "unit", name: "Bruxa Negra", rarity: "SR", cost: 4, atk: 4, hp: 4,
    art: "../assets/monsters/creature_200220/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200220", anchor: [0.5, 0.83], targetH: 82, keywords: ["ranged"], projColor: 0xa855f7, effectId: 14
  },
  arcanjo_rafael: {
    id: "arcanjo_rafael", kind: "unit", name: "Arcanjo Rafael", rarity: "SSR", cost: 5, atk: 5, hp: 5,
    art: "../assets/monsters/creature_001205/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_001205", anchor: [0.5, 0.78], targetH: 88, keywords: ["rush"], effectId: 303
  },
  dragao_celeste: {
    id: "dragao_celeste", kind: "unit", name: "Dragão Celeste", rarity: "SSR", cost: 6, atk: 6, hp: 7,
    art: "../assets/monsters/creature_200124/thumb.webp", isCreatureArt: true,
    spriteType: "monster", spriteId: "creature_200124", anchor: [0.5, 0.99], targetH: 102, keywords: ["ranged", "battlecry"], battlecry: "aoe_1", projColor: 0x38bdf8, effectId: 410
  }
};

export function getAnyCard(id) {
  return CARD_MAP[id] || ENEMY_CARDS_DB[id] || null;
}

// 3 Custom-Painted Battlefield Arenas
export const ARENAS_DB = [
  {
    id: "izumo",
    name: "Vila Izumo",
    subtitle: "Pátio das Cerejeiras",
    difficulty: "Fácil",
    image: "assets/arenas/arena_izumo.jpg",
    ambient: "sakura",
    commanderName: "Ent Guardião",
    commanderAvatar: "../assets/monsters/creature_000005/thumb.webp",
    commanderHp: 22,
    rewards: { gold: 160, crystals: 140 },
    deck: [
      "civeta_neve", "civeta_neve", "gato_feerico", "gato_feerico",
      "novico_celestial", "espirito_silvestre", "caranguejo_blindado",
      "minion_horda", "enfermeira_trix", "ent_guardiao", "spell_heal", "spell_shield"
    ]
  },
  {
    id: "pantanal",
    name: "Pantanal das Nuvens",
    subtitle: "Santuário da Neblina",
    difficulty: "Médio",
    image: "assets/arenas/arena_pantanal.jpg",
    ambient: "fireflies",
    commanderName: "Orc Maoak",
    commanderAvatar: "../assets/monsters/creature_001213/thumb.webp",
    commanderHp: 26,
    rewards: { gold: 250, crystals: 200 },
    deck: [
      "gato_feerico", "minion_horda", "caranguejo_blindado", "ovelha_tigre",
      "ovelha_tigre", "golem_argila", "enfermeira_trix", "orc_vursak",
      "domadora_scarlett", "orc_maoak", "spell_frost", "spell_shield"
    ]
  },
  {
    id: "dongxuen",
    name: "Dong Xuen",
    subtitle: "Cidadela Imperial",
    difficulty: "Difícil",
    image: "assets/arenas/arena_dongxuen.jpg",
    ambient: "embers",
    commanderName: "Dragão Celeste",
    commanderAvatar: "../assets/monsters/creature_200124/thumb.webp",
    commanderHp: 30,
    rewards: { gold: 380, crystals: 280 },
    deck: [
      "minion_horda", "viper", "viper", "golem_argila", "bruxa_negra",
      "domadora_scarlett", "orc_vursak", "arcanjo_rafael",
      "dragao_celeste", "minotauro_dourado", "spell_meteor", "spell_frost"
    ]
  }
];

export const COMMON_VFX_IDS = [301, 302, 10008, 10, 14, 410, 425, 427, 404, 303];
