'use strict';
/* Voidbloom Eclipse Arena — card pool, keywords, wardens, relics.
   72 unique cards: 6 factions x 12 (10 creatures + 2 spells each).
   Every card has a Day face and a Night face: the Eclipse flips the
   arena every 3 turns and aligned cards gain their eclipse bonus. */

const VB_KEYWORDS = {
  AEGIS:   { icon: '⛨', color: '#ffd76a', text: 'Enemies must attack this first.' },
  SWIFT:   { icon: '»', color: '#7df0ff', text: 'Can attack the turn it is played.' },
  DRAIN:   { icon: '♥', color: '#ff7d9c', text: 'Damage it deals heals your hero.' },
  VENOM:   { icon: '☠', color: '#a6ff6a', text: 'Destroys any creature it damages.' },
  PIERCE:  { icon: '➶', color: '#ffb36a', text: 'Excess damage spills onto the enemy hero.' },
  THORNS:  { icon: '✦', color: '#8fe388', text: 'Attackers take 2 damage back.' },
  ECHO:    { icon: '◎', color: '#c9a6ff', text: 'On death, returns a 1/1 Echo of itself.' },
  FROST:   { icon: '❄', color: '#aee6ff', text: 'Freezes what it damages for a turn.' },
  BLAZE:   { icon: '♨', color: '#ff8a5c', text: 'On play, deals 2 damage to a random enemy.' },
  VOID:    { icon: '◐', color: '#b18cff', text: 'On play, banishes the weakest enemy creature.' },
  BLOOM:   { icon: '❀', color: '#ff9ed2', text: 'Grows +1/+1 at the start of your turn.' },
  STORM:   { icon: 'ϟ', color: '#ffe45c', text: 'Attacks twice each turn.' },
  GRAVITY: { icon: '⬇', color: '#9db4ff', text: 'Enemy creatures cost 1 more while this lives.' },
  MIRROR:  { icon: '◇', color: '#e8f4ff', text: 'Copies the Attack of whatever it fights.' },
};
const VB_KEYWORD_NAMES = Object.keys(VB_KEYWORDS);

const VB_FACTIONS = {
  SOLARIS: { name: 'Solaris', phase: 'DAY',   color: '#ffb52e', deep: '#7a3c00', glyph: '☀' },
  UMBRAL:  { name: 'Umbral',  phase: 'NIGHT', color: '#9a6bff', deep: '#2a1454', glyph: '☾' },
  VERDANT: { name: 'Verdant', phase: 'DAY',   color: '#58d977', deep: '#0d4a24', glyph: '❀' },
  TIDE:    { name: 'Tide',    phase: 'NIGHT', color: '#38c8e8', deep: '#073a52', glyph: '≈' },
  EMBER:   { name: 'Ember',   phase: 'DAY',   color: '#ff6a3d', deep: '#5c1503', glyph: '♨' },
  VOID:    { name: 'Void',    phase: 'NIGHT', color: '#d15cff', deep: '#38084d', glyph: '◐' },
};

/* Row shape: [name, cost, attack, health, keywords, rarity, rules text]
   Spells carry attack 0 and a SPELL: prefix in their text. */
