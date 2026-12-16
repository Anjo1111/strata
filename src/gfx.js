// =====================================================================
//  STRATA v4 graphics: flat cartoon style to match the Kenney (CC0) characters and scenery
// =====================================================================
// world geometry (world units, 160 wide)
const W = 160, SURF = 84, UG = 92, LH = 62, TT = 12, FL = 54, SX = 8, SW = 22, FACE = 146, KCH = 0.24;
const LIFT_X = SX + SW / 2, HOP_X = 37, CART_LOAD = 46, CART_SELL = 122, REF_X = 86, MKT_X = 124;
const LANTERN_X = [88, 120];   // timber supports with lanterns, clear of the level button and crew circle
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function hash(a, b = 0) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbHex(r, g2, b) { return '#' + [r, g2, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mixHex(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
function shade(h, f) { return f >= 0 ? mixHex(h, '#ffffff', f) : mixHex(h, '#000000', -f); }
function rgba(h, a) { const [r, g2, b] = hex2rgb(h); return `rgba(${r},${g2},${b},${a})`; }

// biome palettes: rock tones (base, mid, dark, light), tunnel back wall, ore (base, light, dark), crew shirt
const BIOME = [
  { rock: ['#9C6B47', '#8A5C3B', '#734C31', '#B5845C'], back: '#5A3B27', ore: ['#F08A3C', '#FFC285', '#B85A22'], shirt: '#E07B39', floor: '#4A3020' },
  { rock: ['#857B72', '#726961', '#5E5650', '#9D938A'], back: '#443D38', ore: ['#D0583F', '#F09A84', '#8E3424'], shirt: '#D0583F', floor: '#37302B' },
  { rock: ['#7F8C99', '#6E7A86', '#5C6772', '#9AA6B2'], back: '#3D4550', ore: ['#E9EEF3', '#FFFFFF', '#A3B0BD'], shirt: '#4F86D6', floor: '#323A43' },
  { rock: ['#B88E5A', '#A57C4A', '#8C683B', '#D0A772'], back: '#5C4326', ore: ['#FFD34D', '#FFF1A6', '#D49A1A'], shirt: '#E8B33A', floor: '#4A361F' },
  { rock: ['#5F7B69', '#506B5A', '#435A4C', '#7A967F'], back: '#2B3C32', ore: ['#3EE0A6', '#B4FFE6', '#17A174'], shirt: '#3EBF8A', floor: '#243128' },
  { rock: ['#7E4545', '#6B3939', '#572E2E', '#965757'], back: '#391D1D', ore: ['#FF4D6D', '#FFA3B4', '#BE1E42'], shirt: '#E2475F', floor: '#2E1717' },
  { rock: ['#4A5E90', '#3E4F7C', '#334167', '#6277AA'], back: '#1D2742', ore: ['#9EF0FF', '#EAFDFF', '#46BEDD'], shirt: '#3FA9DC', floor: '#18203A' },
  { rock: ['#5B478A', '#4C3B77', '#3E3063', '#7460A4'], back: '#22193D', ore: ['#C79BFF', '#F2E6FF', '#9461EE'], shirt: '#9B6BE0', floor: '#1C1433' },
];
const PICK = ['#9A9187', '#B9C2CA', '#E8EEF3', '#FFD34D', '#8EEBFF', '#FF8AD8'];

// ---------- images (Kenney Background Elements Redux) ----------
const IMG = {};
for (const n in BGIMG) { const [w, h, src] = BGIMG[n]; const im = new Image(); im.src = src; IMG[n] = { im, w, h }; }
// draw a Kenney image with its bottom centre at (x, y) and the given height in world units
function sprite(ctx, n, x, y, h, flip) {
  const I = IMG[n]; if (!I || !I.im.complete) return;
  const w = h * I.w / I.h;
  if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(I.im, -w / 2, -h, w, h); ctx.restore(); }
  else ctx.drawImage(I.im, x - w / 2, y - h, w, h);
}
const tintCache = new Map();
function tinted(n, col, a) {
  const key = n + col + a; let c = tintCache.get(key); if (c) return c;
  const I = IMG[n]; if (!I || !I.im.complete || !I.im.naturalWidth) return null;
  c = mk(I.w, I.h); const x = c.getContext('2d'); x.drawImage(I.im, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = rgba(col, a); x.fillRect(0, 0, I.w, I.h);
  tintCache.set(key, c); return c;
}

// ---------- small shapes ----------
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function circle(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function poly(ctx, pts, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); }
// faceted gem / ore crystal: r = radius, col = [base, light, dark]
function gem(ctx, x, y, r, col, rot = 0, tall = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, tall);
  poly(ctx, [-r, -0.2 * r, -0.45 * r, -r, 0.45 * r, -r, r, -0.2 * r, 0, r], col[0]);
  poly(ctx, [-r, -0.2 * r, -0.45 * r, -r, -0.15 * r, -0.2 * r, 0, r], col[1]);
  poly(ctx, [0.15 * r, -0.2 * r, 0.45 * r, -r, r, -0.2 * r, 0, r], col[2]);
  poly(ctx, [-0.45 * r, -r, 0.45 * r, -r, 0.15 * r, -0.2 * r, -0.15 * r, -0.2 * r], shade(col[1], 0.35));
  ctx.restore();
}
function crystal(ctx, x, y, h, w, col, lean) {   // standing crystal shard, base at (x, y)
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean || 0);
  poly(ctx, [-w / 2, 0, -w / 2, -h * 0.72, 0, -h, w / 2, -h * 0.72, w / 2, 0], col[0]);
  poly(ctx, [-w / 2, 0, -w / 2, -h * 0.72, 0, -h, 0, 0], col[1]);
  poly(ctx, [0, -h, w / 2, -h * 0.72, w / 2, 0, w * 0.12, 0], col[2]);
  ctx.restore();
}
function glowSprite(col, r) {   // radial glow canvas, drawn with 'lighter'
  const c = mk(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(col, 0.55)); gr.addColorStop(0.4, rgba(col, 0.22)); gr.addColorStop(1, rgba(col, 0));
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
}
const GLOW = { lamp: glowSprite('#FFC870'), fire: glowSprite('#FF7A2A'), gold: glowSprite('#FFE070'), cold: glowSprite('#9EF0FF'), purple: glowSprite('#C79BFF'), white: glowSprite('#FFFFFF'), red: glowSprite('#FF4D4D') };
function glow(ctx, x, y, r, which = 'lamp', a = 1) { ctx.globalAlpha = a; ctx.drawImage(GLOW[which], x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; }

// ---------- character accessories (head-local / hand-local rig units) ----------
const HAT = { miner: ['#F2C230', '#D9A520'], foreman: ['#F4F6F8', '#C9D2DA'], lift: ['#F28C28', '#D0701A'], cart: ['#3A86E2', '#2A66B2'], ref: ['#7A7F87', '#5A5F66'], gold: ['#FFD34D', '#E0A81C'] };
function hardHat(kind, lamp) {
  const [c0, c1] = HAT[kind] || HAT.miner;
  return (ctx) => {
    ctx.fillStyle = c0; ctx.beginPath(); ctx.ellipse(-0.5, -26, 26.5, 19, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(-0.5, -26, 26.5, 5, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = c0; rrect(ctx, -32, -29, 63, 5, 2.5); ctx.fill();
    ctx.fillStyle = shade(c0, 0.35); ctx.beginPath(); ctx.ellipse(-9, -38, 8, 3.5, -0.35, 0, Math.PI * 2); ctx.fill();
    if (lamp) { ctx.fillStyle = '#6E7780'; rrect(ctx, -6, -40, 12, 9, 3); ctx.fill(); circle(ctx, 0, -35.5, 3.8, '#FFF6C8'); }
  };
}
// round glasses for managers, in head space; the eyes sit a little higher on the female heads
function glasses(col = '#2B2F36') {
  return (ctx, key) => {
    const y = key === 'femalePerson' || key === 'femaleAdventurer' ? -9.6 : -8.2;
    ctx.fillStyle = 'rgba(210,235,255,0.28)'; rrect(ctx, -13.5, y - 4.2, 11, 8.4, 3); ctx.fill(); rrect(ctx, 2.5, y - 4.2, 11, 8.4, 3); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.7; rrect(ctx, -13.5, y - 4.2, 11, 8.4, 3); ctx.stroke(); rrect(ctx, 2.5, y - 4.2, 11, 8.4, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2.5, y - 1.2); ctx.quadraticCurveTo(0, y - 3, 2.5, y - 1.2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-11.5, y - 2.8, 2.4, 1.2); ctx.fillRect(4.5, y - 2.8, 2.4, 1.2);
  };
}
function crownHat() {
  return (ctx) => {
    poly(ctx, [-22, -30, -22, -50, -11, -38, 0, -54, 11, -38, 22, -50, 22, -30], '#FFD34D');
    poly(ctx, [-22, -30, -22, -36, 22, -36, 22, -30], '#E0A81C');
    circle(ctx, 0, -44, 3.5, '#FF4D6D'); circle(ctx, -13, -40, 2.5, '#4FA3FF'); circle(ctx, 13, -40, 2.5, '#3FD48A');
  };
}
function pickaxe(tier, ang = -2.6) {
  const head = PICK[Math.min(tier, PICK.length - 1)];
  return (ctx, i) => {
    if (i !== 0) return;
    ctx.save(); ctx.translate(-2, 6); ctx.rotate(ang);
    ctx.fillStyle = '#9B6A3C'; rrect(ctx, -2.4, -44, 4.8, 54, 2.4); ctx.fill();
    ctx.fillStyle = '#7E5430'; ctx.fillRect(-2.4, -44, 1.8, 54);
    ctx.translate(0, -42);
    ctx.fillStyle = head; ctx.beginPath(); ctx.moveTo(-25, 8); ctx.quadraticCurveTo(0, -9, 25, 8); ctx.lineTo(22, 11); ctx.quadraticCurveTo(0, -1, -22, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(head, -0.25); ctx.beginPath(); ctx.moveTo(-25, 8); ctx.quadraticCurveTo(0, -1, 25, 8); ctx.lineTo(22, 11); ctx.quadraticCurveTo(0, 2, -22, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5E6670'; rrect(ctx, -5, -4, 10, 10, 2); ctx.fill();
    ctx.restore();
  };
}
function clipboard() { return (ctx, i) => { if (i !== 1) return; ctx.save(); ctx.translate(-4, 8); ctx.rotate(0.2); ctx.fillStyle = '#B07A45'; rrect(ctx, -9, -12, 18, 24, 2); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-7, -8, 14, 18); ctx.fillStyle = '#9AA3AD'; for (let j = 0; j < 4; j++) ctx.fillRect(-5, -5 + j * 4, 10, 1.4); ctx.fillStyle = '#6E7780'; rrect(ctx, -4, -14, 8, 4, 1.5); ctx.fill(); ctx.restore(); }; }
function briefcase() { return (ctx, i) => { if (i !== 1) return; ctx.save(); ctx.translate(-2, 12); ctx.fillStyle = '#5A3A22'; rrect(ctx, -12, 0, 24, 17, 2.5); ctx.fill(); ctx.fillStyle = '#7A5230'; ctx.fillRect(-12, 5, 24, 2.5); ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-4, -4); ctx.lineTo(4, -4); ctx.lineTo(4, 0); ctx.stroke(); ctx.fillStyle = '#FFD34D'; ctx.fillRect(-2, 4, 4, 4); ctx.restore(); }; }
function oreSack(col) {   // carried in front with both hands (hold pose), rig space
  return (ctx) => { ctx.fillStyle = '#C9A774'; ctx.beginPath(); ctx.ellipse(50, 100, 17, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#B08E5C'; ctx.beginPath(); ctx.ellipse(54, 103, 12, 9, 0, 0, Math.PI * 2); ctx.fill(); gem(ctx, 46, 88, 6, col, 0.2); gem(ctx, 55, 89, 5, col, -0.3); ctx.fillStyle = '#8E6E44'; ctx.fillRect(44, 86, 12, 3); };
}
function tieOn(col) { return (ctx) => { poly(ctx, [-0.5, -27, -4, -21, -0.5, -9, 3, -21], col); poly(ctx, [-3.2, -29, 2.2, -29, 1.4, -24.5, -2.4, -24.5], shade(col, -0.2)); }; }

// ---------- canvas text ----------
const FONT = "'Fredoka Strata', 'Fredoka', ui-rounded, system-ui, sans-serif";
function label(ctx, str, x, y, size, col = '#FFFFFF', align = 'center', outline = 'rgba(30,18,10,0.9)') {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.28; ctx.strokeStyle = outline; ctx.strokeText(str, x, y);
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function pillLabel(ctx, str, x, y, size, bg = 'rgba(30,20,14,0.82)', col = '#FFFFFF') {
  ctx.font = `600 ${size}px ${FONT}`; const w = ctx.measureText(str).width + size * 0.9, h = size * 1.45;
  ctx.fillStyle = bg; rrect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y + size * 0.04);
  return w;
}

// ---------- layer textures (pre-rendered per scale) ----------
let texScale = 0; const TEXC = new Map();
function layerTex(k, locked, s) {
  if (s !== texScale) { TEXC.clear(); texScale = s; }
  const key = k + (locked ? 'L' : 'O'); let c = TEXC.get(key); if (c) return c;
  c = mk(W * s, LH * s); const x = c.getContext('2d'); x.scale(s, s);
  const B = BIOME[k], R = mulberry(1000 + k * 77 + (locked ? 5 : 0));
  // rock with wavy strata bands
  x.fillStyle = B.rock[0]; x.fillRect(0, 0, W, LH);
  for (let b = 0; b < 4; b++) {
    const y0 = b * 16 + R() * 6, th = 4 + R() * 5, col = b % 2 ? B.rock[1] : B.rock[3];
    x.fillStyle = col; x.globalAlpha = b % 2 ? 0.7 : 0.35; x.beginPath(); x.moveTo(0, y0);
    for (let i = 0; i <= 16; i++) x.lineTo(i * 10, y0 + Math.sin(i * 0.9 + b * 2 + k) * 1.6);
    for (let i = 16; i >= 0; i--) x.lineTo(i * 10, y0 + th + Math.sin(i * 0.7 + b + k) * 1.4);
    x.closePath(); x.fill(); x.globalAlpha = 1;
  }
  // stones
  for (let i = 0; i < 46; i++) {
    const sx = R() * W, sy = R() * LH, rw = 1.6 + R() * 3.2, rh = rw * (0.55 + R() * 0.3);
    x.fillStyle = B.rock[2]; x.beginPath(); x.ellipse(sx, sy, rw, rh, R() * 0.6 - 0.3, 0, Math.PI * 2); x.fill();
    x.fillStyle = B.rock[3]; x.beginPath(); x.ellipse(sx - rw * 0.2, sy - rh * 0.25, rw * 0.62, rh * 0.5, 0, 0, Math.PI * 2); x.fill();
  }
  // ore nuggets in the rock
  for (let i = 0; i < (locked ? 7 : 12); i++) {
    const ox = 6 + R() * (W - 12), oy = R() < 0.5 ? 2 + R() * (TT - 4) : FL + 2 + R() * (LH - FL - 4);
    for (let j = 0; j < 3; j++) gem(x, ox + (R() - 0.5) * 5, oy + (R() - 0.5) * 3, 1.3 + R() * 1.3, B.ore, R() * 2);
  }
  // cracks
  x.strokeStyle = rgba(B.rock[2], 0.9); x.lineWidth = 0.45; x.lineCap = 'round';
  for (let i = 0; i < 10; i++) { let px = R() * W, py = R() * LH; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 3; j++) { px += (R() - 0.5) * 8; py += R() * 4; x.lineTo(px, py); } x.stroke(); }
  if (!locked) {
    // tunnel: irregular ceiling, back wall, floor
    x.fillStyle = B.back; x.beginPath(); x.moveTo(SX + SW, FL);
    x.lineTo(SX + SW, TT + 3);
    for (let px = SX + SW; px <= FACE; px += 4) x.lineTo(px, TT + 1.5 * Math.sin(px * 0.31 + k) + (hash(px, k) - 0.5) * 2);
    x.lineTo(FACE + 1, TT + 3); x.quadraticCurveTo(FACE + 5, (TT + FL) / 2, FACE + 1, FL); x.closePath(); x.fill();
    // back-wall texture
    for (let i = 0; i < 26; i++) { const bx = SX + SW + R() * (FACE - SX - SW), by = TT + 4 + R() * (FL - TT - 10); x.fillStyle = rgba(shade(B.back, R() < 0.5 ? -0.25 : 0.12), 0.7); x.beginPath(); x.ellipse(bx, by, 2 + R() * 5, 1.2 + R() * 2.5, 0, 0, Math.PI * 2); x.fill(); }
    // floor
    x.fillStyle = B.floor; x.fillRect(SX + SW, FL - 1.5, FACE - SX - SW + 3, 3);
    x.fillStyle = shade(B.floor, 0.18); x.fillRect(SX + SW, FL - 1.5, FACE - SX - SW + 3, 0.8);
    // timber supports
    for (const tx of LANTERN_X) {
      x.fillStyle = '#7A5230'; x.fillRect(tx - 1.6, TT + 2, 3.2, FL - TT - 3); x.fillStyle = '#5E3E22'; x.fillRect(tx + 0.6, TT + 2, 1, FL - TT - 3);
      x.fillStyle = '#8E6238'; rrect(x, tx - 9, TT + 1, 18, 3.2, 1); x.fill(); x.fillStyle = '#6B4728'; x.fillRect(tx - 9, TT + 3.2, 18, 1);
    }
    // rock face with the vein
    x.fillStyle = B.rock[1]; x.beginPath(); x.moveTo(W, TT - 2); x.lineTo(FACE + 1, TT + 2); x.quadraticCurveTo(FACE - 3, (TT + FL) / 2, FACE + 1, FL + 1); x.lineTo(W, FL + 2); x.closePath(); x.fill();
    for (let i = 0; i < 7; i++) crystal(x, FACE - 1 + R() * 6, TT + 8 + R() * (FL - TT - 12), 5 + R() * 5, 2.4 + R() * 1.6, B.ore, -1.2 - R() * 0.7);
  }
  // lighting: deeper mines get darker, the lanterns throw warm pools of light, the tunnel ends fade into shadow
  x.fillStyle = `rgba(8,5,3,${Math.min(0.34, 0.045 * k)})`; x.fillRect(0, 0, W, LH);
  if (!locked) {
    for (const lx of LANTERN_X) { const gr = x.createRadialGradient(lx, TT + 6, 1, lx, TT + 14, 30); gr.addColorStop(0, 'rgba(255,196,110,0.32)'); gr.addColorStop(0.5, 'rgba(255,170,80,0.12)'); gr.addColorStop(1, 'rgba(255,160,70,0)'); x.fillStyle = gr; x.fillRect(lx - 32, TT, 64, FL - TT); }
    const sh = x.createLinearGradient(0, TT, 0, FL); sh.addColorStop(0, 'rgba(0,0,0,0.28)'); sh.addColorStop(0.18, 'rgba(0,0,0,0)'); sh.addColorStop(0.85, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)');
    x.fillStyle = sh; x.fillRect(SX + SW, TT, FACE - SX - SW + 4, FL - TT);
  }
  // lift shaft cut through every layer
  x.fillStyle = '#1C1510'; x.fillRect(SX, 0, SW, LH);
  x.fillStyle = '#2A2018'; x.fillRect(SX + 2, 0, SW - 4, LH);
  for (let y = 6; y < LH; y += 20) { x.fillStyle = '#6B4728'; x.fillRect(SX, y, SW, 2); }
  x.fillStyle = '#8A949E'; x.fillRect(SX + 1, 0, 1.4, LH); x.fillRect(SX + SW - 2.4, 0, 1.4, LH);
  return (TEXC.set(key, c), c);
}

// ---------- surface ----------
const SKYK = {
  night: { top: '#0B1230', bot: '#22305E', hill: '#24402C', over: 0.55 },
  dawn: { top: '#3D4A8C', bot: '#F2A877', hill: '#4F7A4A', over: 0.2 },
  day: { top: '#3E8DDB', bot: '#BFE6F4', hill: '#6AA85A', over: 0 },
  dusk: { top: '#2E3270', bot: '#F08A5A', hill: '#4C6E40', over: 0.22 },
};
const SKY_TL = [[0, 'night'], [5, 'night'], [6.5, 'dawn'], [8, 'day'], [17, 'day'], [19, 'dusk'], [20.5, 'night'], [24, 'night']];
function skyAt(hour) {
  let i = 0; while (i < SKY_TL.length - 2 && hour >= SKY_TL[i + 1][0]) i++;
  const [h0, a] = SKY_TL[i], [h1, b] = SKY_TL[i + 1], t = clamp((hour - h0) / Math.max(0.001, h1 - h0), 0, 1), A = SKYK[a], B = SKYK[b];
  return { top: mixHex(A.top, B.top, t), bot: mixHex(A.bot, B.bot, t), over: lerp(A.over, B.over, t), hour };
}
// planet looks: trees, bushes, ground colours
const PLANET_LOOK = [
  { trees: ['tree', 'treePine', 'treeLong'], bush: ['bush1', 'bush2'], grass: ['#6CC24A', '#4FA33A'], dirt: '#8A5C3B', far: null },
  { trees: ['treeOrange', 'treePineOrange', 'cactus1', 'cactus2'], bush: ['bushOrange1', 'bushOrange2'], grass: ['#E0874A', '#C06A34'], dirt: '#8E4A2A', far: '#E07040' },
  { trees: ['treeSnow', 'treePineSnow', 'treeFrozen'], bush: ['bushAlt1', 'bushAlt2'], grass: ['#F2FAFF', '#C9E4F2'], dirt: '#7E8C99', far: '#CFEFFF' },
  { trees: ['treePalm', 'treeLong', 'tree'], bush: ['bushAlt1', 'bush2'], grass: ['#5AD08A', '#2FA868'], dirt: '#6E5236', far: '#7CE0A0' },
  { trees: ['treeDead', 'treeDead', 'treePine'], bush: ['bushAlt2', 'bush1'], grass: ['#8A6AD8', '#6A4AB8'], dirt: '#4A3A6A', far: '#9A7AE0' },
];
function drawSky(ctx, si, tint) {
  const gr = ctx.createLinearGradient(0, 0, 0, SURF);
  gr.addColorStop(0, tint ? mixHex(si.top, tint, 0.45 * (1 - si.over)) : si.top); gr.addColorStop(1, tint ? mixHex(si.bot, tint, 0.6 * (1 - si.over) + 0.1) : si.bot);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, SURF);
}
function drawHeadframe(ctx, wheelA, night) {
  const x0 = SX - 3, x1 = SX + SW + 3, top = 18;
  ctx.fillStyle = '#5E6670'; poly(ctx, [x0, SURF, x0 + 3, SURF, LIFT_X - 1, top + 6, LIFT_X - 3, top + 6], '#6E7780');
  poly(ctx, [x1, SURF, x1 - 3, SURF, LIFT_X + 1, top + 6, LIFT_X + 3, top + 6], '#5E6670');
  ctx.strokeStyle = '#7E8790'; ctx.lineWidth = 1.1;
  for (let i = 0; i < 4; i++) { const y = top + 16 + i * 15, wx = (y - top) * 0.16 + 2; ctx.beginPath(); ctx.moveTo(LIFT_X - wx, y); ctx.lineTo(LIFT_X + wx, y + 14); ctx.moveTo(LIFT_X + wx, y); ctx.lineTo(LIFT_X - wx, y + 14); ctx.stroke(); }
  ctx.fillStyle = '#4A525C'; rrect(ctx, LIFT_X - 9, top + 4, 18, 4, 1.2); ctx.fill();
  // sheave wheel
  ctx.save(); ctx.translate(LIFT_X, top); ctx.rotate(wheelA);
  circle(ctx, 0, 0, 7.2, '#3E454E'); circle(ctx, 0, 0, 5.6, '#C9D1DA'); circle(ctx, 0, 0, 4.4, '#3E454E');
  ctx.strokeStyle = '#C9D1DA'; ctx.lineWidth = 0.9; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * 1.047) * 4.6, Math.sin(i * 1.047) * 4.6); ctx.stroke(); }
  circle(ctx, 0, 0, 1.3, '#FFD34D'); ctx.restore();
  // warning lamp
  circle(ctx, LIFT_X, top - 8.5, 1.6, night > 0.2 ? '#FF5A3A' : '#C0392B');
  ctx.fillStyle = '#4A525C'; ctx.fillRect(LIFT_X - 0.5, top - 8, 1, 2.5);
}
function drawHopper(ctx, fill, col) {
  // bin on legs, ore pile grows with fill (0..1)
  ctx.fillStyle = '#5E6670'; ctx.fillRect(HOP_X - 6, 68, 2, 16); ctx.fillRect(HOP_X + 4, 68, 2, 16);
  poly(ctx, [HOP_X - 9, 56, HOP_X + 9, 56, HOP_X + 5, 70, HOP_X - 5, 70], '#8A949E');
  poly(ctx, [HOP_X + 2, 56, HOP_X + 9, 56, HOP_X + 5, 70, HOP_X + 1, 70], '#6E7780');
  ctx.fillStyle = '#B5BEC7'; ctx.fillRect(HOP_X - 9.5, 55, 19, 2);
  poly(ctx, [HOP_X + 3, 68, HOP_X + 9, 72, HOP_X + 8, 74, HOP_X + 2, 70.5], '#6E7780');   // chute
  if (fill > 0.001) {
    const h = 1.5 + 6 * Math.sqrt(clamp(fill, 0, 1));
    ctx.fillStyle = col[2]; ctx.beginPath(); ctx.moveTo(HOP_X - 8, 56); ctx.quadraticCurveTo(HOP_X, 56 - h * 2, HOP_X + 8, 56); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) gem(ctx, HOP_X - 5 + i * 3.3, 55.4 - h * (i % 2 ? 0.8 : 0.6), 1.5, col, i);
  }
}
function drawRails(ctx) {
  ctx.fillStyle = '#6B4728'; for (let x = CART_LOAD - 10; x < MKT_X + 4; x += 5) ctx.fillRect(x, SURF - 0.6, 3, 1.6);
  ctx.fillStyle = '#A3ACB5'; ctx.fillRect(CART_LOAD - 12, SURF - 1.4, MKT_X + 18 - CART_LOAD, 1);
}
function drawCartBody(ctx, x, fill, col, wheelA, face = 1) {
  // minecart, x = centre, rests on the rails at SURF
  const y = SURF - 2.5;
  for (const wx of [-4.6, 4.6]) { ctx.save(); ctx.translate(x + wx, y); ctx.rotate(wheelA); circle(ctx, 0, 0, 2.6, '#3E454E'); ctx.fillStyle = '#8A949E'; ctx.fillRect(-2, -0.4, 4, 0.8); ctx.fillRect(-0.4, -2, 0.8, 4); ctx.restore(); }
  if (fill > 0.001) {
    const h = 1 + 4.5 * Math.sqrt(clamp(fill, 0, 1));
    ctx.fillStyle = col[2]; ctx.beginPath(); ctx.moveTo(x - 7, y - 9); ctx.quadraticCurveTo(x, y - 9 - h * 2, x + 7, y - 9); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) gem(ctx, x - 4.5 + i * 3, y - 9.5 - h * (i % 2 ? 0.75 : 0.55), 1.4, col, i * 0.7);
  }
  poly(ctx, [x - 8, y - 10, x + 8, y - 10, x + 6.5, y - 1.5, x - 6.5, y - 1.5], '#8A949E');
  poly(ctx, [x + 1, y - 10, x + 8, y - 10, x + 6.5, y - 1.5, x + 1, y - 1.5], '#6E7780');
  ctx.fillStyle = '#B5BEC7'; rrect(ctx, x - 8.8, y - 11, 17.6, 2, 1); ctx.fill();
  ctx.fillStyle = '#5E6670'; for (const rx of [-5, 0, 5]) circle(ctx, x + rx, y - 5, 0.6, '#5E6670');
}
function drawCage(ctx, y, fill, col) {
  // y = cage floor (world); cage 20 wide x 28 tall
  const x0 = LIFT_X - 10, x1 = LIFT_X + 10, top = y - 28;
  ctx.fillStyle = 'rgba(20,14,10,0.55)'; ctx.fillRect(x0 + 1, top + 2, 18, 26);
  ctx.fillStyle = '#9AA3AD'; ctx.fillRect(x0, top, 20, 2.2); ctx.fillRect(x0, y - 2, 20, 2.4);
  ctx.fillStyle = '#C9D1DA'; ctx.fillRect(x0, top, 20, 0.8);
  ctx.fillStyle = '#6E7780'; ctx.fillRect(x0, top, 1.6, 28); ctx.fillRect(x1 - 1.6, top, 1.6, 28);
  ctx.fillStyle = '#4A525C'; ctx.fillRect(LIFT_X - 1.2, top - 4, 2.4, 4);
  if (fill > 0.001) {
    const h = 1 + 5 * Math.sqrt(clamp(fill, 0, 1));
    ctx.fillStyle = col[2]; ctx.beginPath(); ctx.moveTo(x0 + 1.5, y - 2); ctx.quadraticCurveTo(LIFT_X + 5, y - 2 - h * 2, x1 - 1.5, y - 2); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) gem(ctx, LIFT_X + 0.5 + i * 2.6, y - 3 - h * (i % 2 ? 0.7 : 0.5), 1.3, col, i);
  }
}
function drawCageFront(ctx, y) {
  const x0 = LIFT_X - 10, top = y - 28;
  ctx.fillStyle = 'rgba(154,163,173,0.85)'; for (let i = 1; i < 5; i++) ctx.fillRect(x0 + i * 4 - 0.4, top + 2, 0.8, 24);
  ctx.fillStyle = '#9AA3AD'; ctx.fillRect(x0, top + 12, 20, 1.1);
}
function drawRefinery(ctx, built, t, heat, night) {
  const x = REF_X, y = SURF;
  if (!built) {
    // empty plot with a sign
    ctx.fillStyle = '#B5854F'; ctx.fillRect(x + 4, y - 3, 26, 3);
    ctx.fillStyle = '#7A5230'; ctx.fillRect(x + 15, y - 17, 2, 14);
    ctx.fillStyle = '#F4E3C3'; rrect(ctx, x + 6, y - 24, 20, 9, 1.5); ctx.fill(); ctx.fillStyle = '#B5854F'; ctx.fillRect(x + 6, y - 24, 20, 1.2);
    label(ctx, 'Refinery', x + 16, y - 19.4, 3.4, '#5A3A22', 'center', 'rgba(0,0,0,0)');
    return;
  }
  // chimney
  ctx.fillStyle = '#8E4A35'; ctx.fillRect(x + 22, y - 44, 6, 22); ctx.fillStyle = '#6E3626'; ctx.fillRect(x + 22, y - 44, 6, 2.4); ctx.fillRect(x + 26, y - 42, 2, 20);
  // building
  ctx.fillStyle = '#B5654A'; rrect(ctx, x, y - 26, 32, 26, 1.5); ctx.fill();
  ctx.fillStyle = '#9A5440'; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) ctx.fillRect(x + 1 + c * 5.3 + (r % 2) * 2.6, y - 24 + r * 4, 4.2, 0.6);
  poly(ctx, [x - 2, y - 25, x + 16, y - 33, x + 34, y - 25], '#6E7780'); poly(ctx, [x + 16, y - 33, x + 34, y - 25, x + 16, y - 25], '#5E6670');
  // furnace mouth
  const fl = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
  ctx.fillStyle = '#3A1F14'; rrect(ctx, x + 9, y - 17, 14, 13, 6); ctx.fill();
  const gr = ctx.createRadialGradient(x + 16, y - 8, 1, x + 16, y - 8, 9);
  gr.addColorStop(0, `rgba(255,${200 + 40 * heat | 0},90,${0.35 + 0.65 * heat * fl})`); gr.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = gr; rrect(ctx, x + 9.5, y - 16.5, 13, 12.5, 5.5); ctx.fill();
  ctx.fillStyle = '#4A525C'; ctx.fillRect(x + 8, y - 4, 16, 1.4);
  label(ctx, 'Refinery', x + 16, y - 21, 3, '#FFE7C2', 'center', 'rgba(60,20,10,0.8)');
  if (heat > 0.05) glow(ctx, x + 16, y - 9, 16 + 4 * fl, 'fire', 0.6 * heat + (night > 0.3 ? 0.2 : 0));
}
function drawBars(ctx, n) {   // stacked gold bars outside the refinery
  const x = REF_X + 34, y = SURF;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 3), col = i % 3, bx = x + col * 3.4 + (row % 2) * 1.7, by = y - 1.6 - row * 1.8;
    poly(ctx, [bx - 1.6, by + 0.9, bx + 1.6, by + 0.9, bx + 1.1, by - 0.9, bx - 1.1, by - 0.9], '#F2C230'); ctx.fillStyle = '#FFE58A'; ctx.fillRect(bx - 1.1, by - 0.9, 2.2, 0.5);
  }
}
function drawMarket(ctx, night, t) {
  const x = MKT_X + 2, y = SURF;
  ctx.fillStyle = '#8E6238'; ctx.fillRect(x + 1, y - 28, 2, 28); ctx.fillRect(x + 32, y - 28, 2, 28);
  // awning stripes
  for (let i = 0; i < 7; i++) { poly(ctx, [x - 1 + i * 5.3, y - 30, x + 4.3 + i * 5.3, y - 30, x + 4.3 + i * 5.3, y - 24, x - 1 + i * 5.3, y - 24], i % 2 ? '#FFFFFF' : '#E2533A'); circle(ctx, x + 1.65 + i * 5.3, y - 24, 2.65, i % 2 ? '#FFFFFF' : '#E2533A'); }
  ctx.fillStyle = '#C0392B'; ctx.fillRect(x - 1, y - 31.5, 37, 2);
  // sign with coin
  ctx.fillStyle = '#7A5230'; rrect(ctx, x + 8, y - 40, 19, 8, 2); ctx.fill();
  circle(ctx, x + 12, y - 36, 2.6, '#FFD34D'); label(ctx, '$', x + 12, y - 35.8, 3.4, '#B8861B', 'center', 'rgba(0,0,0,0)');
  label(ctx, 'Market', x + 20.5, y - 35.9, 3, '#FFF1D6', 'center', 'rgba(0,0,0,0)');
  // counter
  ctx.fillStyle = '#C98B4F'; rrect(ctx, x, y - 11, 35, 11, 1); ctx.fill(); ctx.fillStyle = '#B07A45'; ctx.fillRect(x, y - 11, 35, 2); ctx.fillStyle = '#A36F3E'; for (let i = 1; i < 5; i++) ctx.fillRect(x + i * 7, y - 9, 0.8, 9);
  // goods: crates and a scale
  ctx.fillStyle = '#B5854F'; rrect(ctx, x + 23, y - 17, 8, 6, 0.8); ctx.fill(); ctx.fillStyle = '#946A3C'; ctx.fillRect(x + 23, y - 15, 8, 0.8);
  gem(ctx, x + 25, y - 18, 1.6, BIOME[3].ore, 0.3); gem(ctx, x + 28.4, y - 18.3, 1.4, BIOME[4].ore, -0.2);
  if (night > 0.25) { glow(ctx, x + 17, y - 22, 14, 'lamp', night); circle(ctx, x + 17, y - 23, 1, '#FFF2C0'); }
}
function drawBoard(ctx, x, n, pulse) {   // contracts notice board next to the office
  const y = SURF;
  ctx.fillStyle = '#7A5230'; ctx.fillRect(x + 1, y - 12, 1.6, 12); ctx.fillRect(x + 12.4, y - 12, 1.6, 12);
  ctx.fillStyle = '#A36F3E'; rrect(ctx, x, y - 21, 15, 11, 1.2); ctx.fill(); ctx.fillStyle = '#8E6238'; ctx.fillRect(x, y - 21, 15, 1.2);
  for (let i = 0; i < Math.min(n, 3); i++) { ctx.fillStyle = ['#FFF6D8', '#E8F4FF', '#FFE4E4'][i]; ctx.save(); ctx.translate(x + 3 + i * 4.3, y - 16); ctx.rotate((i - 1) * 0.12); ctx.fillRect(-1.8, -2.6, 3.6, 5); ctx.fillStyle = '#E2533A'; ctx.fillRect(-0.5, -2.8, 1, 1); ctx.restore(); }
  if (pulse > 0) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(pulse * 6); circle(ctx, x + 14.5, y - 21, 2.2, '#E2533A'); label(ctx, '!', x + 14.5, y - 20.9, 3, '#FFFFFF', 'center', 'rgba(0,0,0,0)'); ctx.globalAlpha = 1; }
}
function drawCrate(ctx, x, y, fill, col) {   // stash bin on a shaft floor, x = left, y = floor
  if (fill > 0.001) {
    const h = 1 + 6 * Math.sqrt(clamp(fill, 0, 1));
    ctx.fillStyle = col[2]; ctx.beginPath(); ctx.moveTo(x + 0.5, y - 7); ctx.quadraticCurveTo(x + 7, y - 7 - h * 2, x + 13.5, y - 7); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) gem(ctx, x + 2.5 + i * 2.3, y - 7.4 - h * (i % 2 ? 0.8 : 0.55), 1.3, col, i * 0.8);
  }
  ctx.fillStyle = '#A36F3E'; rrect(ctx, x, y - 8, 14, 8, 0.8); ctx.fill();
  ctx.fillStyle = '#8E6238'; ctx.fillRect(x, y - 5.2, 14, 0.9); ctx.fillRect(x, y - 2.4, 14, 0.9);
  ctx.fillStyle = '#6E7780'; ctx.fillRect(x, y - 8, 1.6, 8); ctx.fillRect(x + 12.4, y - 8, 1.6, 8);
}
function drawLantern(ctx, x, y, t, night, k) {
  ctx.fillStyle = '#4A525C'; ctx.fillRect(x - 0.3, y - 3, 0.6, 3);
  const fl = 0.85 + 0.15 * Math.sin(t * 7 + k * 3) * Math.sin(t * 3.1 + k);
  ctx.fillStyle = '#3E454E'; rrect(ctx, x - 1.6, y, 3.2, 4.2, 0.8); ctx.fill();
  ctx.fillStyle = `rgba(255,214,120,${fl})`; ctx.fillRect(x - 1, y + 0.8, 2, 2.6);
  glow(ctx, x, y + 2, 13 * fl, 'lamp', 0.55);
}
function drawPadlock(ctx, x, y, s) {
  ctx.strokeStyle = '#C9D1DA'; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.arc(x, y - 2 * s, 2.6 * s, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#FFD34D'; rrect(ctx, x - 4 * s, y - 2 * s, 8 * s, 6.5 * s, 1.2 * s); ctx.fill();
  ctx.fillStyle = '#B8861B'; circle(ctx, x, y + 0.8 * s, 0.9 * s, '#B8861B'); ctx.fillRect(x - 0.4 * s, y + 0.8 * s, 0.8 * s, 1.8 * s);
}
function drawGeode(ctx, x, y, t, col) {
  const b = 1 + 0.06 * Math.sin(t * 8);
  glow(ctx, x, y, 12 * b, 'gold', 0.9);
  circle(ctx, x, y, 4.4 * b, '#6E6058'); circle(ctx, x - 0.6, y - 0.6, 3.6 * b, '#857668');
  circle(ctx, x + 0.3, y + 0.2, 2.8 * b, '#3A2E40');
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; crystal(ctx, x + Math.cos(a) * 0.9, y + Math.sin(a) * 0.9 + 1, 2.6, 1.2, col, a + Math.PI / 2); }
}
function drawRubble(ctx, x, y, hp, maxhp, t) {
  const n = 3 + Math.ceil(5 * hp / maxhp);
  for (let i = 0; i < n; i++) { const rx = x + (hash(i, 9) - 0.5) * 18, ry = y - 2 - hash(i, 3) * 7 * (hp / maxhp), r = 2.2 + hash(i, 5) * 2.5; circle(ctx, rx, ry, r, '#6E6058'); circle(ctx, rx - r * 0.25, ry - r * 0.3, r * 0.55, '#8A7C6E'); }
  if (Math.sin(t * 10) > 0) label(ctx, 'Tap!', x, y - 16, 3.6, '#FFD34D');
}
function drawTapHint(ctx, x, y, t, size = 1) {   // pulsing finger hint over a manual station
  const b = Math.sin(t * 5) * 1.2;
  ctx.save(); ctx.translate(x, y + b); ctx.scale(size, size);
  ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 5); circle(ctx, 0, 6.5, 4.2 + Math.sin(t * 5), '#FFFFFF'); ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF'; rrect(ctx, -1.6, -2, 3.2, 8, 1.6); ctx.fill(); rrect(ctx, -2.6, 2.5, 6.5, 5.5, 2); ctx.fill();
  ctx.fillStyle = '#F2C9A8'; rrect(ctx, -1.1, -1.5, 2.2, 7, 1.1); ctx.fill(); rrect(ctx, -2.1, 3, 5.5, 4.5, 1.6); ctx.fill();
  ctx.restore();
}
