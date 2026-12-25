// ---------------------------------------------------------------- stato, configurazioni, inquadrature
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const num = (x, d = 0) => x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const CC = { stock: '#4C8FE0', closed: '#2BA08A', open: '#E9603A' };
const CN = { stock: 'Originale', closed: 'Modificato, valvola chiusa', open: 'Modificato, valvola aperta' };

const S = {
  th: 40, rpm: 3000, load: 1, cfg: 'stock', valve: 0, vt: 0, auto: false, split: false, hear: 'stock', view: 'auto',
  field: 'T', sel: [1, 0, 0], play: true, rate: 60, clock: 0, plot: 'p', level: 0,
  look: { gas: true, metal: 0, fill: .38, streak: 1, size: .0011, cyl: 1, car: 1, bloom: .5 },
};
const cam = { yaw: 62, el: 14, dist: 5.2, fov: 30, t: [1.12, 0, .6] };
let goal = null, dirty = true, R, core, scene, snd, seq = null, opKey = '', info = null, times = [];
const flows = {}, ramps = {};

const modKind = () => S.valve > .5 ? 'open' : 'closed';
const kind = () => S.cfg === 'stock' ? 'stock' : modKind();
const heard = () => S.split ? (S.hear === 'stock' ? 'stock' : modKind()) : kind();
const active = () => S.split ? ['stock', modKind()] : [kind()];

// Valore di una curva calcolata (coppia, contropressione, rumore...) a un regime e un carico qualsiasi
function curve(c, k, rpm = S.rpm, load = S.load) {
  const A = core.h.rpm; let i = 0; while (i < A.length - 2 && rpm > A[i + 1]) i++;
  const t = clamp((rpm - A[i]) / (A[i + 1] - A[i])), q = l => { const a = core.h.curves[c][l]; return a[i][k] * (1 - t) + a[i + 1][k] * t; };
  return q('wot') * load + q('off') * (1 - load);
}
const cvOf = (c, r, l) => curve(c, 'Nm', r, l) * r / 9549 * 1.35962;

const LEVEL = [{ px: 1.15e6, ms: 4, q: 1 }, { px: .75e6, ms: 4, q: 1 }, { px: .48e6, ms: 1, q: 2 }];
const VIEWS = {
  auto: ['Auto', { yaw: 62, el: 14, dist: 5.2, t: [1.12, 0, .6] }],
  motore: ['Motore', { yaw: 24, el: 14, dist: 1.5, t: [-.12, .13, .50] }],
  coll: ['Collettore', { yaw: 36, el: 6, dist: 1.0, t: [-.26, .2, .47] }],
  cat: ['Catalizzatore', { stock: { yaw: 14, el: 4, dist: .68, t: [-.3, .2, .44] }, mod: { yaw: 66, el: 12, dist: .95, t: [.4, .13, .25] } }],
  centro: ['Centrale', { yaw: 76, el: 12, dist: 1.15, t: [1.16, 0, .27] }],
  zaino: ['Zaino', { yaw: 118, el: 20, dist: 1.6, t: [2.78, -.39, .32] }],
  sotto: ['Da sotto', { yaw: 88, el: -34, dist: 4.5, t: [1.2, 0, .3] }],
  coda: ['Coda', { yaw: 203, el: 9, dist: 1.9, t: [2.95, -.3, .38] }],
};