const VB_CARD_ROWS = {
  SOLARIS: [
    ['Dawn Squire', 1, 2, 1, 'SWIFT', 'common', 'First light, first strike.'],
    ['Sunpetal Acolyte', 2, 2, 3, 'BLOOM', 'common', 'Opens wider every dawn.'],
    ['Gilded Lancer', 3, 4, 2, 'PIERCE', 'common', 'His lance remembers the sun.'],
    ['Aegis of Noon', 3, 1, 6, 'AEGIS', 'rare', 'No shadow crosses at noon.'],
    ['Solar Herald', 4, 3, 4, 'BLAZE', 'rare', 'Announces the burning hour.'],
    ['Daybreak Roc', 5, 5, 4, 'SWIFT', 'rare', 'It carries morning on its wings.'],
    ['Prism Warden', 5, 3, 7, 'MIRROR AEGIS', 'epic', 'Every foe sees itself, judged.'],
    ['Helios Revenant', 6, 6, 5, 'ECHO DRAIN', 'epic', 'Death only dims him.'],
    ['Crown of the First Sun', 7, 7, 7, 'AEGIS BLOOM', 'legend', 'LEGEND. The arena kneels to daylight.'],
    ['Aurora Titan', 8, 9, 8, 'PIERCE THORNS', 'legend', 'LEGEND. A mountain that learned to shine.'],
    ['Solar Flare', 3, 0, 0, 'BLAZE', 'rare', 'SPELL: Deal 4 damage to any creature.'],
    ['Second Dawn', 5, 0, 0, 'BLOOM', 'epic', 'SPELL: Heal your hero 8 and draw 2 cards.'],
  ],
  UMBRAL: [
    ['Dusk Cutpurse', 1, 2, 1, 'SWIFT', 'common', 'Purses fear the violet hour.'],
    ['Moonmoth', 2, 1, 3, 'ECHO', 'common', 'It dies into a smaller moon.'],
    ['Nightveil Stalker', 3, 3, 3, 'VENOM', 'common', 'One scratch is a verdict.'],
    ['Umbral Bulwark', 3, 2, 6, 'AEGIS THORNS', 'rare', 'The dark, standing still.'],
    ['Dream Leech', 4, 3, 4, 'DRAIN', 'rare', 'It drinks what you meant to do.'],
    ['Eclipse Dancer', 4, 4, 3, 'SWIFT MIRROR', 'rare', 'She steps where your shadow steps.'],
    ['Starless Oracle', 5, 3, 6, 'VOID', 'epic', 'She reads the page that was torn out.'],
    ['Midnight Hydra', 6, 5, 6, 'STORM', 'epic', 'Two heads, both awake at midnight.'],
    ['Queen of the Hollow Moon', 7, 6, 8, 'DRAIN ECHO', 'legend', 'LEGEND. Her court is every closed eye.'],
    ['Nightfall Colossus', 9, 10, 9, 'AEGIS GRAVITY', 'legend', 'LEGEND. When it stands, evening falls.'],
    ['Umbral Snare', 2, 0, 0, 'FROST', 'common', 'SPELL: Freeze an enemy creature and draw a card.'],
    ['Total Eclipse', 6, 0, 0, 'VOID', 'legend', 'SPELL: Flip the phase now and deal 3 to all enemies.'],
  ],
  VERDANT: [
    ['Sprout Sprite', 1, 1, 2, 'BLOOM', 'common', 'Small, then suddenly not.'],
    ['Thornpup', 2, 2, 2, 'THORNS', 'common', 'Pet at your own risk.'],
    ['Mossback Brute', 3, 3, 5, 'AEGIS', 'common', 'A hill that decided to help.'],
    ['Venomvine', 3, 2, 4, 'VENOM THORNS', 'rare', 'The garden bites back.'],
    ['Bloomshaper', 4, 3, 5, 'BLOOM DRAIN', 'rare', 'She prunes heroes like hedges.'],
    ['Canopy Archer', 4, 4, 3, 'PIERCE', 'rare', 'Arrows fall like green rain.'],
    ['Ancient Treant', 6, 5, 9, 'AEGIS BLOOM', 'epic', 'It remembers every eclipse.'],
    ['Spore Revenant', 5, 4, 4, 'ECHO VENOM', 'epic', 'Death is just dispersal.'],
    ['Worldroot Avatar', 8, 8, 10, 'BLOOM THORNS', 'legend', 'LEGEND. The floor of the arena is its skin.'],
    ['Verdant Leviathan', 7, 7, 7, 'SWIFT PIERCE', 'legend', 'LEGEND. A river of leaves with teeth.'],
    ['Wild Growth', 2, 0, 0, 'BLOOM', 'common', 'SPELL: Give your creatures +1/+1.'],
    ['Thornstorm', 5, 0, 0, 'THORNS', 'epic', 'SPELL: Deal 3 damage to all enemy creatures.'],
  ],
  TIDE: [
    ['Foam Imp', 1, 2, 1, 'SWIFT', 'common', 'Born of a wave, gone with one.'],
    ['Frost Minnow', 2, 2, 2, 'FROST', 'common', 'Cold enough to stop a charge.'],
    ['Tidecaller', 3, 2, 4, 'ECHO', 'common', 'The sea answers twice.'],
    ['Glacier Knight', 4, 3, 6, 'AEGIS FROST', 'rare', 'His oath is frozen solid.'],
    ['Storm Eel', 4, 4, 3, 'STORM', 'rare', 'Lightning, but it swims.'],
    ['Abyssal Angler', 5, 5, 4, 'VENOM DRAIN', 'rare', 'Follow the little light.'],
    ['Mirror Reef', 5, 2, 8, 'MIRROR AEGIS', 'epic', 'The reef wears your face.'],
    ['Maelstrom Djinn', 6, 6, 5, 'GRAVITY SWIFT', 'epic', 'Everything orbits the drain.'],
    ['Leviathan of the Ninth Wave', 8, 9, 9, 'PIERCE FROST', 'legend', 'LEGEND. Count the waves. Stop at eight.'],
    ['Tide Sovereign', 7, 6, 8, 'DRAIN STORM', 'legend', 'LEGEND. The moon takes her orders.'],
    ['Flash Freeze', 3, 0, 0, 'FROST', 'rare', 'SPELL: Freeze all enemy creatures.'],
    ['Riptide', 4, 0, 0, 'VOID', 'epic', 'SPELL: Return the strongest enemy to its hand.'],
  ],
  EMBER: [
    ['Cinder Imp', 1, 3, 1, 'BLAZE', 'common', 'Mostly spark, briefly imp.'],
    ['Ash Hound', 2, 3, 2, 'SWIFT', 'common', 'It fetches burning sticks.'],
    ['Magma Golem', 3, 3, 4, 'THORNS', 'common', 'Hugs are not advised.'],
    ['Flame Duelist', 3, 4, 2, 'SWIFT PIERCE', 'rare', 'En garde, then on fire.'],
    ['Pyre Phoenix', 5, 5, 3, 'ECHO BLAZE', 'rare', 'Ashes are just a loading screen.'],
    ['Ember Warlord', 5, 5, 5, 'BLAZE', 'rare', 'His banner is a wildfire.'],
    ['Volcano Turtle', 6, 4, 9, 'AEGIS BLAZE', 'epic', 'Slow. Then the mountain speaks.'],
    ['Inferno Djinn', 6, 7, 4, 'STORM', 'epic', 'Two wishes, both burning.'],
    ['Ashen Dragon', 8, 9, 7, 'BLAZE PIERCE', 'legend', 'LEGEND. The sky files a complaint.'],
    ['Heart of the Forge', 7, 6, 9, 'THORNS BLOOM', 'legend', 'LEGEND. It beats in hammer-time.'],
    ['Fireball', 4, 0, 0, 'BLAZE', 'common', 'SPELL: Deal 5 damage to any creature.'],
    ['Cataclysm', 7, 0, 0, 'BLAZE', 'legend', 'SPELL: Deal 6 damage to all creatures.'],
  ],
  VOID: [
    ['Null Sprite', 1, 1, 1, 'VOID', 'common', 'It unhappens small things.'],
    ['Gravity Wisp', 2, 1, 3, 'GRAVITY', 'common', 'Your plans feel heavier.'],
    ['Void Reaver', 3, 3, 3, 'PIERCE', 'common', 'It cuts the space, not the flesh.'],
    ['Event Horizon', 4, 0, 7, 'AEGIS GRAVITY', 'rare', 'Attacks fall in. Nothing returns.'],
    ['Mirror Phantom', 4, 3, 4, 'MIRROR ECHO', 'rare', 'It is you, but worse at parties.'],
    ['Singularity Hound', 5, 5, 4, 'SWIFT VOID', 'rare', 'It chases things out of existence.'],
    ['Star Eater', 6, 6, 6, 'DRAIN GRAVITY', 'epic', 'Constellations go missing near it.'],
    ['Voidbloom Matriarch', 6, 4, 8, 'BLOOM VOID', 'epic', 'Flowers that bloom in the dark between stars.'],
    ['The Unwritten God', 9, 10, 10, 'VOID MIRROR', 'legend', 'LEGEND. Its name was never in the book.'],
    ['Eclipse Sovereign', 8, 8, 8, 'STORM DRAIN', 'legend', 'LEGEND. Day and night both bow.'],
    ['Banish', 3, 0, 0, 'VOID', 'rare', 'SPELL: Banish an enemy creature.'],
    ['Voidbloom Surge', 5, 0, 0, 'BLOOM', 'epic', 'SPELL: Your creatures gain +2/+2 and SWIFT this turn.'],
  ],
};

