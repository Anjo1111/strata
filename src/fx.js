// ---------- screen effects over everything: coins flying to the cash counter, confetti ----------
const fxCanvas = $('#fx'), fxg = fxCanvas.getContext('2d'), fxItems = [];
let fxW = 0, fxH = 0, fxDPR = 1, fxDirty = false, lastBump = 0;
const CONF = ['#FFC93C', '#3DBF7B', '#3A86E2', '#E2533A', '#9B59D0', '#FFFFFF', '#FF8AD8'];
function fxSize() {
  const w = window.innerWidth, h = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
  if (w !== fxW || h !== fxH || d !== fxDPR) { fxW = w; fxH = h; fxDPR = d; fxCanvas.width = Math.round(w * d); fxCanvas.height = Math.round(h * d); }
}
function bumpCash() { const t = performance.now(); if (t - lastBump < 250) return; lastBump = t; const el = $('#cash'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function cashTarget() { const c = $('#cash').getBoundingClientRect(); return [c.left + Math.min(c.width, 70) * 0.5, c.top + c.height * 0.5]; }
function onScreen(sx, sy) { const r = $('#sceneWrap').getBoundingClientRect(); return sy > r.top && sy < r.bottom && sx > r.left && sx < r.right; }
// coins from a world position (x, y) to the cash counter
function fxCoins(wx, wy, n) {
  if (REDUCED || document.hidden) { bumpCash(); return; }
  const [sx, sy] = worldToScreen(wx, wy); if (!onScreen(sx, sy)) { bumpCash(); return; }
  flyCoins(sx, sy, n);
}
function fxCoinsFromCenter(n) { if (REDUCED) { bumpCash(); return; } flyCoins(window.innerWidth / 2, window.innerHeight * 0.45, n); }
function flyCoins(sx, sy, n) {
  const [tx, ty] = cashTarget();
  for (let i = 0; i < Math.min(n, 14); i++) fxItems.push({ k: 'coin', sx, sy, cx: sx + (Math.random() - 0.5) * 90, cy: sy - 40 - Math.random() * 70, tx: tx + (Math.random() - 0.5) * 16, ty, t: -i * 0.045, dur: 0.6 + Math.random() * 0.2, spin: Math.random() * 6, r: 6 + Math.random() * 2 });
}
function fxConfetti() { if (REDUCED) return; for (let i = 0; i < 110; i++) addConf(fxW * (0.2 + Math.random() * 0.6), -10 - Math.random() * 40, (Math.random() - 0.5) * 360, 80 + Math.random() * 220); }
function fxConfettiAt(wx, wy, n = 40) {
  if (REDUCED) return; const [sx, sy] = worldToScreen(wx, wy); if (!onScreen(sx, sy)) return;
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 160 + Math.random() * 260; addConf(sx, sy, Math.cos(a) * v, Math.sin(a) * v); }
}
function addConf(x, y, vx, vy) { if (fxItems.length > 400) return; fxItems.push({ k: 'conf', x, y, vx, vy, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, w: 5 + Math.random() * 5, h: 3 + Math.random() * 3, c: CONF[Math.floor(Math.random() * CONF.length)], life: 2.2 + Math.random() * 0.8 }); }
function drawCoin(x, y, r, spin) {
  const sx = Math.max(0.25, Math.abs(Math.cos(spin)));
  fxg.save(); fxg.translate(x, y); fxg.scale(sx, 1);
  fxg.fillStyle = '#B57D10'; fxg.beginPath(); fxg.arc(0, 1.2, r, 0, Math.PI * 2); fxg.fill();
  fxg.fillStyle = '#FFC93C'; fxg.beginPath(); fxg.arc(0, 0, r, 0, Math.PI * 2); fxg.fill();
  fxg.fillStyle = '#FFE58A'; fxg.beginPath(); fxg.arc(-r * 0.25, -r * 0.3, r * 0.45, 0, Math.PI * 2); fxg.fill();
  fxg.strokeStyle = '#D99A1C'; fxg.lineWidth = 1.4; fxg.beginPath(); fxg.arc(0, 0, r * 0.62, 0, Math.PI * 2); fxg.stroke();
  fxg.restore();
}
function updateScreenFX(dt) {
  if (!fxItems.length) { if (fxDirty) { fxg.setTransform(1, 0, 0, 1, 0, 0); fxg.clearRect(0, 0, fxCanvas.width, fxCanvas.height); fxDirty = false; } return; }
  fxSize(); fxDirty = true;
  fxg.setTransform(fxDPR, 0, 0, fxDPR, 0, 0); fxg.clearRect(0, 0, fxW, fxH);
  for (let i = fxItems.length - 1; i >= 0; i--) {
    const p = fxItems[i];
    if (p.k === 'coin') {
      p.t += dt; p.spin += dt * 12; if (p.t < 0) continue;
      const u = Math.min(1, p.t / p.dur), e = u * u * (3 - 2 * u), a = 1 - e;
      const x = a * a * p.sx + 2 * a * e * p.cx + e * e * p.tx, y = a * a * p.sy + 2 * a * e * p.cy + e * e * p.ty;
      drawCoin(x, y, p.r * (1 - 0.35 * e), p.spin);
      if (u >= 1) { fxItems.splice(i, 1); bumpCash(); }
    } else {
      p.vy += 520 * dt; p.vx *= 1 - 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
      if (p.life <= 0 || p.y > fxH + 20) { fxItems.splice(i, 1); continue; }
      fxg.save(); fxg.translate(p.x, p.y); fxg.rotate(p.rot); fxg.scale(1, Math.abs(Math.cos(p.rot * 1.7)) * 0.8 + 0.2); fxg.globalAlpha = Math.min(1, p.life * 1.5);
      fxg.fillStyle = p.c; fxg.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); fxg.restore();
    }
  }
}
