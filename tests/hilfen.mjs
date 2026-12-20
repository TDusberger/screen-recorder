// Gemeinsame Hilfen für alle Tests (Muster wie im Projekt dusberger-com).
//  - Edge läuft headless (Playwright, channel "msedge"); es öffnet sich kein Fenster.
//  - Mikrofon und Bildschirmfreigabe werden über Startoptionen automatisch erlaubt und mit
//    Testquellen bedient (kein echtes Mikrofon, kein Auswahldialog).
//  - Temporäre Dateien nur unter tests/.tmp (in .gitignore).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PROJEKT } from './server.mjs';

export const TMP = join(PROJEKT, 'tests', '.tmp');

export function tmpPfad(name) {
  mkdirSync(TMP, { recursive: true });
  return join(TMP, name);
}

export function browserStarten() {
  return chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',                     // Freigabe-Abfragen automatisch bestätigen
      '--use-fake-device-for-media-stream',                 // Test-Mikrofon (Piepton) statt echtem Gerät
      '--auto-select-desktop-capture-source=Entire screen', // Bildschirmauswahl ohne Dialog
    ],
  });
}

/**
 * Neuer Kontext mit Überwachung:
 *  - jede Anfrage, die nicht an den Testserver geht, wird abgebrochen und protokolliert
 *  - Konsolenmeldungen (Fehler/Warnungen), Skriptfehler, CSP-Verstöße, HTTP-Fehler und
 *    Browser-Protokolleinträge (z. B. „Unrecognized feature“ der Permissions-Policy) werden gesammelt
 */
export async function ueberwachterKontext(browser, basis, opt = {}) {
  const ctx = await browser.newContext({ locale: 'de-DE', ...opt });
  const befund = { extern: [], konsole: [], skriptfehler: [], csp: [], httpFehler: [], browserLog: [], anfragen: [] };
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith(basis + '/')) { befund.anfragen.push(u); return r.continue(); }
    if (/^(data|blob|about):/.test(u)) return r.continue();
    befund.extern.push(u);
    return r.abort();
  });
  // Läuft vor jedem Seitenskript (vom Browser eingeschleust, nicht von der CSP betroffen)
  await ctx.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP-Verstoß: ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  ctx.on('page', async (p) => {
    p.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') {
        (m.text().startsWith('CSP-Verstoß') ? befund.csp : befund.konsole).push(`${m.type()}: ${m.text()}`);
      }
    });
    p.on('pageerror', (e) => befund.skriptfehler.push(e.message));
    p.on('response', (r) => { if (r.status() >= 400) befund.httpFehler.push(`${r.status()} ${r.url()}`); });
    try {
      const cdp = await ctx.newCDPSession(p);
      cdp.on('Log.entryAdded', ({ entry }) => {
        if (entry.level === 'error' || entry.level === 'warning') befund.browserLog.push(`${entry.level}: ${entry.text}`);
      });
      await cdp.send('Log.enable');
    } catch { /* Seite schon geschlossen */ }
  });
  return { ctx, befund };
}

/**
 * Bekannte, harmlose Meldungen, die NICHT von der Seite stammen:
 *  - „camera is not allowed“: erscheint in Edge headless beim automatisch bestätigten
 *    getDisplayMedia (Startoption --use-fake-ui-for-media-stream). Die Aufnahme funktioniert
 *    trotzdem; die Kamera wird nie benutzt und bleibt per Permissions-Policy gesperrt.
 *    Ob die Meldung auch im echten Edge erscheint, ist im Bericht als offener Punkt vermerkt.
 */
export const BEKANNTE_MELDUNGEN = [/^error: Permissions policy violation: camera is not allowed in this document\.$/];
export const unerwartet = (liste) => liste.filter((m) => !BEKANNTE_MELDUNGEN.some((re) => re.test(m)));

/** Testgruppe mit Zähler (wie in dusberger-com). */
export function gruppe(titel) {
  const g = {
    titel, ok: 0, nok: 0, fehlschlaege: [],
    pruefe(text, bedingung, info = '') {
      if (bedingung) g.ok++;
      else { g.nok++; g.fehlschlaege.push(text + (info ? `  – ${info}` : '')); }
      console.log(`  ${bedingung ? '✓' : '✗'} ${text}${info ? '  – ' + info : ''}`);
    },
    abschnitt(text) { console.log(`  == ${text}`); },
  };
  console.log(`\n### ${titel}`);
  return g;
}
