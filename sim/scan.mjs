// Scansione: node sim/scan.mjs config giri dx '{"nome":{"eng":{},"geo":{}}}'   (config: stock | mod)
import { run, pool } from './lib.mjs'; import * as K from './cases.mjs';
const [, , name, list, dx, js] = process.argv, rs = list.split(',').map(Number), V = Object.entries(JSON.parse(js)), t0 = Date.now(), jobs = [];
const deep = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' ? deep(a[k] || {}, b[k]) : b[k]; return o; }, base = name === 'stock' ? K.STOCK : K.MOD;
for (const [n, v] of V) for (const rpm of rs) jobs.push(async () => { const r = await run(K[name]({ rpm, ...K.wot(rpm), cov: 0, qcov: 0, cycles: rpm < 2200 ? 6 : 8, keep: 1, dx: +dx, ...v, geo: deep(base, v.geo || {}) })); const c = r.pipes.find(p => p.name === (name === 'stock' ? 'cat' : 'kat')); return { n, rpm, tq: r.torque, ve: r.mair / (Math.PI * .072 ** 2 * .084 * 101325 / 287 / 298), pb: (r.pm[c.o] - 101325) / 100 }; });
const o = await pool(jobs, 3); console.log('variante'.padEnd(24), rs.map(x => String(x).padEnd(15)).join(''), 'media Nm');
for (const [n] of V) { const q = rs.map(r => o.find(z => z.n === n && z.rpm === r)); console.log(n.padEnd(24), q.map(z => `${z.tq.toFixed(1)} ${z.pb.toFixed(0)}mb`.padEnd(15)).join(''), (q.reduce((a, z) => a + z.tq, 0) / q.length).toFixed(2)); } console.log('tempo', ((Date.now() - t0) / 1000).toFixed(1));
