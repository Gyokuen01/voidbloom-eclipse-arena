'use strict';
/* Rendering: DOM cards with procedural SVG art, battle table, screens. */

const App = {
  screen: 'title', battle: null, mode: 'ladder',
  ladderUnlocked: 1, ladderBeaten: {},
  draft: null, run: null, vaultFilter: 'ALL',
  lastFxSeen: 0, staged: false,
};

function el(id) { return document.getElementById(id); }
function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function showScreen(name) {
  App.screen = name;
  for (const s of ['title', 'ladder', 'draft', 'run', 'collection', 'battle']) {
    el('screen-' + s).classList.toggle('hidden', s !== name);
  }
}

function keywordChips(keywords) {
  return keywords.map(k => {
    const def = VB_KEYWORDS[k];
    return '<span class="kw-chip" style="color:' + def.color + '">' +
      def.icon + ' ' + k + '</span>';
  }).join('');
}

/* cardLike: a pool card or a live creature instance. */
function cardHTML(cardLike, opts) {
  opts = opts || {};
  const base = VB_CARD_BY_ID[cardLike.cardId || cardLike.id];
  const atk = opts.atk != null ? opts.atk : base.attack;
  const hp = opts.hp != null ? opts.hp : base.health;
  const classes = ['card', 'rarity-' + base.rarity];
  if (base.spell) classes.push('spell-card');
  if (opts.classes) classes.push(opts.classes);
  const phaseTag = base.phase === 'DAY'
    ? '<span class="phase-tag day">☀ DAY</span>'
    : '<span class="phase-tag night">☾ NIGHT</span>';
  const orbs = base.spell
    ? '<span class="cost-orb">' + (opts.cost != null ? opts.cost : base.cost) + '</span>'
    : '<span class="cost-orb">' + (opts.cost != null ? opts.cost : base.cost) + '</span>' +
      '<span class="atk-orb">' + atk + '</span>' +
      '<span class="hp-orb' + (hp < base.health ? ' hurt' : '') + '">' + hp + '</span>';
  return '<div class="' + classes.join(' ') + '" data-uid="' + (cardLike.uid || 0) +
    '" data-card="' + base.id + '" style="border-top-color:' +
    VB_FACTIONS[base.faction].color + '">' +
    '<div class="card-art">' + cardArtSVG(base) + '</div>' +
    phaseTag + orbs +
    '<div class="card-name">' + esc(cardLike.name || base.name) + '</div>' +
    '<div class="card-kw">' + keywordChips(cardLike.keywords || base.keywords) + '</div>' +
    '<div class="card-text">' + esc(base.text) + '</div></div>';
}

function tooltipFor(cardId) {
  const base = VB_CARD_BY_ID[cardId];
  if (!base) return '';
  const f = VB_FACTIONS[base.faction];
  let out = '<b>' + esc(base.name) + '</b> · ' + f.glyph + ' ' + f.name +
    ' · ' + base.phase + ' · ' + base.rarity.toUpperCase() + '<br>' +
    (base.spell ? 'Spell · cost ' + base.cost
      : base.attack + ' Attack / ' + base.health + ' Health · cost ' + base.cost) +
    '<br>' + esc(base.text);
  for (const k of base.keywords) {
    out += '<br><b style="color:' + VB_KEYWORDS[k].color + '">' +
      VB_KEYWORDS[k].icon + ' ' + k + '</b> — ' + VB_KEYWORDS[k].text;
  }
  out += '<br>🌒 Aligned with the ' + base.phase + ' phase: +1 Attack.';
  return out;
}

function bindTooltips(root) {
  root.querySelectorAll('.card[data-card]').forEach(node => {
    node.addEventListener('mouseenter', ev => {
      const tip = el('tooltip');
      tip.innerHTML = tooltipFor(node.dataset.card);
      tip.classList.remove('hidden');
      moveTooltip(ev);
    });
    node.addEventListener('mousemove', moveTooltip);
    node.addEventListener('mouseleave', () => el('tooltip').classList.add('hidden'));
  });
}
function moveTooltip(ev) {
  const tip = el('tooltip');
  const x = Math.min(window.innerWidth - 320, ev.clientX + 18);
  const y = Math.min(window.innerHeight - 190, ev.clientY + 16);
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = Math.max(8, y) + 'px';
}

