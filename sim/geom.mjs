// Geometria 3D (mm). X verso la coda dall'asse anteriore, Y verso destra, Z in alto dal suolo. Unica fonte per calcolo e disegno.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), nor = a => { const l = len(a) || 1; return a.map(x => x / l); };
// Tubo piegato: spezzata con raccordi ad arco. R = raggio di curvatura sull'asse, uno per tutti o uno per vertice.
export function tube(pts, R, step = 8) {
  const raw = [pts[0]], bends = []; for (let i = 1; i < pts.length - 1; i++) { const a = nor(sub(pts[i], pts[i - 1])), b = nor(sub(pts[i + 1], pts[i])), c = Math.max(-1, Math.min(1, dot(a, b))), th = Math.acos(c); if (th < .01) { raw.push(pts[i]); continue; }
    let r = Array.isArray(R) ? R[i - 1] : R, t = r * Math.tan(th / 2); const mx = .49 * Math.min(len(sub(pts[i], pts[i - 1])), len(sub(pts[i + 1], pts[i]))); if (t > mx) { r *= mx / t; t = mx; } const n = nor(add(b, a, -c)), T1 = add(pts[i], a, -t), C = add(T1, n, r), m = Math.max(3, Math.ceil(th * r / 4)); bends.push({ ang: Math.round(th * 180 / Math.PI), R: Math.round(r) });
    for (let k = 0; k <= m; k++) { const f = th * k / m; raw.push(add(add(C, n, -r * Math.cos(f)), a, r * Math.sin(f))); } }
  raw.push(pts.at(-1)); let s = [0]; for (let i = 1; i < raw.length; i++) s.push(s[i - 1] + len(sub(raw[i], raw[i - 1]))); const L = s.at(-1), n = Math.max(2, Math.round(L / step)), p = []; let j = 0;
  for (let i = 0; i <= n; i++) { const x = L * i / n; while (j < s.length - 2 && s[j + 1] < x) j++; const f = (x - s[j]) / Math.max(1e-9, s[j + 1] - s[j]); p.push(add(raw[j], sub(raw[j + 1], raw[j]), f)); } return { L, p, bends };
}
const solve = (f, a, b, y) => { let fa = f(a) - y; for (let i = 0; i < 50; i++) { const m = (a + b) / 2, fm = f(m) - y; if (fa * fm <= 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; };
export const CAR = { L: 3987, W: 1698, H: 1660, wb: 2510, fo: 818, ro: 659, tf: 1434, tr: 1424, tyre: 307, tw: 195, rim: 191 };
export const ENGINE = { x: -165, z: 400, y: [322, 244, 166, 88], bore: 72, stroke: 84, rod: 129, deck: 197, comp: 26, vAng: 20, face: -245, port: 645, dInt: 26.9, dExh: 22.5, stem: 6, vLen: 95.2, throatI: 22.7, throatE: 18.8 };
const E = ENGINE, side = -1;                              // zaino a sinistra (-1) o a destra (+1): da verificare sull'auto
export const port = c => tube([[E.x - 20, E.y[c], E.z + E.deck + 14], [E.x - 40, E.y[c], E.z + E.deck + 44], [E.face, E.y[c], E.port]], 22, 5);
export function stockGeo() {
  const o = [205, 560], r = c => { const y = E.y[c], d = y - 205, f = Math.abs(d) > 60; return f ? [[E.face, y, E.port], [E.face - 44, y, E.port - 6], [-314, 205 + d * .55, 604], [-318, 205 + d * .16, 566]] : [[E.face, y, E.port], [E.face - 46, y, E.port - 10], [-318, 205 + d * .55, 574]]; };
  const line = [[-309, 205, 372], [-306, 205, 214], [-60, 186, 212], [140, 150, 214], [470, 0, 252], [1010, 0, 258], [1290, 0, 258], [1960, side * 6, 258], [2170, side * 130, 372], [2330, side * 250, 398], [2500, side * 400, 356], [2620, side * 478, 330], [2885, side * 478, 330]];
  return { run: [0, 1, 2, 3].map(c => tube(r(c), 40, 6)), cat: { a: [-317, 205, 532], b: [-311, 205, 407], D: 105 }, line: tube(line, [82, 160, 200, 200, 300, 300, 300, 110, 130, 130, 90], 10), res: { a: [1010, 0, 258], b: [1290, 0, 258], D: 120 },
    muf: { x: [2620, 2750, 2880, 3050], y: side * 430, z: 318, w: 230, h: 160 }, ret: tube([[2885, side * 430, 284], [2745, side * 430, 284]], 10, 10), tail: tube([[2722, side * 382, 330], [3052, side * 382, 330], [3092, side * 382, 322], [3150, side * 382, 262]], [40, 60], 8) };
}
export function modGeo(d) { // d: lunghezze scelte dal calcolo
  const A = [-338, 205, 352], B = [-292, 205, 352], prim = c => { const y = E.y[c], out = c === 0 || c === 3, J = out ? A : B, s = Math.sign(y - 205), g = k => tube(out ? [[E.face, y, E.port], [E.face - 62 - k * .2, y, E.port - 4], [-345, y - s * (14 - k), 545], [J[0], J[1] + s * 22, J[2] + 62], [J[0], J[1] + s * 20, J[2]]] : [[E.face, y, E.port], [E.face - 50, y + s * k * .25, E.port - 4], [-300, y + s * k, 520], [J[0], J[1] + s * 22, J[2] + 62], [J[0], J[1] + s * 20, J[2]]], 57, 6); const k = solve(k => g(k).L, out ? -40 : -20, out ? 60 : 150, d.prim); return g(k); };
  const F = [66, 205, 214], sec = (P, dy) => { const g = k => tube([[P[0], P[1], P[2] - 62], [P[0], P[1], 214 + dy * .02], [P[0] + 130, P[1] + dy + Math.sign(dy) * k, 214], [F[0] - 70, F[1] + dy, 214], [F[0], F[1] + dy * .9, 214]], [58, 80, 80], 8); const k = solve(k => g(k).L, -10, 160, d.sec); return g(k); };
  const mp = [[548, 96, 238], [760, 0, 254], [1010, 0, 258], [1360, 0, 258], [1960, side * 6, 258], [2160, side * 110, 372], [2320, side * 210, 398], [2440, side * 290, 380], [2510, side * 345, 352]];
  const y1 = side * 482, y2 = side * 342;
  return { prim: [0, 1, 2, 3].map(prim), colA: { a: A, b: [A[0], A[1], A[2] - 62] }, colB: { a: B, b: [B[0], B[1], B[2] - 62] }, sec: [sec(A, 25), sec(B, -25)], col: { a: F, b: [F[0] + 82, 205, 214] }, front: tube([[148, 205, 214], [262, 190, 216], [318, 176, 220]], 200, 8), flex: [158, 262], cat: { a: [318, 176, 220], b: [548, 96, 238], D: 101.6, L: 100 },
    mp: tube(mp, [150, 300, 300, 300, 110, 130, 120, 100], 10), res: { a: [1010, 0, 258], b: [1360, 0, 258], D: 114 }, y: { c: [2540, side * 368, 340] }, muf: { x: [2660, 2790, 2920, 3080], y: y1, z: 316, w: 200, h: 160 },
    mi: tube([[2552, side * 388, 336], [2610, side * 470, 340], [2660, y1 - side * -38, 340], [2925, y1 - side * -38, 340]], 76, 8), mr: tube([[2930, y1, 276], [2780, y1, 276]], 10, 10), mt: tube([[2742, y1 + side * -38, 338], [3082, y1 + side * -38, 338], [3118, side * 460, 322], [3192, side * 474, 280]], [60, 90], 8),
    by: tube([[2552, side * 358, 336], [2620, y2, 318], [3040, y2, 302], [3112, side * 372, 292], [3192, side * 380, 280]], [90, 120, 120], 8), valve: { x: 2720 } };
}
// Aspirazione: cassetta aria sopra il cambio, corpo farfallato, plenum dietro la testata, 4 condotti ad arco.
export function intakeGeo(runner = 380) { const px = 62, pz = 548; const g = (y, k) => tube([[px + 30, y, pz + 20], [px + 78, y, pz + 62], [px + 70 + k * .3, y, pz + 150 + k], [px - 20, y, pz + 196 + k], [px - 95, y, E.port + 26], [E.x + 80, y, E.port + 4]], [40, 55, 60, 55], 8);
  const k = solve(k => g(200, k).L, -80, 160, runner); return { plenum: { a: [px, 48, pz], b: [px, 362, pz], r: 50 }, run: E.y.map(y => g(y, k)), port: E.y.map(y => tube([[E.x + 80, y, E.port + 4], [E.x + 44, y, E.z + E.deck + 50], [E.x + 21, y, E.z + E.deck + 14]], 24, 6)),
    duct: tube([[60, -120, 700], [60, -60, 640], [62, -20, 560], [62, 48, 548]], [60, 50], 8), box: { c: [55, -205, 735], s: [250, 190, 170] }, snork: tube([[-505, -190, 790], [-380, -190, 800], [-180, -195, 790], [-70, -200, 760]], [150, 150], 10) }; }
