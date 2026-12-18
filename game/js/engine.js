'use strict';
/* Battle engine: deterministic seeded RNG, eclipse phase flips,
   14 keywords, 8 warden passives, relics, AI opponent. */

function makeRng(seed) {
  let s = (seed >>> 0) || 987654321;
  return {
    next() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; },
    int(n) { return Math.floor(this.next() * n); },
    pick(arr) { return arr[this.int(arr.length)]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.int(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
  };
}

let VB_UID = 1;
function instantiate(cardId) {
  const base = VB_CARD_BY_ID[cardId];
  return {
    uid: VB_UID++, cardId, name: base.name, faction: base.faction,
    phase: base.phase, cost: base.cost, baseAtk: base.attack,
    baseHp: base.health, hp: base.health, keywords: base.keywords.slice(),
    rarity: base.rarity, spell: base.spell, text: base.text,
    sick: !base.keywords.includes('SWIFT'), frozen: false,
    attacksLeft: 0, buffAtk: 0, buffHp: 0, echo: false,
  };
}

function deckForFaction(rng, faction, size) {
  const pool = VB_CARDS.filter(c => c.faction === faction);
  const splash = VB_CARDS.filter(c => c.faction !== faction && c.cost <= 5);
  const ids = [];
  while (ids.length < size) {
    const src = rng.next() < 0.78 ? pool : splash;
    const card = rng.pick(src);
    if (ids.filter(x => x === card.id).length < 2) ids.push(card.id);
  }
  return rng.shuffle(ids);
}

function starterDeckIds(rng) {
  const factions = ['SOLARIS', 'UMBRAL', 'VERDANT', 'TIDE', 'EMBER', 'VOID'];
  const ids = [];
  for (const f of factions) {
    const pool = VB_CARDS.filter(c => c.faction === f && c.rarity !== 'legend');
    for (let i = 0; i < 5; i++) ids.push(rng.pick(pool).id);
  }
  return rng.shuffle(ids);
}

function newHero(name, life, deckIds, rng) {
  return {
    name, life, maxLife: life, mana: 0, maxMana: 0, fatigue: 0,
    deck: deckIds.slice(), hand: [], board: [], graveyard: [],
    powerUsed: false, rng,
  };
}

function drawCards(state, hero, n) {
  for (let i = 0; i < n; i++) {
    if (hero.deck.length === 0) {
      hero.fatigue += 1;
      damageHero(state, hero, hero.fatigue, 'Fatigue');
      logLine(state, hero.name + ' is out of cards: fatigue ' + hero.fatigue + '.');
    } else if (hero.hand.length < 10) {
      hero.hand.push(instantiate(hero.deck.pop()));
    } else {
      hero.deck.pop();
      logLine(state, hero.name + ' burns a card (hand full).');
    }
  }
}

function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.shift();
}
function fx(state, kind, side, uid, amount, text) {
  state.fx.push({ kind, side, uid, amount, text, id: VB_UID++ });
}

function isAligned(state, creature) { return creature.phase === state.phase; }

function effectiveAttack(state, creature, owner) {
  let atk = creature.baseAtk + creature.buffAtk;
  if (creature.keywords.includes('MIRROR') && creature.mirrorAtk != null) {
    atk = Math.max(atk, creature.mirrorAtk);
  }
  if (isAligned(state, creature)) {
    atk += (owner === state.player && state.relics.includes('Eclipse Lens')) ? 2 : 1;
  }
  if (owner === state.enemy && state.warden) {
    if (state.warden.name === 'Pippa Dawnbell' && state.phase === 'DAY') atk += 1;
    if (state.warden.name === 'Mother Umbra' && state.phase === 'NIGHT') atk += 1;
  }
  return Math.max(0, atk);
}
function effectiveMaxHp(creature) { return creature.baseHp + creature.buffHp; }

function creatureCost(state, hero, card) {
  let cost = card.cost;
  const foe = hero === state.player ? state.enemy : state.player;
  if (foe.board.some(c => c.keywords.includes('GRAVITY'))) cost += 1;
  if (hero === state.player && state.warden &&
      state.warden.name === 'The Gravity Saint' && !card.spell) cost += 1;
  if (hero === state.enemy && state.relics.includes('Gravity Anchor') && !card.spell) cost += 1;
  return cost;
}

