// Magic Etheria — Headless Tactical Enemy AI (Pure JS, zero DOM/PIXI dependencies)
// Act-scaled, lethal-aware, combo-order-aware, synergy/bond-aware, Shield/Venom/Ranged/Taunt-aware.

export function getAiDifficulty(arena) {
  const act = Number(arena?.act) || 0;
  if (act === 1) return 0.55;
  if (act === 2) return 0.75;
  if (act === 3) return 0.90;
  if (act >= 4) return 1.0;
  return 0.75;
}

export function chooseBestSlot(enemyBoard, card) {
  const kws = card?.keywords || [];
  const role = card?.role || "";
  const isFrontline = kws.includes("taunt") || role === "tank" || role === "bruiser";
  const pref = isFrontline ? [1, 2, 0, 3] : [0, 3, 1, 2];
  for (const idx of pref) {
    if (enemyBoard[idx] === null || enemyBoard[idx] === undefined) return idx;
  }
  return -1;
}

function getLiving(board) {
  return (board || []).filter((u) => u && !u.dead);
}

function getUnitThreat(u) {
  if (!u || u.dead) return 0;
  const kws = u.keywords || u.card?.keywords || [];
  let threat = (Number(u.atk) || 0) * 1.9 + (Number(u.hp) || 0) * 0.45;
  if (kws.includes("taunt")) threat += 3.0;
  if (kws.includes("double_strike")) threat += (Number(u.atk) || 0) * 1.4 + 2.0;
  if (kws.includes("venom")) threat += 4.2;
  if (kws.includes("lifesteal")) threat += 2.2;
  if (kws.includes("ranged")) threat += 1.6;
  if (u.shield) threat += 1.2;
  return threat;
}

function effectiveHitDmg(attacker, defender) {
  if (!attacker || !defender) return 0;
  if (defender.shield) return 0;
  const atk = Number(attacker.atk) || 0;
  if (atk <= 0) return 0;
  const kws = attacker.keywords || attacker.card?.keywords || [];
  if (kws.includes("venom")) return defender.hp;
  return atk;
}

