// ---------------------------------------------------------------- etichette sui pezzi, con i valori calcolati in quel punto
// s = tratto del gas, f = posizione lungo il tratto, v = inquadrature in cui compare
const PARTS = [
  { t: 'Aspirazione', s: 'i2', f: .35, v: 'auto motore', d: 'L’aria fresca entra dal frontale, passa dal filtro e dalla farfalla e riempie i cilindri attraverso quattro condotti ad arco. La loro lunghezza è scelta perché l’onda di ritorno spinga dentro più aria intorno ai 4500 giri.' },
  { t: 'Cilindri', v: 'auto motore', d: 'Quattro cilindri da 72 × 84 mm che scoppiano nell’ordine 1-3-4-2, uno ogni mezzo giro. Durante lo scoppio il gas supera i 2300 °C e spinge il pistone verso il basso.' },
  { t: 'Collettore corto', cfg: 'stock', s: 'p1', f: .82, v: 'auto motore coll', d: 'Quattro condotti di ghisa lunghi 11-17 cm che finiscono quasi subito nello stesso punto. L’impulso di un cilindro disturba quello vicino: è il punto debole dello scarico di serie.' },
  { t: 'Catalizzatore di serie', cfg: 'stock', s: 'cat', f: .5, v: 'auto motore coll cat', d: 'Nido d’ape in ceramica da 400 celle per pollice quadrato. Stando attaccato al motore si scalda in fretta e pulisce presto i gas, ma frena il flusso.' },
  { t: 'Flessibile', cfg: 'stock', s: 'line', f: .13, v: 'cat centro sotto', d: 'Il tratto in maglia metallica assorbe i movimenti del motore e protegge il resto della linea.' },
  { t: 'Silenziatore centrale', cfg: 'stock', s: 'line', f: .46, v: 'auto centro sotto', d: 'Un tubo forato avvolto da lana minerale. Toglie soprattutto le frequenze alte, la parte ruvida del suono.' },
  { t: 'Zaino di serie', cfg: 'stock', s: 'tc', f: .5, v: 'auto zaino sotto coda', d: 'Tre camere: il gas entra, inverte il senso due volte e poi esce. Ogni inversione smorza le onde sonore, ma costa contropressione.' },
  { t: 'Terminale', cfg: 'stock', s: 'tail', f: .92, v: 'coda zaino', d: 'Tubo rivolto verso il basso. Qui il gas esce ancora caldo e le sue pulsazioni diventano suono.' },
  { t: 'Collettore 4-2-1', cfg: 'mod', s: 'p1', f: .62, v: 'auto motore coll', d: 'I cilindri 1-4 e 2-3 viaggiano separati e si uniscono in due passaggi. Ogni impulso, arrivando all’unione, manda indietro un’onda di aspirazione che aiuta a svuotare il cilindro successivo.' },
  { t: 'Unione dei secondari', cfg: 'mod', s: 'jc', f: .4, v: 'cat', d: 'Due tubi da 44,5 mm confluiscono in uno da 50,8 mm con un cono graduale, per non creare vortici.' },
  { t: 'Catalizzatore 200 celle', cfg: 'mod', s: 'kat', f: .5, v: 'auto cat', d: 'Lamierino metallico con metà delle celle e canali più larghi: frena il gas circa tre volte meno. È più lontano dal motore, quindi impiega di più a scaldarsi.' },
  { t: 'Risonatore passante', cfg: 'mod', s: 'mp', f: .315, v: 'auto centro sotto', d: 'Tubo dritto forato da 50,8 mm avvolto in lana basaltica. Il gas non trova ostacoli e le frequenze alte vengono assorbite.' },
  { t: 'Valvola elettronica', cfg: 'mod', s: 'by', f: .27, v: 'auto zaino coda sotto', d: 'Farfalla da 51 mm mossa da un motorino a 12 V. Chiusa, tutto il gas passa nello zaino. Aperta, più di metà prende la via diretta e il suono cambia del tutto.' },
  { t: 'Zaino nuovo', cfg: 'mod', s: 'ta', f: .5, v: 'auto zaino sotto', d: 'Stessa posizione dell’originale, tubi interni da 42,4 mm e camera centrale piena di lana. A valvola chiusa tiene il rumore vicino a quello di serie.' },
  { t: 'Uscita diretta', cfg: 'mod', s: 'by', f: .97, v: 'coda', d: 'Lavora solo a valvola aperta. A valvola chiusa qui il gas è quasi fermo.' },
  { t: 'Uscita dello zaino', cfg: 'mod', s: 'mt', f: .97, v: 'coda', d: 'Resta sempre in funzione. A valvola aperta porta circa quattro decimi del gas.' },
];
function buildTags() {
  for (const p of PARTS) {
    const b = p.el = document.createElement('button'), f = p.cfg === 'mod' ? flows.open : flows.stock; b.type = 'button'; b.className = 'tag'; b.textContent = p.t; b.hidden = true; b.onclick = () => card(info === p ? null : p); $('#tags').append(b);
    if (p.s) { p.j = g => { const z = g.S.find(q => q.id === p.s); return z.o + Math.round(p.f * (z.n - 1)); }; const j = p.j(f); p.p = p.t === 'Valvola elettronica' ? add(core.h.valvePos, [0, 0, .11]) : [f.pos[j * 3], f.pos[j * 3 + 1], f.pos[j * 3 + 2] + f.rad[j]]; }
    else p.p = [scene.X0, scene.CY[1], scene.deck - .02];
  }
  $('#card .x').onclick = () => card(null);
}
function card(p) {
  info = p; $('#card').hidden = !p; $$('.tag').forEach(b => b.classList.toggle('on', !!p && p.el === b));
  if (p) { $('#card h3').textContent = p.t; $('#card p').textContent = p.d; goal = { yaw: cam.yaw, el: clamp(cam.el, -20, 35), dist: Math.min(cam.dist, 1.25), t: add(p.p, [0, 0, -.06]) }; live(); } dirty = true;
}
function live() {
  if (!info) return; const f = flows[S.split ? (info.cfg === 'mod' ? modKind() : 'stock') : kind()]; let T, p, v;
  if (info.s) { const j = info.j(f); T = f.v('T', j, S.th); p = f.v('p', j, S.th); v = f.v('u', j, S.th); } else { T = f.cylAt(0, S.th, 1); p = f.cylAt(0, S.th, 0); } p /= 1e5;
  put('cT', $('#cT'), num(T - 273) + ' °C'); put('cp', $('#cp'), num(p, p > 5 ? 0 : 2) + ' bar'); put('cv', $('#cv'), v === undefined ? 'nel cilindro 1' : num(Math.abs(v)) + ' m/s' + (v < -3 ? ' indietro' : ''));
}
function placeTags(C, w, h, x0, cfg) {
  const box = [], top = S.split ? 150 : 104;
  for (const p of PARTS) {
    if (p.cfg && p.cfg !== cfg) { if (!S.split) p.el.hidden = true; continue; } if (!p.cfg && S.split && cfg === 'mod') continue;
    const on = info === p || (!info && p.v.split(' ').includes(S.view)), q = project(C, p.p, w, h), W = p.w ||= p.el.offsetWidth || 0; let x = q[0], y = q[1] - 26;
    if (!on || q[2] < .05 || x < 8 || x > w - 8 || q[1] < top || y > h - 70) { p.el.hidden = true; continue; } x = clamp(x, W / 2 + 6, w - W / 2 - 6);
    for (let k = 0; k < 7; k++) for (const b of box) if (Math.abs(b[0] - x) < (b[2] + W) / 2 + 6 && Math.abs(b[1] - y) < 29) y = b[1] - 30;
    if (y < top - 20) { p.el.hidden = true; continue; } box.push([x, y, W]); p.el.hidden = false; if (!W) p.w = 0; p.el.style.transform = `translate(${(x0 + x).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; p.el.style.setProperty('--h', Math.max(0, q[1] - y - 14).toFixed(0) + 'px');
  }
}

// ---------------------------------------------------------------- ciclo di disegno
function size() {
  const b = $('#stage').getBoundingClientRect(), n = S.split ? 2 : 1, d = Math.min(2, devicePixelRatio || 1, Math.sqrt(LEVEL[S.level].px / (b.width * b.height || 1))), W = Math.max(64, Math.floor(b.width * d / n)) * n, H = Math.max(64, Math.floor(b.height * d)), c = $('#gl');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } size.w = b.width; size.h = b.height; cam.ox = S.split || b.width < 860 ? 0 : .11; cam.oy = S.split ? .06 : b.width < 860 ? .02 : .05; dirty = true;
}
function render(dts) {
  sync();
  const c = $('#gl'), n = S.split ? 2 : 1, w = c.width / n, h = c.height, C = camera(cam, w, h), Ct = camera(cam, size.w / n, size.h); S.look.car = clamp((cam.dist - 1) / 2.6, .10, 1);
  active().forEach((k, i) => { const f = flows[k]; f.step(dts, S); S.flow = f; S.cfgN = k === 'stock' ? 1 : 2; R.draw(S, LEVEL[S.level], C, i * w, w, h); placeTags(Ct, size.w / n, size.h, i * size.w / n, k === 'stock' ? 'stock' : 'mod'); });
}
let last = 0, tC = 0, tK = 0;
// Meccanica e suono: tempo reale, indipendente dalla fluidita' del disegno
function tick() {
  const now = performance.now(), dt = Math.min(.25, (now - tK) / 1000); tK = now; if (seq) { runSeq(dt); dirty = true; }
  if (S.auto && !$('#valve').disabled) { const o = S.vt ? (S.load > .45 && S.rpm > 2700) || S.rpm > 3900 : (S.load > .6 && S.rpm > 3000) || S.rpm > 4200; if (o !== !!S.vt) setValve(o); }
  if (S.valve !== S.vt) { S.valve = S.vt > S.valve ? Math.min(1, S.valve + dt / .55) : Math.max(0, S.valve - dt / .55); dirty = true; if (S.valve === S.vt) refresh(); }
  if (document.hidden) return; gauges(); const w = [0, 0, 0]; w[['stock', 'closed', 'open'].indexOf(heard())] = 1; snd.update({ rpm: S.rpm, load: S.load, w }); if (opKey.indexOf('|' + Math.round(S.rpm / 8) + '|') < 0) dirty = true;
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden || dt <= 0) return;
  if (S.play && !scrub) { S.th = mod(S.th + S.rate * dt, 720); S.clock += dt * Math.sqrt(S.rate / 60); dirty = true; }
  if (goal) { const k = 1 - Math.exp(-dt * 6); let far = 0; for (const a of ['yaw', 'el', 'dist']) { const d = goal[a] - cam[a]; cam[a] += d * k; far += Math.abs(d) * (a === 'dist' ? 20 : 1); } goal.t.forEach((g, i) => { const d = g - cam.t[i]; cam.t[i] += d * k; far += Math.abs(d) * 60; }); if (far < .05) goal = null; dirty = true; }
  if (!dirty) return; dirty = false; render(S.play && !scrub ? S.rate * dt / (6 * Math.max(700, S.rpm)) : 0);
  if (now - tC > 66) { tC = now; chart(); live(); put('ang', $('#ang'), Math.floor(S.th) % 720 + '°'); put('slow', $('#slow'), `rallentato ${num(Math.max(1, Math.round(6 * S.rpm / S.rate / 10) * 10))}×`); sideTick(); }
  times.push(dt * 1000); if (times.length > 45) { const m = times.sort((p, q) => p - q)[22]; times = []; window.__ms = m; if (m > 34 && S.level < 2) { S.level++; if (!S.split) Object.values(flows).forEach(f => f.alloc(LEVEL[S.level].q)); size(); } }
}
function refresh() { sync(); numbers.k = ''; gauges(); chart(); sideRefresh(); dirty = true; }

// ---------------------------------------------------------------- mouse, dita, tastiera
function input() {
  const c = $('#gl'), pts = new Map(); let pinch = null;
  const pan = (dx, dy) => { const C = camera(cam, size.w / (S.split ? 2 : 1), size.h), k = C.D / C.foc; for (let i = 0; i < 3; i++) cam.t[i] = clamp(cam.t[i] + (-dx * C.r[i] + dy * C.u[i]) * k, [-1, -1.2, -.2][i], [3.6, 1.2, 1.7][i]); };
  const orbit = (dx, dy) => { cam.yaw -= dx * .32; cam.el = clamp(cam.el + dy * .28, -80, 86); }, zoom = k => cam.dist = clamp(cam.dist * k, .28, 8);
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY, e.button > 0 || e.shiftKey]); pinch = null; goal = null; if (S.split) { S.hear = e.clientX - c.getBoundingClientRect().left < size.w / 2 ? 'stock' : 'mod'; hearMark(); } });
  c.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pts.size === 1) p[2] ? pan(dx, dy) : orbit(dx, dy); else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) { zoom(pinch.d / d); pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); } pinch = { d, m }; } dirty = true;
  });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => { pts.delete(e.pointerId); pinch = null; });
  c.addEventListener('wheel', e => { e.preventDefault(); goal = null; zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * .0013)); dirty = true; }, { passive: false });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (k) { e.preventDefault(); goal = null; e.shiftKey ? pan(-k[0], -k[1]) : orbit(...k); } else if (e.key === '+' || e.key === '=') zoom(.9); else if (e.key === '-') zoom(1.11); dirty = true; });
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT/.test(e.target.tagName)) return; if (e.key === ' ' && !/BUTTON|SUMMARY|^A$/.test(e.target.tagName)) { e.preventDefault(); setPlay(!S.play); } else if (e.key === 'v' && !$('#valve').disabled) setValve(!S.vt, true); else if (e.key === 'o') setCfg('stock'); else if (e.key === 'm') setCfg('mod'); });
  const ch = $('#chart'), at = e => { if (!geo || S.plot === 'c') return; const b = ch.getBoundingClientRect(); S.th = clamp((e.clientX - b.left - geo.L) / (geo.w - geo.L - geo.R) * 720, 0, 719.9); for (const k of active()) flows[k].seeded = false; dirty = true; };
  ch.addEventListener('pointerdown', e => { ch.setPointerCapture(e.pointerId); scrub = true; at(e); }); ch.addEventListener('pointermove', e => { if (scrub) at(e); }); for (const t of ['pointerup', 'pointercancel']) ch.addEventListener(t, () => scrub = false);
}
const RATES = [4, 10, 20, 35, 60, 90, 150, 260, 420];
function wire() {
  const pick = (id, f) => $(id).onclick = e => { const b = e.target.closest('button'); if (b) f(b.dataset.v); };
  $('#views').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-v="${k}">${v[0]}</button>`).join(''); pick('#cfg', setCfg); pick('#field', setField); pick('#views', k => { card(null); go(k); }); pick('#plot', k => { S.plot = k; press('#plot', k); chart(); }); press('#plot', 'p');
  $('#valve').onclick = () => setValve(!S.vt, true); $('#autov').onclick = () => { S.auto = !S.auto; $('#autov').setAttribute('aria-pressed', S.auto); if (S.auto) say('Valvola automatica: si apre oltre 3000 giri con il gas premuto, o comunque sopra 4200.'); };
  $('#split').onclick = () => { setSplit(!S.split); if (S.split) say('A sinistra l’originale, a destra il modificato. Tocca un lato per sentirne il suono.'); }; $('#metal').oninput = e => { S.look.metal = smooth(0, 1, e.target.value / 100); dirty = true; };
  const st = d => { setPlay(false); S.th = mod(Math.round((S.th + d) / 5) * 5, 720); for (const k of active()) flows[k].seeded = false; dirty = true; }; $('#play').onclick = () => setPlay(!S.play); $('#bk').onclick = () => st(-5); $('#fw').onclick = () => st(5); $('#rate').oninput = e => { S.rate = RATES[+e.target.value]; dirty = true; }; S.rate = RATES[+$('#rate').value];
  const tabs = $$('[role=tab]'); tabs.forEach((t, i) => { t.onclick = () => { tabs.forEach(q => { const on = q === t; q.setAttribute('aria-selected', on); q.tabIndex = on ? 0 : -1; $('#' + q.getAttribute('aria-controls')).hidden = !on; }); sideRefresh(); }; t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const q = tabs[mod(i + d, tabs.length)]; q.focus(); q.click(); } }; });
}
async function boot() {
  let k = 0; const step = m => { $('#load b').style.width = ++k / 7 * 100 + '%'; if (m) $('#lm').textContent = m; return new Promise(r => setTimeout(r, 16)); };
  try {
    if (!window.DecompressionStream) throw new Error('vecchio'); R = new Renderer($('#gl')); core = await unpack('core'); await step('Costruisco il motore…'); scene = S.scene = buildScene(core.h); S.items = scene.items; for (const it of scene.items) it.b = R.mesh(fixWinding(it.g)); S.carLines = R.lines(core.h.lines); await step('Riempio lo scarico di gas…');
    for (const c in SCALE) { const d = new Uint8Array(1024); for (let i = 0; i < 256; i++) d.set([...rampRGB(c, i / 255), 255], i * 4); ramps[c] = R.tex(256, 1, R.gl.RGBA8, R.gl.RGBA, R.gl.UNSIGNED_BYTE, d); } Object.defineProperty(S, 'ramp', { get: () => ramps[S.field] });
    for (const c of ['stock', 'closed', 'open']) { flows[c] = new Flow(R, core, c, await unpack('flow_' + c), LEVEL[0].q); await step(c === 'closed' ? 'Monto la valvola…' : ''); } snd = new Sound(await unpack('audio'), core.h); await step('Accordo il suono…');
  } catch (e) {
    console.error(e); $('#load').classList.add('bad'); $('#lm').textContent = /webgl|float|buffer|shader|link/.test(e.message) ? 'Questo browser non riesce a disegnare la scena 3D. Prova Chrome, Edge o Safari aggiornati, con l’accelerazione grafica attiva.' : /vecchio|dati/.test(e.message) ? 'Non riesco a leggere i dati. Apri la pagina con un browser aggiornato.' : 'Qualcosa ha impedito l’avvio: ' + e.message; return;
  }
  buildDeck(); buildTags(); wire(); sideInit(); setField('T'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(false); size(); input(); press('#views', 'auto'); $$('[role=tab]')[0].click(); setCfg('stock');
  new ResizeObserver(() => { size(); chart(); }).observe($('#stage')); new ResizeObserver(() => { chart(); sideRefresh(); }).observe($('#side')); document.addEventListener('visibilitychange', () => { last = tK = performance.now(); times = []; if (snd.send) snd.send({ g: document.hidden ? 0 : +snd.on }); });
  $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); $('#load').hidden = false; $('#lm').textContent = 'La scheda grafica ha interrotto il disegno. Ricarica la pagina.'; });
  if (document.fonts) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); $('#load').hidden = true; window.__ready = true; last = tK = performance.now(); setInterval(tick, 33); requestAnimationFrame(frame);
}
// Misura del costo di un fotogramma, per le prove: musaBench(20)
window.musaSuono = () => { if (!snd.an) return null; const a = new Float32Array(2048); snd.an.getFloatTimeDomainData(a); return { stato: snd.ctx.state, picco: +a.reduce((m, v) => Math.max(m, Math.abs(v)), 0).toFixed(3), giri: Math.round(S.rpm), gas: +S.load.toFixed(2), senti: heard() }; };
window.musaBench = (n = 12) => { const g = R.gl, px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { S.th = mod(S.th + 1.5, 720); render(1.5 / (6 * S.rpm)); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } const a = (performance.now() - t) / n, u = performance.now(); for (let i = 0; i < n; i++) for (const k of active()) flows[k].step(1.5 / (6 * S.rpm), S); return { fotogramma: +a.toFixed(1), particelle: +((performance.now() - u) / n).toFixed(1), livello: S.level, pixel: $('#gl').width * $('#gl').height }; };
boot();
