// Compila e lancia il risolutore, legge l'uscita.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TMP = process.env.MUSA_TMP || path.join(os.tmpdir(), 'musa-sim'); fs.mkdirSync(TMP, { recursive: true });
const SRC = path.join(HERE, 'engine1d.c'), BIN = path.join(TMP, 'engine1d');
export function build() {
  if (!fs.existsSync(BIN) || fs.statSync(BIN).mtimeMs < fs.statSync(SRC).mtimeMs) execFileSync('clang', ['-O3', '-march=native', '-ffast-math', '-fno-finite-math-only', '-Wall', '-o', BIN, SRC, '-lm'], { stdio: 'inherit' });
  return BIN;
}
export function read(file) {
  const b = fs.readFileSync(file), n = +b.toString('latin1', 0, 8), h = JSON.parse(b.toString('latin1', 8, 8 + n)); let o = 8 + n;
  const take = k => { const a = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + 4 * k)); o += 4 * k; return a; };
  if (h.mode) { h.rho = take(h.N); h.p = take(h.N); } else { h.pm = take(h.N); h.Tm = take(h.N); h.um = take(h.N); h.Tw = take(h.N); h.ua = take(h.N); h.stride = 4 * h.N + 5 * h.nn + 32; h.f = take(h.nstep * h.stride); }
  h.aud = take(h.na * 2 * (h.nopen + 1)); return h;
}
let id = 0;
export function run(text, verb) {
  build(); const k = `c${process.pid}_${id++}`, c = path.join(TMP, k + '.txt'), o = path.join(TMP, k + '.bin'); fs.writeFileSync(c, text);
  return new Promise((ok, no) => { const p = spawn(BIN, [c, o], { stdio: ['ignore', 'ignore', 'pipe'], env: verb ? { ...process.env, VERB: '1' } : process.env }); let e = ''; p.stderr.on('data', d => { e += d; if (verb) process.stderr.write(d); });
    p.on('close', q => { try { if (q) throw new Error(`uscita ${q}: ${e.slice(-300)}`); const r = read(o); fs.unlinkSync(o); fs.unlinkSync(c); ok(r); } catch (x) { no(x); } }); });
}
export async function pool(jobs, k = 3) { const out = Array(jobs.length); let i = 0; await Promise.all(Array.from({ length: Math.min(k, jobs.length) }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } })); return out; }
