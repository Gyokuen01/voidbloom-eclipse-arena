'use strict';
/* Game flow: title, ladder, draft, roguelike run, battle input, keys. */

function seedNow() {
  return (Date.now() % 2147483647) || 20261219;
}

function beginBattle(opts) {
  App.battle = createBattle(opts);
  App.lastFxSeen = 0;
  App.battleOpts = opts;
  showScreen('battle');
  renderBattle();
  document.querySelectorAll('#player-hand .card').forEach((node, i) => {
    node.style.animationDelay = (i * 70) + 'ms';
    node.classList.add('dealt');
  });
  VBSound.play('deal');
}

function startLadderBattle(index) {
  App.mode = 'ladder';
  App.ladderIndex = index;
  beginBattle({ mode: 'ladder', warden: VB_WARDENS[index], seed: seedNow() + index });
}

function startDraft() {
  App.mode = 'draft';
  App.draft = { rng: makeRng(seedNow()), picked: [], choices: [] };
  App.draft.choices = draftChoices(App.draft.rng);
  showScreen('draft');
  renderDraft();
}

function pickDraftCard(index) {
  const d = App.draft;
  const card = d.choices[index];
  d.picked.push(card.id);
  VBSound.play('summon');
  if (d.picked.length >= 15) {
    const deck = d.picked.concat(d.picked);
    const warden = VB_WARDENS[2 + d.rng.int(5)];
    beginBattle({
      mode: 'draft', warden, seed: seedNow(),
      playerDeck: makeRng(seedNow()).shuffle(deck),
    });
    logLine(App.battle, 'Draft complete: 15 picks, 30-card deck vs ' + warden.name + '.');
    renderBattle();
    return;
  }
  d.choices = draftChoices(d.rng);
  renderDraft();
}

function startRun() {
  App.mode = 'run';
  const rng = makeRng(seedNow());
  App.run = {
    rng, map: buildRunMap(rng), col: 0, life: 30, maxLife: 30,
    gold: 60, deck: starterDeckIds(rng), relics: [], node: null,
    battlesWon: 0,
  };
  showScreen('run');
  renderRun();
  el('run-panel').innerHTML =
    '❀ A 12-node climb: battles, elites, a shop, rest, relics and the ' +
    '<b>VOIDBLOOM SOVEREIGN</b>. Your life and deck carry between fights. ' +
    'Pick a glowing node.';
}

function runWardenFor(node) {
  const run = App.run;
  if (node.type === 'boss') return VB_WARDENS[7];
  if (node.type === 'elite') return VB_WARDENS[4 + run.rng.int(3)];
  return VB_WARDENS[Math.min(6, run.col + run.rng.int(2))];
}