function renderTitleFan() {
  const fanIds = ['solaris-9', 'umbral-9', 'verdant-9', 'void-9', 'ember-9', 'tide-9'];
  el('title-fan').innerHTML = fanIds.map((id, i) => {
    const rot = (i - 2.5) * 7;
    return '<div style="transform:rotate(' + rot + 'deg)">' +
      cardHTML(VB_CARD_BY_ID[id]) + '</div>';
  }).join('');
}

function renderLadder() {
  el('ladder-grid').innerHTML = VB_WARDENS.map((w, i) => {
    const locked = i + 1 > App.ladderUnlocked;
    const beaten = App.ladderBeaten[w.name];
    return '<div class="warden-card' + (locked ? ' locked' : '') + '">' +
      '<div class="portrait">' + wardenPortraitSVG(w, 128) + '</div>' +
      '<h3>' + esc(w.name) + (beaten ? ' ✓' : '') + '</h3>' +
      '<div class="w-title">' + esc(w.title) + ' · ♥ ' + w.life + '</div>' +
      '<div class="w-passive">' + esc(w.passive) + '</div>' +
      '<div class="w-quote">“' + esc(w.quote) + '”</div>' +
      '<button data-warden="' + i + '"' + (locked ? ' disabled' : '') + '>' +
      (locked ? '🔒 Beat the previous warden' : '⚔ Fight ' + esc(w.name.split(' ')[0])) +
      '</button></div>';
  }).join('');
  el('ladder-grid').querySelectorAll('button[data-warden]').forEach(btn => {
    btn.addEventListener('click', () => startLadderBattle(Number(btn.dataset.warden)));
  });
}

function renderDraft() {
  const d = App.draft;
  el('draft-progress').textContent =
    'Pick 1 of 3 — ' + d.picked.length + ' / 15 drafted · then face a warden';
  el('draft-choices').innerHTML =
    d.choices.map(c => cardHTML(c, { classes: 'playable' })).join('');
  el('draft-choices').querySelectorAll('.card').forEach((node, i) => {
    node.addEventListener('click', () => pickDraftCard(i));
  });
  bindTooltips(el('draft-choices'));
  const counts = {};
  for (const id of d.picked) {
    const f = VB_CARD_BY_ID[id].faction;
    counts[f] = (counts[f] || 0) + 1;
  }
  el('draft-deckbar').textContent = d.picked.length
    ? 'Your draft: ' + Object.keys(counts).map(f =>
        VB_FACTIONS[f].glyph + ' ' + VB_FACTIONS[f].name + ' ×' + counts[f]).join(' · ') +
      ' — ' + d.picked.map(id => VB_CARD_BY_ID[id].name).join(', ')
    : 'Your drafted deck will appear here. Legends are rare — grab them!';
}

const RUN_NODE_META = {
  battle: { icon: '⚔', label: 'Battle' },
  elite: { icon: '☠', label: 'ELITE' },
  shop: { icon: '◆', label: 'Shop' },
  heal: { icon: '♥', label: 'Rest' },
  relic: { icon: '◐', label: 'Relic' },
  boss: { icon: '🌒', label: 'BOSS' },
};

function renderRun() {
  const run = App.run;
  el('run-status').textContent =
    '♥ ' + run.life + '/' + run.maxLife + ' · ◆ ' + run.gold + ' gold · ' +
    'deck ' + run.deck.length + ' cards · relics: ' +
    (run.relics.length ? run.relics.join(', ') : 'none yet');
  el('run-map').innerHTML = run.map.map((col, ci) =>
    '<div class="run-col">' + col.map(node => {
      const meta = RUN_NODE_META[node.type];
      const available = ci === run.col && !node.done;
      const cls = 'run-node' + (node.type === 'boss' ? ' boss' : '') +
        (node.done ? ' done' : available ? ' available' : ' locked');
      return '<button class="' + cls + '" data-node="' + node.id + '">' +
        '<span class="node-icon">' + meta.icon + '</span>' + meta.label +
        (node.done ? '<br>✓' : '') + '</button>';
    }).join('') + '</div>').join('');
  el('run-map').querySelectorAll('button[data-node]').forEach(btn => {
    btn.addEventListener('click', () => chooseRunNode(btn.dataset.node));
  });
}