function damageHero(state, hero, amount, source) {
  if (amount <= 0) return;
  hero.life -= amount;
  fx(state, 'damage', hero === state.player ? 'player' : 'enemy', 0, amount, '-' + amount);
  logLine(state, source + ' hits ' + hero.name + ' for ' + amount + '.');
  checkEnd(state);
}

function damageCreature(state, owner, creature, amount, source) {
  if (amount <= 0 || creature.hp <= 0) return;
  creature.hp -= amount;
  fx(state, 'damage', owner === state.player ? 'player' : 'enemy',
     creature.uid, amount, '-' + amount);
  logLine(state, source + ' deals ' + amount + ' to ' + creature.name + '.');
}

function healHero(state, hero, amount) {
  const before = hero.life;
  hero.life = Math.min(hero.maxLife, hero.life + amount);
  if (hero.life > before) {
    fx(state, 'heal', hero === state.player ? 'player' : 'enemy', 0,
       hero.life - before, '+' + (hero.life - before));
  }
}

function sweepDead(state) {
  for (const hero of [state.player, state.enemy]) {
    const dead = hero.board.filter(c => c.hp <= 0);
    hero.board = hero.board.filter(c => c.hp > 0);
    for (const c of dead) {
      hero.graveyard.push(c);
      fx(state, 'death', hero === state.player ? 'player' : 'enemy', c.uid, 0, '✕');
      logLine(state, c.name + ' is destroyed.');
      if (c.keywords.includes('ECHO') && hero.board.length < 5 && !c.echo) {
        const echo = instantiate(c.cardId);
        const big = hero === state.player && state.relics.includes('Grave Lantern');
        echo.baseAtk = big ? 2 : 1; echo.baseHp = big ? 2 : 1; echo.hp = echo.baseHp;
        echo.name = 'Echo of ' + c.name; echo.echo = true; echo.sick = true;
        hero.board.push(echo);
        logLine(state, echo.name + ' blooms from the grave.');
      }
    }
  }
}

function checkEnd(state) {
  if (state.over) return;
  if (state.enemy.life <= 0 && state.player.life > 0) endBattle(state, true);
  else if (state.player.life <= 0) endBattle(state, false);
}
function endBattle(state, won) {
  state.over = true; state.won = won;
  logLine(state, won ? 'VICTORY — the eclipse bows to you.' : 'DEFEAT — night takes the arena.');
  fx(state, won ? 'victory' : 'defeat', 'player', 0, 0, won ? 'VICTORY' : 'DEFEAT');
}

function flipPhase(state, reason) {
  state.phase = state.phase === 'DAY' ? 'NIGHT' : 'DAY';
  state.turnInPhase = 0;
  fx(state, 'eclipse', 'player', 0, 0, state.phase);
  logLine(state, '🌒 ECLIPSE FLIP — the arena turns to ' + state.phase +
    (reason ? ' (' + reason + ')' : '') + '. Aligned cards surge.');
  if (state.phase === 'DAY' && state.relics.includes('Dawn Chalice')) {
    healHero(state, state.player, 3);
  }
  if (state.phase === 'NIGHT' && state.relics.includes('Moon Chalice')) {
    drawCards(state, state.player, 1);
  }
}

function startTurn(state, hero) {
  hero.maxMana = Math.min(10, hero.maxMana + 1);
  hero.mana = hero.maxMana;
  hero.powerUsed = false;
  for (const c of hero.board) {
    if (c.keywords.includes('BLOOM')) { c.buffAtk += 1; c.buffHp += 1; c.hp += 1; }
    c.sick = false;
    c.attacksLeft = c.frozen ? 0 : (c.keywords.includes('STORM') ? 2 : 1);
    if (c.frozen) { c.frozen = false; logLine(state, c.name + ' thaws out.'); }
  }
  drawCards(state, hero, 1);
}

