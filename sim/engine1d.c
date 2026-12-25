// engine1d.c - motore a 4 cilindri con aspirazione e scarico, gasdinamica 1D.
// Tubi: volumi finiti, ricostruzione MUSCL, flusso HLLC, Heun. Sezione variabile, attrito, calore, parete.
// Nodi: volumi con quantita' di moto vettoriale (collettori, camere). Pareti forate con inerzia del gas nei fori.
// Cilindri: zona singola, Wiebe, Woschni. Bocche: impedenza di radiazione.
// Uso: engine1d caso.txt uscita.bin
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define RG 287.0
#define MP 48
#define MN 24
#define ML 16
#define MK 12
#define NC 4096
#define MX 1024
enum { CLOSED, OPENE, VINT, VEXH, NODEB };
static const double PI = 3.14159265358979323846;

typedef struct { char name[32]; int gas, n, o, fo, bt[2], bi[2], lam, ro[2]; double g, dx, L, K, Tw0, hmul, hext, sig, Dh, dTc, bn[2][3]; } Pipe;
typedef struct { char name[32]; int gas; double g, V, damp, Tw, hA; } Node;
typedef struct { int a, b, kind, xo; double A, Cd, n[3], leff; } Link;   // 0 faccia aperta, 1 farfalla, 2 piastra forata
typedef struct { int p, i0, q, j0, n, node, xo; double ah, leff; } Perf;

static Pipe P[MP]; static Node Nd[MN]; static Link Lk[ML]; static Perf Pf[MK];
static int np, nn, nl, nk, N, NX, nopen; static int openP[8], openS[8];
static double W[4][NC], Wa[4][NC], K1[4][NC], K2[4][NC], F[4][NC + MP];
static double X[MX], Xa[MX], X1[MX], X2[MX];
static double r[NC], u[NC], p[NC], y[NC], s0[NC], s1[NC], s2[NC], s3[NC];
static double Ac[NC], Af[NC + MP], Dc[NC], Kl[NC], Tw[NC], gm[NC], hAcc[NC], hTAcc[NC];
static double Qrad[8], uex[8], Tex[8];
static struct { int pipe, face; double K; } Va[4]; static int nva; // farfalla: strozzatura su una sezione del tubo

// parametri motore
static double rpm = 3000, bore = .072, stroke = .084, rod = .129, CR = 11, lam = .9, ca50 = 10, dth = 58, cov = 1.5, qcov = .01;
static double IVO = 8, IVC = 52, EVO = 46, EVC = 8, Li = 7.5e-3, Le = 7.5e-3, CdAi = 460e-6, CdAe = 350e-6, dsi = .0227, dse = .0188, lexp = 1.45, cdc = .68;
static double thr = 1500e-6, pamb = 101325, tamb = 298, dxmm = 12, cfl = .72, gi = 1.39, ge = 1.33, fuel = 1, TwC = 465, trim = -1e9, fric = 1, acc = 0, etac = .96;
static int cycles = 14, keep = 1, nstep = 144, mode = 0; static double fire[4] = { 0, 540, 180, 360 };
static double tend = 0, Ap, Vd, Vc;
static double cQ[4], cY0[4], cTs[4], cDth[4], cPr[4], cTr[4], cVr[4], cBurn[4]; static int cSp[4];
static unsigned long long seed = 88172645463325252ULL;
static double rnd(void) { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; return (seed >> 11) * (1.0 / 9007199254740992.0); }
static double nrm(void) { double s = 0; for (int i = 0; i < 12; i++) s += rnd(); double z = s - 6; return z < -2.5 ? -2.5 : z > 2.5 ? 2.5 : z; }

static inline double cva(double Y) { return 745 + 30 * Y; }
static inline double eT(double T, double Y) { double d = T - 300; return cva(Y) * d + .085 * d * d; }
static inline double Te(double e, double Y) { double a = cva(Y); return 300 + (-a + sqrt(fmax(1, a * a + .34 * e))) / .17; }
static double mod720(double a) { a = fmod(a, 720); return a < 0 ? a + 720 : a; }
static double vol(double phi) { double a = phi * PI / 180, R = stroke / 2, s = R * (1 - cos(a)) + rod * (1 - sqrt(1 - R * R / rod / rod * sin(a) * sin(a))); return Vc + Ap * s; }
static double dvol(double phi) { double a = phi * PI / 180, R = stroke / 2, l = R / rod, sn = sin(a); return Ap * R * (sn + l * sn * cos(a) / sqrt(1 - l * l * sn * sn)); } // per radiante
static double liftf(double phi, double o, double c, double L) { double t = (phi - o) / (c - o); return t <= 0 || t >= 1 ? 0 : L * pow(sin(PI * t), lexp); }
static double lifti(double phi) { return liftf(phi, 360 - IVO, 540 + IVC, Li); }
static double lifte(double phi) { return liftf(phi, 180 - EVO, 360 + EVC, Le); }
static double cda(double L, double d, double A0) { if (L <= 0) return 0; double c = 2 * PI * d * 1.08 * L * cdc * (.72 + .28 * fmin(1, L / d * 4)); double q = c / A0; q *= q; q *= q; return c / pow(1 + q, .25); }
static double psi(double pr, double g) { double c = pow(2 / (g + 1), g / (g - 1)); if (pr < c) pr = c; if (pr > 1) return 0; return sqrt(fmax(0, 2 * g / (g - 1) * (pow(pr, 2 / g) - pow(pr, (g + 1) / g)))); }

static inline __attribute__((always_inline)) void hllc(double g, double rL, double uL, double pL, double yL, double rR, double uR, double pR, double yR, double *f0, double *f1, double *f2, double *f3) {
  double cL = sqrt(g * pL / rL), cR = sqrt(g * pR / rR), SL = fmin(uL - cL, uR - cR), SR = fmax(uL + cL, uR + cR);
  double a = rL * (SL - uL), b = rR * (SR - uR), Ss = (pR - pL + a * uL - b * uR) / (a - b); int s = Ss >= 0;
  double rr = s ? rL : rR, uu = s ? uL : uR, pp = s ? pL : pR, S = s ? SL : SR, lo = fmin(SL, 0), hi = fmax(SR, 0), Sl = s ? lo : hi, yy = s ? yL : yR;
  double E = pp / (g - 1) + .5 * rr * uu * uu, k = rr * (S - uu) / (S - Ss), m = rr * uu;
  double q = m + Sl * (k - rr); *f0 = q; *f1 = m * uu + pp + Sl * (k * Ss - m);
  *f2 = uu * (E + pp) + Sl * (k * (E / rr + (Ss - uu) * (Ss + pp / (rr * (S - uu)))) - E); *f3 = q * yy;
}
static inline __attribute__((always_inline)) double mc(double a, double b) { double t = fmin(fmin(2 * fabs(a), 2 * fabs(b)), .5 * fabs(a + b)); return a * b > 0 ? copysign(t, a) : 0; }