function renderVault() {
  const filters = ['ALL'].concat(Object.keys(VB_FACTIONS));
  el('vault-filters').innerHTML = filters.map(f =>
    '<button class="filter-btn' + (App.vaultFilter === f ? ' active' : '') +
    '" data-filter="' + f + '">' +
    (f === 'ALL' ? 'All 72' : VB_FACTIONS[f].glyph + ' ' + VB_FACTIONS[f].name) +
    '</button>').join('');
  el('vault-filters').querySelectorAll('button[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      App.vaultFilter = btn.dataset.filter; renderVault();
    });
  });
  el('keyword-strip').innerHTML = VB_KEYWORD_NAMES.map(k =>
    '<span class="kw-chip" style="color:' + VB_KEYWORDS[k].color + '" title="' +
    esc(VB_KEYWORDS[k].text) + '">' + VB_KEYWORDS[k].icon + ' ' + k + '</span>').join('');
  const cards = VB_CARDS.filter(c =>
    App.vaultFilter === 'ALL' || c.faction === App.vaultFilter);
  el('vault-grid').innerHTML = cards.map(c => cardHTML(c)).join('');
  bindTooltips(el('vault-grid'));
}

function manaHTML(hero) {
  let gems = '';
  for (let i = 0; i < hero.maxMana; i++) {
    gems += '<span class="mana-gem' + (i < hero.mana ? '' : ' spent') + '"></span>';
  }
  return '<span class="mana-label">◆ ' + hero.mana + '/' + hero.maxMana + '</span>' +
    '<span class="mana-row">' + gems + '</span>';
}

function heroBarHTML(state, hero, isPlayer) {
  const warden = state.warden;
  const portrait = isPlayer
    ? wardenPortraitSVG({ hue: 160, life: 30 }, 52)
    : wardenPortraitSVG(warden, 52);
  const sub = isPlayer
    ? 'Eclipsebound · ' + state.power.icon + ' ' + state.power.name
    : warden.title + ' · ' + warden.passive;
  let actions = '';
  if (isPlayer) {
    let powerCost = state.power.cost;
    if (state.relics.includes('Mirror Shard')) powerCost -= 1;
    const canPower = !hero.powerUsed && hero.mana >= powerCost && !state.over;
    actions =
      '<button id="btn-power" class="power-btn"' + (canPower ? '' : ' disabled') + '>' +
      state.power.icon + ' ' + state.power.name + ' · ◆' + powerCost +
      '<small>' + esc(state.power.text) + '</small></button>' +
      '<button id="btn-endturn" class="endturn-btn">END TURN ⏭</button>';
  }
  return '<div class="hero-portrait">' + portrait + '</div>' +
    '<div><div class="hero-name">' + esc(hero.name) + '</div>' +
    '<div class="hero-sub">' + esc(sub) + '</div></div>' +
    manaHTML(hero) +
    '<span class="deck-count">🂠 ' + hero.deck.length + ' · ✋ ' + hero.hand.length + '</span>' +
    actions +
    '<div class="life-orb"><b>' + hero.life + '</b><span>LIFE</span></div>';
}

function boardHTML(state, hero, isPlayer) {
  const foe = isPlayer ? state.enemy : state.player;
  let out = '';
  hero.board.forEach(creature => {
    const classes = [];
    if (isAligned(state, creature)) classes.push('aligned');
    if (creature.frozen) classes.push('frozen-card');
    if (isPlayer && canAttack(state, hero, creature)) classes.push('ready');
    if (isPlayer && creature.sick) classes.push('sick');
    if (state.selectedAttacker === creature.uid) classes.push('selected');
    const targeting = (state.selectedAttacker > 0 && !isPlayer) ||
      (state.spellTarget && spellCanTarget(state, hero, creature)) ||
      (state.powerTarget && !isPlayer);
    if (targeting && (!state.selectedAttacker || state.spellTarget ||
        legalTargets(state, state.player).includes(creature))) {
      classes.push('targetable');
    }
    out += cardHTML(creature, {
      atk: effectiveAttack(state, creature, hero),
      hp: creature.hp,
      cost: creature.cost,
      classes: classes.join(' '),
    });
  });
  for (let i = hero.board.length; i < 5; i++) {
    out += '<div class="board-slot-empty">' + (isPlayer ? '✦' : '☾') + '</div>';
  }
  return out;
}

function spellCanTarget(state, owner, creature) {
  const need = SPELL_NEEDS_TARGET[state.spellTarget.cardId];
  if (need === 'enemyCreature') return owner === state.enemy;
  return true;
}