function chooseRunNode(nodeId) {
  const run = App.run;
  const node = run.map.flat().find(n => n.id === nodeId);
  if (!node || node.done || node.col !== run.col) return;
  run.node = node;
  VBSound.play('click');
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const warden = runWardenFor(node);
    beginBattle({
      mode: 'run', warden, seed: seedNow() + node.col * 31,
      playerDeck: makeRng(seedNow()).shuffle(run.deck.slice()),
      playerLife: run.life, relics: run.relics.slice(),
      enemyLife: node.type === 'elite' ? warden.life + 6 : warden.life,
    });
    App.battle.player.maxLife = run.maxLife +
      (run.relics.includes('Dragon Heart') ? 6 : 0);
    logLine(App.battle, 'Run node: ' + node.type.toUpperCase() +
      ' — win to advance, lose and the run ends.');
    renderBattle();
  } else if (node.type === 'heal') {
    run.life = Math.min(run.maxLife, run.life + 10);
    finishRunNode('♥ You rest under a blooming eclipse. Heal 10 → ' +
      run.life + '/' + run.maxLife + '.');
  } else if (node.type === 'relic') {
    const options = VB_RELICS.filter(r => !run.relics.includes(r.name));
    const offers = [];
    while (offers.length < 3 && options.length) {
      const r = run.rng.pick(options);
      if (!offers.includes(r)) offers.push(r);
    }
    el('run-panel').innerHTML = '<b>◐ Choose a relic:</b><br>' + offers.map(r =>
      '<button class="menu-btn violet" data-relic="' + esc(r.name) + '">' +
      r.icon + ' ' + esc(r.name) + '<small>' + esc(r.text) + '</small></button>'
    ).join('');
    el('run-panel').querySelectorAll('button[data-relic]').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.relic;
        run.relics.push(name);
        if (name === 'Dragon Heart') {
          run.maxLife += 6; run.life = Math.min(run.maxLife, run.life + 6);
        }
        finishRunNode('◐ Relic claimed: <b>' + esc(name) + '</b>.');
      });
    });
  } else if (node.type === 'shop') {
    const offers = draftChoices(run.rng);
    el('run-panel').innerHTML =
      '<b>◆ Eclipse Shop</b> — ◆ ' + run.gold + ' gold. Cards cost 40, heal 8 costs 30.<br>' +
      offers.map(c =>
        '<button class="menu-btn gold" data-buy="' + c.id + '">' +
        VB_FACTIONS[c.faction].glyph + ' ' + esc(c.name) +
        '<small>' + c.rarity + ' · ◆40</small></button>').join('') +
      '<button class="menu-btn bloom" data-buy="heal">♥ Heal 8<small>◆30</small></button>' +
      '<button class="menu-btn ghost" data-buy="leave">Leave shop</button>';
    el('run-panel').querySelectorAll('button[data-buy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const what = btn.dataset.buy;
        if (what === 'leave') { finishRunNode('◆ You leave the shop.'); return; }
        if (what === 'heal') {
          if (run.gold < 30) { el('run-panel').innerHTML = 'Not enough gold!'; return; }
          run.gold -= 30;
          run.life = Math.min(run.maxLife, run.life + 8);
          finishRunNode('♥ Healed to ' + run.life + '/' + run.maxLife + '.');
          return;
        }
        if (run.gold < 40) { el('run-panel').innerHTML = 'Not enough gold!'; return; }
        run.gold -= 40;
        run.deck.push(what);
        finishRunNode('◆ Added <b>' + esc(VB_CARD_BY_ID[what].name) +
          '</b> to your run deck (' + run.deck.length + ' cards).');
      });
    });
  }
}

function finishRunNode(message) {
  const run = App.run;
  if (run.node) run.node.done = true;
  run.col += 1;
  showScreen('run');
  renderRun();
  if (run.col >= run.map.length) {
    el('run-panel').innerHTML =
      '🏆 <b>RUN COMPLETE!</b> You beat the VOIDBLOOM SOVEREIGN with ' +
      run.life + ' life, ' + run.battlesWon + ' battles won, relics: ' +
      (run.relics.join(', ') || 'none') + '. ' +
      '<button class="menu-btn gold" onclick="startRun()">↻ New run</button>';
    VBSound.play('victory');
  } else {
    el('run-panel').innerHTML = message + ' Choose the next glowing node.';
  }
}

function afterBattleEnd() {
  const state = App.battle;
  let extra = '';
  if (App.mode === 'ladder' && state.won) {
    App.ladderBeaten[state.warden.name] = true;
    App.ladderUnlocked = Math.min(8, Math.max(App.ladderUnlocked, App.ladderIndex + 2));
    extra = App.ladderIndex >= 7
      ? '👑 LADDER COMPLETE — you beat all 8 wardens!'
      : '🔓 Unlocked: ' + VB_WARDENS[App.ladderIndex + 1].name + '!';
    saveProgress();
  }
  if (App.mode === 'run' && App.run) {
    const run = App.run;
    if (state.won) {
      run.life = Math.max(1, state.player.life -
        (run.relics.includes('Dragon Heart') ? 6 : 0));
      run.battlesWon += 1;
      const reward = run.node && run.node.type === 'elite' ? 70 : 45;
      run.gold += reward;
      extra = '◆ +' + reward + ' gold · life carries over: ' + run.life +
        '/' + run.maxLife + '. Close this to pick a reward card.';
      App.pendingRunReward = true;
    } else {
      extra = '☾ The run ends at column ' + (run.col + 1) + ' with ' +
        run.battlesWon + ' battles won.';
      App.pendingRunReward = false;
    }
  }
  setTimeout(() => renderEndOverlay(state, extra), 650);
}

function restartCurrentMode() {
  if (App.mode === 'ladder') { showScreen('ladder'); renderLadder(); }
  else if (App.mode === 'draft') startDraft();
  else if (App.mode === 'run') {
    if (App.pendingRunReward && App.battle && App.battle.won) {
      offerRunReward();
    } else startRun();
  } else showScreen('title');
}

