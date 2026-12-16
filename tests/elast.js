const { run } = require('./sim4.js'); const G = require('./src/logic.js');
const H = +(process.argv[2] || 2);
let prev = null;
for (const M of [1, 2, 4, 8, 16, 64, 256, 4096]) {
  const samples = (M - 1) / 0.02;
  const o = run({ hours: H, union: true, X: { samples } });
  const k = prev ? (Math.log(o.life / prev.life) / Math.log(M / prev.M)).toFixed(2) : '-';
  console.log(`M=${String(M).padStart(5)} life=${o.life.toExponential(2)} inc=${o.income.toExponential(1)} open=${o.open.join(' ')} elasticity=${k}`);
  prev = { M, life: o.life };
}
