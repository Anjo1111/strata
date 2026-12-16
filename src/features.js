// ---------- daily missions, the daily chest and streak, gem crafting ----------
const MISSION_MIN = 1e3, CRAFT_N = 5;
function dayStr(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayDiff(a, b) { const pa = a.split('-').map(Number), pb = b.split('-').map(Number); return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 864e5); }
// lifetime counters, so a reset in the middle of the day doesn't undo progress
function mCounter(kind) {
  switch (kind) {
    case 'taps': return S.taps; case 'earn': return S.allTime; case 'geodes': return S.geodes; case 'contracts': return S.stats.contracts;
    case 'levels': return S.stats.levels || 0; case 'abil': return S.stats.abil; case 'upg': return S.stats.upg || 0; case 'hurry': return S.stats.hurry;
    default: return 0;
  }
}
const MISSIONS = {
  taps: { w: 3, target: R => 150 + 50 * Math.floor(R() * 5), text: v => `Tap the rock ${fmt(v)} times` },
  earn: { w: 3, target: () => Math.max(2000, baseIncome() * 60 * 25), text: v => `Earn ${money(v)}` },
  geodes: { w: 2, target: R => 2 + Math.floor(R() * 2), text: v => `Crack ${v} geodes` },
  contracts: { w: 2, target: R => 2 + Math.floor(R() * 2), text: v => `Complete ${v} contracts` },
  levels: { w: 3, target: R => 50 + 25 * Math.floor(R() * 5), text: v => `Buy ${v} levels` },
  abil: { w: 1.5, cond: () => S.mgr.size > 0 || S.sup.size > 0, target: () => 3, text: v => `Use ${v} manager abilities` },
  upg: { w: 2, cond: () => UPGRADES.filter(u => !S.bought.has(u.id) && upgradeAvailable(u)).length >= 6, target: R => 3 + Math.floor(R() * 3), text: v => `Buy ${v} cash upgrades` },
  hurry: { w: 1, target: () => 20, text: v => `Hurry the lift or the cart ${v} times` },
};
function missionsOpen() { return (S.tut >= TUT_DONE || S.runs > 0) && S.allTime >= MISSION_MIN; }
function newDay(today) {
  const prev = S.daily, R = mulberry([...today].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + S.runs);
  let streak = prev ? prev.streak : 0; const last = prev ? prev.lastChest : null;
  if (!last || dayDiff(last, today) > 1) streak = 0;
  const pool = Object.keys(MISSIONS).filter(k => !MISSIONS[k].cond || MISSIONS[k].cond()), list = [];
  while (list.length < 3 && pool.length) {
    let r = R() * pool.reduce((a, k) => a + MISSIONS[k].w, 0), pick = pool[0];
    for (const k of pool) { r -= MISSIONS[k].w; if (r <= 0) { pick = k; break; } }
    pool.splice(pool.indexOf(pick), 1);
    const i = list.length, inc = Math.max(1, baseIncome());
    const reward = i === 0 ? { t: 'cash', v: Math.max(500, inc * 600) } : i === 1 ? { t: 'gem', v: 1 } : S.runs > 0 ? { t: 'smp', v: Math.max(1, Math.round(0.01 * Math.max(S.earned + claimable(), 50))) } : { t: 'cash', v: Math.max(800, inc * 900) };
    list.push({ id: pick, kind: pick, target: MISSIONS[pick].target(R), base: mCounter(pick), reward, claimed: false, note: false });
  }
  S.daily = { day: today, list, chest: false, streak, lastChest: last };
}
function dailyState() {
  if (!missionsOpen()) return null;
  const today = dayStr();
  if (!S.daily || S.daily.day !== today) newDay(today);
  const d = S.daily, done = d.chest ? d.streak : d.lastChest && dayDiff(d.lastChest, today) === 1 ? d.streak : 0;
  d.streakShown = done ? ((done - 1) % 7) + 1 : 0;
  return d;
}
function missionProg(m) { return Math.max(0, mCounter(m.kind) - m.base); }
function missionText(m) { return MISSIONS[m.kind] ? MISSIONS[m.kind].text(m.target) : m.kind; }
function claimMission(id) {
  const d = dailyState(); if (!d) return; const m = d.list.find(x => x.id === id);
  if (!m || m.claimed || missionProg(m) < m.target) return;
  m.claimed = true; S.stats.missions = (S.stats.missions || 0) + 1;
  const r = m.reward;
  if (r.t === 'cash') { earn(r.v); fxCoinsFromCenter(8); } else if (r.t === 'smp') { S.earned += r.v; } else giveGem(96, UG + 10);
  SFX.mission(); vibrate([15, 40, 15]); refreshEco(); renderSheet(true); updateUI(true); save(true);
  toast(`Mission done: ${rewardText(r)}`);
}
function chestDay(d) { const today = dayStr(); return d.lastChest && dayDiff(d.lastChest, today) === 1 ? d.streak + 1 : 1; }
function chestText(d) { const n = Math.min(7, ((chestDay(d) - 1) % 7) + 1); return `${n} gem${n > 1 ? 's' : ''} and ${money(Math.max(1000, baseIncome() * 1800))}`; }
function openChest() {
  const d = dailyState(); if (!d || d.chest || !d.list.every(m => m.claimed)) return;
  const day = chestDay(d), n = Math.min(7, ((day - 1) % 7) + 1), cash = Math.max(1000, baseIncome() * 1800);
  d.streak = day; d.lastChest = dayStr(); d.chest = true; S.stats.streak = Math.max(S.stats.streak || 0, day);
  earn(cash); const got = []; for (let i = 0; i < n; i++) { const id = giveGem(96, UG + 10); got.push(GEMS.find(g => g.id === id).name); }
  SFX.prestige(); fxConfetti(); fxCoinsFromCenter(12); vibrate([30, 60, 30]); refreshEco(); renderSheet(true); updateUI(true); save(true);
  openModal(`<h2>Daily chest, day ${day}</h2><p class="big">${money(cash)}</p><p>and ${n} gem${n > 1 ? 's' : ''}: ${esc(got.join(', '))}.</p><p class="note">Come back tomorrow for three new missions. Your streak grows each day you open the chest${day % 7 === 0 ? ', and the gems start again at one after day seven' : ', up to seven gems a day'}.</p>`, [{ label: 'Nice', cls: 'primary' }]);
}
// once a second: roll over at midnight, and say so when a mission is done
function dailyTick() {
  const d = dailyState(); if (!d) return;
  for (const m of d.list) if (!m.claimed && !m.note && missionProg(m) >= m.target) { m.note = true; toast(`Mission complete: ${missionText(m)}. Claim it in Tasks.`); SFX.select(); }
}
function sanitizeDaily(d) {
  if (!d || typeof d !== 'object' || typeof d.day !== 'string' || !Array.isArray(d.list)) return null;
  const list = d.list.filter(m => m && MISSIONS[m.kind] && isFinite(m.target) && isFinite(m.base) && m.reward && ['cash', 'gem', 'smp'].includes(m.reward.t)).slice(0, 3)
    .map(m => ({ id: m.kind, kind: m.kind, target: +m.target, base: +m.base, reward: { t: m.reward.t, v: num(m.reward.v, 1) }, claimed: !!m.claimed, note: !!m.note }));
  return { day: d.day, list, chest: !!d.chest, streak: Math.floor(num(d.streak)), lastChest: typeof d.lastChest === 'string' ? d.lastChest : null };
}
// five of one gem become one of the next gem in the row
function craftGem(id) {
  const i = GEMS.findIndex(g => g.id === id); if (i < 0 || i >= GEMS.length - 1 || (S.gems[id] || 0) < CRAFT_N) return;
  const nx = GEMS[i + 1];
  S.gems[id] -= CRAFT_N; S.stats.crafted = (S.stats.crafted || 0) + 1;
  const before = gemLevel(S.gems[nx.id] || 0); S.gems[nx.id] = (S.gems[nx.id] || 0) + 1; const after = gemLevel(S.gems[nx.id]);
  SFX.gem(); vibrate(15); refreshEco(); renderSheet(true); updateUI(true); save();
  toast(`Crafted a ${nx.name}${after > before ? `: level ${after}, ${gemText(nx, after)}` : ''}`);
}
