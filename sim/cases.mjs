// Le tre configurazioni come testo per il risolutore. Lunghezze in mm, volumi in litri.
import { stockGeo, modGeo } from './geom.mjs';
const F = x => +x.toFixed(4), SG = stockGeo(), DES = { prim: 400, sec: 500 }, MG = modGeo(DES), at = (t, x) => { const k = t.p.findIndex(p => p[0] >= x); return k / (t.p.length - 1) * t.L; };
export const GEO = { stock: SG, mod: MG, des: DES };
export const FIRE = [0, 540, 180, 360];                        // ordine di scoppio 1-3-4-2, gradi di manovella
// Motore 843A1.000: valori tarati sul motore di serie, usati identici per tutte le configurazioni.
export const ENG = { IVO: 8, IVC: 52, EVO: 46, EVC: 8, Li: .0082, Le: .0079, CdAi: 700e-6, CdAe: 500e-6, runner: 380, dRun: 36, plen: 2.6, air: 4.5, thrW: 1250e-6, fric: .82, etac: .965 };
export function wot(rpm) { const k = rpm / 1000, ca50 = rpm < 2500 ? 15 : rpm < 5000 ? 15 - 6 * (rpm - 2500) / 2500 : 9; return { thr: ENG.thrW, lam: rpm > 4500 ? .88 : .9, ca50, dth: 52 + 3.2 * k, cov: 1.3, qcov: .012 }; }
// A vuoto: farfalla di equilibrio trovata con il calcolo (coppia nulla), minimo con anticipo ridotto e accessori.
const TH = [[700, 6.0], [820, 6.8], [1200, 9.2], [2000, 15.4], [3200, 25.5], [4500, 43], [6200, 71.5], [7000, 86]], lerp = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; return T[i][1] + (T[i + 1][1] - T[i][1]) * (x - T[i][0]) / (T[i + 1][0] - T[i][0]); };
export function noload(rpm) { const k = Math.min(1, Math.max(0, (rpm - 820) / 2500)); return { thr: lerp(TH, rpm) * 1e-6, light: true, lam: 1, ca50: 27 - 13 * k, dth: 78 - 6 * k, cov: 3.4 - 1.2 * k, qcov: .028 - .01 * k, acc: .75 - .45 * k }; }
function head(o) { const e = { ...ENG, ...o.eng }, s = [`set rpm ${o.rpm}`]; for (const k of ['IVO', 'IVC', 'EVO', 'EVC', 'Li', 'Le', 'CdAi', 'CdAe', 'fric', 'etac']) s.push(`set ${k} ${e[k]}`); for (const k of ['thr', 'lam', 'ca50', 'dth', 'cov', 'qcov', 'trim', 'acc', 'cycles', 'keep', 'dx', 'seed', 'fuel']) if (o[k] !== undefined) s.push(`set ${k} ${o[k]}`);
  s.push(`node air i ${e.air} 1 300 0`, `node plenum i ${e.plen} 1 312 .15`, 'pipe snork i 420 .6 303 1 10 open n:air:-1:0:0 1 0 56', 'link air plenum 1 1 1 1 0 0');
  for (let c = 1; c <= 4; c++) s.push(`pipe ir${c} i ${F(e.runner + 95)} .35 325 1 10 n:plenum:1:0:0 vi${c} 4 0 ${e.dRun + 3} 60 ${e.dRun} ${e.runner} ${e.dRun - 1} ${e.runner + 95} 32`, `wallt ir${c} ${e.runner} ${e.runner + 95} 360`); return s; }
export const PORT = 70;                                          // condotto nella testata, da 2 gole da 18,8 a bocca da 34 mm
// ---------------------------------------------------------------- scarico originale
export const STOCK = { run: SG.run.map(r => r.L), dRun: 33, col: .30, cat: { D: 105, L: 125, ofa: .757, dh: 1.10 }, cone: .15, D: 45.5, front: at(SG.line, 1010), res: { L: 280, D: 120, por: .2, sig: 5000 }, mid: at(SG.line, 2620) - at(SG.line, 1290), K: 2.0,
  muf: { A: 3.7, B: 3.6, C: 4.9, inA: 130, inB: 130, ret: 150, dRet: 40, dOut: 40, out: 330, tail: 230 } };