const say = m => { const e = $('#toast'); e.textContent = m; e.classList.add('up'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('up'), 4600); };
const press = (sel, v) => $$(sel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
const shown = {}, put = (k, el, v) => { if (shown[k] !== v) { shown[k] = v; el.textContent = v; } };

function go(k) {
  const v = VIEWS[k][1], p = v.stock ? v[S.cfg === 'stock' && !S.split ? 'stock' : 'mod'] : v;
  goal = { yaw: cam.yaw + (mod(p.yaw - cam.yaw + 180, 360) - 180), el: p.el, dist: p.dist, t: [...p.t] };
  S.view = k; press('#views', k); dirty = true;
}
function lockValve() { $('#valve').disabled = $('#autov').disabled = S.cfg === 'stock' && !S.split; }
function setCfg(c) {
  S.cfg = c; if (!S.split) S.hear = c; press('#cfg', c); lockValve(); opKey = ''; hearMark();
  if (S.view === 'cat') go('cat'); if (info && info.cfg && info.cfg !== c) card(null); refresh();
}
function setValve(o, user) {
  S.vt = o ? 1 : 0; const b = $('#valve'); b.setAttribute('aria-checked', !!o); b.querySelector('b').textContent = o ? 'aperta' : 'chiusa'; $('#disc').style.transform = `rotate(${o ? 90 : 0}deg)`;
  if (user && S.auto) { S.auto = false; $('#autov').setAttribute('aria-pressed', false); } dirty = true;
}
function setField(k) {
  S.field = k; S.sel = { T: [1, 0, 0], v: [0, 1, 0], p: [0, 0, 1] }[k]; press('#field', k);
  const g = $('#bar').getContext('2d'), im = g.createImageData(256, 1), c = SCALE[k]; for (let i = 0; i < 256; i++) im.data.set([...rampRGB(k, i / 255), 255], i * 4); g.putImageData(im, 0, 0);
  $('#ticks').innerHTML = c.ticks.map((t, i) => `<span style="left:${c.f(t) * 100}%">${num(t, k === 'p' ? 1 : 0)}${i === c.ticks.length - 1 ? ' ' + c.unit : ''}</span>`).join(''); dirty = true;
}
function setSplit(on) {
  S.split = on; $('#split').setAttribute('aria-pressed', on); $('#divide').hidden = !on; S.hear = S.cfg; lockValve(); opKey = '';
  Object.values(flows).forEach(f => f.alloc(on ? 2 : LEVEL[S.level].q)); $('#app').classList.toggle('split', on); hearMark(); size(); refresh();
}
const setPlay = on => { S.play = on; $('#play').textContent = on ? 'Pausa' : 'Riprendi'; dirty = true; };
const hearMark = () => { $('#app').dataset.hear = S.hear; numbers.k = ''; };

// Porta il campo di moto al regime e al carico attuali
function sync() {
  const a = active(), all = S.cfg === "mod" && !S.split ? ["stock", ...a] : a, k = a.join() + '|' + Math.round(S.rpm / 8) + '|' + S.load.toFixed(2); if (k === opKey) return; const old = opKey.split('|')[0]; opKey = k;
  for (const c of all) { flows[c].setOp(S.rpm, S.load); if (old !== a.join()) flows[c].seeded = false; } dirty = true;
}

// ---------------------------------------------------------------- prove: minimo, sgasata, 0-100 km/h
// Dati dell'auto: massa con conducente, rapporti stimati del cambio a 6 marce, tarati sugli 11,5 s ufficiali dell'originale
const CAR = { m: 1210, R: .298, cda: .70, f: .012, g: [3.909, 2.158, 1.480, 1.121, .897, .744], fin: 4.071, eta: .94, shift: .35, up: 6350, launch: 4200 };
function roadStep(q, dt, tor) {
  const K = CAR, i = K.g[q.g] * K.fin, re = q.v / K.R * i * 30 / PI; q.t += dt; let F = 0;
  if (q.sh > 0) { q.sh -= dt; q.rpm += (re - q.rpm) * (1 - Math.exp(-dt * 7)); }
  else { const slip = q.g === 0 && re < K.launch; q.rpm = slip ? K.launch : re; F = tor(q.rpm) * (slip ? .95 : 1) * i * K.eta / K.R; if (q.rpm > K.up && q.g < 5) { q.g++; q.sh = K.shift; } }
  F = Math.min(F, K.m * 9.81 * .52); const me = K.m * (1.03 + .0006 * i * i);
  q.v = Math.max(0, q.v + (F - .5 * 1.2 * K.cda * q.v * q.v - K.m * 9.81 * K.f) / me * dt); return q;
}
const wotNm = c => r => curve(c, 'Nm', clamp(r, 820, 6500), 1);
const zeroTo100 = c => { const q = { t: 0, v: 0, g: 0, sh: 0, rpm: CAR.launch }; while (q.v < 100 / 3.6 && q.t < 30) roadStep(q, .004, wotNm(c)); return q.t; };
async function start(k) {
  if (!snd.on) await power(true);
  if (k === 'idle') { seq = null; S.rpm = 820; S.load = 0; } else if (k === 'blip') seq = { k, t: 0, w: 820 }; else seq = { k, t: 0, v: 0, g: 0, sh: 0, rpm: CAR.launch }; refresh();
}
function runSeq(dt) {
  const q = seq;
  if (q.k === 'blip') {
    q.t += dt; const on = (q.t > .25 && q.t < .72) || (q.t > 2.1 && q.t < 2.95), J = .125, T = on ? wotNm(heard())(q.w) : q.w > 830 ? -14 - q.w * .0022 : 0;
    q.w = clamp(q.w + T / J * 30 / PI * dt, 820, 6300); S.rpm = q.w; S.load += ((on ? 1 : 0) - S.load) * (1 - Math.exp(-dt * 22)); if (q.t > 3.2 && q.w <= 822) { seq = null; S.load = 0; }
  } else if (q.k === 'run') {
    const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n && q.v < 100 / 3.6; i++) roadStep(q, dt / n, wotNm(heard())); S.rpm = clamp(q.rpm, 820, 6500); S.load += ((q.sh > 0 ? 0 : 1) - S.load) * (1 - Math.exp(-dt * 26));
    if (q.v >= 100 / 3.6) { say(`0–100 km/h in ${num(q.t, 1)} secondi, ${CN[heard()].toLowerCase()}. È una stima del calcolo.`); seq = { k: 'coast' }; }
  } else { S.load -= S.load * (1 - Math.exp(-dt * 9)); S.rpm += (820 - S.rpm) * (1 - Math.exp(-dt * .9)); if (S.rpm < 840) { seq = null; S.rpm = 820; S.load = 0; } }
}
async function power(on) {
  const b = $('#key'); if (on) { try { await snd.start(); } catch (e) { console.error(e); say('Questo browser non riesce a produrre il suono. La parte visiva funziona lo stesso.'); return; } } else { snd.stop(); seq = null; }
  b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Spegni il motore' : 'Accendi il motore';
}
