// Magic Etheria — Pure Headless Battle Rules Engine (Zero DOM / Zero PixiJS · Server-Authoritative Ready)
import { createRng } from "./SeededRng.js?v=5.1.1";

export function enemyHasTaunt(boardSide) {
  return Array.isArray(boardSide) && boardSide.some(u => u && !u.dead && (u.keywords || []).includes("taunt"));
}

function defaultCardLookup(cardMap) {
  if (typeof cardMap === "function") return cardMap;
  if (cardMap instanceof Map) return (id) => cardMap.get(id) || null;
  if (cardMap && typeof cardMap === "object") return (id) => cardMap[id] || null;
  return () => null;
}

function cloneCard(def) {
  return { ...def, keywords: [...(def.keywords || [])] };
}

function drawOne(state, side, lookup) {
  const deck = state.decks[side];
  const hand = state.hands[side];
  if (!deck || deck.length === 0 || hand.length >= state.maxHand) return null;
  const id = deck.pop();
  const def = lookup(id);
  if (!def) return null;
  const card = cloneCard(def);
  hand.push(card);
  return card;
}

export function createMatchState({ seed = 1, arena = {}, playerDeck = [], enemyDeck = [], config = {}, cardLookup } = {}) {
  const rng = createRng(seed);
  const lookup = defaultCardLookup(cardLookup);
  const maxManaCap = config.maxMana || 8;
  const startMana = Math.min(maxManaCap, config.startMana || 2);
  const playerHp = config.playerHp || 24;
  const enemyHp = arena.commanderHp || 22;

  const state = {
    seed: rng.seed,
    turn: "player",
    turnNum: 1,
    winner: null,
    maxManaCap,
    maxHand: config.maxHand || 5,
    hp: { player: playerHp, enemy: enemyHp },
    maxHp: { player: playerHp, enemy: enemyHp },
    mana: { player: startMana, enemy: 1 },
    maxMana: { player: startMana, enemy: 1 },
    decks: {
      player: rng.shuffle(playerDeck),
      enemy: rng.shuffle(enemyDeck)
    },
    hands: { player: [], enemy: [] },
    board: {
      player: [null, null, null, null],
      enemy: [null, null, null, null]
    },
    cardsPlayedThisTurn: { player: 0, enemy: 0 },
    triggeredBonds: { player: [], enemy: [] }
  };

  for (let i = 0; i < 4; i++) drawOne(state, "player", lookup);
  for (let i = 0; i < 3; i++) drawOne(state, "enemy", lookup);
  return state;
}

export function validatePlayCard(state, side, handIdx, slotIdx = -1) {
  if (!state || state.winner) return { ok: false, reason: "match_ended" };
  if (state.turn !== side) return { ok: false, reason: "not_your_turn" };
  const hand = state.hands[side];
  const card = hand?.[handIdx];
  if (!card) return { ok: false, reason: "card_not_found" };
  if ((card.cost || 0) > state.mana[side]) return { ok: false, reason: "no_mana" };
  if (card.kind === "unit") {
    if (slotIdx < 0 || slotIdx > 3) return { ok: false, reason: "invalid_slot" };
    if (state.board[side][slotIdx]) return { ok: false, reason: "slot_occupied" };
  }
  return { ok: true, card };
}

export function validateAttack(state, attSide, attSlot, defSide, defSlot = -1) {
  if (!state || state.winner) return { ok: false, reason: "match_ended" };
  if (state.turn !== attSide) return { ok: false, reason: "not_your_turn" };
  const att = state.board[attSide]?.[attSlot];
  if (!att || att.dead) return { ok: false, reason: "attacker_missing" };
  if (att.frozen) return { ok: false, reason: "frozen" };
  if ((att.attacksLeft || 0) <= 0) return { ok: false, reason: "no_attacks_left" };

  const oppSide = attSide === "player" ? "enemy" : "player";
  const hasTaunt = enemyHasTaunt(state.board[oppSide]);
  const isCmdTarget = defSide === "enemy_cmd" || defSide === "player_cmd";

  if (isCmdTarget) {
    const expected = oppSide === "enemy" ? "enemy_cmd" : "player_cmd";
    if (defSide !== expected) return { ok: false, reason: "invalid_target" };
    if (hasTaunt) return { ok: false, reason: "taunt_blocks_commander" };
    return { ok: true, attacker: att, defender: null, isCmdTarget: true };
  }

  if (defSide !== oppSide) return { ok: false, reason: "invalid_target" };
  const def = state.board[oppSide]?.[defSlot];
  if (!def || def.dead) return { ok: false, reason: "defender_missing" };
  if (hasTaunt && !(def.keywords || []).includes("taunt")) {
    return { ok: false, reason: "taunt_blocks_target" };
  }
  return { ok: true, attacker: att, defender: def, isCmdTarget: false };
}