export function stock(o) { const g = { ...STOCK, ...o.geo }, s = head(o), m = g.muf, dT = !o.light ? 12 : 45;
  s.push(`node col e ${g.col} .6 900 .9`, `node cato e ${g.cone} .6 850 .3`, `node mA e ${m.A} 1.2 620 1.6`, `node mB e ${m.B} 1.2 640 1.2`, `node mC e ${m.C} 1.2 640 1.8`);
  for (let c = 1; c <= 4; c++) { const L = PORT + g.run[c - 1], y = [-1, -.35, .35, 1][c - 1] * -1; s.push(`pipe er${c} e ${L} .45 -820 2.3 45 ve${c} n:col:-.5:${y}:.8 4 0 26.6 20 29 ${PORT} 34 ${L} ${g.dRun}`, `wallt er${c} 0 ${PORT} 500`); }
  s.push(`pipe cat e ${g.cat.L} .8 -950 1 12 n:col:0:0:-1 n:cato:0:0:1 1 0 ${F(g.cat.D * Math.sqrt(g.cat.ofa))}`, `brick cat ${g.cat.dh} ${dT}`);
  const L = g.front + g.res.L + g.mid + m.inA + m.inB, x0 = g.front, xB = g.front + g.res.L + g.mid + m.inA;
  s.push(`pipe line e ${L} ${g.K} -640 1.3 28 n:cato:0:0:-1 n:mC:-1:0:0 1 0 ${g.D}`, `pipe ca e ${g.res.L} 0 ${!o.light ? 640 : 470} 1 15 closed closed 1 0 ${F(Math.sqrt(g.res.D ** 2 - (g.D + 3) ** 2))}`, `pack ca ${g.res.sig}`, `perf line ${x0 + 12} ${x0 + g.res.L - 12} ca 12 ${g.res.por} 3.5 1.5`, `perfn line ${xB + 15} ${xB + m.inB - 15} mB .06 3.5 1.2`);
  s.push(`pipe ret e ${m.ret} .1 -600 1 15 n:mC:-1:0:0 n:mA:1:0:0 1 0 ${m.dRet}`, `perfn ret 30 ${m.ret - 30} mB .08 3.5 1.2`, `pipe tail e ${m.out + m.tail} .35 -540 1.2 25 n:mA:1:0:0 open 1 0 ${m.dOut}`, `perfn tail 60 160 mB .06 3.5 1.2`);
  return s.join('\n') + '\n'; }
// ---------------------------------------------------------------- scarico modificato: 4-2-1, 200 celle, linea da 50,8, Y con valvola, zaino a due camere
export const MOD = { prim: DES.prim, dPrim: 35, sec: DES.sec, dSec: 41.5, j: .07, j2: .11, front: MG.front.L + 40, D: 47.8, cat: { D: 101.6, L: 100, ofa: .88, dh: 1.6 }, cone: .24, a: at(MG.mp, 1010), res: { L: 350, D: 114, por: .33, sig: 9000 }, b: MG.mp.L - at(MG.mp, 1360), K: 1.0, y: .09,
  muf: { pass: 3, porR: .25, porT: .25, inlet: at(MG.mi, 2660), A: 3.2, C: 4.0, LA: 130, LB: 130, LC: 160, D: 178, por: .33, sig: 9000, dIn: 47.8, ret: 150, dRet: 39.4, out: 340, tail: MG.mt.L - 340, dOut: 39.4 }, by: { L: MG.by.L, D: 47.8, xv: at(MG.by, MG.valve.x) } };
