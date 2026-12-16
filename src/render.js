// ---------- canvas, camera, sky ----------
const canvas = $('#scene');
let g = canvas.getContext('2d');
let SC = 4, DPR = 1, H = 300, viewTop = 0, viewBot = 300;
const tutHints = () => S.set.hints && S.tut < 3;
function sceneHeight() { return UG + LH * Math.min(NM, S.un + 1) + 20; }
let sizeKey = '';
function resize() {
  const wrap = $('#sceneWrap');
  const cw = wrap.clientWidth, ch = wrap.clientHeight; if (!cw || !ch) return;
  const viewH = UG + LH * 1.85;
  const cssW = Math.floor(window.innerWidth >= 900 ? Math.min(cw, Math.max(440, ch * W / viewH)) : cw);
  const h2 = Math.max(sceneHeight(), Math.ceil(ch * W / cssW) + 1);
  // keep the canvas within 4096 device pixels a side, so phone GPUs can still draw it; Fewer effects draws at 2x
  DPR = Math.min(S.set && S.set.lowfx ? 2 : 3, window.devicePixelRatio || 1, 4096 / (h2 * cssW / W), 4096 / cssW);
  const key = cssW + '|' + DPR.toFixed(3) + '|' + h2;
  if (key !== sizeKey) {
    sizeKey = key; SC = cssW * DPR / W; H = h2;
    canvas.width = Math.round(W * SC); canvas.height = Math.round(H * SC);
    const cssH = (H * SC / DPR) + 'px';
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH;
    const st = $('#stage'); st.style.width = cssW + 'px'; st.style.height = cssH;
    g = canvas.getContext('2d');
  }
  layoutOverlay();
}
let SKYI = null, skyKey = -1, skyCache = null, skyCacheKey = '';
function localHour() { const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function updateSky() { const h = localHour(), key = Math.floor(h * 30); if (key !== skyKey || !SKYI) { skyKey = key; SKYI = skyAt(h); } }
const STARS = Array.from({ length: 50 }, (_, i) => [hash(i, 1) * W, hash(i, 2) * 60, hash(i, 3) * 6, 0.25 + hash(i, 4) * 0.35]);
const clouds = [{ n: 'cloud1', x: 8, y: 13, h: 9, v: 1.3 }, { n: 'cloud3', x: 70, y: 24, h: 7, v: 0.9 }, { n: 'cloud2', x: 126, y: 8, h: 10, v: 1.7 }];
let birds = null, nextBirds = 20;

// ---------- pose helpers (mix a walk with held arms) ----------
function qM(q) { const c = Math.cos(q.th), s = Math.sin(q.th); return [q.sx * c, q.sx * s, -q.sy * s, q.sy * c, q.e, q.f]; }
function mMul(A, B) { const [a, b, c, d, e, f] = A, [A2, B2, C2, D2, E2, F2] = B; return [a * A2 + c * B2, b * A2 + d * B2, a * C2 + c * D2, b * C2 + d * D2, a * E2 + c * F2 + e, b * E2 + d * F2 + f]; }
function mInv(M) { const [a, b, c, d, e, f] = M, det = a * d - b * c; return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]; }
function mQ(M, q0) { const [a, b, c, d, e, f] = M, sx = Math.hypot(a, b), th = Math.atan2(b, a), sy = (a * d - b * c) / sx; return { p: q0.p, ex: q0.ex, lab: q0.lab, sx, sy, th, e, f }; }
function poseMix(lower, upper) {
  const bl = lower.find(q => q.p === 'body'), bu = upper.find(q => q.p === 'body');
  const T = mMul(qM(bl), mInv(qM(bu))), out = []; let legs = false;
  for (const q of upper) {
    if (q.p === 'arm' || q.p === 'hand') out.push(mQ(mMul(T, qM(q)), q));
    else if (q.p === 'leg' || q.p === 'legBend') { if (!legs) { for (const l of lower) if (l.p === 'leg' || l.p === 'legBend') out.push(l); legs = true; } }
    else { const l = lower.find(x => x.p === q.p); if (l) out.push(l); }
  }
  const hs = out.filter(q => q.p === 'hand'); out.mid = hs.length ? [hs.reduce((a, q) => a + q.e, 0) / hs.length, hs.reduce((a, q) => a + q.f, 0) / hs.length] : [48, 100];
  return out;
}
function carryPose(ph) { return poseMix(toonPose('walk', ph), TOON_POSE.hold); }
function pushPose(ph) { return poseMix(toonPose('walk', ph), TOON_POSE.hold); }
function sackAt(col) { return (ctx, pose) => { const [mx, my] = pose.mid; ctx.save(); ctx.translate(mx - 50, my - 100); oreSack(col)(ctx); ctx.restore(); }; }