function createBattle(opts) {
  const rng = makeRng(opts.seed || 20261219);
  const warden = opts.warden || VB_WARDENS[0];
  const state = {
    rng, warden, mode: opts.mode || 'ladder',
    phase: 'DAY', turn: 1, turnInPhase: 0,
    flipEvery: warden.name === 'VOIDBLOOM SOVEREIGN' ? 2 : 3,
    log: [], fx: [], over: false, won: false, busy: false,
    relics: opts.relics || [], power: opts.power || VB_HERO_POWERS[0],
    player: null, enemy: null, intent: 'The warden watches your first move.',
    selectedHand: -1, selectedAttacker: -1, spellTarget: null, powerTarget: false,
  };
  const playerLife = (opts.playerLife || 30) +
    (state.relics.includes('Dragon Heart') ? 6 : 0);
  state.player = newHero('You', playerLife,
    opts.playerDeck || starterDeckIds(rng), rng);
  state.enemy = newHero(warden.name, opts.enemyLife || warden.life,
    deckForFaction(rng, warden.faction, 30), rng);
  if (state.relics.includes('Mana Bloom')) state.player.maxMana = 1;
  drawCards(state, state.player, 4);
  drawCards(state, state.enemy, 4);
  if (warden.name === 'Sister Aurora') {
    const mirror = instantiate('solaris-7');
    mirror.sick = true; state.enemy.board.push(mirror);
  }
  if (state.relics.includes('Void Seed')) {
    const sprout = instantiate('void-8');
    sprout.name = 'Voidbloom Sprout'; sprout.baseAtk = 2; sprout.baseHp = 2;
    sprout.hp = 2; sprout.cost = 0; sprout.keywords = ['BLOOM'];
    state.player.board.push(sprout);
  }
  startTurn(state, state.player);
  logLine(state, 'Battle vs ' + warden.name + ' — ' + warden.passive);
  logLine(state, 'DAY phase: ☀ cards gain +1 Attack. Eclipse flips every ' +
    state.flipEvery + ' turns.');
  return state;
}

function canAttack(state, hero, creature) {
  return !state.over && creature.attacksLeft > 0 && !creature.sick &&
    effectiveAttack(state, creature, hero) > 0;
}

function legalTargets(state, attackerOwner) {
  const foe = attackerOwner === state.player ? state.enemy : state.player;
  const aegis = foe.board.filter(c => c.keywords.includes('AEGIS'));
  return aegis.length ? aegis : foe.board;
}
function canHitHero(state, attackerOwner) {
  const foe = attackerOwner === state.player ? state.enemy : state.player;
  return !foe.board.some(c => c.keywords.includes('AEGIS'));
}

function attackWith(state, owner, attacker, targetCreature) {
  const foe = owner === state.player ? state.enemy : state.player;
  attacker.attacksLeft -= 1;
  if (attacker.keywords.includes('MIRROR') && targetCreature) {
    attacker.mirrorAtk = effectiveAttack(state, targetCreature, foe);
  }
  const atk = effectiveAttack(state, attacker, owner);
  fx(state, 'lunge', owner === state.player ? 'player' : 'enemy',
     attacker.uid, atk, '⚔ ' + atk);
  if (targetCreature) {
    const excess = atk - Math.max(0, targetCreature.hp);
    damageCreature(state, foe, targetCreature, atk, attacker.name);
    if (attacker.keywords.includes('VENOM')) targetCreature.hp = Math.min(targetCreature.hp, 0);
    if (attacker.keywords.includes('FROST')) targetCreature.frozen = true;
    const back = effectiveAttack(state, targetCreature, foe);
    damageCreature(state, owner, attacker, back, targetCreature.name);
    if (targetCreature.keywords.includes('VENOM')) attacker.hp = Math.min(attacker.hp, 0);
    if (targetCreature.keywords.includes('THORNS')) {
      damageCreature(state, owner, attacker, 2, 'Thorns');
    }
    if (attacker.keywords.includes('PIERCE') && excess > 0) {
      damageHero(state, foe, excess, attacker.name + ' (Pierce)');
    }
  } else {
    damageHero(state, foe, atk, attacker.name);
    if (foe === state.player && state.relics.includes('Thorn Crown')) {
      damageCreature(state, owner, attacker, 2, 'Thorn Crown');
    }
  }
  if (attacker.keywords.includes('DRAIN')) healHero(state, owner, atk);
  sweepDead(state);
  checkEnd(state);
}