typedef struct { double m, E, Y, T, p, V; } Cyl; static Cyl C[4];
static double flI[4], flE[4], htr[4], Fex[8];

static double heatrelease(int c, double phi) { // potenza termica in W
  if (cQ[c] <= 0) return 0; double a = phi; if (a > 540) a -= 720; double t = (a - cTs[c]) / cDth[c]; if (t <= 0 || t >= 1) return 0;
  double e = exp(-6.9 * t * t * t); return cQ[c] * 20.7 * t * t * e / cDth[c] * 6 * rpm;
}

static double dtc = 1e-5, ZIN = .12, vlast[MP][2];
// Valvola fra cilindro e tubo: portata dell'ugello e onda in arrivo dal tubo risolte insieme (invariante di Riemann).
static double valveflow(double g, double rc, double vi, double pc, double A, double cd, double pz, double Tz, double *vl, double *v, double *pb, double *T0, double *Tb) {
  double a0 = sqrt(g * pc / rc), G2 = .5 * (g - 1) / a0, e2 = 2 * g / (g - 1), cp = g * RG / (g - 1), Tc = pc / rc / RG, p0 = pc * pow(fmax(.3, 1 - G2 * vi), e2);
  *v = 0; *pb = p0; *T0 = Tz; *Tb = Tc; if (cd <= 0 || fabs(pz - p0) < 1e-3) return 0;
  int out = pz > p0; double lo = 0, hi = .97 * (out ? sqrt(g * RG * Tz) : a0), flo = -1, fhi = 1, x = fmin(fmax(fabs(*vl), .5), .9 * hi), md = 0; // x = velocita' alla bocca nel verso del flusso
  for (int it = 0; it < 9; it++) { double pp = pc * pow(fmax(.25, 1 + G2 * ((out ? x : -x) - vi)), e2), h, T;
    if (out) { T = Tz - x * x / 2 / cp; if (pp >= pz) h = x; else { double pr = pp / pz, cr = .5421; if (pr < cr) pr = cr; double w = pow(pr, 1 / 1.32); md = cd * pz / sqrt(RG * Tz) * sqrt(fmax(0, 8.25 * (w * w - pr * w))); h = x - md * RG * T / (pp * A); } *T0 = Tz; }
    else { T = Tc * pow(pp / pc, (g - 1) / g); double T00 = T + x * x / 2 / cp, p00 = pp * pow(T00 / T, g / (g - 1)); if (pz >= p00) h = x; else { md = cd * p00 / sqrt(RG * T00) * psi(pz / p00, g); h = x - md * RG * T / (pp * A); } *T0 = T00; }
    *pb = pp; *Tb = T; md = x * pp * A / (RG * T); if (fabs(h) < 1e-4 * (x + 1)) break;
    if (h > 0) { hi = x; fhi = h; if (it && flo < 0) flo *= .6; } else { lo = x; flo = h; if (it && fhi > 0) fhi *= .6; }
    double nx = (lo * fhi - hi * flo) / (fhi - flo); x = nx > lo && nx < hi ? nx : .5 * (lo + hi); }
  *vl = x; *v = out ? x : -x; return out ? md : -md;
}

