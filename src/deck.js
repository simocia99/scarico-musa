// ---------------------------------------------------------------- quadro strumenti: contagiri, pedale, letture, grafico sul ciclo
const A0 = -128, A1 = 128, rA = r => A0 + (A1 - A0) * r / 7000;

function buildTach() {
  const P = (a, r) => { const t = (a - 90) * PI / 180; return [(100 + r * Math.cos(t)).toFixed(2), (100 + r * Math.sin(t)).toFixed(2)]; }; let s = '';
  for (let r = 0; r <= 7000; r += 250) {
    const M = r % 1000 === 0, h = r % 500 === 0, red = r >= 6500;
    s += `<path d="M${P(rA(r), 85)}L${P(rA(r), M ? 72 : h ? 77 : 80.5)}" stroke="${red ? '#C8232C' : '#1c1a17'}" stroke-width="${M ? 2.6 : 1.2}"/>`;
    if (M) { const q = P(rA(r), 60); s += `<text x="${q[0]}" y="${+q[1] + 5}"${red ? ' fill="#C8232C"' : ''}>${r / 1000}</text>`; }
  }
  $('#tach').innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><defs>
   <radialGradient id="iv" cx=".42" cy=".32" r=".8"><stop offset="0" stop-color="#FBF7EA"/><stop offset=".75" stop-color="#E9E1CB"/><stop offset="1" stop-color="#CFC5A9"/></radialGradient>
   <linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3F5F7"/><stop offset=".45" stop-color="#7F868E"/><stop offset=".55" stop-color="#41464C"/><stop offset="1" stop-color="#C9CED3"/></linearGradient></defs>
   <circle cx="100" cy="100" r="99" fill="url(#cr)"/><circle cx="100" cy="100" r="93" fill="#111315"/><circle cx="100" cy="100" r="90" fill="url(#iv)"/>
   <path d="M${P(rA(6500), 82.5)}A82.5 82.5 0 0 1 ${P(rA(7000), 82.5)}" stroke="#C8232C" stroke-width="5" fill="none"/>${s}
   <text class="u" x="100" y="128">giri/min x 1000</text><rect x="68" y="136" width="64" height="23" rx="3" fill="#1b1d1f"/><text class="d" x="100" y="153.5"></text>
   <g id="needle"><path d="M97.2 118L98.9 20h2.2L102.8 118z" fill="#C8232C"/><circle cx="100" cy="100" r="11.5" fill="#17191b"/><circle cx="100" cy="100" r="7.5" fill="#2b2f33"/></g></svg>`;
}
function buildDeck() {
  buildTach();
  const T = $('#tach'), Pd = $('#pedal'), tr = Pd.querySelector('div');
  const drag = (el, f) => { el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); f(e); e.preventDefault(); }); el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) f(e); }); };
  const keys = (el, f) => el.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); seq = null; f(d); } });
  drag(T, e => { const b = T.getBoundingClientRect(), a = Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) * 180 / PI; seq = null; S.rpm = clamp((clamp(a, A0, A1) - A0) / (A1 - A0) * 7000, 800, 6500); });
  drag(Pd, e => { const b = tr.getBoundingClientRect(); seq = null; S.load = clamp(1 - (e.clientY - b.top - 8) / (b.height - 16)); });
  keys(T, d => S.rpm = clamp(S.rpm + d * 100, 800, 6500)); keys(Pd, d => S.load = clamp(S.load + d * .05));
  T.addEventListener('wheel', e => { e.preventDefault(); seq = null; S.rpm = clamp(S.rpm - Math.sign(e.deltaY) * 60, 800, 6500); }, { passive: false });
  $('#key').onclick = () => power(!snd.on); $$('[data-seq]').forEach(b => b.onclick = () => start(b.dataset.seq));
  $('#vol').oninput = e => snd.setVol(e.target.value / 100); press('#ear', 0); $('#ear').onclick = e => { const b = e.target.closest('button'); if (b) { press('#ear', b.dataset.v); snd.setCabin(b.dataset.v === '1'); } };
}
function gauges() {
  const t = $('#tach'), r = Math.round(S.rpm / 10) * 10, p = $('#pedal'), l = Math.round(S.load * 100);
  $('#needle').style.transform = `rotate(${rA(S.rpm).toFixed(2)}deg)`; put('d', t.querySelector('.d'), num(r)); t.setAttribute('aria-valuenow', r); t.setAttribute('aria-valuetext', r + ' giri al minuto');
  p.querySelector('i').style.height = l + '%'; p.querySelector('b').style.bottom = `calc(${l}% - ${(l * .16).toFixed(1)}px)`; put('l', p.querySelector('output'), l < 3 ? 'a vuoto' : l > 97 ? 'a fondo' : l + '%'); p.setAttribute('aria-valuenow', l); numbers();
}
function numbers() {
  const c = heard(), mods = c !== 'stock', pos = Math.max;
  const rows = [['Potenza', 'CV', pos(0, cvOf(c, S.rpm, S.load)), pos(0, cvOf('stock', S.rpm, S.load))], ['Coppia', 'Nm', pos(0, curve(c, 'Nm')), pos(0, curve('stock', 'Nm'))], ['Contropressione', 'mbar', curve(c, 'pb'), curve('stock', 'pb')], ['Temperatura gas', '°C', curve(c, 'T1'), curve('stock', 'T1')], ['Rumore a 0,5 m', 'dB(A)', curve(c, 'dBt'), curve('stock', 'dBt')]];
  const run = seq && seq.k === 'run' ? `<div class="run"><dt>Prova 0–100</dt><dd>${num(seq.v * 3.6)}<small>km/h</small></dd><p>${num(seq.t, 1)} s, marcia ${seq.g + 1}</p></div>` : '';
  const h = run + (run ? rows.filter(q => q[0] !== 'Temperatura gas') : rows).map(([n, u, v, s]) => { const D = Math.round(v) - Math.round(s); return `<div><dt>${n}</dt><dd>${num(v)}<small>${u}</small></dd><p>${mods ? (D === 0 ? 'come di serie' : (D > 0 ? '+' : '−') + num(Math.abs(D)) + ' sul serie') : ''}</p></div>`; }).join('');
  if (numbers.k !== h) { numbers.k = h; const e = $('#nums'); e.style.setProperty('--c', CC[c]); e.innerHTML = `<h2>${CN[c]}</h2><dl>${h}</dl>`; }
}

// ---------------------------------------------------------------- grafico: pressione, onda sonora, ciclo del cilindro
let geo = null, scrub = false;
const near = (r, a) => a.reduce((p, q) => Math.abs(q - r) < Math.abs(p - r) ? q : p);
function wave(c, n = 240) { // onda media di un ciclo al regime calcolato piu' vicino
  const k = `${c}_${S.load > .5 ? 'wot' : 'off'}_${near(S.rpm, core.h.rpm)}`, q = snd.p.h.t[k], a = snd.p.a[k], o = [];
  for (let i = 0; i <= n; i++) { const j = Math.floor(i / n * q.M) % q.M; let s = 0; for (let z = 0; z < q.n; z++) s += a[z * q.M + j]; o.push(s / q.n / 32000 * q.pk); } return o;
}
function legendKeys(cs, t) { const g = $('#chart').getContext('2d'); g.fillStyle = '#94A0AD'; g.textAlign = 'left'; g.fillText(t, 44, 10); const k = cs.map(c => `<span><i class="k k-${c}"></i>${c === 'stock' ? 'Originale' : c === 'open' ? 'Valvola aperta' : 'Valvola chiusa'}</span>`).join(''); if (legendKeys.k !== k) { legendKeys.k = k; $('#keys').innerHTML = k; } }
function chart() {
  const cv = $('#chart'), b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = b.width, h = b.height; if (w < 60 || h < 40) return;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'), L = 38, Rr = 10, T = 18, B = 18, ink = '#A5AFBB', cur = heard(), cs = S.split || S.cfg === 'mod' ? ['stock', modKind()] : ['stock'];
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.font = '500 12px Saira,"Helvetica Neue",Arial,sans-serif'; c.lineJoin = 'round'; c.textBaseline = 'middle'; geo = { L, R: Rr, w };
  const X = t => L + t / 720 * (w - L - Rr);
  const yAxis = (lo, hi, tk, f) => { const Y = v => T + (1 - (v - lo) / (hi - lo)) * (h - T - B); c.lineWidth = 1; for (const t of tk) { const y = Math.round(Y(t)) + .5; c.strokeStyle = '#2A2F36'; c.beginPath(); c.moveTo(L, y); c.lineTo(w - Rr, y); c.stroke(); c.fillStyle = ink; c.textAlign = 'right'; c.fillText(f(t), L - 6, y); } return Y; };
  const line = (pts, k) => { c.globalAlpha = k === cur ? 1 : .8; c.strokeStyle = CC[k]; c.lineWidth = k === cur ? 2.2 : 1.7; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.globalAlpha = 1; };
  const dot2 = p => { c.fillStyle = CC[cur]; c.strokeStyle = '#15181C'; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 5, 0, TAU); c.fill(); c.stroke(); }, vline = () => { c.strokeStyle = '#EDF1F5'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(S.th), T); c.lineTo(X(S.th), h - B); c.stroke(); };
  if (S.plot === 'c') {
    const V = t => (scene.deck - scene.pistonZ(t, 0)) * PI / 4 * .072 ** 2 * 1e6 + 34.2, x0 = Math.log(32), x1 = Math.log(390), XX = v => L + (Math.log(v) - x0) / (x1 - x0) * (w - L - Rr), Y = yAxis(Math.log10(.5), Math.log10(80), [0, 1], t => num(10 ** t)), pt = (q, t) => [XX(V(t)), Y(Math.log10(Math.max(.5, q.cylAt(0, t, 0) / 1e5)))];
    c.fillStyle = ink; c.textAlign = 'center'; for (const v of [40, 100, 200, 370]) c.fillText(v + (v === 370 ? ' cm³' : ''), Math.min(w - 26, XX(v)), h - 8);
    for (const k of cs) { const p = []; for (let t = 0; t <= 720; t += 4) p.push(pt(flows[k], t)); line(p, k); } dot2(pt(flows[cur], S.th)); legendKeys(cs, 'bar nel cilindro 1 al variare del volume'); return;
  }
  c.fillStyle = ink; c.textAlign = 'center'; for (let t = 0; t <= 720; t += 180) c.fillText(t + '°', clamp(X(t), L + 6, w - Rr - 12), h - 8);
  if (S.plot === 'p') {
    const tr = cs.map(k => { const q = flows[k], s = q.S.find(z => z.id === 'p1'), a = []; for (let t = 0; t <= 720; t += 4) a.push(q.v('p', s.o + 1, t) / 1e5); return a; });
    let lo = .9, hi = 1.3; for (const a of tr) for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } lo = Math.floor(lo * 5) / 5; hi = Math.ceil(hi * 5) / 5; const mxT = h > 120 ? 5 : 3, st = [.1, .2, .5, 1, 2].find(q => (hi - lo) / q <= mxT) || 2, tk = []; for (let v = Math.ceil(lo / st - 1e-6) * st; v <= hi + 1e-6; v += st) tk.push(v);
    const e = core.h.spec.eng, o = 180 - e.EVO, z = 360 + e.EVC; c.fillStyle = 'rgba(233,96,58,.10)'; c.fillRect(X(o), T, X(z) - X(o), h - T - B); const Y = yAxis(lo, hi, tk, t => num(t, 1)); tr.forEach((a, i) => line(a.map((v, j) => [X(j * 4), Y(v)]), cs[i]));
    if (w > 420) { c.fillStyle = ink; c.textAlign = 'right'; c.fillText('nella fascia la valvola di scarico è aperta', w - Rr, T + 2); } vline(); const k = tr[Math.max(0, cs.indexOf(cur))]; dot2([X(S.th), Y(k[Math.round(S.th / 4) % 181])]); legendKeys(cs, 'bar alla bocca del cilindro 1');
  } else {
    const tb = cs.map(k => wave(k)), hi = Math.max(...tb.flatMap(a => a.map(Math.abs))) * 1.08 || 1, st = 10 ** Math.floor(Math.log10(hi)), q = hi / st > 5 ? 4 * st : hi / st > 2 ? 2 * st : st, Y = yAxis(-hi, hi, [-q, 0, q], t => num(t, q < 1 ? 1 : 0));
    tb.forEach((a, i) => line(a.map((v, j) => [X(j / (a.length - 1) * 720), Y(v)]), cs[i])); vline(); legendKeys(cs, 'pascal a mezzo metro dal terminale');
  }
}
