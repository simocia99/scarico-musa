import { run, pool } from './lib.mjs'; import * as K from './cases.mjs'; import { farfield, levels } from './sound.mjs';
const net = (r, n) => { const q = r.pipes.find(p => p.name === n), i = q.o + (q.n >> 1), D = n === 'by' ? K.MOD.by.D : K.MOD.muf.dOut; let m = 0; for (let k = 0; k < r.nstep; k++) { const o = k * r.stride; m += r.f[o + i] / 287 / r.f[o + r.N + i] * r.f[o + 2 * r.N + i]; } return m / r.nstep * Math.PI / 4 * D * D * 1e-6; };
export default async ok => {
  const o = {}, js = []; for (const [n, f, open] of [['serie', 'stock', 0], ['chiusa', 'mod', 0], ['aperta', 'mod', 1]]) for (const rpm of [2500, 4500, 5800]) js.push(async () => { o[n + rpm] = await run(K[f]({ rpm, ...K.wot(rpm), cov: 0, qcov: 0, cycles: 9, keep: 2, dx: 18, open })); }); await pool(js, 3);
  const pb = k => { const r = o[k], c = r.pipes.find(p => /^k?cat$|^kat$/.test(p.name)); return (r.pm[c.o] - 101325) / 100; }, cv = k => o[k].torque * o[k].rpm / 9549 * 1.35962;
  ok('contropressione', pb('aperta5800') < pb('chiusa5800') && pb('chiusa5800') < pb('serie5800'), `a 5800: serie ${pb('serie5800').toFixed(0)}, chiusa ${pb('chiusa5800').toFixed(0)}, aperta ${pb('aperta5800').toFixed(0)} mbar`);
  ok('prestazioni', cv('aperta5800') > cv('serie5800') + 3 && o.aperta2500.torque > o.serie2500.torque * .98, `a 5800: ${cv('serie5800').toFixed(1)} -> ${cv('aperta5800').toFixed(1)} CV; a 2500: ${o.serie2500.torque.toFixed(1)} -> ${o.aperta2500.torque.toFixed(1)} Nm`);
  for (const [k, t] of [['chiusa4500', x => x < .015], ['aperta4500', x => x > .6]]) { const a = net(o[k], 'by'), b = net(o[k], 'mt'), x = a / (a + b); ok('valvola ' + k, t(x), `nel ramo diretto ${(100 * x).toFixed(1)}% della portata`); }
  const L = k => levels(farfield(o[k]), o[k].fs).dBA; ok('rumore', L('aperta4500') > L('chiusa4500') + 6, `a 4500 a fondo: serie ${L('serie4500').toFixed(0)}, chiusa ${L('chiusa4500').toFixed(0)}, aperta ${L('aperta4500').toFixed(0)} dB(A)`);
};
