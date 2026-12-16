// ---------- Kenney Toon Characters (CC0, www.kenney.nl): vector parts on a pose rig ----------
// TOON (toon.js): chars[key] = { pal:[hex], parts:{ name:[[colorIndex|'G', pathD], ...] } }, rig[pose] = [[partIndex, a,b,c,d,e,f], ...]
// Rig units: a pose lives in a 96 x 128 cell, feet at y ~128, centre x ~48, faces right.
const TOON_KEYS = ['malePerson', 'femalePerson', 'maleAdventurer', 'femaleAdventurer'];
const TOON_SHIRT = {
  malePerson: { parts: ['body'], cols: ['#EEA160', '#D78B49'] },
  femalePerson: { parts: ['arm', 'body'], cols: ['#3DBF7B', '#25A863'] },
  maleAdventurer: { parts: ['arm', 'body'], cols: ['#3DBF7B', '#25A863'] },
  femaleAdventurer: { parts: ['arm', 'body'], cols: ['#79ADCB', '#5A93B4', '#69A1C2'] },
  robot: { parts: [], cols: ['#5393C5'] },
};
const TOON_PANTS = {
  malePerson: { parts: ['body', 'leg', 'legBend'], cols: ['#676AC6', '#4C4EAA'] },
  femalePerson: { parts: ['body', 'leg', 'legBend'], cols: ['#676AC6'] },
  maleAdventurer: { parts: ['body', 'leg', 'legBend'], cols: ['#EEA160', '#D78B49'] },
  femaleAdventurer: { parts: ['body', 'leg', 'legBend'], cols: ['#EEA160'] },
  robot: { parts: [], cols: ['#334E63'] },
};
function hexHsl(h) {
  const n = parseInt(h.slice(1), 16), r = (n >> 16 & 255) / 255, g2 = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2; let hh = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g2 - b) / d + (g2 < b ? 6 : 0) : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; hh /= 6; }
  return [hh, s, l];
}
function hslHex(hh, s, l) {
  s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const f = n => { const k = (n + hh * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}
// recolour a garment family: keep each tone's lightness offset from the family's main tone
function garmentMap(cols, target) {
  const base = hexHsl(cols[0]), t = hexHsl(target), m = {};
  for (const c of cols) { const h = hexHsl(c); m[c] = hslHex(t[0], t[1] * (base[1] > 0.05 ? h[1] / base[1] : 1), t[2] + (h[2] - base[2])); }
  return m;
}
const TOON_P = TOON.parts, TOON_PI = Object.fromEntries(TOON_P.map((p, i) => [p, i]));
const TOON_GEO = {};   // key -> part -> { paths:[[col, Path2D]], x0,y0,x1,y1 }
for (const key of [...TOON_KEYS, 'robot']) {
  const ch = TOON.chars[key], o = {};
  for (const pn in ch.parts) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const paths = ch.parts[pn].map(([ci, d]) => {
      const nums = d.match(/-?\d*\.?\d+/g).map(Number);
      for (let i = 0; i + 1 < nums.length; i += 2) { x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i]); y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1]); }
      return [ci === 'G' ? null : ch.pal[ci], new Path2D(d)];
    });
    o[pn] = { paths, x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };
  }
  TOON_GEO[key] = o;
}
// pose instances labelled by (part, occurrence) so different frames can be blended
const TOON_POSE = {};
for (const pn in TOON.rig) {
  const seen = {};
  TOON_POSE[pn] = TOON.rig[pn].map(r => {
    let p = TOON_P[r[0]], ex = null; if (p.startsWith('head')) { ex = p; p = 'head'; }   // expressions share one head slot
    const n = (seen[p] = (seen[p] || 0) + 1); const [a, b, c, d, e, f] = r.slice(1); const sx = Math.hypot(a, b), th = Math.atan2(b, a), sy = (a * d - b * c) / sx;
    return { p, ex, lab: p + n, sx, sy, th, e, f };
  });
}
// variant cache: one small canvas per part, rendered at the current device scale
let toonScale = 0; const toonCache = new Map();
function toonVariant(key, shirt, pants, skinMap) { return key + '|' + (shirt || '') + '|' + (pants || '') + '|' + (skinMap || ''); }
const TOON_SKIN = {
  dark: { from: ['#BF7958', '#A8603F', '#955435'], to: ['#8A5A3C', '#744A31', '#5F3C27'] },
  light: { from: ['#FFD7B1', '#F0C49A', '#E7B687'], to: ['#F6C9A0', '#E5B288', '#D9A273'] },
};
function toonPart(key, shirt, pants, skin, pn, s) {
  s = Math.max(0.25, Math.round(s * 8) / 8);   // a few cached scales, not one per character size
  const vk = toonVariant(key, shirt, pants, skin) + '|' + pn + '|' + s;
  let c = toonCache.get(vk); if (c) return c;
  const G = TOON_GEO[key][pn]; if (!G) return null;
  const map = {};
  if (shirt && TOON_SHIRT[key].parts.includes(pn)) Object.assign(map, garmentMap(TOON_SHIRT[key].cols, shirt));
  if (pants && TOON_PANTS[key].parts.includes(pn)) Object.assign(map, garmentMap(TOON_PANTS[key].cols, pants));
  if (skin && TOON_SKIN[skin]) { const S2 = TOON_SKIN[skin]; S2.from.forEach((f, i) => { if (!map[f]) map[f] = S2.to[i]; }); }
  const w = Math.max(1, Math.ceil((G.x1 - G.x0) * s)), h = Math.max(1, Math.ceil((G.y1 - G.y0) * s));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.setTransform(s, 0, 0, s, -G.x0 * s, -G.y0 * s);
  for (const [col, p] of G.paths) { if (!col) continue; x.fillStyle = map[col] || col; x.fill(p); }
  c = { cv, x0: G.x0, y0: G.y0, w: G.x1 - G.x0, h: G.y1 - G.y0 };
  if (toonCache.size > 900) toonCache.clear();
  toonCache.set(vk, c); return c;
}
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
// blend two poses (t in 0..1); parts that exist in only one pose snap at t = 0.5
function toonBlend(A, B, t) {
  if (!B || t <= 0) return A; if (t >= 1) return B;
  const mB = {}; for (const q of B) mB[q.lab] = q;
  const base = t < 0.5 ? A : B, mA = {}; for (const q of A) mA[q.lab] = q;
  return base.map(q => { const a = mA[q.lab], b = mB[q.lab]; if (!a || !b) return q; return { p: q.p, ex: q.ex, lab: q.lab, sx: lerp(a.sx, b.sx, t), sy: Math.sign(t < 0.5 ? a.sy : b.sy) * lerp(Math.abs(a.sy), Math.abs(b.sy), t), th: angLerp(a.th, b.th, t), e: lerp(a.e, b.e, t), f: lerp(a.f, b.f, t) }; });
}
// pose sampler for named animations; ph = phase in cycles (walk/run) or 0..1 (swing)
const WALK8 = ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7'];
function toonPose(anim, ph) {
  switch (anim) {
    case 'walk': { const u = ((ph % 1) + 1) % 1 * 8, i = Math.floor(u); return toonBlend(TOON_POSE[WALK8[i]], TOON_POSE[WALK8[(i + 1) % 8]], u - i); }
    case 'run': { const R3 = ['run0', 'run1', 'run2', 'run1']; const u = ((ph % 1) + 1) % 1 * 4, i = Math.floor(u); return toonBlend(TOON_POSE[R3[i]], TOON_POSE[R3[(i + 1) % 4]], u - i); }
    case 'swing': {   // 0..0.45 wind-up, 0.45..0.6 strike, 0.6..1 recover
      if (ph < 0.45) return toonBlend(TOON_POSE.attack0, TOON_POSE.attack1, ease(ph / 0.45));
      if (ph < 0.6) return toonBlend(TOON_POSE.attack1, TOON_POSE.attack2, (ph - 0.45) / 0.15);
      return toonBlend(TOON_POSE.attack2, TOON_POSE.attack0, ease((ph - 0.6) / 0.4));
    }
    case 'cheer': return toonBlend(TOON_POSE.cheer0, TOON_POSE.cheer1, 0.5 + 0.5 * Math.sin(ph * Math.PI * 2));
    case 'switch': return toonBlend(TOON_POSE.switch0, TOON_POSE.switch1, 0.5 + 0.5 * Math.sin(ph * Math.PI * 2));
    case 'idle': return toonBlend(TOON_POSE.idle, TOON_POSE.idle, 0);
    default: return TOON_POSE[anim] || TOON_POSE.idle;
  }
}
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
// draw a character with feet at (x, y) in world units; k = world units per rig unit; ctx scaled by SC (device px per world unit)
// o: { key, shirt, pants, skin, anim, ph, face:+1/-1, head:'head'|'headFocus'|'headShock', tool(ctx, handIndex), hat(ctx), breathe }
let NECK = null;
function neckShadow() { if (NECK) return NECK; NECK = document.createElement('canvas'); NECK.width = NECK.height = 48; const x = NECK.getContext('2d'), gr = x.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, 'rgba(0,0,0,0.30)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 48, 48); return NECK; }
function drawToon(ctx, x, y, k, o, SC) {
  const pose = o.pose || toonPose(o.anim || 'idle', o.ph || 0), s = k * SC, key = o.key;
  ctx.save(); ctx.translate(x, y); ctx.scale(k * (o.face || 1), k);
  if (o.breathe) ctx.scale(1, 1 + 0.012 * Math.sin(o.breathe));
  ctx.translate(-48, -128);
  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(48, 127.5, 22, 4, 0, 0, Math.PI * 2); ctx.fill();
  let hands = 0;
  for (const q of pose) {
    if (q.p === 'shadow') {
      const ct = Math.cos(q.th), st = Math.sin(q.th);
      ctx.save(); ctx.transform(q.sx * ct, q.sx * st, -q.sy * st, q.sy * ct, q.e, q.f);
      ctx.drawImage(neckShadow(), -13.45, -13.45, 26.9, 26.9); ctx.restore(); continue;
    }
    let pn = q.p;
    if (pn === 'head') pn = o.head || q.ex || 'head';
    if (q.p === 'hand' && hands === 0 && o.under) o.under(ctx);
    const part = toonPart(key, o.shirt, o.pants, o.skin, pn, s); if (!part) continue;
    const ct = Math.cos(q.th), st = Math.sin(q.th);
    ctx.save(); ctx.transform(q.sx * ct, q.sx * st, -q.sy * st, q.sy * ct, q.e, q.f);
    if (q.p === 'hand') { if (o.tool) o.tool(ctx, hands, q); hands++; }
    ctx.drawImage(part.cv, part.x0, part.y0, part.w, part.h);
    if (q.p === 'body' && o.onBody) o.onBody(ctx);
    if (q.p === 'head' && o.hat) o.hat(ctx, key);
    ctx.restore();
  }
  ctx.restore();
}