export function scoreSpellPlay(card, state, isCombo = false, spellPower = 0) {
  const allies = getLiving(state.enemyBoard);
  const foes = getLiving(state.playerBoard);
  const enemyHp = Number(state.enemyHp) || 0;
  const enemyMaxHp = Math.max(1, Number(state.enemyMaxHp) || 24);
  const playerHp = Number(state.playerHp) || 0;
  const handCount = (state.enemyHand || []).length;
  const deckCount = (state.enemyDeck || []).length;
  const sp = Number(spellPower) || 0;
  const cost = Math.max(1, Number(card.cost) || 1);

  let score = 0;
  let useless = false;

  switch (card.spellType) {
    case "shield": {
      if (allies.length === 0) return { score: -100, useless: true };
      score = allies.reduce((s, a) => s + 6.5 + (a.shield ? 0 : 3.5), 0);
      break;
    }
    case "buff_taunt": {
      if (allies.length === 0) return { score: -100, useless: true };
      const urgency = enemyHp <= enemyMaxHp * 0.6 ? 1.45 : 1.0;
      score = allies.reduce((s, a) => s + 6.0 * urgency + (a.keywords?.includes("taunt") ? 0 : 2.2), 0);
      break;
    }
    case "buff_fury": {
      if (allies.length === 0) return { score: -100, useless: true };
      const playerTaunts = foes.filter((f) => f.keywords?.includes("taunt"));
      const potentialFace = allies.reduce((s, a) => {
        const mult = a.keywords?.includes("double_strike") ? 2 : 1;
        const canAtk = !a.frozen && (a.attacksLeft > 0 || true); // buff_fury grants rush & attacksLeft>=1
        return s + (canAtk ? (a.atk + 3) * mult : 0);
      }, 0);
      if (playerTaunts.length === 0 && potentialFace >= playerHp) {
        score = 240;
      } else {
        score = allies.reduce((s, a) => s + 6.8 + (a.keywords?.includes("double_strike") ? 4.5 : 0) + (a.attacksLeft === 0 && !a.frozen ? 2.5 : 0), 0);
      }
      break;
    }
    case "buff_venom": {
      if (allies.length === 0) return { score: -100, useless: true };
      const best = [...allies].sort((a, b) => b.atk - a.atk)[0];
      if (best.keywords?.includes("venom")) {
        score = 2.0; // low value when strongest already has venom
      } else {
        const bigFoe = foes.some((f) => f.hp >= 4 && !f.shield);
        score = 6.5 + (bigFoe ? 5.5 : 1.0) + (best.keywords?.includes("ranged") ? 3.5 : 0);
      }
      break;
    }
    case "heal": {
      const damagedAllies = allies.filter((a) => a.hp < a.maxHp);
      const missingCmd = Math.max(0, enemyMaxHp - enemyHp);
      if (missingCmd <= 0 && damagedAllies.length === 0) {
        return { score: -100, useless: true };
      }
      const cmdUrgency = enemyHp <= enemyMaxHp * 0.5 ? 1.8 : 1.0;
      score = Math.min(4, missingCmd) * 2.2 * cmdUrgency;
      for (const a of damagedAllies) {
        score += Math.min(3, a.maxHp - a.hp) * 1.9;
      }
      break;
    }
    case "heal_draw": {
      const missingCmd = Math.max(0, enemyMaxHp - enemyHp);
      const cmdUrgency = enemyHp <= enemyMaxHp * 0.55 ? 1.65 : 1.0;
      score = Math.min(5, missingCmd) * 1.8 * cmdUrgency + (deckCount > 0 ? 5.0 : 1.0);
      if (handCount <= 2 && deckCount > 0) score += 3.5;
      if (missingCmd === 0 && deckCount === 0) return { score: -50, useless: true };
      break;
    }
    case "draw": {
      if (deckCount === 0) return { score: -100, useless: true };
      const space = Math.max(0, (state.maxHand || 5) - (handCount - 1));
      if (space <= 0) return { score: -50, useless: true };
      score = Math.min(2, space) * 5.2 + 2.5 + (handCount <= 3 ? 5.0 : 0);
      break;
    }
    case "meteor": {
      const dmg = 3 + sp;
      if (playerHp <= 2) return { score: 250, useless: false };
      if (foes.length === 0 && playerHp > 8) {
        score = 2.5;
      } else {
        score = 3.5; // 2 dmg to commander
        for (const f of foes) {
          if (f.shield) score += 2.6;
          else {
            const dealt = Math.min(f.hp, dmg);
            score += dealt * 2.2;
            if (f.hp <= dmg) score += 5.5 + getUnitThreat(f) * 0.65;
          }
        }
      }
      break;
    }
    case "dragon_breath": {
      if (foes.length === 0) return { score: -100, useless: true };
      const dmg = 4 + sp;
      for (const f of foes) {
        if (f.shield) score += 2.8;
        else {
          score += Math.min(f.hp, dmg) * 2.4;
          if (f.hp <= dmg) score += 6.0 + getUnitThreat(f) * 0.7;
        }
      }
      break;
    }
    case "frost": {
      if (foes.length === 0) return { score: -100, useless: true };
      const dmg = 2 + sp;
      for (const f of foes) {
        score += 3.0 + Math.min(f.atk, 6) * 0.8; // freeze value
        if (f.shield) score += 2.2;
        else {
          score += Math.min(f.hp, dmg) * 1.9;
          if (f.hp <= dmg) score += 4.5 + getUnitThreat(f) * 0.55;
        }
      }
      break;
    }
    case "snipe": {
      const dmg = 4 + sp;
      if (foes.length === 0) {
        if (playerHp <= dmg) return { score: 250, useless: false };
        score = dmg * 1.45;
      } else {
        const target = [...foes].sort((a, b) => b.hp - a.hp)[0];
        if (target.shield) {
          score = 2.0; // avoid wasting high snipe into shield unless urgent
        } else {
          score = Math.min(target.hp, dmg) * 2.1;
          if (target.hp <= dmg) score += 6.5 + getUnitThreat(target) * 0.8;
        }
      }
      break;
    }
    case "execute": {
      if (playerHp <= 2) return { score: 250, useless: false };
      if (foes.length === 0) return { score: -80, useless: true };
      const target = [...foes].sort((a, b) => a.hp - b.hp)[0];
      score = 4.0 + getUnitThreat(target) * 1.2 + (target.shield ? 4.0 : 0) + (target.hp >= 5 ? 5.5 : 0);
      break;
    }
    default:
      score = cost * 2.0;
      break;
  }

  if (isCombo && card.combo) {
    score += 4.5 + (Number(card.comboPower) || 1) * 1.2;
  }

  return { score, useless };
}