export function resolveDamageOnUnit(unit, dmg, attacker = null) {
  if (!unit || unit.dead) {
    return { shieldBroken: false, damageDealt: 0, lethalVenom: false, died: false };
  }
  const amount = Math.max(0, Number(dmg) || 0);
  if (amount <= 0) {
    return { shieldBroken: false, damageDealt: 0, lethalVenom: false, died: false };
  }
  if (unit.shield) {
    unit.shield = false;
    return { shieldBroken: true, damageDealt: 0, lethalVenom: false, died: false };
  }
  const isVenom = !!(attacker && Array.isArray(attacker.keywords) && attacker.keywords.includes("venom"));
  const realDmg = isVenom ? unit.hp : amount;
  unit.hp = Math.max(0, unit.hp - realDmg);
  const died = unit.hp <= 0;
  if (died) unit.dead = true;
  return { shieldBroken: false, damageDealt: amount, lethalVenom: isVenom, died };
}

export function computeSideSynergies(units, { factions = [], roles = [], bonds = [], triggeredBonds = [] } = {}) {
  const alive = (units || []).filter(u => u && !u.dead);
  const facCounts = {};
  const roleCounts = {};
  const aliveIds = new Set();

  for (const u of alive) {
    if (u.faction) facCounts[u.faction] = (facCounts[u.faction] || 0) + 1;
    if (u.role) roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
    if (u.id) aliveIds.add(u.id);
    else if (u.cardId) aliveIds.add(u.cardId);
  }

  const activeFactions = [];
  for (const f of factions) {
    const cnt = facCounts[f.id] || 0;
    if (cnt >= 2) {
      activeFactions.push({ id: f.id, count: cnt, tier: cnt >= 3 ? 2 : 1 });
    }
  }

  const activeRoles = [];
  let spellPower = 0;
  for (const r of roles) {
    const cnt = roleCounts[r.id] || 0;
    if (cnt >= 2) {
      activeRoles.push({ id: r.id, count: cnt });
      if (r.id === "mage") spellPower += 1;
    }
  }

  const trigSet = triggeredBonds instanceof Set ? triggeredBonds : new Set(triggeredBonds);
  const readyBonds = [];
  for (const b of bonds) {
    if (!b || !Array.isArray(b.cards) || b.cards.length === 0) continue;
    if (!trigSet.has(b.id) && b.cards.every(id => aliveIds.has(id))) {
      readyBonds.push(b);
    }
  }

  return { factions: facCounts, roles: roleCounts, activeFactions, activeRoles, spellPower, readyBonds };
}