function offerRunReward() {
  const run = App.run;
  App.pendingRunReward = false;
  if (run.node) run.node.done = true;
  run.col += 1;
  showScreen('run');
  renderRun();
  if (run.col >= run.map.length) { finishRunNode(''); return; }
  const offers = draftChoices(run.rng);
  el('run-panel').innerHTML = '<b>🏆 Victory reward — add 1 card to your deck:</b><br>' +
    offers.map(c =>
      '<button class="menu-btn gold" data-reward="' + c.id + '">' +
      VB_FACTIONS[c.faction].glyph + ' ' + esc(c.name) +
      '<small>' + c.rarity + ' · cost ' + c.cost + '</small></button>').join('') +
    '<button class="menu-btn ghost" data-reward="skip">Skip</button>';
  el('run-panel').querySelectorAll('button[data-reward]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.reward !== 'skip') run.deck.push(btn.dataset.reward);
      renderRun();
      el('run-panel').innerHTML = 'Deck: ' + run.deck.length +
        ' cards · ♥ ' + run.life + '/' + run.maxLife +
        ' · ◆ ' + run.gold + ' gold. Choose the next glowing node.';
    });
  });
}

function saveProgress() {
  try {
    localStorage.setItem('voidbloom-ladder', JSON.stringify({
      unlocked: App.ladderUnlocked, beaten: App.ladderBeaten,
    }));
  } catch (e) { /* storage unavailable: progress stays in memory */ }
}
function loadProgress() {
  try {
    const raw = localStorage.getItem('voidbloom-ladder');
    if (raw) {
      const data = JSON.parse(raw);
      App.ladderUnlocked = data.unlocked || 1;
      App.ladderBeaten = data.beaten || {};
    }
  } catch (e) { /* fresh start */ }
}

/* ---------- battle input ---------- */
function onHandClick(index) {
  const state = App.battle;
  if (!state || state.over) return;
  const card = state.player.hand[index];
  if (!card) return;
  const cost = creatureCost(state, state.player, card);
  if (cost > state.player.mana) {
    logLine(state, 'Not enough mana for ' + card.name + ' (needs ' + cost + ').');
    renderBattle(); return;
  }
  if (!card.spell && state.player.board.length >= 5) {
    logLine(state, 'Your board is full (5 creatures).');
    renderBattle(); return;
  }
  if (card.spell && SPELL_NEEDS_TARGET[card.cardId]) {
    state.selectedHand = index;
    state.spellTarget = card;
    state.selectedAttacker = -1; state.powerTarget = false;
    logLine(state, 'Choose a target for ' + card.name + ' (Esc to cancel).');
    renderBattle(); return;
  }
  state.selectedHand = -1; state.spellTarget = null;
  if (playFromHand(state, state.player, index, null)) {
    renderBattle();
    if (state.over) afterBattleEnd();
  }
}

function onOwnCreatureClick(uid) {
  const state = App.battle;
  if (!state || state.over) return;
  const creature = state.player.board.find(c => c.uid === uid);
  if (!creature) return;
  if (state.spellTarget) {
    if (!spellCanTarget(state, state.player, creature)) return;
    const index = state.selectedHand;
    const card = state.spellTarget;
    state.spellTarget = null; state.selectedHand = -1;
    playFromHand(state, state.player, index,
      { creature, owner: state.player });
    logLine(state, card.name + ' targets ' + creature.name + '.');
    renderBattle();
    if (state.over) afterBattleEnd();
    return;
  }
  if (canAttack(state, state.player, creature)) {
    state.selectedAttacker =
      state.selectedAttacker === uid ? -1 : uid;
    state.powerTarget = false;
    VBSound.play('click');
    renderBattle();
  } else {
    logLine(state, creature.name + (creature.sick
      ? ' just arrived — SWIFT creatures attack at once.'
      : ' cannot attack now.'));
    renderBattle();
  }
}