export function scoreUnitPlay(card, state, isCombo = false, spellPower = 0, bonds = [], factions = []) {
  const allies = getLiving(state.enemyBoard);
  const foes = getLiving(state.playerBoard);
  const enemyHp = Number(state.enemyHp) || 0;
  const enemyMaxHp = Math.max(1, Number(state.enemyMaxHp) || 24);
  const playerHp = Number(state.playerHp) || 0;
  const sp = Number(spellPower) || 0;
  const kws = card.keywords || [];

  let score = (Number(card.atk) || 0) * 1.4 + (Number(card.hp) || 0) * 1.1;

  if (kws.includes("taunt")) {
    score += 2.6 + (enemyHp <= enemyMaxHp * 0.6 ? 3.5 : 0) + (foes.length >= 2 ? 2.0 : 0);
  }
  if (kws.includes("rush")) {
    score += foes.length > 0 ? 3.2 : 2.0;
    if (foes.filter((f) => f.keywords?.includes("taunt")).length === 0 && (card.atk || 0) >= playerHp) {
      score += 200;
    }
  }
  if (kws.includes("double_strike")) {
    score += (Number(card.atk) || 0) * 1.1 + 1.5;
  }
  if (kws.includes("divine_shield")) score += 3.2;
  if (kws.includes("venom")) score += foes.some((f) => f.hp >= 4 && !f.shield) ? 4.8 : 2.5;
  if (kws.includes("lifesteal")) score += enemyHp <= enemyMaxHp * 0.6 ? 4.0 : 2.0;
  if (kws.includes("ranged")) score += 2.6;

  // Battlecry contextual value
  const bc = card.battlecry;
  const p = Math.max(1, Number(card.bcPower) || 1);
  if (bc === "aoe_dmg") {
    score += foes.length > 0 ? foes.length * (p + sp) * 1.6 : -2.0;
  } else if (bc === "snipe_dmg") {
    if (foes.length > 0) {
      const target = [...foes].sort((a, b) => b.hp - a.hp)[0];
      score += target.shield ? 1.0 : (p + sp) * 1.8 + (target.hp <= p + sp ? 5.0 : 0);
    }
  } else if (bc === "heal_all") {
    const missing = Math.max(0, enemyMaxHp - enemyHp);
    score += Math.min(p, missing) * 1.6 + allies.filter((a) => a.hp < a.maxHp).length * p * 1.2;
  } else if (bc === "buff_all") {
    score += allies.length * p * 2.4;
  } else if (bc === "shield_all") {
    score += allies.filter((a) => !a.shield).length * 3.4;
  } else if (bc === "freeze_all") {
    score += foes.length > 0 ? foes.reduce((s, f) => s + 2.2 + f.atk * 0.45, 0) : -1.5;
  } else if (bc === "draw_card") {
    score += (state.enemyDeck?.length || 0) > 0 ? p * 3.6 : 0;
  } else if (bc === "dmg_cmd") {
    if (playerHp <= p + sp) score += 220;
    else score += (p + sp) * 1.5;
  }

  if (card.deathrattle) score += 1.6 + (Number(card.drPower) || 1) * 0.7;

  // Combo bonus
  if (isCombo && card.combo) {
    score += 4.5 + (Number(card.comboPower) || 1) * 1.3;
  }

  // Faction threshold bonus
  if (card.faction && Array.isArray(factions)) {
    const sameFac = allies.filter((a) => (a.card?.faction || a.faction) === card.faction).length;
    if (sameFac === 1) score += 3.5; // completes tier 1 (2)
    else if (sameFac === 2) score += 4.5; // completes tier 2 (3)
  }

  // Role synergy bonus
  if (card.role) {
    const sameRole = allies.filter((a) => (a.card?.role || a.role) === card.role).length;
    if (sameRole === 1) score += 2.2;
  }

  // Bond completion bonus (+18)
  if (Array.isArray(bonds)) {
    for (const b of bonds) {
      if (!Array.isArray(b.cards) || b.cards.length < 2) continue;
      if (!b.cards.includes(card.id)) continue;
      const partnerId = b.cards.find((id) => id !== card.id);
      if (partnerId && allies.some((a) => (a.card?.id || a.id) === partnerId)) {
        score += 18;
      }
    }
  }

  return score;
}

