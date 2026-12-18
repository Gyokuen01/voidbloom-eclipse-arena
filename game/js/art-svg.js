'use strict';
/* Procedural SVG art: every card and warden portrait is drawn from its
   seed, so 72 legends look distinct with zero image files. */

function vbRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function starPoints(cx, cy, rOuter, rInner, spikes, rot) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + (i * Math.PI) / spikes;
    pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
  }
  return pts.join(' ');
}

function petalRing(cx, cy, radius, petals, len, wid, fill, opacity, rot) {
  let out = '';
  for (let i = 0; i < petals; i++) {
    const a = rot + (i * 360) / petals;
    out += '<ellipse cx="' + cx + '" cy="' + (cy - radius) + '" rx="' + wid + '" ry="' + len +
      '" fill="' + fill + '" opacity="' + opacity + '" transform="rotate(' + a.toFixed(1) +
      ' ' + cx + ' ' + cy + ')"/>';
  }
  return out;
}

function orbitRings(cx, cy, base, count, stroke, rng) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const rx = base + i * 11 + rng() * 5;
    const ry = rx * (0.32 + rng() * 0.2);
    const rot = Math.floor(rng() * 180);
    out += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx.toFixed(1) + '" ry="' +
      ry.toFixed(1) + '" fill="none" stroke="' + stroke + '" stroke-width="1.6" opacity="' +
      (0.75 - i * 0.16).toFixed(2) + '" transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')"/>';
  }
  return out;
}

function sparkleField(w, h, count, rng, color) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (rng() * w).toFixed(1), y = (rng() * h).toFixed(1);
    const r = (0.8 + rng() * 2.1).toFixed(1);
    out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color +
      '" opacity="' + (0.35 + rng() * 0.65).toFixed(2) + '"/>';
  }
  return out;
}

/* The creature silhouette: a horned, winged bloom-beast whose horns,
   wings, eyes and crown vary by seed and rarity. */
function creatureSilhouette(card, rng) {
  const f = VB_FACTIONS[card.faction];
  const cx = 100, cy = 78;
  const horn = 26 + rng() * 30;
  const wing = 34 + rng() * 34;
  const bodyR = 24 + rng() * 9;
  const eyes = card.rarity === 'legend' ? 3 : (rng() > 0.6 ? 2 : 1);
  const dark = 'rgba(10,6,24,0.88)';
  let out = '';
  out += '<path d="M' + cx + ' ' + (cy - 6) + ' Q ' + (cx - wing - 30) + ' ' + (cy - wing) +
    ' ' + (cx - wing - 18) + ' ' + (cy + 26) + ' Q ' + (cx - 26) + ' ' + (cy + 8) + ' ' + cx +
    ' ' + (cy + 14) + ' Z" fill="' + dark + '"/>';
  out += '<path d="M' + cx + ' ' + (cy - 6) + ' Q ' + (cx + wing + 30) + ' ' + (cy - wing) +
    ' ' + (cx + wing + 18) + ' ' + (cy + 26) + ' Q ' + (cx + 26) + ' ' + (cy + 8) + ' ' + cx +
    ' ' + (cy + 14) + ' Z" fill="' + dark + '"/>';
  out += '<path d="M' + (cx - 14) + ' ' + (cy - bodyR + 6) + ' Q ' + (cx - horn) + ' ' +
    (cy - bodyR - horn) + ' ' + (cx - horn - 8) + ' ' + (cy - bodyR - horn - 14) + ' Q ' +
    (cx - 6) + ' ' + (cy - bodyR - 12) + ' ' + (cx - 4) + ' ' + (cy - bodyR + 4) + ' Z" fill="' + dark + '"/>';
  out += '<path d="M' + (cx + 14) + ' ' + (cy - bodyR + 6) + ' Q ' + (cx + horn) + ' ' +
    (cy - bodyR - horn) + ' ' + (cx + horn + 8) + ' ' + (cy - bodyR - horn - 14) + ' Q ' +
    (cx + 6) + ' ' + (cy - bodyR - 12) + ' ' + (cx + 4) + ' ' + (cy - bodyR + 4) + ' Z" fill="' + dark + '"/>';
  out += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + bodyR + '" ry="' + (bodyR + 12) +
    '" fill="' + dark + '"/>';
  out += petalRing(cx, cy - bodyR - 2, 13, card.rarity === 'legend' ? 9 : 6, 13, 5.5,
    f.color, 0.95, rng() * 40);
  out += '<circle cx="' + cx + '" cy="' + (cy - bodyR - 2) + '" r="7" fill="#fff7d6"/>';
  const eyeY = cy - 4;
  const eyeXs = eyes === 1 ? [cx] : eyes === 2 ? [cx - 11, cx + 11] : [cx - 14, cx, cx + 14];
  for (const ex of eyeXs) {
    out += '<circle cx="' + ex + '" cy="' + eyeY + '" r="4.6" fill="' + f.color + '"/>';
    out += '<circle cx="' + ex + '" cy="' + eyeY + '" r="2" fill="#ffffff"/>';
  }
  out += '<path d="M' + (cx - 12) + ' ' + (cy + 14) + ' Q ' + cx + ' ' + (cy + 22) + ' ' +
    (cx + 12) + ' ' + (cy + 14) + '" stroke="' + f.color + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
  return out;
}