function buildCardPool() {
  const pool = [];
  for (const faction of Object.keys(VB_CARD_ROWS)) {
    VB_CARD_ROWS[faction].forEach((row, i) => {
      const spell = row[6].startsWith('SPELL:');
      pool.push({
        id: faction.toLowerCase() + '-' + (i + 1),
        name: row[0], faction, phase: VB_FACTIONS[faction].phase,
        cost: row[1], attack: row[2], health: row[3],
        keywords: row[4].split(' '), rarity: row[5],
        text: row[6], spell, seed: pool.length * 7919 + 104729,
      });
    });
  }
  return pool;
}
const VB_CARDS = buildCardPool();
const VB_CARD_BY_ID = {};
for (const c of VB_CARDS) VB_CARD_BY_ID[c.id] = c;

const VB_WARDENS = [
  { name: 'Pippa Dawnbell', title: 'Warden I · The First Bell', faction: 'SOLARIS', life: 24,
    passive: 'Daybreak: her creatures gain +1 Attack in DAY phase.',
    quote: 'Ring the bell. Begin.', hue: 42 },
  { name: 'Thornmother Vex', title: 'Warden II · The Bite of Gardens', faction: 'VERDANT', life: 26,
    passive: 'Thornskin: her creatures all have THORNS.',
    quote: 'Every garden defends itself.', hue: 130 },
  { name: 'Captain Rime', title: 'Warden III · The Frozen Tide', faction: 'TIDE', life: 28,
    passive: 'Deep Freeze: your first creature each turn is frozen.',
    quote: 'The tide does not negotiate.', hue: 195 },
  { name: 'Ashkar the Duelist', title: 'Warden IV · The Burning Oath', faction: 'EMBER', life: 28,
    passive: 'Kindling: his spells deal +1 damage.',
    quote: 'En garde. Then ashes.', hue: 18 },
  { name: 'Mother Umbra', title: 'Warden V · The Hollow Moon', faction: 'UMBRAL', life: 30,
    passive: 'Night Court: her creatures gain +1/+1 in NIGHT phase.',
    quote: 'Close your eyes. I am already there.', hue: 265 },
  { name: 'The Gravity Saint', title: 'Warden VI · The Heavy Halo', faction: 'VOID', life: 32,
    passive: 'Heavy Halo: your creatures cost 1 more, always.',
    quote: 'Kneel. Physics insists.', hue: 285 },
  { name: 'Sister Aurora', title: 'Warden VII · The Prism Throne', faction: 'SOLARIS', life: 34,
    passive: 'Prism Throne: she starts with a Mirror Warden in play.',
    quote: 'Look at me. See yourself lose.', hue: 48 },
  { name: 'VOIDBLOOM SOVEREIGN', title: 'Warden VIII · The Eclipse Itself', faction: 'VOID', life: 40,
    passive: 'Totality: the phase flips every 2 turns against her.',
    quote: 'I am the moment the sun goes out.', hue: 300 },
];

