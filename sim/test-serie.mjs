import { run, pool } from './lib.mjs'; import * as K from './cases.mjs';
export default async ok => {
  const rs = [1500, 3000, 4000, 4500, 5000, 5800, 6300], o = await pool(rs.map(rpm => () => run(K.stock({ rpm, ...K.wot(rpm), cov: 0, qcov: 0, cycles: rpm < 2200 ? 7 : 10, keep: 1, dx: 18 }))), 3);
  const T = Object.fromEntries(o.map(r => [r.rpm, r.torque])), cv = r => T[r] * r / 9549 * 1.35962; console.log('curva', rs.map(r => `${r}: ${T[r].toFixed(1)} Nm ${cv(r).toFixed(1)} CV`).join(' | '));
  ok('coppia', T[4500] > 124 && T[4500] < 132, `${T[4500].toFixed(1)} Nm a 4500, ufficiale 128`); ok('potenza', cv(5800) > 92 && cv(5800) < 98, `${cv(5800).toFixed(1)} CV a 5800, ufficiale 95`);
  const m = rs.reduce((a, b) => T[a] >= T[b] ? a : b); ok('regime di coppia', m >= 4000 && m <= 5000, `massimo a ${m}`);
  const r = o[5], c = r.pipes.find(p => p.name === 'cat'), pb = (r.pm[c.o] - 101325) / 100; ok('contropressione', pb > 200 && pb < 400, `${pb.toFixed(0)} mbar prima del catalizzatore a 5800`);
  const e = Math.max(...o.map(r => Math.abs(r.mexh / r.mair - 1))); ok('massa', e < .005, `scarto massimo ${(e * 100).toFixed(2)}%`);
};