function onPlayTriggers(state, hero, creature) {
  const foe = hero === state.player ? state.enemy : state.player;
  if (creature.keywords.includes('BLAZE') && foe.board.length) {
    damageCreature(state, foe, state.rng.pick(foe.board), 2, creature.name + ' (Blaze)');
  }
  if (creature.keywords.includes('VOID') && foe.board.length) {
    const weakest = foe.board.slice().sort((a, b) => a.hp - b.hp)[0];
    weakest.hp = 0;
    logLine(state, creature.name + ' banishes ' + weakest.name + ' into the void.');
  }
  if (hero === state.enemy && state.warden &&
      state.warden.name === 'Thornmother Vex' &&
      !creature.keywords.includes('THORNS')) {
    creature.keywords.push('THORNS');
  }
  sweepDead(state);
}

const SPELL_NEEDS_TARGET = {
  'solaris-11': 'creature', 'umbral-11': 'enemyCreature',
  'ember-11': 'creature', 'void-11': 'enemyCreature',
};

function castSpell(state, hero, card, target) {
  const foe = hero === state.player ? state.enemy : state.player;
  const bonus = (hero === state.enemy && state.warden &&
    state.warden.name === 'Ashkar the Duelist') ? 1 : 0;
  fx(state, 'spell', hero === state.player ? 'player' : 'enemy', 0, 0, card.name);
  logLine(state, hero.name + ' casts ' + card.name + '.');
  switch (card.cardId) {
    case 'solaris-11': damageCreature(state, target.owner, target.creature, 4 + bonus, card.name); break;
    case 'solaris-12': healHero(state, hero, 8); drawCards(state, hero, 2); break;
    case 'umbral-11':
      if (target) target.creature.frozen = true;
      drawCards(state, hero, 1); break;
    case 'umbral-12':
      flipPhase(state, 'Total Eclipse');
      for (const c of foe.board.slice()) damageCreature(state, foe, c, 3 + bonus, card.name);
      break;
    case 'verdant-11':
      for (const c of hero.board) { c.buffAtk += 1; c.buffHp += 1; c.hp += 1; }
      break;
    case 'verdant-12':
      for (const c of foe.board.slice()) damageCreature(state, foe, c, 3 + bonus, card.name);
      break;
    case 'tide-11':
      for (const c of foe.board) c.frozen = true;
      logLine(state, 'Every enemy creature freezes solid.'); break;
    case 'tide-12': {
      if (foe.board.length) {
        const big = foe.board.slice().sort((a, b) =>
          effectiveAttack(state, b, foe) - effectiveAttack(state, a, foe))[0];
        foe.board = foe.board.filter(c => c !== big);
        if (foe.hand.length < 10) foe.hand.push(instantiate(big.cardId));
        logLine(state, big.name + ' is dragged back by the riptide.');
      }
      break;
    }
    case 'ember-11': damageCreature(state, target.owner, target.creature, 5 + bonus, card.name); break;
    case 'ember-12':
      for (const h of [state.player, state.enemy]) {
        for (const c of h.board.slice()) damageCreature(state, h, c, 6 + bonus, card.name);
      }
      break;
    case 'void-11':
      if (target) { target.creature.hp = 0; logLine(state, target.creature.name + ' is banished.'); }
      break;
    case 'void-12':
      for (const c of hero.board) {
        c.buffAtk += 2; c.buffHp += 2; c.hp += 2;
        if (!c.keywords.includes('SWIFT')) c.keywords.push('SWIFT');
        c.sick = false; c.attacksLeft = Math.max(c.attacksLeft, 1);
      }
      break;
    default: logLine(state, card.name + ' fizzles into sparkles.');
  }
  sweepDead(state);
  checkEnd(state);
}