const BUFF_SPELLS = new Set(["shield", "buff_taunt", "buff_fury", "buff_venom", "heal"]);

function evalSinglePlay(card, state, isCombo, spellPower, bonds, factions) {
  const openSlot = chooseBestSlot(state.enemyBoard, card);
  if (card.kind === "spell") {
    const res = scoreSpellPlay(card, state, isCombo, spellPower);
    return { score: res.score, useless: res.useless, slotIdx: -1 };
  }
  if (openSlot < 0) return { score: -100, useless: true, slotIdx: -1 };
  const s = scoreUnitPlay(card, state, isCombo, spellPower, bonds, factions);
  return { score: s, useless: false, slotIdx: openSlot };
}

export function chooseNextPlay(state, difficulty = 1) {
  const mana = Number(state.enemyMana) || 0;
  const hand = state.enemyHand || [];
  const cardsPlayed = Number(state.cardsPlayedThisTurn) || 0;
  const sp = Number(state.spellPower) || 0;
  const bonds = state.bonds || [];
  const factions = state.factions || [];
  const isComboNow = cardsPlayed >= 1;

  const candidates = [];

  for (let i = 0; i < hand.length; i++) {
    const c = hand[i];
    if (!c || c.cost > mana) continue;
    const ev = evalSinglePlay(c, state, isComboNow, sp, bonds, factions);
    if (ev.useless || ev.score <= 0) continue;

    let totalScore = ev.score;

    // Look-ahead for 2-card sequences within remaining mana
    let bestFollow = 0;
    const remMana = mana - c.cost;
    const isBoardFullAfter = c.kind === "unit" && getLiving(state.enemyBoard).length >= 3;

    // Clone minimal virtual board when playing a unit first so buff spells & combos see it
    const virtAllies = [...getLiving(state.enemyBoard)];
    if (c.kind === "unit") {
      virtAllies.push({
        card: c,
        id: c.id,
        faction: c.faction,
        role: c.role,
        atk: c.atk || 0,
        hp: c.hp || 1,
        maxHp: c.hp || 1,
        keywords: [...(c.keywords || [])],
        shield: (c.keywords || []).includes("divine_shield"),
        attacksLeft: (c.keywords || []).includes("rush") ? ((c.keywords || []).includes("double_strike") ? 2 : 1) : 0,
        frozen: false,
        dead: false
      });
    }
    const virtState = {
      ...state,
      enemyMana: remMana,
      enemyBoard: c.kind === "unit"
        ? [...state.enemyBoard.filter(Boolean), virtAllies[virtAllies.length - 1], null].slice(0, 4)
        : state.enemyBoard,
      cardsPlayedThisTurn: cardsPlayed + 1
    };

    for (let j = 0; j < hand.length; j++) {
      if (j === i) continue;
      const c2 = hand[j];
      if (!c2 || c2.cost > remMana) continue;
      if (c2.kind === "unit" && isBoardFullAfter) continue;
      const ev2 = evalSinglePlay(c2, virtState, true, sp, bonds, factions);
      if (ev2.useless || ev2.score <= 0) continue;

      let seqBonus = 0;
      // Summon-then-buff synergy: strongly reward playing the unit first!
      if (c.kind === "unit" && c2.kind === "spell" && BUFF_SPELLS.has(c2.spellType)) {
        seqBonus += 9.5;
      }
      // Combo-primer synergy: cheap non-combo card unlocking a combo card this turn
      if (!isComboNow && !c.combo && c2.combo && c.cost <= c2.cost) {
        seqBonus += 7.0;
      }
      // If first card is draw/buff, slight adjustment so unit-first wins ties against buffs
      if (c.kind === "spell" && BUFF_SPELLS.has(c.spellType) && c2.kind === "unit") {
        seqBonus -= 6.0;
      }

      if (ev2.score + seqBonus > bestFollow) {
        bestFollow = ev2.score + seqBonus;
      }
    }

    // Small mana-curve tie-breaker (scaled by difficulty so Act I is slightly more relaxed)
    const curveBonus = c.cost * (difficulty >= 0.7 ? 0.9 : 0.4);
    totalScore += bestFollow * 0.65 + curveBonus;

    // Slight penalty for playing a combo card WITHOUT combo active if a cheap primer exists
    if (!isComboNow && c.combo && hand.some((h, k) => k !== i && h && !h.combo && h.cost + c.cost <= mana)) {
      totalScore -= 8.0;
    }

    candidates.push({
      handIdx: i,
      slotIdx: ev.slotIdx,
      score: totalScore
    });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  if (difficulty < 0.7 && candidates.length >= 2) {
    // Lower Act difficulty still avoids useless plays and lethal misses
    if (candidates[0].score >= 150) return { handIdx: candidates[0].handIdx, slotIdx: candidates[0].slotIdx };
    const top = candidates[0];
    const second = candidates[1];
    if (second.score >= top.score * 0.72) {
      return { handIdx: second.handIdx, slotIdx: second.slotIdx };
    }
  }

  return { handIdx: candidates[0].handIdx, slotIdx: candidates[0].slotIdx };
}

export function chooseNextAttack(state, difficulty = 1) {
  const ready = (state.enemyBoard || [])
    .map((u, idx) => (u ? { ...u, slotIdx: u.slotIdx ?? idx } : null))
    .filter((u) => u && !u.dead && u.attacksLeft > 0 && !u.frozen);

  if (ready.length === 0) return null;

  const foes = getLiving(state.playerBoard);
  const taunts = foes.filter((f) => (f.keywords || []).includes("taunt"));
  const playerHp = Number(state.playerHp) || 0;
  const enemyHp = Number(state.enemyHp) || 0;
  const enemyMaxHp = Math.max(1, Number(state.enemyMaxHp) || 24);

  // Exact lethal check when no Taunt blocks the commander
  if (taunts.length === 0 && difficulty >= 0.55) {
    const totalDmg = ready.reduce((sum, u) => sum + (Number(u.atk) || 0) * Math.max(1, u.attacksLeft || 1), 0);
    if (totalDmg >= playerHp) {
      const strongest = [...ready].sort((a, b) => b.atk - a.atk)[0];
      return { attSlot: strongest.slotIdx, targetType: "player_cmd", targetSlot: -1 };
    }
  }

  const legalTargets = taunts.length > 0 ? taunts : foes;
  const pairs = [];

  for (const att of ready) {
    const attKws = att.keywords || [];
    const attRanged = attKws.includes("ranged");
    const attVenom = attKws.includes("venom");
    const attLifesteal = attKws.includes("lifesteal");
    const attAtk = Number(att.atk) || 0;

    for (const def of legalTargets) {
      const defKws = def.keywords || [];
      const defRanged = defKws.includes("ranged");
      const defTakesCounter = !attRanged || defRanged;
      const counterDmg = defTakesCounter ? effectiveHitDmg(def, att) : 0;
      const attDies = !att.shield && counterDmg >= att.hp;
      const defTakesDmg = effectiveHitDmg(att, def);
      const defDies = !def.shield && defTakesDmg >= def.hp;
      const defThreat = getUnitThreat(def);

      let score = 0;

      if (def.shield) {
        // Heavily reward popping Divine Shield with lowest-ATK or Ranged unit
        score = 18 - attAtk * 3.0;
        if (attRanged && !defRanged) score += 9;
        if (attVenom) score -= 14; // don't waste venom into a shield!
        if (attDies) score -= 10;
      } else {
        if (defDies) {
          score += 20 + defThreat * 1.45;
          if (!attDies) {
            score += 14; // clean value trade!
          } else {
            // Compare value lost vs value gained
            score += defThreat - getUnitThreat(att) * 0.9;
          }
          // Avoid wasting huge attacker on tiny 1 HP minion if smaller unit can finish it
          if (!attVenom && attAtk > def.hp + 2) {
            score -= (attAtk - def.hp) * 1.5;
          }
        } else {
          // Chip damage without kill
          score += defTakesDmg * 1.3;
          if (attDies) score -= 16 + getUnitThreat(att) * 0.7;
        }

        // Venom matching: huge reward for deleting high-HP unshielded threats
        if (attVenom) {
          if (def.hp >= 5 || defKws.includes("taunt")) score += 22;
          else if (def.hp <= 2) score -= 8;
        }

        // Ranged advantage: zero counter damage against melee defenders
        if (attRanged && !defRanged) {
          score += 7.5;
        }
      }

      if (attLifesteal && enemyHp <= enemyMaxHp * 0.55) {
        score += att.shield ? 0 : Math.max(0, attAtk) * 1.8;
      }

      // Obey Taunt priority when forced
      if (taunts.length > 0 && defKws.includes("taunt")) {
        score += 5;
      }

      pairs.push({
        attSlot: att.slotIdx,
        targetType: "player",
        targetSlot: def.slotIdx,
        score
      });
    }

    // Commander face attack option (only if no Taunt)
    if (taunts.length === 0) {
      let faceScore = attAtk * 2.5 + 3.0;
      if (playerHp <= Math.max(8, attAtk * 2)) faceScore += 16;
      if (attLifesteal && enemyHp <= enemyMaxHp * 0.55) faceScore += attAtk * 2.2;
      if (attVenom && foes.some((f) => f.hp >= 5 && !f.shield)) faceScore -= 14;
      pairs.push({
        attSlot: att.slotIdx,
        targetType: "player_cmd",
        targetSlot: -1,
        score: faceScore
      });
    }
  }

  if (pairs.length === 0) return null;
  pairs.sort((a, b) => b.score - a.score);

  if (difficulty < 0.65 && pairs.length >= 2) {
    // Still never violates Taunt; slightly less punishing trades in Act I
    const top = pairs[0];
    const alt = pairs[1];
    if (alt.score >= top.score - 4) {
      return { attSlot: alt.attSlot, targetType: alt.targetType, targetSlot: alt.targetSlot };
    }
  }

  return { attSlot: pairs[0].attSlot, targetType: pairs[0].targetType, targetSlot: pairs[0].targetSlot };
}