function onEnemyCreatureClick(uid) {
  const state = App.battle;
  if (!state || state.over) return;
  const creature = state.enemy.board.find(c => c.uid === uid);
  if (!creature) return;
  if (state.spellTarget) {
    if (!spellCanTarget(state, state.enemy, creature)) return;
    const index = state.selectedHand;
    state.spellTarget = null; state.selectedHand = -1;
    playFromHand(state, state.player, index,
      { creature, owner: state.enemy });
    renderBattle();
    if (state.over) afterBattleEnd();
    return;
  }
  if (state.powerTarget) {
    state.powerTarget = false;
    useHeroPower(state, state.player, { creature, owner: state.enemy });
    renderBattle();
    if (state.over) afterBattleEnd();
    return;
  }
  if (state.selectedAttacker > 0) {
    const attacker = state.player.board.find(c => c.uid === state.selectedAttacker);
    if (!attacker) { state.selectedAttacker = -1; renderBattle(); return; }
    if (!legalTargets(state, state.player).includes(creature)) {
      logLine(state, '⛨ AEGIS blocks you — attack the guardian first!');
      renderBattle(); return;
    }
    state.selectedAttacker = -1;
    attackWith(state, state.player, attacker, creature);
    renderBattle();
    if (state.over) afterBattleEnd();
  }
}

function onEnemyHeroClick() {
  const state = App.battle;
  if (!state || state.over) return;
  if (state.powerTarget) {
    state.powerTarget = false;
    useHeroPower(state, state.player, null);
    renderBattle();
    if (state.over) afterBattleEnd();
    return;
  }
  if (state.selectedAttacker > 0) {
    if (!canHitHero(state, state.player)) {
      logLine(state, '⛨ AEGIS protects the warden — break the guardian first!');
      renderBattle(); return;
    }
    const attacker = state.player.board.find(c => c.uid === state.selectedAttacker);
    state.selectedAttacker = -1;
    if (attacker) attackWith(state, state.player, attacker, null);
    renderBattle();
    if (state.over) afterBattleEnd();
  }
}

function onHeroPower() {
  const state = App.battle;
  if (!state || state.over) return;
  if (state.power.name === 'Solar Lance') {
    state.powerTarget = true;
    state.selectedAttacker = -1; state.spellTarget = null;
    logLine(state, 'Solar Lance: click an enemy creature or the warden.');
    renderBattle(); return;
  }
  useHeroPower(state, state.player, null);
  renderBattle();
  if (state.over) afterBattleEnd();
}

function onEndTurn() {
  const state = App.battle;
  if (!state || state.over) return;
  VBSound.play('click');
  endPlayerTurn(state);
  renderBattle();
  if (state.over) afterBattleEnd();
}

document.addEventListener('keydown', ev => {
  if (App.screen !== 'battle' || !App.battle) return;
  const state = App.battle;
  if (ev.key === 'Escape') {
    state.selectedHand = -1; state.selectedAttacker = -1;
    state.spellTarget = null; state.powerTarget = false;
    renderBattle();
  } else if (ev.key === ' ') {
    ev.preventDefault(); onEndTurn();
  } else if (/^[1-9]$/.test(ev.key)) {
    onHandClick(Number(ev.key) - 1);
  }
});

/* ---------- staged showcase states (also reachable in normal play) --- */
function stageCoverBattle() {
  App.mode = 'ladder'; App.ladderIndex = 7; App.staged = true;
  const state = createBattle({
    mode: 'ladder', warden: VB_WARDENS[7], seed: 20261219,
    relics: ['Eclipse Lens', 'Void Seed'],
  });
  App.battle = state; App.lastFxSeen = 0;
  const put = (hero, id, hp, sick) => {
    const c = instantiate(id);
    if (hp) c.hp = hp;
    c.sick = !!sick;
    c.attacksLeft = sick ? 0 : 1;
    hero.board.push(c); return c;
  };
  state.player.board = []; state.enemy.board = [];
  put(state.player, 'solaris-9');            // Crown of the First Sun
  put(state.player, 'verdant-9');            // Worldroot Avatar
  put(state.player, 'ember-9', 5);           // Ashen Dragon, hurt
  put(state.player, 'umbral-9');             // Queen of the Hollow Moon
  put(state.enemy, 'void-9');                // The Unwritten God
  put(state.enemy, 'void-10', 6);            // Eclipse Sovereign, hurt
  put(state.enemy, 'tide-9');                // Leviathan
  put(state.enemy, 'umbral-10');             // Nightfall Colossus
  state.player.hand = ['void-12', 'solaris-10', 'ember-12', 'tide-10', 'verdant-10']
    .map(instantiate);
  state.enemy.hand = [1, 2, 3, 4, 5].map(() => instantiate('void-3'));
  state.player.life = 23; state.enemy.life = 18;
  state.player.mana = 7; state.player.maxMana = 9;
  state.enemy.mana = 5; state.enemy.maxMana = 9;
  state.phase = 'NIGHT'; state.turn = 9; state.turnInPhase = 1;
  state.intent = 'Warden intent: Eclipse Sovereign hits your hero · ' +
    'Nightfall Colossus breaks your Aegis · phase flips NEXT TURN';
  logLine(state, '🌒 ECLIPSE FLIP — the arena turns to NIGHT. Aligned cards surge.');
  logLine(state, 'Ashen Dragon deals 9 to Eclipse Sovereign.');
  logLine(state, 'Queen of the Hollow Moon drains 6 — you heal 6.');
  showScreen('battle');
  renderBattle();
  const flash = el('eclipse-flash');
  flash.classList.add('flash');
  spawnFloat(el('fx-layer'), 50, 40, '🌒 ECLIPSE → NIGHT', 'info');
  spawnFloat(el('fx-layer'), 66, 30, '-9', '');
  spawnFloat(el('fx-layer'), 36, 62, '+6', 'heal');
}