function playFromHand(state, hero, handIndex, target) {
  const card = hero.hand[handIndex];
  if (!card) return false;
  const cost = creatureCost(state, hero, card);
  if (hero.mana < cost) return false;
  if (!card.spell && hero.board.length >= 5) return false;
  hero.mana -= cost;
  hero.hand.splice(handIndex, 1);
  if (card.spell) {
    castSpell(state, hero, card, target);
  } else {
    if (hero === state.player && state.relics.includes('Swift Boots') &&
        !state.swiftBootsUsed) {
      state.swiftBootsUsed = true;
      if (!card.keywords.includes('SWIFT')) card.keywords.push('SWIFT');
      card.sick = false;
    }
    card.attacksLeft = card.sick ? 0 : (card.keywords.includes('STORM') ? 2 : 1);
    hero.board.push(card);
    fx(state, 'summon', hero === state.player ? 'player' : 'enemy', card.uid, 0, card.name);
    logLine(state, hero.name + ' plays ' + card.name + ' (' +
      effectiveAttack(state, card, hero) + '/' + card.hp + ').');
    onPlayTriggers(state, hero, card);
  }
  return true;
}

function useHeroPower(state, hero, target) {
  const power = state.power;
  let cost = power.cost;
  if (hero === state.player && state.relics.includes('Mirror Shard')) cost -= 1;
  if (hero.powerUsed || hero.mana < cost || state.over) return false;
  hero.mana -= cost; hero.powerUsed = true;
  const foe = hero === state.player ? state.enemy : state.player;
  const bonus = state.relics.includes('Storm Sigil') ? 1 : 0;
  fx(state, 'spell', hero === state.player ? 'player' : 'enemy', 0, 0, power.name);
  if (power.name === 'Solar Lance') {
    if (target && target.creature) {
      damageCreature(state, target.owner, target.creature, 2 + bonus, power.name);
    } else damageHero(state, foe, 2 + bonus, power.name);
  } else if (power.name === 'Moon Mend') {
    healHero(state, hero, 4); drawCards(state, hero, 1);
  } else {
    for (const c of foe.board.slice()) damageCreature(state, foe, c, 1 + bonus, power.name);
  }
  sweepDead(state);
  checkEnd(state);
  return true;
}

/* Readable AI: plays its best affordable cards, trades up, goes face
   for lethal, and announces its intent so you can counter it. */