static void rhs(double th, double (*w)[NC], double *x, double (*k)[NC], double *kx, double *smax) {
  double sm = 0;
const int M = N; const double *restrict ac = Ac, *restrict gg = gm; const double *restrict w0 = w[0], *restrict w1 = w[1], *restrict w2 = w[2], *restrict w3 = w[3]; double *restrict pr = r, *restrict pu = u, *restrict pp0 = p, *restrict py = y;
#pragma clang loop vectorize(enable)
  for (int i = 0; i < M; i++) {
    double ia = 1 / ac[i], im = 1 / w0[i], R = w0[i] * ia, U = w1[i] * im, E = w2[i] * ia, pp = (gg[i] - 1) * (E - .5 * R * U * U);
    R = R > .03 ? R : .03; pp = pp > 3000 ? pp : 3000; pr[i] = R; pu[i] = U; pp0[i] = pp; py[i] = w3[i] * im; double q = fabs(U) + sqrt(gg[i] * pp / R); sm = sm > q ? sm : q;
  }
  *smax = sm; memset(kx, 0, NX * sizeof(double));
  int oN = 0, oC = 6 * nn;
  static double Nr[MN], NU[MN][3], Np[MN], Ny[MN];
  for (int j = 0; j < nn; j++) { double *q = x + oN + 6 * j; Nr[j] = q[0] / Nd[j].V; for (int d = 0; d < 3; d++) NU[j][d] = q[1 + d] / q[0];
    double ke = .5 * (NU[j][0] * NU[j][0] + NU[j][1] * NU[j][1] + NU[j][2] * NU[j][2]); Np[j] = fmax(3000, (Nd[j].g - 1) * (q[4] - q[0] * ke) / Nd[j].V); Ny[j] = q[5] / q[0]; }
  if (!mode) for (int c = 0; c < 4; c++) { double *q = x + oC + 3 * c, phi = mod720(th - fire[c]); C[c].m = q[0]; C[c].Y = q[2] / q[0]; C[c].V = vol(phi); C[c].T = fmax(200, Te(q[1] / q[0], C[c].Y)); C[c].p = q[0] * RG * C[c].T / C[c].V; }
  for (int a = 0; a < np; a++) { Pipe *P0 = &P[a]; int o = P0->o, n = P0->n, fo = P0->fo; double g = P0->g;
#pragma clang loop vectorize(enable)
    for (int i = o + 1; i < o + n - 1; i++) { s0[i] = mc(r[i] - r[i - 1], r[i + 1] - r[i]); s1[i] = mc(u[i] - u[i - 1], u[i + 1] - u[i]); s2[i] = mc(p[i] - p[i - 1], p[i + 1] - p[i]); s3[i] = mc(y[i] - y[i - 1], y[i + 1] - y[i]); }
    s0[o] = s1[o] = s2[o] = s3[o] = 0; int e = o + n - 1; s0[e] = s1[e] = s2[e] = s3[e] = 0;
    double *f0 = F[0] + fo, *f1 = F[1] + fo, *f2 = F[2] + fo, *f3 = F[3] + fo, *af = Af + fo; const double *rr = r + o, *uu = u + o, *pp = p + o, *yy = y + o, *a0 = s0 + o, *a1 = s1 + o, *a2 = s2 + o, *a3 = s3 + o;
#pragma clang loop vectorize(enable)
    for (int i = 1; i < n; i++) { double q0, q1, q2, q3; hllc(g, rr[i - 1] + .5 * a0[i - 1], uu[i - 1] + .5 * a1[i - 1], pp[i - 1] + .5 * a2[i - 1], yy[i - 1] + .5 * a3[i - 1], rr[i] - .5 * a0[i], uu[i] - .5 * a1[i], pp[i] - .5 * a2[i], yy[i] - .5 * a3[i], &q0, &q1, &q2, &q3);
      f0[i] = q0 * af[i]; f1[i] = q1 * af[i]; f2[i] = q2 * af[i]; f3[i] = q3 * af[i]; }
    for (int s = 0; s < 2; s++) { int c = s ? o + n - 1 : o, f = s ? fo + n : fo; double A = Af[f], sg = s ? 1 : -1, q[4]; double rc = r[c], uc = u[c], pc = p[c], yc = y[c];
      switch (P0->bt[s]) {
      case CLOSED: if (s) hllc(g, rc, uc, pc, yc, rc, -uc, pc, yc, q, q + 1, q + 2, q + 3); else hllc(g, rc, -uc, pc, yc, rc, uc, pc, yc, q, q + 1, q + 2, q + 3); q[0] = q[2] = q[3] = 0; break;
      case OPENE: { int io = P0->bi[s]; double cc = sqrt(g * pc / rc), z = rc * cc / A, *qL = x + P0->ro[s], Rr = 1.504 * z, Lr = .6133 * rc * sqrt(A / PI) / A;
        double J = pc + rc * cc * sg * uc + (sg * uc < 0 ? .6 * rc * uc * uc : 0), Q = (J - pamb + Rr * *qL) / (Rr + z), pf = pamb + Rr * (Q - *qL), uf, rf, yf, h0; uf = fmax(-.95 * cc, fmin(.98 * cc, Q / A)); // caratteristica uscente + impedenza di radiazione
        kx[P0->ro[s]] = Rr * (Q - *qL) / Lr; double cp = g * RG / (g - 1);
        if (uf >= 0) { rf = rc * pow(pf / pc, 1 / g); yf = yc; h0 = cp * pf / rf / RG + .5 * uf * uf; } else { double T = tamb - uf * uf / 2 / cp; rf = pf / RG / T; yf = 0; h0 = cp * tamb; }
        q[0] = rf * uf * sg; q[1] = rf * uf * uf + pf; q[2] = q[0] * h0; q[3] = q[0] * yf; Qrad[io] = uf * A; uex[io] = uf; Tex[io] = pf / rf / RG; Fex[io] = sg * q[0] * A; break; }
      case VINT: case VEXH: { int cy = P0->bi[s], ex = P0->bt[s] == VEXH; double phi = mod720(th - fire[cy]), cd = ex ? cda(lifte(phi), dse, CdAe) : cda(lifti(phi), dsi, CdAi), v, pb, T0, Tb; double *kc = kx + oC + 3 * cy; Cyl *Z = &C[cy];
        double md = valveflow(g, rc, -sg * uc, pc, A, cd, Z->p, Z->T, &vlast[a][s], &v, &pb, &T0, &Tb), cp = g * RG / (g - 1), Y = md > 0 ? Z->Y : yc; // md > 0: dal cilindro al tubo
        q[0] = -sg * md / A; q[1] = pb + fabs(md * v) / A; q[2] = q[0] * cp * T0; q[3] = q[0] * Y; kc[0] -= md; kc[1] -= md * (eT(T0, Y) + RG * T0); kc[2] -= md * Y; if (ex) flE[cy] = md; else flI[cy] = -md; break; }
      default: { int j = P0->bi[s]; double *nv = P0->bn[s], un = NU[j][0] * nv[0] + NU[j][1] * nv[1] + NU[j][2] * nv[2], *kn = kx + 6 * j, cp = g * RG / (g - 1), up = un > 0 ? un : 0;
        double z = sqrt(g * pc * rc), vi = -sg * uc, rn = Nr[j], TN = Np[j] / rn / RG, T0 = TN + up * up / 2 / cp, p0 = Np[j] + .5 * rn * up * up, zt = 1 + ZIN, dq = p0 - pc + z * vi, v, pb, Tb, h0, Y; // v > 0: dal nodo al tubo
        if (dq > 0) { v = (-z + sqrt(z * z + 2 * rn * zt * dq)) / (rn * zt); v = fmin(v, .95 * sqrt(g * RG * TN)); pb = pc + z * (v - vi); Tb = T0 - v * v / 2 / cp; h0 = cp * T0; Y = Ny[j]; }
        else { v = vi + (p0 - pc) / z; double cc = z / rc; if (v < -.95 * cc) v = -.95 * cc; pb = pc + z * (v - vi); Tb = pc / rc / RG * (1 + (g - 1) / g * (pb / pc - 1)); h0 = cp * Tb + .5 * v * v; Y = yc; }
        double m = pb / RG / Tb * v; q[0] = -sg * m; q[1] = pb + m * v; q[2] = q[0] * h0; q[3] = q[0] * Y; m *= A; kn[0] -= m; kn[4] -= m * h0; kn[5] -= m * Y;
        for (int d = 0; d < 3; d++) kn[1 + d] -= m > 0 ? m * NU[j][d] : m * v * nv[d]; } }
      for (int d = 0; d < 4; d++) F[d][f] = q[d] * A; }
    double vdp = 0; int vf = -1; for (int q = 0; q < nva; q++) if (Va[q].pipe == a) { int i = vf = Va[q].face; double rL = rr[i - 1], uL = uu[i - 1], pL = pp[i - 1], rR = rr[i], uR = uu[i], pR = pp[i], zL = sqrt(g * pL * rL), zR = sqrt(g * pR * rR), d = pL + zL * uL - pR + zR * uR, z = zL + zR, ro = d > 0 ? rL : rR, kk = .5 * ro * Va[q].K, v = (-z + sqrt(z * z + 4 * kk * fabs(d))) / (2 * kk + 1e-30); if (d < 0) v = -v;
        double p1 = pL - zL * (v - uL), p2 = pR + zR * (v - uR), m = ro * v, h0 = g / (g - 1) * (v > 0 ? pL : pR) / ro + .5 * v * v; f0[i] = m * af[i]; f1[i] = (p1 + m * v) * af[i]; f2[i] = m * h0 * af[i]; f3[i] = m * (v > 0 ? yy[i - 1] : yy[i]) * af[i]; vdp = (p2 - p1) * af[i]; }
    double idx = 1 / P0->dx; double *k0 = k[0] + o, *k1 = k[1] + o, *k2 = k[2] + o, *k3 = k[3] + o;
#pragma clang loop vectorize(enable)
    for (int i = 0; i < n; i++) { k0[i] = (f0[i] - f0[i + 1]) * idx; k1[i] = (f1[i] - f1[i + 1] + pp[i] * (af[i + 1] - af[i])) * idx; k2[i] = (f2[i] - f2[i + 1]) * idx; k3[i] = (f3[i] - f3[i + 1]) * idx; }
    if (vf > 0) k1[vf] += vdp * idx;
  }
  // pareti forate: v = velocita' del gas nei fori, da p verso q
  for (int a = 0; a < nk; a++) { Perf *f = &Pf[a]; double dxp = P[f->p].dx; for (int i = 0; i < f->n; i++) { int c = P[f->p].o + f->i0 + i, d = f->q >= 0 ? P[f->q].o + f->j0 + i : -1; double p2 = d >= 0 ? p[d] : Np[f->node], r2 = d >= 0 ? r[d] : Nr[f->node], y2 = d >= 0 ? y[d] : Ny[f->node], v = x[f->xo + i], ru = v >= 0 ? r[c] : r2, pu = v >= 0 ? p[c] : p2, yu = v >= 0 ? y[c] : y2;
      double cc = sqrt(1.33 * pu / ru); double kap = .7 * dtc * ru * cc * cc * f->ah * (1 / (Ac[c] * dxp) + (d >= 0 ? 1 / (Ac[d] * P[f->q].dx) : 1 / Nd[f->node].V)); // smorzamento semi-implicito dell'oscillazione nei fori
      kx[f->xo + i] = (p[c] - p2 - kap * v - ru * v * (1.35 * fabs(v) + .012 * cc)) / (ru * f->leff);
      double m = ru * v * f->ah, h = 1.33 / .33 * pu / ru + (v >= 0 ? .5 * u[c] * u[c] : (d >= 0 ? .5 * u[d] * u[d] : 0)), mu = m * (v >= 0 ? u[c] : d >= 0 ? u[d] : 0); double kk = 1 / dxp;
      k[0][c] -= m * kk; k[1][c] -= mu * kk * (v >= 0); k[2][c] -= m * h * kk; k[3][c] -= m * yu * kk;
      if (d >= 0) { double kd = 1 / P[f->q].dx; k[0][d] += m * kd; k[1][d] += (v < 0 ? mu : 0) * kd; k[2][d] += m * h * kd; k[3][d] += m * yu * kd; } else { double *q = kx + 6 * f->node; q[0] += m; q[4] += m * h; q[5] += m * yu; } } }
  for (int a = 0; a < nl; a++) { Link *l = &Lk[a]; int i = l->a, j = l->b; double *ka = kx + 6 * i, *kb = kx + 6 * j, g = Nd[i].g;
    if (l->kind == 1) { int f = Np[i] >= Np[j], up = f ? i : j, dn = f ? j : i; double T = Np[up] / Nr[up] / RG, md = thr * Np[up] / sqrt(RG * T) * psi(Np[dn] / Np[up], g), h = g / (g - 1) * RG * T; double *ku = f ? ka : kb, *kd = f ? kb : ka; ku[0] -= md; kd[0] += md; ku[4] -= md * h; kd[4] += md * h; ku[5] -= md * Ny[up]; kd[5] += md * Ny[up]; }
    else if (l->kind == 2) { double v = x[l->xo]; int up = v >= 0 ? i : j; kx[l->xo] = (Np[i] - Np[j] - Nr[up] * v * (1.35 * fabs(v) + 3)) / (Nr[up] * l->leff); double m = Nr[up] * v * l->A, h = g / (g - 1) * Np[up] / Nr[up]; ka[0] -= m; kb[0] += m; ka[4] -= m * h; kb[4] += m * h; ka[5] -= m * Ny[up]; kb[5] += m * Ny[up]; }
    else { double ui = NU[i][0] * l->n[0] + NU[i][1] * l->n[1] + NU[i][2] * l->n[2], uj = NU[j][0] * l->n[0] + NU[j][1] * l->n[1] + NU[j][2] * l->n[2], q[4]; hllc(g, Nr[i], ui, Np[i], Ny[i], Nr[j], uj, Np[j], Ny[j], q, q + 1, q + 2, q + 3);
      ka[0] -= q[0] * l->A; kb[0] += q[0] * l->A; ka[4] -= q[2] * l->A; kb[4] += q[2] * l->A; ka[5] -= q[3] * l->A; kb[5] += q[3] * l->A; for (int d = 0; d < 3; d++) { ka[1 + d] -= (q[1] - Np[i]) * l->A * l->n[d]; kb[1 + d] += (q[1] - Np[j]) * l->A * l->n[d]; } } }
  for (int j = 0; j < nn; j++) { double *q = kx + 6 * j, *q0 = x + 6 * j, U = sqrt(NU[j][0] * NU[j][0] + NU[j][1] * NU[j][1] + NU[j][2] * NU[j][2]), T = Np[j] / Nr[j] / RG; for (int d = 0; d < 3; d++) q[1 + d] -= q0[1 + d] * Nd[j].damp * U / cbrt(Nd[j].V); q[4] -= Nd[j].hA * (T - Nd[j].Tw); }
  if (!mode) for (int c = 0; c < 4; c++) { double phi = mod720(th - fire[c]), *q = kx + oC + 3 * c, om = rpm * PI / 30, sp = 2 * stroke * rpm / 60; Cyl *Z = &C[c]; double dV = dvol(phi) * om, w = 2.28 * sp; int gas = phi > 180 - EVO && phi < 540 + IVC;
    if (gas) w = 6.18 * sp; else if (phi < 180) { double pm = cPr[c] * pow(cVr[c] / Z->V, 1.33); w += 3.24e-3 * Vd * cTr[c] / (cPr[c] * cVr[c]) * fmax(0, Z->p - pm); }
    double h = 3.26 * pow(bore, -.2) * pow(Z->p / 1000, .8) * pow(Z->T, -.55) * pow(w, .8), A = 2 * Ap * 1.08 + 4 * (Z->V - Vc) / bore, ht = h * A * (Z->T - TwC), hr = heatrelease(c, phi); htr[c] = ht; q[1] += hr - ht - Z->p * dV; if (hr > 0 && cQ[c] > 0) q[2] += hr / cQ[c] * cBurn[c]; }
}

