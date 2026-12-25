# Scarico Musa 1.4 16v: progetto del simulatore

Data: 25 dicembre 2026

## Cosa vuole chi lo usa

- Vedere in 3D, in modo realistico, come funzionano motore e scarico completo della propria Lancia Musa 2006 1.4 16v 95 CV: moto del gas, temperature, pressioni.
- Avere un progetto di scarico modificato completo (catalizzatore compreso) con più prestazioni e una valvola elettronica che apre o esclude lo zaino (silenziatore posteriore).
- Sentire la differenza di suono fra originale e modificato, nella stessa visualizzazione.
- Riferimento: "Exhaust flow viewer" (gas luminoso nei condotti, pezzo in vetro, grafico sull'angolo di manovella).

## Obiettivi

1. Tre configurazioni calcolate: originale, modificato a valvola chiusa, modificato a valvola aperta.
2. Motore in sezione animato in fase con il calcolo: pistoni, bielle, albero, 16 valvole, camme, combustione.
3. Linea di scarico intera nella sagoma dell'auto, con interni di catalizzatore, silenziatori e valvola.
4. Gas colorato per temperatura, velocità o pressione, con legenda e valori.
5. Suono in tempo reale ricavato dal flusso calcolato al terminale, con regime e carico variabili.
6. Scheda di progetto: misure, materiali, distinta, montaggio, costi indicativi, norme italiane.
7. Un solo file HTML, apribile senza rete, fluido su un Mac Intel dual-core con grafica Iris.

## Cosa non è

- Non è un banco prova: le potenze sono stime di calcolo, tarate sui dati ufficiali di serie.
- Non è un disegno di officina definitivo: le quote di ingombro vanno verificate sotto l'auto.
- Non deve sembrare più certo di quello che è: ogni dato stimato è indicato come tale.

## Dati di partenza

| Dato | Valore | Origine |
|---|---|---|
| Alesaggio x corsa, cilindrata | 72 x 84 mm, 1368 cm3 | ultimatespecs, fiatforum |
| Compressione | 11:1 | ultimatespecs, fiatforum |
| Potenza, coppia di serie | 95 CV a 5800, 128 Nm a 4500 | ultimatespecs, auto-data |
| Valvola aspirazione | testa 26,9, stelo 6, lunghezza 95,2 mm | rdengineparts (843A1.000) |
| Gole valvole, alzata, bocca scarico | 22,7 / 18,8 mm, 7,5 mm, 34 mm | tesi Univ. Padova (FIRE 16v) |
| Camera di scoppio in testa, altezza pistone | 16,6 cm3, 26 mm | documento Fiat T-Jet (versione aspirata) |
| Biella | 129 mm | FCP Engineering |
| Fasi valvole | tarate su coppia e potenza, partendo dal documento Fiat | stima |
| Taglio giri | 6500 | Wikipedia (FIRE a iniezione) |
| Collettore-catalizzatore | 4 condotti cortissimi in ghisa saldati al catalizzatore | foto ricambio 51824930 |
| Linea | tubo unico, silenziatore centrale piccolo, S, zaino ovale | foto ricambi 55187182, 55191319 |
| Diametri e lunghezze dello scarico di serie | circa 45 mm interni, 4 m totali | stima da foto e classe di potenza |
| Carrozzeria | 3987 x 1698 x 1660 mm, passo 2510, sbalzi 818 / 659 | disegno quotato, quattroruote |

## Strade considerate

- **A. Gasdinamica 1D di tutto il sistema, più campo 3D nelle camere dei silenziatori (scelta).** È il metodo dei programmi professionali per motori. Copre motore, onde, temperature e suono a tutti i regimi. Il dettaglio 3D dentro i tubi è ricostruito dal profilo turbolento.
- **B. CFD 3D di tutto lo scarico.** Più dettaglio locale, ma ore di calcolo per ogni regime su questo Mac, e nessun suono credibile. Scartata.
- **C. Animazione illustrativa.** Veloce, ma inventata: la differenza fra i due scarichi non vorrebbe dire niente. Scartata.

## Scarico modificato

- Collettore 4-2-1 inox (coppie 1-4 e 2-3), diametri e lunghezze scelti con il calcolo.
- Flessibile, catalizzatore sportivo metallico 200 celle, due sonde lambda mantenute.
- Linea inox da 50,8 mm con curve a raggio costante, risonatore centrale passante.
- Derivazione a Y prima dello zaino: un ramo passa nello zaino, l'altro è diretto e ha la valvola a farfalla elettrica.
- Valvola: normalmente chiusa, comando manuale oppure automatico in base a giri e acceleratore.
- Due terminali.

## Scelte lasciate a chi costruisce

- Aspetto grafico, disposizione dei comandi, tecnica di disegno 3D.
- Quote non trovate in rete: stimate e dichiarate.
