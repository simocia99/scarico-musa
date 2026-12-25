import { run } from './lib.mjs';
let bad = 0; const ok = (n, c, d) => { console.log((c ? 'PASSA ' : 'NON PASSA ') + n + '  ' + d); if (!c) bad++; };
const G = 1.4, R = 287;
function riemann(rl, pl, rr, pr) { // soluzione esatta, velocita' iniziali nulle
  const cl = Math.sqrt(G * pl / rl), cr = Math.sqrt(G * pr / rr), fL = (p, r0, p0, c0) => p > p0 ? (p - p0) * Math.sqrt(2 / ((G + 1) * r0) / (p + (G - 1) / (G + 1) * p0)) : 2 * c0 / (G - 1) * ((p / p0) ** ((G - 1) / 2 / G) - 1);
  let a = Math.min(pl, pr), b = Math.max(pl, pr); for (let i = 0; i < 90; i++) { const m = (a + b) / 2; fL(m, rl, pl, cl) + fL(m, rr, pr, cr) > 0 ? b = m : a = m; } const ps = (a + b) / 2, us = .5 * (fL(ps, rr, pr, cr) - fL(ps, rl, pl, cl)), g = (G - 1) / (G + 1);
  return x => { if (x < us) { const cs = cl * (ps / pl) ** ((G - 1) / 2 / G); if (x < -cl) return rl; if (x > us - cs) return rl * (ps / pl) ** (1 / G); return rl * (2 / (G + 1) - g * x / cl) ** (2 / (G - 1)); } const S = cr * Math.sqrt((G + 1) / 2 / G * ps / pr + (G - 1) / 2 / G); return x < S ? rr * (ps / pr + g) / (g * ps / pr + 1) : rr; };
}
export async function base() {
  const t = .0007, s = await run(`set mode 1\nset ge ${G}\nset dx 2.5\nset tend ${t}\npipe a e 1000 0 300 1 10 closed closed 1 0 50\ninit a 500 300000 700 100000 300\n`);
  const f = riemann(3e5 / R / 700, 3e5, 1e5 / R / 300, 1e5); let e = 0, m = 0; for (let i = 0; i < s.N; i++) { const x = ((i + .5) / s.N - .5) / t, q = f(x); e += Math.abs(s.rho[i] - q); m += q; } ok('sod', e / m < .02, `errore medio densita' ${(100 * e / m).toFixed(2)}%`);
  const L = 1, a = .025, q = await run(`set mode 2\nset ge ${G}\nset dx 10\nset tend .2\npipe a e ${L * 1000} 0 300 0 10 closed open 1 0 ${a * 2000}\ninit a 5000 102325 300 102325 300\n`);
  const w = 2 * (q.nopen + 1), z = []; let pk = []; for (let i = 1; i < q.na; i++) { const u = q.aud[(i - 1) * w + w - 2] - 101325, v = q.aud[i * w + w - 2] - 101325; if (u < 0 && v >= 0) z.push(i - 1 + u / (u - v)); }
  z.shift(); z.shift(); const fr = q.fs * (z.length - 1) / (z.at(-1) - z[0]), ex = Math.sqrt(G * R * 300) / 4 / (L + .6133 * a); ok('risonanza', Math.abs(fr / ex - 1) < .02, `${fr.toFixed(2)} Hz, teorica ${ex.toFixed(2)} Hz`);
}
if (process.argv[2] === 'base' || !process.argv[2]) await base();
if (process.argv[2] === 'serie') await (await import('./test-serie.mjs')).default(ok);
if (process.argv[2] === 'mod') await (await import('./test-mod.mjs')).default(ok);
console.log(bad ? `${bad} verifiche non passate` : 'tutte le verifiche passate'); process.exit(bad ? 1 : 0);