function spellSigil(card, rng) {
  const f = VB_FACTIONS[card.faction];
  const cx = 100, cy = 72;
  let out = orbitRings(cx, cy, 30, 3, f.color, rng);
  out += '<polygon points="' + starPoints(cx, cy, 40, 17, 8, rng() * 3) +
    '" fill="' + f.color + '" opacity="0.9"/>';
  out += '<polygon points="' + starPoints(cx, cy, 24, 10, 6, rng() * 3) +
    '" fill="#ffffff" opacity="0.92"/>';
  out += '<circle cx="' + cx + '" cy="' + cy + '" r="8" fill="' + f.deep + '"/>';
  return out;
}

function cardArtSVG(card) {
  const f = VB_FACTIONS[card.faction];
  const rng = vbRng(card.seed);
  const gid = 'g' + card.id.replace(/[^a-z0-9]/g, '');
  const phaseGlyph = card.phase === 'DAY' ? '☀' : '☾';
  let out = '<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">';
  out += '<defs><radialGradient id="' + gid + '" cx="50%" cy="38%" r="85%">' +
    '<stop offset="0%" stop-color="' + f.color + '"/>' +
    '<stop offset="55%" stop-color="' + f.deep + '"/>' +
    '<stop offset="100%" stop-color="#0a0618"/></radialGradient></defs>';
  out += '<rect width="200" height="150" fill="url(#' + gid + ')"/>';
  out += sparkleField(200, 150, card.rarity === 'legend' ? 42 : 22, rng, '#ffffff');
  out += '<circle cx="100" cy="72" r="52" fill="none" stroke="' + f.color +
    '" stroke-width="2" opacity="0.55"/>';
  out += '<circle cx="100" cy="72" r="60" fill="none" stroke="#ffffff" ' +
    'stroke-width="1" stroke-dasharray="3 7" opacity="0.5"/>';
  out += card.spell ? spellSigil(card, rng) : creatureSilhouette(card, rng);
  out += '<text x="186" y="26" font-size="21" text-anchor="middle" fill="#ffffff" opacity="0.95">' +
    phaseGlyph + '</text>';
  out += '<text x="14" y="140" font-size="15" fill="#ffffff" opacity="0.8">' + f.glyph + '</text>';
  if (card.rarity === 'legend') {
    out += '<polygon points="' + starPoints(172, 122, 13, 5.5, 5, -1.57) +
      '" fill="#ffd76a" stroke="#7a3c00" stroke-width="1.4"/>';
  }
  out += '</svg>';
  return out;
}