// Perdita della farfalla in funzione dell'apertura (0 chiusa, 1 aperta).
export const Kv = open => open >= .999 ? .35 : open <= .001 ? 4e5 : .35 + (1 / (.62 * (1 - Math.cos(Math.PI / 2 * open)) + .0016) - 1) ** 2;
export function mod(o) { const g = { ...MOD, ...o.geo }, s = head(o), m = g.muf, hot = !o.light;
  s.push(`node j14 e ${g.j} .5 880 .3`, `node j23 e ${g.j} .5 880 .3`, `node j4 e ${g.j2} .5 850 .3`, `node kin e ${g.cone} .7 820 .4`, `node kout e ${g.cone} .7 800 .4`, `node y e ${g.y} .5 640 .2`, `node mC e ${m.C} 1.2 600 1.6`);
  for (let c = 1; c <= 4; c++) { const L = PORT + g.prim, n = c === 1 || c === 4 ? 'j14' : 'j23', y = c === 1 || c === 2 ? .35 : -.35; s.push(`pipe er${c} e ${F(L)} .45 -860 1.5 26 ve${c} n:${n}:0:${y}:1 5 0 26.6 20 29 ${PORT} 34 ${PORT + 25} ${g.dPrim} ${F(L)} ${g.dPrim}`, `wallt er${c} 0 ${PORT} 500`); }
  s.push(`pipe sa e ${g.sec} .35 -820 1.4 28 n:j14:0:0:-1 n:j4:-1:.12:0 1 0 ${g.dSec}`, `pipe sb e ${g.sec} .35 -820 1.4 28 n:j23:0:0:-1 n:j4:-1:-.12:0 1 0 ${g.dSec}`, `pipe fd e ${g.front} .15 -780 1.3 30 n:j4:1:0:0 n:kin:-1:0:0 1 0 ${g.D}`);
  s.push(`pipe kat e ${g.cat.L} .6 -900 1 14 n:kin:1:0:0 n:kout:-1:0:0 1 0 ${F(g.cat.D * Math.sqrt(g.cat.ofa))}`, `brick kat ${g.cat.dh} ${hot ? 12 : 45}`);
  const L = g.a + g.res.L + g.b, da = d => F(Math.sqrt(d ** 2 - (g.D + 3) ** 2));
  s.push(`pipe mp e ${F(L)} ${g.K} -640 1.2 30 n:kout:1:0:0 n:y:-1:0:0 1 0 ${g.D}`, `pipe cb e ${g.res.L} 0 ${hot ? 640 : 470} 1 15 closed closed 1 0 ${da(g.res.D)}`, `pack cb ${g.res.sig}`, `perf mp ${F(g.a + 12)} ${F(g.a + g.res.L - 12)} cb 12 ${g.res.por} 3.5 1.5`);
  if (m.pass === 3) s.push(`node mA e ${m.A} 1.2 580 1.4`);
  // zaino. passaggi = 3: ingresso -> C -> ritorno -> A -> uscita, B e' la camera con lana; passaggi = 1: ingresso forato nella lana -> C -> uscita
  const three = m.pass === 3, inL = three ? m.inlet + m.LA + m.LB : m.inlet + m.LB, b0 = inL - m.LB, w = m.ramp ?? 8;
  s.push(`pipe mi e ${inL} .3 -600 1.2 18 n:y:1:-.3:0 n:mC:-1:0:0 1 0 ${m.dIn}`, `pipe mk e ${m.LB} 0 ${hot ? 580 : 440} 1 15 closed closed 1 0 ${da(m.D)}`, `pack mk ${m.sig}`, `perf mi ${b0 + w} ${inL - w} mk ${w} ${m.por} 3.5 1.5`);
  if (three) { s.push(`pipe mr e ${m.LB + 20} .1 -580 1 15 n:mC:-1:0:0 n:mA:1:0:0 1 0 ${m.dRet}`); if (m.porR) s.push(`perf mr ${10 + w} ${10 + m.LB - w} mk ${w} ${m.porR} 3.5 1.5`); }
  s.push(`pipe mt e ${m.out + m.tail} .2 -540 1.2 28 n:${three ? 'mA' : 'mC'}:1:0:0 open 1 0 ${m.dOut}`); if (three && m.porT) s.push(`perf mt ${10 + w} ${10 + m.LB - w} mk ${w} ${m.porT} 3.5 1.5`);
  s.push(`pipe by e ${g.by.L} .35 -580 1.2 30 n:y:1:.3:0 open 1 0 ${g.by.D}`, `valve by ${g.by.xv} ${Kv(o.open ?? 0)}`);
  return s.join('\n') + '\n'; }