static int fp(const char *s) { for (int i = 0; i < np; i++) if (!strcmp(P[i].name, s)) return i; fprintf(stderr, "tubo %s?\n", s); exit(2); }
static int fn(const char *s) { for (int i = 0; i < nn; i++) if (!strcmp(Nd[i].name, s)) return i; fprintf(stderr, "nodo %s?\n", s); exit(2); }
static void bc(Pipe *q, int s, char *t) {
  if (!strcmp(t, "closed")) q->bt[s] = CLOSED; else if (!strcmp(t, "open")) { q->bt[s] = OPENE; q->bi[s] = nopen; openP[nopen] = (int)(q - P); openS[nopen++] = s; }
  else if (!strncmp(t, "vi", 2)) { q->bt[s] = VINT; q->bi[s] = atoi(t + 2) - 1; } else if (!strncmp(t, "ve", 2)) { q->bt[s] = VEXH; q->bi[s] = atoi(t + 2) - 1; }
  else { char nm[32]; double a, b, c; if (sscanf(t, "n:%31[^:]:%lf:%lf:%lf", nm, &a, &b, &c) != 4) { fprintf(stderr, "estremo %s?\n", t); exit(2); } double m = sqrt(a * a + b * b + c * c); q->bt[s] = NODEB; q->bi[s] = fn(nm); q->bn[s][0] = a / m; q->bn[s][1] = b / m; q->bn[s][2] = c / m; }
}
static struct { const char *n; double *v; } par[] = { { "rpm", &rpm }, { "lam", &lam }, { "ca50", &ca50 }, { "dth", &dth }, { "cov", &cov }, { "qcov", &qcov }, { "IVO", &IVO }, { "IVC", &IVC }, { "EVO", &EVO }, { "EVC", &EVC }, { "Li", &Li }, { "Le", &Le }, { "CdAi", &CdAi }, { "CdAe", &CdAe }, { "thr", &thr }, { "pamb", &pamb }, { "tamb", &tamb }, { "dx", &dxmm }, { "cfl", &cfl }, { "gi", &gi }, { "ge", &ge }, { "fuel", &fuel }, { "TwC", &TwC }, { "trim", &trim }, { "fric", &fric }, { "etac", &etac }, { "tend", &tend }, { "lexp", &lexp }, { "cdc", &cdc }, { "zin", &ZIN }, { "acc", &acc } };

