// Führt alle Tests aus: `npm test`
// Edge läuft headless (Playwright, channel "msedge"); es öffnet sich kein Fenster.
import { rmSync } from 'node:fs';
import { browserStarten, TMP } from './hilfen.mjs';
import { serverStarten } from './server.mjs';
import * as vercel from './vercel.test.mjs';
import * as seite from './seite.test.mjs';
import * as kopf from './kopf.test.mjs';
import * as aufnahme from './aufnahme.test.mjs';
import * as feinheiten from './feinheiten.test.mjs';

rmSync(TMP, { recursive: true, force: true });
const start = Date.now();
const server = await serverStarten();
const browser = await browserStarten();
const ergebnisse = [];
try {
  const umgebung = { url: server.url, routen: server.routen, server, browser };
  for (const modul of [vercel, kopf, seite, feinheiten, aufnahme]) {
    try {
      ergebnisse.push(await modul.ausfuehren(umgebung));
    } catch (e) {
      console.error(e);
      ergebnisse.push({ titel: 'Abbruch: ' + e.message, ok: 0, nok: 1, fehlschlaege: [e.stack] });
    }
  }
} finally {
  await browser.close();
  await server.schliessen();
}

console.log('\n================ Zusammenfassung ================');
let ok = 0, nok = 0;
for (const g of ergebnisse) {
  ok += g.ok; nok += g.nok;
  console.log(`${g.nok ? '✗' : '✓'} ${g.titel}: ${g.ok} bestanden, ${g.nok} fehlgeschlagen`);
  for (const f of g.fehlschlaege) console.log(`     – ${f}`);
}
console.log(`Gesamt: ${ok} bestanden, ${nok} fehlgeschlagen (${Math.round((Date.now() - start) / 1000)} s)`);
process.exit(nok ? 1 : 0);