function handHTML(state) {
  const hero = state.player;
  return hero.hand.map((card, i) => {
    const cost = creatureCost(state, hero, card);
    const playable = cost <= hero.mana && !state.over &&
      (card.spell || hero.board.length < 5);
    const classes = [playable ? 'playable' : 'unplayable'];
    if (state.selectedHand === i) classes.push('selected');
    if (isAligned(state, card)) classes.push('aligned');
    return '<div data-hand="' + i + '">' + cardHTML(card, {
      cost, classes: classes.join(' '),
    }) + '</div>';
  }).join('');
}

function renderBattle() {
  const state = App.battle;
  if (!state) return;
  document.getElementById('app').className =
    state.phase === 'DAY' ? 'phase-day' : 'phase-night';
  el('eclipse-dial').innerHTML = eclipseRingSVG(state.phase, state.turnInPhase);
  const flipsIn = state.flipEvery - state.turnInPhase;
  el('phase-banner').innerHTML =
    (state.phase === 'DAY' ? '☀ DAY PHASE' : '☾ NIGHT PHASE') +
    '<br>' + (state.phase === 'DAY' ? '☀' : '☾') + ' cards gain +1 Attack' +
    '<br>🌒 Eclipse flips in ' + flipsIn + (flipsIn === 1 ? ' turn!' : ' turns');
  el('intent-box').textContent = '👁 ' + state.intent;
  el('relic-box').innerHTML = state.relics.length
    ? 'Relics: ' + state.relics.map(name => {
        const r = VB_RELICS.find(x => x.name === name);
        return r ? r.icon + ' ' + name : name;
      }).join('<br>')
    : 'Mode: ' + state.mode.toUpperCase() + '<br>Turn ' + state.turn;
  el('battle-log').innerHTML =
    state.log.slice(-26).map(line => '<div>' + esc(line) + '</div>').join('');
  el('battle-log').scrollTop = el('battle-log').scrollHeight;

  el('enemy-hero').innerHTML = heroBarHTML(state, state.enemy, false);
  el('player-hero').innerHTML = heroBarHTML(state, state.player, true);
  el('enemy-hero').classList.toggle('targetable',
    (state.selectedAttacker > 0 && canHitHero(state, state.player)) ||
    state.powerTarget);
  el('enemy-hand').innerHTML =
    state.enemy.hand.map(() => '<div class="card-back">◐</div>').join('');
  el('enemy-board').innerHTML = boardHTML(state, state.enemy, false);
  el('player-board').innerHTML = boardHTML(state, state.player, true);
  el('player-hand').innerHTML = handHTML(state);
  el('arena-mid-label').textContent =
    '🌒 ECLIPSE ARENA · ' + state.phase + ' · TURN ' + state.turn +
    ' · ' + VB_CARDS.length + ' CARDS · ' + VB_KEYWORD_NAMES.length + ' KEYWORDS';

  const endBtn = el('btn-endturn');
  if (endBtn) endBtn.addEventListener('click', onEndTurn);
  const powerBtn = el('btn-power');
  if (powerBtn) powerBtn.addEventListener('click', onHeroPower);
  el('enemy-hero').onclick = () => onEnemyHeroClick();
  el('player-hand').querySelectorAll('[data-hand]').forEach(node => {
    node.addEventListener('click', () => onHandClick(Number(node.dataset.hand)));
  });
  el('player-board').querySelectorAll('.card').forEach(node => {
    node.addEventListener('click', () => onOwnCreatureClick(Number(node.dataset.uid)));
  });
  el('enemy-board').querySelectorAll('.card').forEach(node => {
    node.addEventListener('click', () => onEnemyCreatureClick(Number(node.dataset.uid)));
  });
  bindTooltips(el('screen-battle'));
  playPendingFx(state);
}