static int fixT[NC]; static double T0i[NC], p0i[NC]; static int sodp = -1;
static void readcase(const char *fnm) {
  FILE *f = fopen(fnm, "r"); if (!f) { perror(fnm); exit(2); } char k[32], a[64], b[64], c[64];
  while (fscanf(f, "%31s", k) == 1) {
    if (k[0] == '#') { int ch; while ((ch = fgetc(f)) != '\n' && ch != EOF); }
    else if (!strcmp(k, "set")) { double v; if (fscanf(f, "%63s %lf", a, &v) != 2) exit(2); int ok = 0; for (size_t i = 0; i < sizeof par / sizeof *par; i++) if (!strcmp(par[i].n, a)) { *par[i].v = v; ok = 1; } if (!strcmp(a, "cycles")) cycles = v, ok = 1; if (!strcmp(a, "keep")) keep = v, ok = 1; if (!strcmp(a, "mode")) mode = v, ok = 1; if (!strcmp(a, "seed")) { seed ^= (unsigned long long)(v * 7919 + 1) * 2654435761ULL; ok = 1; } if (!ok) { fprintf(stderr, "parametro %s?\n", a); exit(2); } }
    else if (!strcmp(k, "node")) { Node *q = &Nd[nn]; double V; if (fscanf(f, "%31s %63s %lf %lf %lf %lf", q->name, a, &V, &q->damp, &q->Tw, &q->hA) != 6) exit(2); q->V = V * 1e-3; q->gas = a[0] == 'e'; q->g = q->gas ? ge : gi; nn++; }
    else if (!strcmp(k, "pipe")) { Pipe *q = &P[np]; int m; double prf[64]; if (fscanf(f, "%31s %63s %lf %lf %lf %lf %lf %63s %63s %d", q->name, a, &q->L, &q->K, &q->Tw0, &q->hmul, &q->hext, b, c, &m) != 10) { fprintf(stderr, "riga pipe %s\n", q->name); exit(2); } for (int i = 0; i < 2 * m; i++) if (fscanf(f, "%lf", prf + i) != 1) exit(2);
      q->gas = a[0] == 'e'; q->g = q->gas ? ge : gi; q->n = (int)fmax(4, floor(q->L / dxmm / (q->gas ? 1 : 1.5) + .5)); q->dx = q->L * 1e-3 / q->n; q->o = N; q->fo = N + np; q->sig = 0; q->lam = 0; q->Dh = 0; q->dTc = 0; bc(q, 0, b); bc(q, 1, c);
      for (int i = 0; i <= q->n; i++) { double s = q->L * i / q->n, D = prf[2 * m - 1]; for (int j = 0; j + 1 < m; j++) if (s >= prf[2 * j] && s <= prf[2 * j + 2]) { D = prf[2 * j + 1] + (prf[2 * j + 3] - prf[2 * j + 1]) * (s - prf[2 * j]) / fmax(1e-9, prf[2 * j + 2] - prf[2 * j]); break; } if (s <= prf[0]) D = prf[1]; Af[q->fo + i] = PI / 4 * D * D * 1e-6; }
      for (int i = 0; i < q->n; i++) { int j = N + i; Ac[j] = .5 * (Af[q->fo + i] + Af[q->fo + i + 1]); Dc[j] = sqrt(4 * Ac[j] / PI); Kl[j] = q->K / (q->L * 1e-3); Tw[j] = q->Tw0 > 0 ? q->Tw0 : -q->Tw0; gm[j] = q->g; } N += q->n; np++; }
    else if (!strcmp(k, "brick")) { double dh, dt; if (fscanf(f, "%63s %lf %lf", a, &dh, &dt) != 3) exit(2); Pipe *q = &P[fp(a)]; q->lam = 1; q->Dh = dh * 1e-3; q->dTc = dt; for (int i = 0; i < q->n; i++) Dc[q->o + i] = q->Dh; }
    else if (!strcmp(k, "wallt")) { double x0, x1, T; if (fscanf(f, "%63s %lf %lf %lf", a, &x0, &x1, &T) != 4) exit(2); Pipe *q = &P[fp(a)]; for (int i = 0; i < q->n; i++) { double x = (i + .5) * q->dx * 1000; if (x >= x0 && x <= x1) { Tw[q->o + i] = T; fixT[q->o + i] = 1; } } }
    else if (!strcmp(k, "pack")) { double s; if (fscanf(f, "%63s %lf", a, &s) != 2) exit(2); P[fp(a)].sig = s; }
    else if (!strcmp(k, "valve")) { double x0, K; if (fscanf(f, "%63s %lf %lf", a, &x0, &K) != 3) exit(2); Pipe *q = &P[fp(a)]; int i = (int)(x0 / 1000 / q->dx); if (i > q->n - 1) i = q->n - 1; if (i < 1) i = 1; Va[nva].pipe = (int)(q - P); Va[nva].face = i; Va[nva++].K = K; }
    else if (!strcmp(k, "link")) { Link *l = &Lk[nl]; double A; if (fscanf(f, "%63s %63s %d %lf %lf %lf %lf %lf", a, b, &l->kind, &A, &l->leff, l->n, l->n + 1, l->n + 2) != 8) exit(2); l->a = fn(a); l->b = fn(b); l->A = A * 1e-6; l->leff *= 1e-3; nl++; }
    else if (!strcmp(k, "perf") || !strcmp(k, "perfn")) { Perf *q = &Pf[nk]; double x0, x1, y0, por, dh, w; int nd = k[4] == 'n'; if (fscanf(f, "%63s %lf %lf %63s", a, &x0, &x1, b) != 4) exit(2); y0 = 0; if (!nd && fscanf(f, "%lf", &y0) != 1) exit(2); if (fscanf(f, "%lf %lf %lf", &por, &dh, &w) != 3) exit(2); q->p = fp(a); Pipe *A = &P[q->p]; q->i0 = (int)(x0 / 1000 / A->dx + .5); q->n = (int)((x1 - x0) / 1000 / A->dx + .5); if (q->i0 + q->n > A->n) q->n = A->n - q->i0; q->q = nd ? -1 : fp(b); q->node = nd ? fn(b) : -1; q->j0 = nd ? 0 : (int)(y0 / 1000 / P[q->q].dx + .5); if (!nd && q->j0 + q->n > P[q->q].n) q->n = P[q->q].n - q->j0; q->ah = por * PI * sqrt(4 * Ac[A->o + q->i0] / PI) * A->dx * .75; q->leff = (w + .85 * dh * (1 - 1.13 * sqrt(por))) * 1e-3; nk++; }
    else if (!strcmp(k, "init")) { double x0, pl, Tl, pr, Tr; if (fscanf(f, "%63s %lf %lf %lf %lf %lf", a, &x0, &pl, &Tl, &pr, &Tr) != 6) exit(2); sodp = fp(a); Pipe *q = &P[sodp]; for (int i = 0; i < q->n; i++) { int lft = (i + .5) * q->dx * 1000 < x0; p0i[q->o + i] = lft ? pl : pr; T0i[q->o + i] = lft ? Tl : Tr; } }
    else { fprintf(stderr, "riga sconosciuta: %s\n", k); exit(2); }
  } fclose(f);
}