function wardenPortraitSVG(warden, size) {
  const rng = vbRng(warden.hue * 131 + warden.life * 17);
  const c1 = 'hsl(' + warden.hue + ' 90% 62%)';
  const c2 = 'hsl(' + ((warden.hue + 70) % 360) + ' 85% 45%)';
  const gid = 'w' + warden.hue + 'x' + warden.life;
  let out = '<svg viewBox="0 0 160 160" width="' + size + '" height="' + size + '" aria-hidden="true">';
  out += '<defs><radialGradient id="' + gid + '" cx="50%" cy="35%" r="80%">' +
    '<stop offset="0%" stop-color="' + c1 + '"/><stop offset="100%" stop-color="#0a0618"/>' +
    '</radialGradient></defs>';
  out += '<rect width="160" height="160" fill="url(#' + gid + ')"/>';
  out += sparkleField(160, 160, 30, rng, '#ffffff');
  out += petalRing(80, 74, 44, 10, 26, 10, c2, 0.75, rng() * 36);
  out += orbitRings(80, 78, 38, 3, c1, rng);
  out += '<ellipse cx="80" cy="86" rx="30" ry="40" fill="rgba(10,6,24,0.92)"/>';
  out += '<path d="M52 58 Q 30 18 18 8 Q 48 22 62 44 Z" fill="rgba(10,6,24,0.92)"/>';
  out += '<path d="M108 58 Q 130 18 142 8 Q 112 22 98 44 Z" fill="rgba(10,6,24,0.92)"/>';
  out += '<circle cx="66" cy="80" r="5.5" fill="' + c1 + '"/>';
  out += '<circle cx="94" cy="80" r="5.5" fill="' + c1 + '"/>';
  out += '<circle cx="80" cy="64" r="4.5" fill="#ffffff"/>';
  out += '<path d="M64 106 Q 80 116 96 106" stroke="' + c1 +
    '" stroke-width="4" fill="none" stroke-linecap="round"/>';
  out += '<polygon points="' + starPoints(80, 34, 15, 6, 6, rng() * 3) +
    '" fill="#ffd76a" stroke="#7a3c00" stroke-width="1.4"/>';
  out += '</svg>';
  return out;
}

function eclipseRingSVG(phase, turnInPhase) {
  const day = phase === 'DAY';
  const sunX = day ? 118 : 82;
  const label = day ? '☀ DAY' : '☾ NIGHT';
  const color = day ? '#ffb52e' : '#9a6bff';
  let out = '<svg viewBox="0 0 200 200" aria-hidden="true">';
  out += '<defs><radialGradient id="eclCore" cx="50%" cy="50%" r="50%">' +
    '<stop offset="62%" stop-color="#0a0618"/><stop offset="78%" stop-color="' + color +
    '"/><stop offset="100%" stop-color="transparent"/></radialGradient></defs>';
  out += '<circle cx="100" cy="100" r="96" fill="url(#eclCore)" opacity="0.95"/>';
  out += '<circle cx="100" cy="100" r="58" fill="#0a0618" stroke="' + color + '" stroke-width="3"/>';
  out += '<circle cx="' + sunX + '" cy="100" r="46" fill="' + color + '" opacity="0.92"/>';
  out += '<circle cx="100" cy="100" r="58" fill="none" stroke="#ffffff" stroke-width="1.4" ' +
    'stroke-dasharray="4 9" opacity="0.8"/>';
  for (let i = 0; i < 3; i++) {
    const lit = i < turnInPhase;
    out += '<circle cx="' + (76 + i * 24) + '" cy="182" r="6" fill="' +
      (lit ? color : 'rgba(255,255,255,0.22)') + '" stroke="#ffffff" stroke-width="1"/>';
  }
  out += '<text x="100" y="108" font-size="19" font-weight="900" text-anchor="middle" ' +
    'fill="#ffffff" stroke="#0a0618" stroke-width="3.5" paint-order="stroke">' + label + '</text>';
  out += '</svg>';
  return out;
}