const VB_RELICS = [
  { name: 'Eclipse Lens', icon: '◐', text: 'Your aligned creatures gain +2 Attack instead of +1.' },
  { name: 'Dawn Chalice', icon: '☀', text: 'Heal 3 at the start of each DAY phase.' },
  { name: 'Moon Chalice', icon: '☾', text: 'Draw a card at the start of each NIGHT phase.' },
  { name: 'Thorn Crown', icon: '✦', text: 'Your hero has THORNS: attackers take 2.' },
  { name: 'Swift Boots', icon: '»', text: 'Your first creature each battle has SWIFT.' },
  { name: 'Void Seed', icon: '❀', text: 'Start each battle with a 2/2 Voidbloom Sprout.' },
  { name: 'Mana Bloom', icon: '◆', text: 'Start each battle with +1 mana crystal.' },
  { name: 'Mirror Shard', icon: '◇', text: 'Your hero power costs 1 less.' },
  { name: 'Dragon Heart', icon: '♥', text: '+6 max life, heal 6 now.' },
  { name: 'Storm Sigil', icon: 'ϟ', text: 'Your hero power deals +1 damage.' },
  { name: 'Grave Lantern', icon: '◎', text: 'Your ECHO creatures return as 2/2.' },
  { name: 'Gravity Anchor', icon: '⬇', text: 'Enemy creatures cost 1 more.' },
];

const VB_HERO_POWERS = [
  { name: 'Solar Lance', icon: '☀', cost: 2, text: 'Deal 2 damage to any creature or hero.' },
  { name: 'Moon Mend', icon: '☾', cost: 2, text: 'Heal your hero 4 and draw a card.' },
  { name: 'Void Bolt', icon: '◐', cost: 2, text: 'Deal 1 damage to all enemy creatures.' },
];