int main(int argc, char **argv) {
  if (argc < 3) return 2; readcase(argv[1]); Ap = PI / 4 * bore * bore; Vd = Ap * stroke; Vc = Vd / (CR - 1);
  NX = 6 * nn + 12; for (int a = 0; a < nk; a++) { Pf[a].xo = NX; NX += Pf[a].n; } for (int a = 0; a < nl; a++) if (Lk[a].kind == 2) { Lk[a].xo = NX; NX++; } for (int a = 0; a < np; a++) for (int s = 0; s < 2; s++) if (P[a].bt[s] == OPENE) P[a].ro[s] = NX++;
  if (NX > MX || N > NC) { fprintf(stderr, "troppo grande %d %d\n", N, NX); return 2; }
  for (int a = 0; a < np; a++) for (int i = 0; i < P[a].n; i++) { int j = P[a].o + i; double T = P[a].gas ? fmax(450, fabs(P[a].Tw0) * 1.12) : tamb + 6, pp = pamb; if (p0i[j] > 0) { pp = p0i[j]; T = T0i[j]; } double ro = pp / RG / T; W[0][j] = ro * Ac[j]; W[1][j] = 0; W[2][j] = pp / (gm[j] - 1) * Ac[j]; W[3][j] = P[a].gas && !mode ? W[0][j] : 0; }
  for (int j = 0; j < nn; j++) { double T = Nd[j].gas ? fmax(450, Nd[j].Tw * 1.12) : tamb + 6, *q = X + 6 * j; q[0] = pamb / RG / T * Nd[j].V; q[4] = pamb / (Nd[j].g - 1) * Nd[j].V; q[5] = Nd[j].gas ? q[0] : 0; }
  if (!mode) for (int c = 0; c < 4; c++) { double phi = mod720(-fire[c]), V = vol(phi), T = phi < 180 ? 1400 : phi < 360 ? 1000 : 330, pp = phi < 180 ? 5e5 : pamb, Y = phi < 360 ? 1 : 0, *q = X + 6 * nn + 3 * c; if (phi >= 540) { double r0 = vol(540) / V; pp = pamb * pow(r0, 1.33); T = 330 * pow(r0, .33); } q[0] = pp * V / RG / T; q[1] = q[0] * eT(T, Y); q[2] = q[0] * Y; cPr[c] = pamb; cVr[c] = vol(540); cTr[c] = 330; }
  FILE *out = fopen(argv[2], "wb"); if (!out) { perror(argv[2]); return 2; }
  double t = 0, smax = 1500, sm2, mind = 1e9; for (int a = 0; a < np; a++) mind = fmin(mind, P[a].dx);
  double Tc = mode ? tend : 120 / rpm, tot = mode ? tend : Tc * (cycles + keep), tk = mode ? 0 : Tc * cycles; double degs = 6 * rpm;
  int nrec = 0; float *fld = mode ? NULL : malloc(sizeof(float) * nstep * (4 * (size_t)N + 5 * nn + 32)); double fs = 48000; int na = (int)((tot - tk) * fs) + 2; float *aud = calloc((size_t)na * (nopen + 1) * 2, sizeof(float)); int ia = 0; double Qp[8] = { 0 }, up[8] = { 0 }, pcl = 0;
  int cyc = 0; double wk[4] = { 0 }, wp[4] = { 0 }, mi = 0, mex = 0, ql = 0, qh = 0, pk[4] = { 0 }, imep[64][4], tq = 0, tqh[256], map = 0, mapt = 0; static double pm[NC], Tm[NC], mm[NC], um[NC], um2[NC]; double tacc = 0; static double bal[256][3];
  double pkeep[4][3] = { { 0 } }; (void)pkeep; double wklast[4] = { 0 }, wplast[4] = { 0 }; int first = 1;
  while (t < tot - 1e-12) {
    double dt = cfl * mind / smax; if (t + dt > tot) dt = tot - t; dtc = dt; double th = t * degs;
    if (!mode) for (int c = 0; c < 4; c++) { double phi = mod720(th - fire[c]); double *q = X + 6 * nn + 3 * c; double a = phi > 540 ? phi - 720 : phi; // accensione: fissa energia e legge di combustione del ciclo
        if (phi > 540 + IVC && phi < 540 + IVC + 40 && cSp[c] == 0) { cSp[c] = 1; Cyl *Z = &C[c]; cPr[c] = Z->p > 0 ? Z->p : pamb; cVr[c] = vol(phi); cTr[c] = Z->T > 0 ? Z->T : 330; double Y = q[2] / q[0], af = 14.7 * lam, mf = q[0] * (1 - Y); double qmix = 43e6 / (1 + af) * fmin(1, lam) * etac; cQ[c] = fuel > 0 ? mf * qmix * (1 + qcov * nrm()) : 0; cBurn[c] = fuel > 0 ? mf : 0; cDth[c] = dth * (1 + .012 * cov * nrm()); cTs[c] = ca50 + cov * nrm() - .465 * cDth[c]; cY0[c] = Y; qh += cQ[c]; }
        if (phi > 200 && phi < 300) { cSp[c] = 0; cQ[c] = 0; } (void)a; }
    for (int d = 0; d < 4; d++) memcpy(Wa[d], W[d], N * sizeof(double)); memcpy(Xa, X, NX * sizeof(double));
    rhs(th, W, X, K1, X1, &smax);
    double Qn[8]; for (int o = 0; o < nopen; o++) Qn[o] = Qrad[o]; double un0[8]; for (int o = 0; o < nopen; o++) un0[o] = uex[o];
    // accumuli e registrazione allo stato iniziale del passo
    if (!mode) { double om = rpm * PI / 30; for (int c = 0; c < 4; c++) { double phi = mod720(th - fire[c]), w = C[c].p * dvol(phi) * om * dt; wk[c] += w; if (phi > 180 && phi < 540) wp[c] += w; pk[c] = fmax(pk[c], C[c].p); ql += htr[c] * dt; mi += flI[c] * dt; mex += flE[c] * dt; }
      if (t >= tk - Tc * .999999) { for (int i = 0; i < N; i++) { double T = p[i] / r[i] / RG, m = r[i] * u[i] * Ac[i]; pm[i] += p[i] * dt; Tm[i] += T * fabs(m) * dt; mm[i] += fabs(m) * dt; um[i] = fmax(um[i], fabs(u[i])); um2[i] += u[i] * dt; } tacc += dt; } }
    if (t >= tk - 1e-12) { double tl = t - tk; if (first) { for (int o = 0; o < nopen; o++) { Qp[o] = Qn[o]; up[o] = un0[o]; } first = 0; }
      static double tprev = 0; while (ia < na && ia / fs <= tl) { double a = tl > tprev ? (ia / fs - tprev) / (tl - tprev) : 0; for (int o = 0; o < nopen; o++) { aud[(size_t)ia * 2 * (nopen + 1) + 2 * o] = (float)(Qp[o] + a * (Qn[o] - Qp[o])); aud[(size_t)ia * 2 * (nopen + 1) + 2 * o + 1] = (float)(up[o] + a * (un0[o] - up[o])); } aud[(size_t)ia * 2 * (nopen + 1) + 2 * nopen] = (float)(pcl + a * (p[P[0].o] - pcl)); ia++; } tprev = tl; for (int o = 0; o < nopen; o++) { Qp[o] = Qn[o]; up[o] = un0[o]; } pcl = p[P[0].o];
      if (!mode) { double thl = (t - (tot - Tc)) * degs; while (nrec < nstep && thl >= nrec * 720.0 / nstep - 1e-9) { float *q = fld + (size_t)nrec * (4 * N + 5 * nn + 32); for (int i = 0; i < N; i++) { q[i] = (float)p[i]; q[N + i] = (float)(p[i] / r[i] / RG); q[2 * N + i] = (float)u[i]; q[3 * N + i] = (float)y[i]; } q += 4 * N; for (int j = 0; j < nn; j++) { double *a = X + 6 * j, U[3]; for (int d = 0; d < 3; d++) U[d] = a[1 + d] / a[0]; double pp = (Nd[j].g - 1) * (a[4] - .5 * a[0] * (U[0] * U[0] + U[1] * U[1] + U[2] * U[2])) / Nd[j].V; q[0] = (float)pp; q[1] = (float)(pp / RG / (a[0] / Nd[j].V)); q[2] = (float)U[0]; q[3] = (float)U[1]; q[4] = (float)U[2]; q += 5; }
          for (int c = 0; c < 4; c++) { double phi = mod720(th - fire[c]), a = phi > 540 ? phi - 720 : phi, tt = (a - cTs[c]) / cDth[c]; q[0] = (float)C[c].p; q[1] = (float)C[c].T; q[2] = (float)C[c].V; q[3] = (float)C[c].Y; q[4] = (float)(cQ[c] > 0 && tt > 0 ? (tt < 1 ? 1 - exp(-6.9 * tt * tt * tt) : 1) : 0); q[5] = (float)(lifti(phi) * 1000); q[6] = (float)(lifte(phi) * 1000); q[7] = (float)flE[c]; q += 8; } nrec++; } } }
    for (int d = 0; d < 4; d++) for (int i = 0; i < N; i++) W[d][i] = Wa[d][i] + dt * K1[d][i]; for (int i = 0; i < NX; i++) X[i] = Xa[i] + dt * X1[i];
    rhs(th + dt * degs, W, X, K2, X2, &sm2); smax = fmax(smax, sm2);
    for (int d = 0; d < 4; d++) for (int i = 0; i < N; i++) W[d][i] = Wa[d][i] + .5 * dt * (K1[d][i] + K2[d][i]); for (int i = 0; i < NX; i++) X[i] = Xa[i] + .5 * dt * (X1[i] + X2[i]);
    // attrito, perdite localizzate, materiale fonoassorbente, scambio termico: passo implicito
    if (mode != 1) for (int a = 0; a < np; a++) { Pipe *q = &P[a]; double cp = q->g * RG / (q->g - 1), cv = cp / q->g; int o = q->o, n = q->n;
#pragma clang loop vectorize(enable)
      for (int i = o; i < o + n; i++) { double R = W[0][i] / Ac[i], U = W[1][i] / W[0][i], au = fabs(U), T = (W[2][i] / W[0][i] - .5 * U * U) / cv, mu = 1.0e-6 * (T * .036 + 7.5), D = Dc[i]; double a1 = q->lam ? 28.4 * mu / (R * D * D) : (.0135 / D + .5 * Kl[i]) * au; a1 += q->sig / R; double Un = U / (1 + dt * a1);
        double hi = q->lam ? 3.0 * .068 / D : (.0042 * R * au * cp + 6) * q->hmul, rate = 4 * hi / (D * R * cv) + (q->sig > 0 ? 900 : 0), ee = W[2][i] / W[0][i] - .5 * Un * Un, T1 = ee / cv, T2 = Tw[i] + (T1 - Tw[i]) / (1 + dt * rate); if (q->lam) T2 += dt * au * q->dTc / (q->L * 1e-3) * (T1 > 550); hAcc[i] += hi * dt; hTAcc[i] += hi * T1 * dt; W[1][i] = W[0][i] * Un; W[2][i] = W[0][i] * (cv * T2 + .5 * Un * Un); } }
    t += dt; mapt += dt;
    if (!mode && nn) { double *a = X + 6 * 0; for (int j = 0; j < nn; j++) if (!strcmp(Nd[j].name, "plenum")) { a = X + 6 * j; map += (Nd[j].g - 1) * (a[4] - .5 * (a[1] * a[1] + a[2] * a[2] + a[3] * a[3]) / a[0]) / Nd[j].V * dt; } }
    if (!mode && t >= (cyc + 1) * Tc - 1e-12) { // fine ciclo: bilancio, coppia, temperature di parete
      double W1 = 0, pmax = 0; for (int c = 0; c < 4; c++) { imep[cyc % 64][c] = wk[c] / Vd; W1 += wk[c]; pmax += pk[c] / 4; wklast[c] = wk[c]; wplast[c] = wp[c]; }
      double sp = 2 * stroke * rpm / 60, fm = acc * 1e5 + fric * (.35e5 + .005 * pmax + .085e5 * sp + .0011e5 * sp * sp), Tb = (W1 - fm * 4 * Vd) / (4 * PI); tqh[cyc % 256] = Tb; bal[cyc % 256][0] = mi; bal[cyc % 256][1] = mex; bal[cyc % 256][2] = fm; tq = Tb;
      if (trim > -1e8 && cyc < cycles - 2) { double er = trim - Tb; thr *= fmax(.8, fmin(1.25, 1 + .022 * er)); if (thr < 4e-6) thr = 4e-6; }
      for (int a = 0; a < np; a++) if (P[a].Tw0 < 0) for (int i = P[a].o; i < P[a].o + P[a].n; i++) if (!fixT[i]) { double hi = hAcc[i] / Tc, Tg = hAcc[i] > 0 ? hTAcc[i] / hAcc[i] : Tw[i], x = Tw[i], rt = P[a].lam ? 1.2 * sqrt(PI / Ac[i]) * Dc[i] / 2 : 1; for (int z = 0; z < 12; z++) { double ho = rt * (P[a].hext + 5.67e-8 * .8 * (x + tamb) * (x * x + tamb * tamb)); x = .5 * x + .5 * (hi * Tg + ho * tamb) / (hi + ho); } Tw[i] += .6 * (x - Tw[i]); }
      memset(hAcc, 0, sizeof hAcc); memset(hTAcc, 0, sizeof hTAcc); if (getenv("VERB")) fprintf(stderr, "ciclo %2d coppia %.2f Nm  pmax %.1f bar  aria %.2f g/s\n", cyc, Tb, pmax / 1e5, mi / Tc * 1e3);
      cyc++; if (cyc < cycles + keep) { for (int c = 0; c < 4; c++) wk[c] = wp[c] = pk[c] = 0; mi = mex = ql = 0; qh = 0; map = mapt = 0; } }
    if (!(smax < 1e5)) { fprintf(stderr, "instabile a t=%g\n", t); return 3; }
  }
  // uscita: testo JSON, poi vettori float32
  char *js = malloc(1 << 20); int z = 0;
#define J(...) z += snprintf(js + z, (1 << 20) - z, __VA_ARGS__)
  J("{\"rpm\":%g,\"N\":%d,\"nn\":%d,\"nstep\":%d,\"na\":%d,\"nopen\":%d,\"fs\":%g,\"mode\":%d,\"thr\":%g,\"cycles\":%d,\"keep\":%d", rpm, N, nn, nrec, ia, nopen, fs, mode, thr * 1e6, cycles, keep);
  if (!mode) { double a = 0; int m = 0; for (int i = cycles; i < cyc; i++) { a += tqh[i % 256]; m++; } a /= fmax(1, m); double ib = 0, pmp = 0; for (int c = 0; c < 4; c++) { ib += wklast[c] / 4 / Vd; pmp += wplast[c] / 4 / Vd; }
    J(",\"torque\":%.4f,\"torqueLast\":%.4f,\"imep\":%.1f,\"pmep\":%.1f,\"fmep\":%.1f,\"mair\":%.6f,\"mexh\":%.6f,\"qchem\":%.3f,\"qwall\":%.3f,\"map\":%.1f", a, tq, ib, pmp, bal[(cyc - 1) % 256][2], bal[(cyc - 1) % 256][0], bal[(cyc - 1) % 256][1], qh, ql, map / fmax(1e-12, mapt));
    J(",\"tq\":["); for (int i = 0; i < cyc && i < 256; i++) J("%s%.3f", i ? "," : "", tqh[i]); J("]"); }
  J(",\"pipes\":["); for (int a = 0; a < np; a++) J("%s{\"name\":\"%s\",\"o\":%d,\"n\":%d,\"L\":%g,\"gas\":%d}", a ? "," : "", P[a].name, P[a].o, P[a].n, P[a].L, P[a].gas); J("],\"nodes\":["); for (int a = 0; a < nn; a++) J("%s\"%s\"", a ? "," : "", Nd[a].name); J("]}");
  while (z % 4) js[z++] = ' '; fprintf(out, "%08d", z); fwrite(js, 1, z, out);
  static float v[NC]; if (mode) { for (int i = 0; i < N; i++) v[i] = (float)(W[0][i] / Ac[i]); fwrite(v, 4, N, out); for (int i = 0; i < N; i++) v[i] = (float)p[i]; fwrite(v, 4, N, out); }
  else { if (tacc <= 0) tacc = 1; for (int i = 0; i < N; i++) v[i] = (float)(pm[i] / tacc); fwrite(v, 4, N, out); for (int i = 0; i < N; i++) v[i] = (float)(mm[i] > 0 ? Tm[i] / mm[i] : 0); fwrite(v, 4, N, out); for (int i = 0; i < N; i++) v[i] = (float)um[i]; fwrite(v, 4, N, out); for (int i = 0; i < N; i++) v[i] = (float)Tw[i]; fwrite(v, 4, N, out); for (int i = 0; i < N; i++) v[i] = (float)(um2[i] / tacc); fwrite(v, 4, N, out); fwrite(fld, 4, (size_t)nrec * (4 * N + 5 * nn + 32), out); }
  fwrite(aud, 4, (size_t)ia * 2 * (nopen + 1), out); fclose(out); return 0;
}
