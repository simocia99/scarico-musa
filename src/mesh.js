// ---------------------------------------------------------------- vettori e costruttori di forme (metri)
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nor = a => mul(a, 1 / (len(a) || 1)), mix3 = (a, b, t) => add(mul(a, 1 - t), b, t);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod = (x, m) => ((x % m) + m) % m, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, PI = Math.PI, TAU = 2 * PI;

// Un vertice: posizione, normale, due valori liberi (di solito ascissa di stazione e angolo/ombra).
class Geo {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 8; }
  p(q, m, a = -1, b = 0) { this.v.push(q[0], q[1], q[2], m[0], m[1], m[2], a, b); return this.n - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // griglia di vertici f(i, j) -> [pos, nor, a, b]
  grid(nu, nv, f) { const o = this.n; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv, i, j); this.p(q[0], q[1], q[2] ?? -1, q[3] ?? 0); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j; this.quad(a, a + 1, a + nv + 2, a + nv + 1); } return this; }
  // superficie qualsiasi f(u, v) -> pos, normali per differenze
  surf(nu, nv, f, aux) { const e = 1e-3; return this.grid(nu, nv, (u, v) => { const p = f(u, v), du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))), a = aux ? aux(u, v) : [-1, 0]; return [p, nor(cross(dv, du)), a[0], a[1]]; }); }
}
// Riferimenti lungo una spezzata senza torsione.
function frames(P) { const n = P.length, T = P.map((p, i) => nor(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]))), N = [], B = []; let k = Math.abs(T[0][2]) < .8 ? [0, 0, 1] : [1, 0, 0]; k = nor(sub(k, mul(T[0], dot(k, T[0])))); for (let i = 0; i < n; i++) { k = nor(sub(k, mul(T[i], dot(k, T[i])))); N.push(k); B.push(cross(T[i], k)); } return { T, N, B }; }
// Tubo lungo una spezzata: r numero o funzione di t in 0..1; a(t) valore libero; oval = [kN, kB]
function tube(g, P, r, seg = 24, a = t => t, oval) {
  const f = frames(P), n = P.length - 1, R = typeof r === 'function' ? r : () => r;
  return g.grid(n, seg, (u, v, i) => { const w = v * TAU, c = Math.cos(w), s = Math.sin(w), rr = R(u), kn = oval ? oval(u)[0] : 1, kb = oval ? oval(u)[1] : 1, d = 1e-3, sl = (R(Math.min(1, u + d)) - R(Math.max(0, u - d))) / (2 * d) / (len(sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])) * n / 2 || 1);
    const m = nor(add(add(mul(f.N[i], c / kn), f.B[i], s / kb), f.T[i], -sl * .8)); return [add(add(P[i], f.N[i], c * rr * kn), f.B[i], s * rr * kb), m, a(u), v]; });
}
const base = d => { d = nor(d); const x = nor(Math.abs(d[2]) < .9 ? cross([0, 0, 1], d) : cross([0, 1, 0], d)); return [x, cross(d, x), d]; };
// Solido di rivoluzione: profilo [[raggio, quota], ...] attorno all'asse o + d. soft = normali sfumate. arc = porzione di giro [da, a]
function lathe(g, o, d, prof, seg = 32, soft = false, aux = -1, arc) {
  const [X, Y, Z] = base(d), [a0, a1] = arc || [0, TAU], pt = (r, h, w) => add(add(add(o, X, r * Math.cos(w)), Y, r * Math.sin(w)), Z, h), nn = (i) => { const a = prof[i], b = prof[i + 1], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, m = prof.length - 1;
  for (let i = 0; i < m; i++) { const c = nn(i), p = soft && i ? nn(i - 1) : c, q = soft && i < m - 1 ? nn(i + 1) : c, A = [(c[0] + p[0]) / 2, (c[1] + p[1]) / 2], B = [(c[0] + q[0]) / 2, (c[1] + q[1]) / 2];
    g.grid(1, seg, (u, v) => { const w = a0 + (a1 - a0) * v, k = u ? B : A, e = prof[i + (u ? 1 : 0)], r = add(mul(X, Math.cos(w)), Y, Math.sin(w)); return [pt(e[0], e[1], w), nor(add(mul(r, k[0]), Z, k[1])), aux, v]; }); }
  return g;
}
const cyl = (g, a, b, r, seg = 20, aux = -1) => { const L = len(sub(b, a)); return lathe(g, a, sub(b, a), [[0, 0], [r, 0], [r, L], [0, L]], seg, false, aux); };
function box(g, c, s, X = [1, 0, 0], Y = [0, 1, 0], aux = -1) { const Z = cross(X, Y), h = mul(s, .5); for (const [n, u, v, a, b, k] of [[X, Y, Z, h[1], h[2], h[0]], [Y, Z, X, h[2], h[0], h[1]], [Z, X, Y, h[0], h[1], h[2]]]) for (const q of [1, -1]) { const o = add(c, n, k * q); g.grid(1, 1, (i, j) => [add(add(o, u, (i * 2 - 1) * a * q), v, (j * 2 - 1) * b), mul(n, q), aux, 0]); } return g; }
// Prisma da un contorno chiuso nel piano (U, V): poly = [[u, v]...] convesso o quasi, spessore h lungo n
function prism(g, o, U, V, poly, h, aux = -1) { const n = nor(cross(U, V)), P = poly.map(q => add(add(o, U, q[0]), V, q[1])), m = P.length, c = mul(P.reduce((a, b) => add(a, b)), 1 / m); for (const [k, s] of [[h, 1], [0, -1]]) { const b = P.map(p => g.p(add(p, n, k), mul(n, s), aux, 0)), z = g.p(add(c, n, k), mul(n, s), aux, 0); for (let i = 0; i < m; i++) g.i.push(z, b[i], b[(i + 1) % m]); } for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m], q = nor(cross(sub(b, a), n)); const w = [g.p(a, q, aux, 0), g.p(b, q, aux, 0), g.p(add(b, n, h), q, aux, 0), g.p(add(a, n, h), q, aux, 0)]; g.quad(...w); } return g; }
const hexa = (r, k = 6, t = 0) => Array.from({ length: k }, (_, i) => [r * Math.cos(t + i / k * TAU), r * Math.sin(t + i / k * TAU)]);
const bolt = (g, o, d, r = .0055, h = .006) => { const [X, Y] = base(d); lathe(g, o, d, [[0, 0], [r * 1.5, 0], [r * 1.5, .0012], [0, .0012]], 14); return prism(g, add(o, nor(d), .0012), X, Y, hexa(r), h); };
// Contorno ovale (superellisse) e guscio estruso lungo X per i silenziatori
const oval = (w, h, a, p = 2.5) => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p); return [c * k * w / 2, s * k * h / 2]; };
function can(g, x0, x1, y, z, w, h, seg = 56, aux = t => t, lip = 0) { return g.surf(lip ? 14 : 6, seg, (u, v) => { const q = oval(w, h, v * TAU), e = lip ? 1 + lip * (smooth(.06, 0, u) + smooth(.94, 1, u)) : 1; return [x0 + (x1 - x0) * u, y + q[0] * e, z + q[1] * e]; }, (u, v) => [aux(u), v]); }
function ovalPlate(g, x, y, z, w, h, seg = 56, s = 1, aux = -1) { const c = g.p([x, y, z], [s, 0, 0], aux, 0); let f = 0; for (let i = 0; i <= seg; i++) { const q = oval(w, h, i / seg * TAU), k = g.p([x, y + q[0], z + q[1]], [s, 0, 0], aux, 1); if (i) g.i.push(c, f, k); f = k; } return g; }
// Ruota dentata semplice
function gear(g, o, d, r, w, z, aux = -1) { const [X, Y, Z] = base(d), P = []; for (let i = 0; i < z; i++) for (const [t, k] of [[0, .955], [.22, .965], [.34, 1.03], [.62, 1.03], [.76, .965]]) { const a = (i + t) / z * TAU; P.push([r * k * Math.cos(a), r * k * Math.sin(a)]); } return prism(g, add(o, Z, -w / 2), X, Y, P, w, aux); }