export function applyCommand(state, cmd, cardLookup) {
  const lookup = defaultCardLookup(cardLookup);
  const events = [];
  if (!cmd || !cmd.type) return { ok: false, reason: "invalid_command", events };

  if (cmd.type === "PLAY_UNIT") {
    const side = cmd.side || state.turn;
    const v = validatePlayCard(state, side, cmd.handIdx, cmd.slotIdx);
    if (!v.ok) return { ok: false, reason: v.reason, events };
    if (v.card.kind !== "unit") return { ok: false, reason: "not_a_unit", events };

    state.mana[side] -= v.card.cost || 0;
    state.hands[side].splice(cmd.handIdx, 1);
    const isCombo = state.cardsPlayedThisTurn[side] >= 1 && !!v.card.combo;
    state.cardsPlayedThisTurn[side] += 1;

    const kws = [...(v.card.keywords || [])];
    const maxAtk = kws.includes("double_strike") ? 2 : 1;
    const unit = {
      id: v.card.id,
      cardId: v.card.id,
      side,
      slotIdx: cmd.slotIdx,
      role: v.card.role,
      faction: v.card.faction,
      rarity: v.card.rarity,
      atk: v.card.atk,
      hp: v.card.hp,
      maxHp: v.card.hp,
      keywords: kws,
      shield: kws.includes("divine_shield"),
      frozen: false,
      attacksLeft: kws.includes("rush") ? maxAtk : 0,
      dead: false
    };
    state.board[side][cmd.slotIdx] = unit;
    events.push({ type: "UNIT_SUMMONED", side, slotIdx: cmd.slotIdx, cardId: unit.id, isCombo });
    return { ok: true, events };
  }

  if (cmd.type === "ATTACK") {
    const attSide = cmd.attSide || state.turn;
    const v = validateAttack(state, attSide, cmd.attSlot, cmd.defSide, cmd.defSlot);
    if (!v.ok) return { ok: false, reason: v.reason, events };

    const { attacker, defender, isCmdTarget } = v;
    const oppSide = attSide === "player" ? "enemy" : "player";
    attacker.attacksLeft = Math.max(0, (attacker.attacksLeft || 0) - 1);
    events.push({
      type: "ATTACK_RESOLVED",
      attSide, attSlot: cmd.attSlot, defSide: cmd.defSide, defSlot: cmd.defSlot
    });

    if (isCmdTarget) {
      state.hp[oppSide] = Math.max(0, state.hp[oppSide] - attacker.atk);
      events.push({ type: "DAMAGE_DEALT", targetSide: oppSide, target: "commander", amount: attacker.atk });
      if ((attacker.keywords || []).includes("lifesteal") && attacker.atk > 0) {
        state.hp[attSide] = Math.min(state.maxHp[attSide], state.hp[attSide] + attacker.atk);
        events.push({ type: "COMMANDER_HEALED", side: attSide, amount: attacker.atk });
      }
      if (state.hp[oppSide] <= 0) {
        state.winner = attSide;
        events.push({ type: "MATCH_ENDED", winner: attSide });
      }
      return { ok: true, events };
    }

    const r1 = resolveDamageOnUnit(defender, attacker.atk, attacker);
    if (r1.shieldBroken) {
      events.push({ type: "SHIELD_BROKEN", side: oppSide, slotIdx: defender.slotIdx });
    } else if (r1.damageDealt > 0) {
      events.push({ type: "DAMAGE_DEALT", targetSide: oppSide, slotIdx: defender.slotIdx, amount: r1.damageDealt, venom: r1.lethalVenom });
      if ((attacker.keywords || []).includes("lifesteal")) {
        state.hp[attSide] = Math.min(state.maxHp[attSide], state.hp[attSide] + r1.damageDealt);
        events.push({ type: "COMMANDER_HEALED", side: attSide, amount: r1.damageDealt });
      }
    }
    if (r1.died) {
      state.board[oppSide][defender.slotIdx] = null;
      events.push({ type: "UNIT_DIED", side: oppSide, slotIdx: defender.slotIdx, cardId: defender.id });
    }

    const attIsRanged = (attacker.keywords || []).includes("ranged");
    const defIsRanged = (defender.keywords || []).includes("ranged");
    if (!r1.died && (!attIsRanged || defIsRanged)) {
      const r2 = resolveDamageOnUnit(attacker, defender.atk, defender);
      if (r2.shieldBroken) {
        events.push({ type: "SHIELD_BROKEN", side: attSide, slotIdx: attacker.slotIdx });
      } else if (r2.damageDealt > 0) {
        events.push({ type: "DAMAGE_DEALT", targetSide: attSide, slotIdx: attacker.slotIdx, amount: r2.damageDealt, venom: r2.lethalVenom });
        if ((defender.keywords || []).includes("lifesteal")) {
          state.hp[oppSide] = Math.min(state.maxHp[oppSide], state.hp[oppSide] + r2.damageDealt);
          events.push({ type: "COMMANDER_HEALED", side: oppSide, amount: r2.damageDealt });
        }
      }
      if (r2.died) {
        state.board[attSide][attacker.slotIdx] = null;
        events.push({ type: "UNIT_DIED", side: attSide, slotIdx: attacker.slotIdx, cardId: attacker.id });
      }
    }
    return { ok: true, events };
  }

  if (cmd.type === "END_TURN") {
    const side = cmd.side || state.turn;
    if (state.turn !== side) return { ok: false, reason: "not_your_turn", events };
    const nextSide = side === "player" ? "enemy" : "player";
    state.turn = nextSide;
    if (nextSide === "player") state.turnNum += 1;
    state.maxMana[nextSide] = Math.min(state.maxManaCap, state.maxMana[nextSide] + 1);
    state.mana[nextSide] = state.maxMana[nextSide];
    state.cardsPlayedThisTurn[nextSide] = 0;

    for (const u of state.board[nextSide]) {
      if (!u || u.dead) continue;
      if (u.frozen) {
        u.frozen = false;
        u.attacksLeft = 0;
      } else {
        u.attacksLeft = (u.keywords || []).includes("double_strike") ? 2 : 1;
      }
    }
    const drawn = drawOne(state, nextSide, lookup);
    events.push({ type: "TURN_CHANGED", turn: nextSide, turnNum: state.turnNum, drawnCardId: drawn?.id || null });
    return { ok: true, events };
  }

  return { ok: false, reason: "unknown_command", events };
}