/* Floating damage numbers, particles, eclipse flash, sounds. */
function playPendingFx(state) {
  const layer = el('fx-layer');
  for (const item of state.fx) {
    if (item.id <= App.lastFxSeen) continue;
    App.lastFxSeen = item.id;
    if (item.kind === 'eclipse') {
      const flash = el('eclipse-flash');
      flash.classList.remove('flash'); void flash.offsetWidth;
      flash.classList.add('flash');
      document.querySelectorAll('#screen-battle .card').forEach((node, i) => {
        node.style.animationDelay = (i * 55) + 'ms';
        node.classList.add('flip-wave');
      });
      VBSound.play('eclipse');
      spawnFloat(layer, 50, 42, '🌒 ECLIPSE → ' + item.text, 'info');
    } else if (item.kind === 'damage' || item.kind === 'heal') {
      const pos = fxPosition(item);
      spawnFloat(layer, pos.x, pos.y, item.text,
        item.kind === 'heal' ? 'heal' : '');
      spawnParticles(layer, pos.x, pos.y,
        item.kind === 'heal' ? '#58d977' : '#ff5c7a');
      VBSound.play(item.kind);
    } else if (item.kind === 'lunge') {
      const node = document.querySelector(
        '#screen-battle .card[data-uid="' + item.uid + '"]');
      if (node) node.classList.add('lunging');
      VBSound.play('attack');
    } else if (item.kind === 'summon') {
      const node = document.querySelector(
        '#screen-battle .card[data-uid="' + item.uid + '"]');
      if (node) node.classList.add('summoned');
      VBSound.play('summon');
    } else if (item.kind === 'spell') {
      spawnFloat(layer, 50, 46, '✦ ' + item.text, 'info');
      VBSound.play('spell');
    } else if (item.kind === 'death') {
      VBSound.play('death');
    } else if (item.kind === 'victory' || item.kind === 'defeat') {
      VBSound.play(item.kind);
    }
  }
  state.fx = state.fx.filter(item => item.id > App.lastFxSeen - 40);
}

function fxPosition(item) {
  const node = item.uid
    ? document.querySelector('#screen-battle .card[data-uid="' + item.uid + '"]')
    : document.querySelector(item.side === 'player' ? '#player-hero' : '#enemy-hero');
  if (!node) return { x: 50, y: 50 };
  const rect = node.getBoundingClientRect();
  return {
    x: ((rect.left + rect.width / 2) / window.innerWidth) * 100,
    y: ((rect.top + rect.height / 2) / window.innerHeight) * 100,
  };
}

function spawnFloat(layer, xPct, yPct, text, cls) {
  const node = document.createElement('div');
  node.className = 'fx-float ' + (cls || '');
  node.textContent = text;
  node.style.left = xPct + '%';
  node.style.top = yPct + '%';
  layer.appendChild(node);
  setTimeout(() => node.remove(), 1300);
}

function spawnParticles(layer, xPct, yPct, color) {
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = xPct + '%';
    p.style.top = yPct + '%';
    p.style.background = color;
    const angle = (i / 14) * Math.PI * 2;
    const dist = 46 + (i % 5) * 17;
    p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    layer.appendChild(p);
    setTimeout(() => p.remove(), 1000);
  }
}

function renderEndOverlay(state, extra) {
  const won = state.won;
  const overlay = el('overlay-end');
  overlay.innerHTML =
    '<div class="end-panel ' + (won ? 'victory' : 'defeat') + '">' +
    '<div class="end-word">' + (won ? '🏆 VICTORY' : '☾ DEFEAT') + '</div>' +
    '<div class="end-sub">' + (won
      ? 'The eclipse bows. ' + esc(state.warden.name) + ' is beaten!'
      : esc(state.warden.name) + ' claims the arena… this time.') + '</div>' +
    '<div class="end-stats">Turns: ' + state.turn +
    ' · Your life: ' + Math.max(0, state.player.life) + '/' + state.player.maxLife +
    ' · Warden life: ' + Math.max(0, state.enemy.life) + '/' + state.enemy.maxLife +
    '<br>Creatures lost: ' + state.player.graveyard.length +
    ' · Warden creatures destroyed: ' + state.enemy.graveyard.length +
    (extra ? '<br>' + extra : '') + '</div>' +
    '<div class="end-actions">' +
    '<button class="menu-btn gold" id="end-again">↻ Play again</button>' +
    '<button class="menu-btn violet" id="end-modes">◐ Change mode</button>' +
    '<button class="menu-btn ghost" id="end-title">⌂ Title screen</button>' +
    '</div></div>';
  overlay.classList.remove('hidden');
  el('end-again').addEventListener('click', () => {
    overlay.classList.add('hidden'); restartCurrentMode();
  });
  el('end-modes').addEventListener('click', () => {
    overlay.classList.add('hidden'); showScreen('title');
  });
  el('end-title').addEventListener('click', () => {
    overlay.classList.add('hidden'); showScreen('title');
  });
}