function stageEndScreens() {
  App.staged = true;
  const state = createBattle({
    mode: 'ladder', warden: VB_WARDENS[7], seed: 424242,
  });
  App.battle = state;
  state.turn = 12; state.player.life = 14; state.enemy.life = 0;
  state.won = true; state.over = true;
  showScreen('battle');
  renderBattle();
  renderEndOverlay(state,
    '👑 LADDER COMPLETE — all 8 wardens beaten! · ' +
    '☾ Defeat screen: same panel in crimson — “DEFEAT”, run stats, retry.');
}

function boot() {
  loadProgress();
  renderTitleFan();
  el('btn-ladder').addEventListener('click', () => {
    VBSound.play('click'); showScreen('ladder'); renderLadder();
  });
  el('btn-draft').addEventListener('click', () => { VBSound.play('click'); startDraft(); });
  el('btn-run').addEventListener('click', () => { VBSound.play('click'); startRun(); });
  el('btn-collection').addEventListener('click', () => {
    VBSound.play('click'); showScreen('collection'); renderVault();
  });
  el('btn-help').addEventListener('click', () =>
    el('overlay-help').classList.remove('hidden'));
  el('btn-help-close').addEventListener('click', () =>
    el('overlay-help').classList.add('hidden'));
  el('btn-sound').addEventListener('click', ev => {
    VBSound.muted = !VBSound.muted;
    ev.target.textContent = VBSound.muted ? '🔇 Sound off' : '🔊 Sound on';
  });
  el('btn-flee').addEventListener('click', () => {
    el('overlay-end').classList.add('hidden');
    showScreen('title');
  });
  document.querySelectorAll('[data-back]').forEach(btn => {
    btn.addEventListener('click', () => showScreen('title'));
  });
  const hash = window.location.hash;
  if (hash === '#shot-cover') stageCoverBattle();
  else if (hash === '#shot-end') stageEndScreens();
  else if (hash === '#shot-draft') {
    App.draft = { rng: makeRng(777), picked: [], choices: [] };
    App.draft.picked = ['solaris-9', 'umbral-9', 'verdant-5', 'ember-9',
      'tide-9', 'void-8', 'solaris-5', 'umbral-6'];
    App.draft.choices = [VB_CARD_BY_ID['void-9'], VB_CARD_BY_ID['ember-10'],
      VB_CARD_BY_ID['tide-10']];
    showScreen('draft'); renderDraft();
  } else if (hash === '#shot-ladder') {
    App.ladderUnlocked = 8;
    App.ladderBeaten = { 'Pippa Dawnbell': true, 'Thornmother Vex': true };
    showScreen('ladder'); renderLadder();
  } else if (hash === '#shot-run') {
    startRun();
    App.run.col = 2; App.run.gold = 115; App.run.life = 24;
    App.run.relics = ['Eclipse Lens', 'Thorn Crown'];
    App.run.map[0].forEach(n => { n.done = true; });
    App.run.map[1].forEach(n => { n.done = true; });
    renderRun();
    el('run-panel').innerHTML =
      '❀ Column 3 of 6 · ♥ 24/30 · ◆ 115 gold · relics: Eclipse Lens, ' +
      'Thorn Crown. Pick a glowing node — the BOSS waits at the end.';
  } else {
    showScreen('title');
  }
}

document.addEventListener('DOMContentLoaded', boot);