function aiTakeTurn(state) {
  const ai = state.enemy;
  const moves = [];
  let guard = 0;
  while (!state.over && guard++ < 12) {
    const playable = ai.hand
      .map((card, i) => ({ card, i, cost: creatureCost(state, ai, card) }))
      .filter(x => x.cost <= ai.mana && (x.card.spell || ai.board.length < 5))
      .sort((a, b) => (b.card.cost + (b.card.rarity === 'legend' ? 3 : 0)) -
                      (a.card.cost + (a.card.rarity === 'legend' ? 3 : 0)));
    if (!playable.length) break;
    const choice = playable[0];
    let target = null;
    if (choice.card.spell && SPELL_NEEDS_TARGET[choice.card.cardId]) {
      const pool = SPELL_NEEDS_TARGET[choice.card.cardId] === 'enemyCreature'
        ? state.player.board : state.player.board.concat(ai.board);
      if (!pool.length) break;
      const best = pool.slice().sort((a, b) =>
        effectiveAttack(state, b, state.player) - effectiveAttack(state, a, state.player))[0];
      target = { creature: best, owner: state.player.board.includes(best) ? state.player : ai };
    }
    if (choice.card.cardId === 'ember-12' &&
        state.player.board.length < 2 && ai.board.length >= 2) break;
    moves.push(ai.name + ' plays ' + choice.card.name);
    if (!playFromHand(state, ai, choice.i, target)) break;
  }
  guard = 0;
  while (!state.over && guard++ < 14) {
    const attackers = ai.board.filter(c => canAttack(state, ai, c));
    if (!attackers.length) break;
    const attacker = attackers.sort((a, b) =>
      effectiveAttack(state, b, ai) - effectiveAttack(state, a, ai))[0];
    const atk = effectiveAttack(state, attacker, ai);
    const targets = legalTargets(state, ai);
    const lethal = canHitHero(state, ai) && atk >= state.player.life;
    const goodTrade = targets
      .filter(t => atk >= t.hp && effectiveAttack(state, t, state.player) >= 3)
      .sort((a, b) => effectiveAttack(state, b, state.player) -
                      effectiveAttack(state, a, state.player))[0];
    const aegis = targets.find(t => t.keywords.includes('AEGIS'));
    if (lethal) {
      moves.push(attacker.name + ' strikes your hero for lethal');
      attackWith(state, ai, attacker, null);
    } else if (goodTrade) {
      moves.push(attacker.name + ' trades into ' + goodTrade.name);
      attackWith(state, ai, attacker, goodTrade);
    } else if (aegis) {
      moves.push(attacker.name + ' breaks your Aegis');
      attackWith(state, ai, attacker, aegis);
    } else if (canHitHero(state, ai) &&
               (state.player.board.length === 0 || atk <= 3 || state.rng.next() < 0.45)) {
      moves.push(attacker.name + ' hits your hero');
      attackWith(state, ai, attacker, null);
    } else if (targets.length) {
      const t = targets.slice().sort((a, b) => a.hp - b.hp)[0];
      moves.push(attacker.name + ' attacks ' + t.name);
      attackWith(state, ai, attacker, t);
    } else break;
  }
  state.intent = moves.length
    ? 'Warden intent: ' + moves.slice(0, 3).join(' · ') + (moves.length > 3 ? ' · …' : '')
    : 'The warden broods and passes.';
  return moves;
}

function endPlayerTurn(state) {
  if (state.over) return;
  state.selectedHand = -1; state.selectedAttacker = -1;
  state.spellTarget = null; state.powerTarget = false;
  state.turn += 1;
  state.turnInPhase += 1;
  if (state.turnInPhase >= state.flipEvery) flipPhase(state, 'the eclipse turns');
  startTurn(state, state.enemy);
  if (state.warden && state.warden.name === 'Captain Rime' &&
      state.player.board.length) {
    const victim = state.player.board.find(c => !c.frozen);
    if (victim) { victim.frozen = true; logLine(state, 'Captain Rime freezes ' + victim.name + '.'); }
  }
  aiTakeTurn(state);
  if (!state.over) {
    state.turnInPhase += 1;
    if (state.turnInPhase >= state.flipEvery) flipPhase(state, 'the eclipse turns');
    startTurn(state, state.player);
    logLine(state, 'Your turn ' + state.turn + ' — ' + state.phase +
      ' phase, ' + state.player.mana + ' mana.');
  }
}

/* Draft: 15 picks of 1-from-3, rarity-weighted. */
function draftChoices(rng) {
  const weights = { common: 10, rare: 6, epic: 3, legend: 1.4 };
  const bag = [];
  for (const c of VB_CARDS) {
    for (let i = 0; i < Math.round(weights[c.rarity] * 2); i++) bag.push(c);
  }
  const picks = [];
  while (picks.length < 3) {
    const c = rng.pick(bag);
    if (!picks.includes(c)) picks.push(c);
  }
  return picks;
}

/* Roguelike run map: 12 nodes in 6 columns, branching paths. */
function buildRunMap(rng) {
  const types = ['battle', 'battle', 'elite', 'shop', 'heal', 'relic', 'battle'];
  const columns = [];
  for (let col = 0; col < 6; col++) {
    const nodes = [];
    const count = col === 5 ? 1 : 2;
    for (let i = 0; i < count; i++) {
      let type = rng.pick(types);
      if (col === 0) type = 'battle';
      if (col === 5) type = 'boss';
      if (col === 2 && i === 0) type = 'relic';
      if (col === 4 && i === 1) type = 'heal';
      nodes.push({ col, row: i, type, done: false, id: col + '-' + i });
    }
    columns.push(nodes);
  }
  return columns;
}