// ---------- people ----------
const LOOKS = {
  foreman: { key: 'maleAdventurer', shirt: '#F4F6F8', pants: '#4A5568', hat: hardHat('foreman', false), tool: clipboard() },
  manager: { key: 'malePerson', shirt: '#3A4A6B', pants: '#2E3445', hat: glasses(), tie: '#E2533A' },
  super: { key: 'femalePerson', shirt: '#E0A81C', pants: '#7A5A1A', hat: crownHat() },
  lift: { key: 'malePerson', shirt: '#F28C28', hat: hardHat('lift', true) },
  cart: { key: 'maleAdventurer', shirt: '#3A86E2', hat: hardHat('cart', false) },
  ref: { key: 'femaleAdventurer', shirt: '#7A7F87', hat: hardHat('ref', false) },
  merchant: { key: 'femalePerson', shirt: '#E2533A', hat: null },
  investor: { key: 'malePerson', shirt: '#3A3F4A', pants: '#2E323A', hat: null, tie: '#C0392B', tool: briefcase() },
};
function drawPerson(lk, x, y, o) {
  const L = typeof lk === 'string' ? LOOKS[lk] : lk;
  const hooks = { key: L.key, shirt: L.shirt, pants: L.pants, skin: o.skin || L.skin, face: o.face || 1, anim: o.anim, ph: o.ph, pose: o.pose, head: o.head, hat: o.hat !== undefined ? o.hat : L.hat, tool: o.tool !== undefined ? o.tool : L.tool, under: o.under, breathe: o.breathe, onBody: L.tie ? tieOn(L.tie) : null };
  if (hooks.under) { const u = hooks.under, P = hooks.pose || toonPose(hooks.anim || 'idle', hooks.ph || 0); hooks.pose = P; hooks.under = ctx => u(ctx, P); }
  drawToon(g, x, y, o.k || KCH, hooks, SC);
}
// small badge over a station worker: M = manager, crown = super manager; a pulsing bolt when an ability is ready
const bubbles = [];
function rankBadge(id, x, y) {
  if (S.sup.has(SUPER_OF(id))) { poly(g, [x - 2.6, y + 1.2, x - 2.6, y - 1.6, x - 1.3, y - 0.4, x, y - 2.2, x + 1.3, y - 0.4, x + 2.6, y - 1.6, x + 2.6, y + 1.2], '#FFD34D'); }
  else if (S.mgr.has(id)) { circle(g, x, y, 2.1, '#9B59D0'); label(g, 'M', x, y + 0.1, 2.4, '#FFFFFF', 'center', 'rgba(0,0,0,0)'); }
  if ((S.act[id] || 0) > now()) glow(g, x, y + 10, 12, 'gold', 0.35 + 0.15 * Math.sin(clock * 8));
}
function abilityBubble(id, x, y) {
  const s = 1 + 0.08 * Math.sin(clock * 6);
  glow(g, x, y, 7, 'gold', 0.6); circle(g, x, y, 3.3 * s, '#FFD34D'); circle(g, x, y, 2.6 * s, '#FFE58A');
  poly(g, [x + 0.4, y - 2, x - 1.3, y + 0.3, x - 0.1, y + 0.3, x - 0.5, y + 2, x + 1.3, y - 0.5, x + 0.1, y - 0.5], '#B8861B');
  bubbles.push({ id, x, y });
}
function bossLook(id) { if (S.sup.has(SUPER_OF(id))) return 'super'; if (S.mgr.has(id)) return 'manager'; if (isAuto(id)) return 'foreman'; return null; }
function bossAnim(t, seed) { const c = (t * 0.25 + seed) % 4; return c < 1.6 ? 'idle' : c < 2.4 ? 'talk' : c < 3.2 ? 'think' : 'show'; }

