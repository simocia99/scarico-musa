// Unisce codice, stile e dati: node build.mjs
//   "Scarico Musa 1.4 16v.html"  tutto in un file, si apre senza rete
//   index.html                   stessa pagina con i dati in data/, per il web
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(root, f), 'utf8'), DATA = ['core', 'flow_stock', 'flow_closed', 'flow_open', 'audio'];
const js = ['mesh', 'scene', 'car', 'render', 'flow', 'audio', 'state', 'deck', 'side', 'main'].map(f => `// ===== ${f}.js\n` + rd(`src/${f}.js`)).join('\n');
const page = data => `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><title>Scarico Musa 1.4 16v</title>
<meta name="claude:search" content="Simulatore 3D interattivo di motore e scarico della Lancia Musa 1.4 16v del 2006. Si cambia regime dal contagiri, si passa dallo scarico originale a uno modificato, si apre la valvola elettronica dello zaino e si ascolta la differenza di suono. Gas colorato per temperatura, velocità o pressione, grafici di potenza e rumore, tavola quotata e distinta dei pezzi.">
<meta name="author" content="simocia99"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Michroma&family=Saira:wght@400;500;600&display=swap">
<style>
${rd('src/style.css')}</style></head>
<body>
<!-- Creato da simocia99 - https://github.com/simocia99 -->
${rd('src/body.html')}${data}<script>
(() => {
'use strict';
${js}
})();
</script>
</body></html>
`;
const inline = DATA.map(d => `<script type="text/plain" id="d-${d}">${rd(`data/${d}.txt`)}</script>\n`).join('');
fs.writeFileSync(path.join(root, 'Scarico Musa 1.4 16v.html'), page(inline)); fs.writeFileSync(path.join(root, 'index.html'), page(''));
console.log('file unico', (fs.statSync(path.join(root, 'Scarico Musa 1.4 16v.html')).size / 1e6).toFixed(1), 'MB, pagina web', (fs.statSync(path.join(root, 'index.html')).size / 1e3).toFixed(0), 'KB');
// controllo di sintassi dell'insieme (nomi doppi fra i file compresi)
import { execFileSync } from 'node:child_process'; import os from 'node:os'; const tmp = path.join(os.tmpdir(), 'musa-check.js'); fs.writeFileSync(tmp, `(() => {'use strict';\n${js}\n})();`); execFileSync('node', ['--check', tmp], { stdio: 'inherit' }); fs.unlinkSync(tmp);
