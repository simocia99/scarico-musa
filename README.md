# Scarico Musa 1.4 16v

**Creato da [simocia99](https://github.com/simocia99)**

Simulatore 3D di motore e scarico della Lancia Musa 1.4 16v da 95 CV (2006). Mostra come si muove, si scalda e si raffredda il gas, e fa sentire la differenza fra lo scarico originale e uno modificato con valvola elettronica allo zaino.

![Lo scarico modificato con la valvola aperta](docs/anteprima.jpg)

## Provalo

Scarica [`Scarico Musa 1.4 16v.html`](Scarico%20Musa%201.4%2016v.html) e aprilo con Chrome, Edge o Safari aggiornati. È un file solo e funziona anche senza rete. Per i bassi usa le cuffie.

- Trascina la lancetta del contagiri per cambiare regime e il pedale per dare gas.
- Passa da **Originale** a **Modificato**, apri e chiudi la **valvola dello zaino**, oppure affianca i due scarichi.
- Accendi il motore e prova minimo, sgasata e 0–100 km/h.
- Colora il gas per temperatura, velocità o pressione.
- Nella scheda **Progetto** trovi tavola quotata, distinta dei pezzi, montaggio, costi e norme.

![Motore e collettore 4-2-1](docs/motore.jpg)

## Cosa cambia

| A fondo | Originale | Modificato, valvola chiusa | Modificato, valvola aperta |
|---|---|---|---|
| Potenza massima | 95 CV | 99 CV | 100 CV |
| Coppia massima | 127 Nm | 130 Nm | 130 Nm |
| Contropressione a 5800 giri | 295 mbar | 199 mbar | 108 mbar |
| Rumore a 0,5 m, 4200 giri | 82 dB(A) | 83 dB(A) | 104 dB(A) |
| 0–100 km/h | 11,5 s | 11,2 s | 11,1 s |

Sono stime di calcolo, non misure al banco. Il motore è identico nei tre casi: cambia solo lo scarico.

## Lo scarico modificato

Collettore 4-2-1 (primari Ø 38 × 400 mm, secondari Ø 44,5 × 500 mm), flessibile, catalizzatore metallico da 200 celle, linea da 50,8 mm, risonatore passante e derivazione a Y. Un ramo passa nello zaino a tre camere, l'altro è diretto e ha una farfalla elettrica da 51 mm.

## Come funziona

1. `sim/engine1d.c` risolve la gasdinamica in una dimensione di tutta l'aspirazione e di tutto lo scarico: volumi finiti, flusso HLLC, ricostruzione MUSCL. Insieme calcola combustione, valvole, attriti e scambio di calore.
2. Il modello è tarato solo sul motore di serie: 95 CV a 5800 giri e 128 Nm a 4500.
3. Sono calcolati 108 casi: 18 regimi, a vuoto e a fondo, per tre scarichi.
4. Il suono è la variazione del flusso all'uscita del terminale. Non ci sono registrazioni.
5. La pagina disegna tutto in WebGL2 e suona con Web Audio, senza librerie esterne.

## Ricalcolare tutto

Servono Node 22 o successivo e clang.

```bash
node sim/test.mjs base     # verifiche del risolutore
node sim/test.mjs serie    # taratura sull'originale
node sim/test.mjs mod      # verifiche del modificato
node sim/run.mjs           # calcolo completo, circa 10 minuti
node sim/pack.mjs          # dati compatti per la pagina
node sim/test-audio.mjs    # verifiche del suono
node build.mjs             # crea la pagina
node serve.mjs             # la apre su http://localhost:5178
```

La geometria delle due linee è in `sim/geom.mjs`, le configurazioni in `sim/cases.mjs`: cambiando una misura cambiano insieme calcolo, disegno e suono.

## Limiti

- Diametri e lunghezze della linea originale, interno dei silenziatori e lato di uscita sono stimati da foto dei ricambi.
- Lungo i tubi il moto è calcolato in una dimensione. Il movimento nella sezione, nelle curve e nelle camere è ricostruito.
- Gli ingombri sotto l'auto vanno misurati prima di costruire qualsiasi pezzo.
- L'impianto modificato non è omologato per l'uso su strada.

Le fonti dei dati sono elencate nella scheda «Come funziona» della pagina.

---

Creato da [simocia99](https://github.com/simocia99), dicembre 2026.