// ---------- drawing the scene ----------
function drawSurface(night) {
  const pl = planet(), lk = look(), tint = pl.sky ? pl.sky.tint : null;
  const skk = skyKey + '|' + S.planet + '|' + SC;
  if (skyCacheKey !== skk) { skyCacheKey = skk; skyCache = mk(W * SC, SURF * SC); const x = skyCache.getContext('2d'); x.scale(SC, SC); drawSky(x, SKYI, tint); }
  g.drawImage(skyCache, 0, 0, W, SURF);
  // stars, sun and moon
  if (night > 0.15) for (const [x, y, ph, r] of STARS) { const v = 0.5 + 0.5 * Math.sin(clock * 1.3 + ph); g.globalAlpha = night * (0.4 + 0.6 * v); circle(g, x, y, r, '#FFFFFF'); }
  g.globalAlpha = 1;
  const h = SKYI.hour, dayT = clamp((h - 6) / 13, 0, 1), nightT = ((h + 24 - 19.5) % 24) / 11;
  if (h >= 6 && h <= 19.5) { const sx = 10 + dayT * 140, sy = 46 - Math.sin(dayT * Math.PI) * 34; glow(g, sx, sy, 16, 'gold', 0.6); sprite(g, 'sun', sx, sy + 6, 12); }
  if (night > 0.2) { const mx = 12 + clamp(nightT, 0, 1) * 136, my = 44 - Math.sin(clamp(nightT, 0, 1) * Math.PI) * 30; sprite(g, new Date().getDate() % 2 ? 'moonFull' : 'moon', mx, my + 5, 10); }
  g.globalAlpha = clamp(1 - night * 1.1, 0.25, 1);
  for (const c of clouds) sprite(g, c.n, c.x, c.y + c.h, c.h);
  g.globalAlpha = 1;
  if (birds) { g.strokeStyle = night > 0.3 ? '#111827' : '#2A2A33'; g.lineWidth = 0.5; for (const [bx, by] of [[0, 0], [5, 2], [10, -1]]) { const f = Math.sin(clock * 9 + bx) * 1.2; g.beginPath(); g.moveTo(birds.x + bx - 1.6, birds.y + by - f); g.lineTo(birds.x + bx, birds.y + by); g.lineTo(birds.x + bx + 1.6, birds.y + by - f); g.stroke(); } }
  // far mountains and hills
  const mt = tinted('mountains', lk.far || '#9FC7E8', 0.35), hl = tinted('hills', lk.grass[1], 0.85);
  if (mt) { const mh = 22, mw = mh * mt.width / mt.height; for (let x = -10; x < W; x += mw) g.drawImage(mt, x, 72 - mh, mw, mh); }
  if (hl) { const hh = 14, hw = hh * hl.width / hl.height; for (let x = -20; x < W; x += hw) g.drawImage(hl, x, SURF + 1 - hh, hw, hh); }
  // trees and bushes behind the buildings
  const T = lk.trees, Bu = lk.bush;
  sprite(g, T[0], 50, SURF + 0.5, 24); sprite(g, T[1 % T.length], 67, SURF + 0.5, 21); sprite(g, T[2 % T.length], 155, SURF + 0.5, 22, true);
  sprite(g, Bu[0], 47, SURF + 0.5, 5); sprite(g, Bu[1], 119, SURF + 0.5, 4.5);
  // office with contracts board
  sprite(g, 'houseAlt1', 77, SURF + 0.4, 21);
  drawBoard(g, 56, S.contracts.length, S.contracts.length && ui.sheet !== 'tasks' ? clock : 0);
  drawRefinery(g, S.refLv > 0, clock, S.refLv > 0 && (isAuto('gR') || S.refBurn > 0) && S.refQ > 0 ? 1 : S.refLv > 0 ? 0.25 : 0, night);
  if (S.refLv > 0) drawBars(g, Math.round(S.barPile));
  drawMarket(g, night, clock);
  // ground
  g.fillStyle = lk.dirt; g.fillRect(0, SURF, W, UG - SURF + 1);
  g.fillStyle = lk.grass[0]; g.fillRect(0, SURF - 0.4, W, 2.2); g.fillStyle = lk.grass[1]; g.fillRect(0, SURF + 1.6, W, 0.9);
  drawHeadframe(g, wheelA, night);
  drawHopper(g, S.bin / Math.max(1e-9, E.cartCap * 2), BIOME[S.cart.col].ore);
  drawRails(g);
}
const weather = { parts: [], t: 0, planet: -1 };
function drawWeather(night) {
  const id = planet().id, dt = Math.min(0.1, Math.max(0, clock - weather.t)); weather.t = clock;
  if (weather.planet !== S.planet) { weather.planet = S.planet; weather.parts.length = 0; }
  const P = weather.parts, n = REDUCED ? 12 : 38;
  if (id === 'umbra') {   // aurora ribbons
    for (let b = 0; b < 2; b++) {
      g.fillStyle = b ? 'rgba(120,255,190,0.10)' : 'rgba(190,120,255,0.13)'; g.beginPath(); g.moveTo(0, 10 + b * 8);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, 10 + b * 8 + Math.sin(x * 0.05 + clock * (0.4 + b * 0.2)) * 5);
      for (let x = W; x >= 0; x -= 8) g.lineTo(x, 22 + b * 10 + Math.sin(x * 0.04 + clock * 0.3 + b) * 6);
      g.closePath(); g.fill();
    }
  }
  if (id === 'terra' || (id === 'umbra' && REDUCED)) return;
  while (P.length < n) P.push({ x: Math.random() * W, y: Math.random() * SURF, s: Math.random(), p: Math.random() * 6 });
  for (const q of P) {
    if (id === 'ares') { q.x += (14 + q.s * 16) * dt; q.y += Math.sin(clock * 2 + q.p) * 2 * dt; if (q.x > W + 2) { q.x = -2; q.y = 20 + Math.random() * 64; } g.globalAlpha = 0.35 + q.s * 0.3; circle(g, q.x, q.y, 0.35 + q.s * 0.45, '#E8A070'); }
    else if (id === 'glacia') { q.y += (6 + q.s * 8) * dt; q.x += Math.sin(clock + q.p) * 3 * dt; if (q.y > SURF) { q.y = -2; q.x = Math.random() * W; } g.globalAlpha = 0.6 + q.s * 0.4; circle(g, q.x, q.y, 0.4 + q.s * 0.5, '#FFFFFF'); }
    else if (id === 'verdant') {
      q.x += Math.sin(clock * 0.7 + q.p) * 4 * dt; q.y += Math.cos(clock * 0.5 + q.p * 2) * 3 * dt; if (q.y < 30) q.y = 80; if (q.y > SURF - 2) q.y = 34; if (q.x < 0) q.x = W; if (q.x > W) q.x = 0;
      if (night > 0.3) { const f = 0.5 + 0.5 * Math.sin(clock * 3 + q.p * 5); g.globalAlpha = night * f; glow(g, q.x, q.y, 2.4, 'gold', night * f * 0.8); circle(g, q.x, q.y, 0.45, '#F4FF9A'); }
      else { g.globalAlpha = 0.55; circle(g, q.x, q.y, 0.35 + q.s * 0.3, '#FFF6B0'); }
    } else if (id === 'umbra') { const f = 0.5 + 0.5 * Math.sin(clock * 2 + q.p * 7); g.globalAlpha = f * 0.7; circle(g, q.x, q.y * 0.7, 0.3 + q.s * 0.3, '#E9C8FF'); }
  }
  g.globalAlpha = 1;
}
function drawSurfacePeople(night) {
  const C = S.cart, col = BIOME[C.col].ore, moving = C.phase === 'go' || C.phase === 'back';
  // market merchant behind the counter
  const mAnim = merchant.cheer > 0 ? 'cheer' : (merchant.t % 7 < 1.5 ? 'talk' : 'idle');
  drawPerson('merchant', MKT_X + 20, SURF - 6, { anim: mAnim, ph: merchant.t * 2, face: -1, breathe: clock * 2 });
  g.fillStyle = '#C98B4F'; rrect(g, MKT_X + 2, SURF - 11, 35, 11, 1); g.fill(); g.fillStyle = '#B07A45'; g.fillRect(MKT_X + 2, SURF - 11, 35, 2);
  // smelter at the furnace
  if (S.refLv > 0) { const working = (isAuto('gR') || S.refBurn > 0) && S.refQ > 0; drawPerson('ref', REF_X + 4, SURF, { anim: working ? 'switch' : 'idle', ph: clock * 1.2, face: 1, breathe: clock * 2 }); rankBadge('gR', REF_X + 4, SURF - 27); }
  // cart and driver
  const cx = C.x, dir = C.dir, fill = C.cargo / Math.max(1e-9, E.cartCap);
  const cartX = cx + dir * 9;
  drawCartBody(g, cartX, fill, col, cartWheel);
  const anim = moving ? null : (C.phase === 'load' || C.phase === 'sell') ? 'interact' : 'idle';
  drawPerson('cart', cx, SURF, { pose: moving ? pushPose(C.wt) : undefined, anim, ph: clock, face: dir, breathe: clock * 2 });
  rankBadge('gC', cx, SURF - 27);
  if (C.cargo >= 0.01 && moving) pillLabel(g, money(C.cargo), cartX, SURF - 18, 2.8);
  // investor event
  const ev = S.ev;
  if (ev && ev.type === 'inv') {
    const walking = ev.st !== 'wait';
    drawPerson('investor', ev.x, SURF, { anim: walking ? 'walk' : 'show', ph: ev.ph, face: ev.st === 'out' ? 1 : -1 });
    if (!walking) { glow(g, ev.x, SURF - 14, 12, 'gold', 0.4 + 0.2 * Math.sin(clock * 6)); pillLabel(g, 'Tap me!', ev.x, SURF - 31, 2.8, 'rgba(224,168,28,0.95)', '#3B2A1E'); }
  }
  // manual hints on the surface
  if (!isAuto('gC') && C.phase === 'wait' && S.bin >= 0.01 && !tutHints()) drawTapHint(g, cx + 1, SURF - 30, clock, 0.8);
  if (S.refLv > 0 && !isAuto('gR') && S.refBurn <= 0 && S.refQ >= 0.01) drawTapHint(g, REF_X + 16, SURF - 40, clock, 0.8);
  // numbers over the stores
  if (S.bin >= 0.01) pillLabel(g, money(S.bin), HOP_X, 50, 2.7);
  if (S.refLv > 0 && S.refQ >= 0.01) pillLabel(g, `${money(S.refQ)} to smelt`, REF_X + 16, SURF - 49, 2.6, 'rgba(90,30,15,0.85)');
}
function drawLayer(k, night) {
  const top = UG + LH * k, open = k < S.un, B = BIOME[k];
  g.drawImage(layerTex(k, !open, SC), 0, top, W, LH);
  if (!open) {
    g.fillStyle = 'rgba(10,8,6,0.45)'; g.fillRect(SX + SW, top, W - SX - SW, LH);
    drawPadlock(g, 96, top + 20, 1.6);
    return;
  }
  const fy = top + FL, t = clock, rv = reveal[k];
  // ore boom glow
  if (S.boom[k] > now()) { g.globalAlpha = 0.18 + 0.08 * Math.sin(t * 5); g.fillStyle = '#FFD34D'; g.fillRect(SX + SW, top + TT, FACE - SX - SW, FL - TT); g.globalAlpha = 1; label(g, `Boom x5  ${Math.ceil((S.boom[k] - now()) / 1000)}s`, 96, top + TT + 5, 3.4, '#FFD34D'); }
  for (const lx of LANTERN_X) drawLantern(g, lx, top + TT + 4.4, t, night, k * 2 + lx);
  // stash crate and boss
  const fill = S.stash[k] / Math.max(1e-9, E.liftCap);
  drawCrate(g, 32, fy, fill, B.ore);
  if (S.stash[k] >= 0.01) pillLabel(g, money(S.stash[k]), 39, fy - 19, 2.7);
  const bl = bossLook('g' + k);
  if (bl) { drawPerson(bl, 50, fy, { anim: bossAnim(t, k), ph: t, face: 1, k: KCH * 0.95, breathe: t * 2 + k }); if ((S.act['g' + k] || 0) > now()) glow(g, 50, fy - 14, 14, 'gold', 0.3 + 0.15 * Math.sin(t * 8)); }
  // miners
  const tier = Math.min(5, Math.floor(msCount(S.lv[k], SHAFT_MS) / 3)), hat = hardHat('miner', true);
  for (const m of crew[k]) {
    let o;
    if (m.st === 'mine') o = { anim: 'swing', ph: m.t, face: 1, head: 'headFocus', tool: pickaxe(tier) };
    else if (m.st === 'back') o = { pose: carryPose(m.ph), face: -1, under: sackAt(B.ore), tool: null };
    else if (m.st === 'go' || m.st === 'home') o = { anim: 'walk', ph: m.ph, face: m.st === 'home' && m.x > 56 + m.i * 7 ? -1 : 1, tool: pickaxe(tier, -1.2) };
    else if (m.st === 'drop') o = { anim: 'down', face: -1, tool: null };
    else o = { anim: m.cave ? 'hurt' : 'idle', face: m.i % 2 ? -1 : 1, head: m.cave ? 'headShock' : undefined, tool: pickaxe(tier, -1.2), breathe: t * 2 + m.i };
    o.hat = hat; o.skin = m.skin;
    drawPerson({ key: m.key, shirt: B.shirt }, m.x, fy, o);
    if (!REDUCED && (m.st === 'mine' || m.st === 'go' || m.st === 'back')) glow(g, m.x + (m.st === 'back' ? -1 : 1) * 1.5, fy - 21, 9, 'lamp', 0.25);
  }
  // events in this shaft
  const ev = S.ev;
  if (ev && ev.type === 'cave' && ev.k === k) drawRubble(g, 96, fy, ev.hp, ev.max, t);
  if (ev && ev.type === 'vein' && ev.k === k) { glow(g, FACE - 2, fy - 20, 18 + 3 * Math.sin(t * 6), k === 7 ? 'purple' : k === 6 ? 'cold' : 'gold', 0.9); crystal(g, FACE - 2, fy - 8, 16, 7, B.ore, -1.4); crystal(g, FACE - 1, fy - 22, 12, 5, B.ore, -1.7); label(g, `Rare vein  ${ev.hp}`, FACE - 14, fy - 36, 3.4, '#FFFFFF'); }
  // plaque with the name and level
  const auto = isAuto('g' + k);
  if (!auto && !shaftWorking(k) && !(ev && ev.type === 'cave' && ev.k === k)) { if (!(k === 0 && tutHints())) drawTapHint(g, 96, top + 20, t); label(g, 'Tap to mine', 96, top + 39, 3.2, '#FFFFFF'); }
  else if (!auto && S.shift[k] > 0) { const p = S.shift[k] / SHIFT; g.fillStyle = 'rgba(0,0,0,0.45)'; rrect(g, 80, top + TT + 2, 32, 2.6, 1.3); g.fill(); g.fillStyle = '#FFD34D'; rrect(g, 80, top + TT + 2, 32 * p, 2.6, 1.3); g.fill(); }
  if (rv > 0) { g.globalAlpha = rv / 1.2; g.fillStyle = '#FFFFFF'; g.fillRect(SX + SW, top, W - SX - SW, LH); g.globalAlpha = 1; }
}
function drawLift() {
  const L = S.lift, y = liftY(L.d), col = BIOME[L.col].ore;
  g.strokeStyle = '#2A2F36'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(LIFT_X, 18); g.lineTo(LIFT_X, y - 32); g.stroke();
  drawCage(g, y, L.cargo / Math.max(1e-9, E.liftCap), col);
  const moving = L.phase === 'down' || L.phase === 'up';
  drawPerson('lift', LIFT_X - 4.5, y - 2, { anim: L.phase === 'load' || L.phase === 'unload' ? 'interact' : moving ? 'switch' : 'idle', ph: clock * (moving ? 2 : 1), face: 1, k: KCH * 0.88, breathe: clock * 2 });
  drawCageFront(g, y);
  glow(g, LIFT_X - 3, y - 22, 10, 'lamp', 0.3);
  rankBadge('gL', LIFT_X - 4.5, y - 29);
  if (L.cargo >= 0.01) pillLabel(g, money(L.cargo), LIFT_X, y - 33, 2.7);
  if (!isAuto('gL') && L.phase === 'wait' && !tutHints()) { let any = false; for (let k = 0; k < S.un; k++) if (S.stash[k] >= 0.01) any = true; if (any) drawTapHint(g, LIFT_X + 2, y - 44, clock, 0.8); }
}
function render() {
  updateSky();
  const night = SKYI.over;
  const wrap = $('#sceneWrap'), ppu = canvas.clientHeight / H || 1;
  viewTop = Math.max(0, wrap.scrollTop / ppu - 4); viewBot = Math.min(H, (wrap.scrollTop + wrap.clientHeight) / ppu + 4);
  g.setTransform(SC, 0, 0, SC, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.save(); g.beginPath(); g.rect(0, viewTop, W, viewBot - viewTop); g.clip(); bubbles.length = 0;
  g.fillStyle = '#120D0A'; g.fillRect(0, viewTop, W, viewBot - viewTop);
  const sx = shake.m ? (Math.random() * 2 - 1) * shake.m * 0.5 : 0, sy = shake.m ? (Math.random() * 2 - 1) * shake.m * 0.5 : 0;
  g.translate(sx, sy);
  if (viewTop < UG) drawSurface(night);
  for (let k = 0; k <= S.un && k < NM; k++) { const t = UG + LH * k; if (t + LH < viewTop || t > viewBot) continue; drawLayer(k, night); }
  const bot = UG + LH * Math.min(NM, S.un + 1);
  for (let y = bot, k = Math.min(NM - 1, S.un + 1); y < viewBot; y += LH, k = Math.min(NM - 1, k + 1)) { if (y + LH < viewTop) continue; g.drawImage(layerTex(k, true, SC), 0, y, W, LH); g.fillStyle = `rgba(14,10,8,${clamp(0.45 + (y - bot) / LH * 0.18, 0, 0.85)})`; g.fillRect(0, y, W, LH + 0.5); }
  if (S.un >= NM && bot < viewBot) label(g, 'The core lies deeper. Later versions dig on.', 80, bot + 10, 3.2, '#C9B391');
  drawLift();
  if (viewTop < UG) {
    drawWeather(night);
    drawSurfacePeople(night);
    if (night > 0.02) {
      g.fillStyle = `rgba(12,16,44,${night * 0.55})`; g.fillRect(0, 0, W, SURF + 2);
      // windows and lamps glow at night
      glow(g, 80, SURF - 9, 10, 'lamp', night); glow(g, 74, SURF - 14, 6, 'lamp', night * 0.6);
      glow(g, LIFT_X, 9.5, 5, 'red', night);
      if (S.refLv > 0) glow(g, REF_X + 16, SURF - 9, 18, 'fire', night * 0.7);
      glow(g, MKT_X + 19, SURF - 22, 14, 'lamp', night * 0.8);
    }
  }
  if (geode) drawGeode(g, geode.x, geode.y, clock, BIOME[geode.k].ore);
  for (const p of parts) { if (p.y < viewTop || p.y > viewBot) continue; g.globalAlpha = clamp(p.life / p.max * 2, 0, 1); circle(g, p.x, p.y, p.r, p.c); }
  g.globalAlpha = 1;
  if (S.tut < 1 && S.taps < 3 && !S.set.hints) { const b = Math.sin(clock * 5) * 1.2; label(g, 'Tap the copper shaft!', 96, UG + 6 + b, 4.4, '#FFD34D'); }
  for (const p of pops) { g.globalAlpha = clamp(p.life / p.max * 2, 0, 1); label(g, p.txt, p.x, p.y, p.size, p.c); }
  g.globalAlpha = 1;
  g.restore();
}
