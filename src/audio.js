// ---------------------------------------------------------------- suono: legge le onde calcolate al terminale e le suona al regime voluto
// Lo stesso codice gira nell'AudioWorklet o, se manca, in uno ScriptProcessor.
const SYNTH = `
class Synth{
 constructor(sr,d){this.sr=sr;this.t=d.t;this.rpms=d.rpm;this.phase=0;this.r=[Math.random(),Math.random()];this.rpm=820;this.load=0;this.g=0;this.w=[1,0,0];this.T={rpm:820,load:0,g:0,w:[1,0,0]};this.n1=this.n2=this.n3=0;this.hp=0;this.hx=0;this.gp=0;this.gx=0;this.ha=Math.exp(-2*Math.PI*30/sr);this.lv=0;this.cnt=0;this.seed=12345;}
 set(m){Object.assign(this.T,m);}
 rd(q,r,ph){const M=q.M,x=ph*M,o=Math.floor(r*q.n)*M,i=x|0,f=x-i,a=q.d,L=a.length,p=o+i;let k=p+1,h=p-1,l=p+2;if(k>=L)k-=L;if(l>=L)l-=L;if(h<0)h+=L;const y0=a[h],y1=a[p],y2=a[k],y3=a[l],c1=.5*(y2-y0),c2=y0-2.5*y1+2*y2-.5*y3,c3=.5*(y3-y0)+1.5*(y1-y2);return ((c3*f+c2)*f+c1)*f+y1;}
 run(out){const T=this.T,sr=this.sr,R=this.rpms,n=out.length,ks=1-Math.exp(-1/(sr*.045)),kw=1-Math.exp(-1/(sr*.035)),C=['stock','closed','open'];let peak=0;
  let i=0;while(i<R.length-2&&this.rpm>R[i+1])i++;const cur=[];
  for(let s=0;s<n;s++){this.rpm+=(T.rpm-this.rpm)*ks;this.load+=(T.load-this.load)*ks;this.g+=(T.g-this.g)*kw*.5;for(let c=0;c<3;c++)this.w[c]+=(T.w[c]-this.w[c])*kw;
   if((s&31)===0){i=0;while(i<R.length-2&&this.rpm>R[i+1])i++;const f=Math.min(1,Math.max(0,(this.rpm-R[i])/(R[i+1]-R[i])));cur.length=0;for(let c=0;c<3;c++){if(this.w[c]<.0004&&T.w[c]<.0004)continue;for(const l of [0,1]){const lw=l?this.load:1-this.load;if(lw<.001)continue;for(const e of [0,1]){const w=(e?f:1-f)*lw;if(w<.0005)continue;cur.push([this.t[C[c]+(l?'_wot_':'_off_')+R[i+e]],w,c]);}}}}
   this.phase+=this.rpm/120/sr;if(this.phase>=1){this.phase-=1;this.r=[Math.random(),(this.r[0]+0)%1];}
   let y=0,nz=0;const ph=this.phase,fd=ph<.06?ph/.06:1;for(const q of cur){const a=q[0],w=q[1]*this.w[q[2]];let v=this.rd(a,this.r[0],ph);if(fd<1)v=v*fd+this.rd(a,this.r[1],ph)*(1-fd);y+=v*w*a.k;const e=a.e,x=ph*48,j=x|0;nz+=w*a.nk*(.35+.65*(e[j%48]+(e[(j+1)%48]-e[j%48])*(x-j))/255);}
   this.seed=(this.seed*1664525+1013904223)|0;const wn=this.seed/2147483648;this.n1+=(wn-this.n1)*.42;this.n2+=(this.n1-this.n2)*.045;this.n3+=((this.n1-this.n2)-this.n3)*.55;
   y=(y+this.n3*nz*2.6)*this.g;const h=y-this.hx+this.ha*this.hp;this.hx=y;this.hp=h;const h2=h-this.gx+this.ha*this.gp;this.gx=h;this.gp=h2;y=h2;const m=Math.abs(y);if(m>peak)peak=m;if(m>.72){const e=(m-.72)/.28;y=Math.sign(y)*(.72+.28*Math.tanh(e));}out[s]=y;}
  this.lv=Math.max(peak,this.lv*.9);}
}`;
class Sound {
  constructor(pack, core) { this.p = pack; this.core = core; this.on = false; this.vol = .8; this.cabin = false; }
  // Volume: la differenza fra gli scarichi e' conservata al 70%, quella fra minimo e massimo regime e' ridotta, altrimenti il minimo sparirebbe
  tables() { const { h, a } = this.p, t = {}, cv = this.core.curves, lev = (c, l, r) => cv[c][l].find(q => q.rpm === r).dBt; for (const k in h.t) { const [c, l, r] = k.split('_'), q = h.t[k], me = lev(c, l, +r), st = lev('stock', l, +r), d = Float32Array.from(a[k], v => v / 32000 * q.pk), ha = Math.exp(-TAU * 30 / h.ft); let x = 0, y = 0, y2 = 0, e = 0; for (let j = 0; j < 2; j++) for (const v of d) { const z = v - x + ha * y; x = v; const z2 = z - y + ha * y2; y = z; y2 = z2; if (j) e += z2 * z2; }
      const rms = Math.sqrt(e / d.length), G = Math.min(10 ** ((.7 * me - .4 * st - 41 - 12.5 - me) / 20) / 2e-5, .25 / rms); t[k] = { M: q.M, n: q.n, d, e: a[k + 'e'], k: G, nk: 2e-5 * 10 ** (q.fl / 20) * G }; } return { t, rpm: this.core.rpm }; }
  async start() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('audio'); const x = this.ctx = new C({ latencyHint: 'interactive' }), d = this.tables(); const src = SYNTH + `registerProcessor('musa',class extends AudioWorkletProcessor{constructor(o){super();this.s=null;this.port.onmessage=e=>{if(e.data.t)this.s=new Synth(sampleRate,e.data);else if(this.s)this.s.set(e.data);};}process(i,o){if(this.s)this.s.run(o[0][0]);for(let c=1;c<o[0].length;c++)o[0][c].set(o[0][0]);return true;}});`;
      try { const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); await x.audioWorklet.addModule(u); this.node = new AudioWorkletNode(x, 'musa', { outputChannelCount: [2] }); this.node.port.postMessage(d); this.send = m => this.node.port.postMessage(m); }
      catch (e) { const Sy = new Function(SYNTH + 'return Synth')(), s = new Sy(x.sampleRate, d), n = x.createScriptProcessor(2048, 0, 2); n.onaudioprocess = e => { const o = e.outputBuffer.getChannelData(0); s.run(o); e.outputBuffer.getChannelData(1).set(o); }; this.node = n; this.send = m => s.set(m); }
      const f = (t, q, Q, g) => { const b = x.createBiquadFilter(); b.type = t; b.frequency.value = q; b.Q.value = Q; if (g) b.gain.value = g; return b; }, out = this.master = x.createGain(), dry = this.dry = x.createGain(), wet = this.wet = x.createGain(), l1 = f('lowpass', 420, .5), l2 = f('lowpass', 900, .4), bm = f('peaking', 105, 1.1, 5); this.an = x.createAnalyser(); this.an.fftSize = 8192; this.an.smoothingTimeConstant = .75; out.gain.value = this.vol; dry.gain.value = this.cabin ? 0 : 1; wet.gain.value = this.cabin ? .8 : 0; this.node.connect(dry).connect(out); this.node.connect(l1).connect(l2).connect(bm).connect(wet).connect(out); out.connect(this.an); this.an.connect(x.destination); }
    await this.ctx.resume(); this.on = true; this.update();
  }
  stop() { this.on = false; if (this.send) this.send({ g: 0 }); }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v * v * 1.25, this.ctx.currentTime, .03); }
  setCabin(c) { this.cabin = c; if (this.ctx) { this.dry.gain.setTargetAtTime(c ? 0 : 1, this.ctx.currentTime, .05); this.wet.gain.setTargetAtTime(c ? .8 : 0, this.ctx.currentTime, .05); } }
  update(s) { if (s) this.st = s; if (this.send && this.st) this.send({ rpm: clamp(this.st.rpm, 700, 6600), load: this.st.load, w: this.st.w, g: this.on ? 1 : 0 }); }
}
