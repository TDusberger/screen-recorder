// Gemeinsame Kopfleiste (src/gemeinsam/kopf, Kopie aus ../dusberger-com): Prüfsumme der Kopie,
// index.html enthält genau den Stand von „npm run kopf-einbetten“ (idempotent), CSP nur um Hashes
// erweitert, alter eigener Schalter entfernt; im Browser: Navigation, Aufklappmenü, Vollbild-Menü.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cspFuer } from '../tools/csp-hashes.mjs';
import { einbetten, KOPF_ORDNER } from '../tools/kopf-einbetten.mjs';
import { pruefsummePruefen } from '../src/gemeinsam/kopf/pruefsumme.mjs';
import { kategorienMitApps, liveApps } from '../src/gemeinsam/kopf/apps.ts';
import { gruppe, unerwartet, ueberwachterKontext } from './hilfen.mjs';
import { PROJEKT, VERCEL_JSON } from './server.mjs';

const START = 'https://www.dusberger.com/';
const QUELLCODE = 'https://github.com/TDusberger/screen-recorder';
/** Kategorien mit sichtbaren Werkzeugen in der Reihenfolge aus apps.ts (leere entfallen) */
const KATEGORIEN = kategorienMitApps().map((k) => k.kategorie.name.de);
const SOLL_KATEGORIEN = ['Dokumente & PDF', 'Datenschutz', 'Bildschirm & Video', 'KI', 'Text & Daten'];

export async function ausfuehren({ url, browser }) {
  const g = gruppe('Gemeinsame Kopfleiste – Prüfsumme, Einbettung, CSP, Menüs');

  g.abschnitt('Kopie src/gemeinsam/kopf und Einbettung in index.html');
  const abw = pruefsummePruefen(KOPF_ORDNER);
  g.pruefe('Kopie src/gemeinsam/kopf passt zu PRUEFSUMME.txt (nicht von Hand geändert)', abw.length === 0, abw.join(', '));
  const html = readFileSync(join(PROJEKT, 'index.html'), 'utf8');
  const soll = await einbetten(html);
  g.pruefe('index.html enthält genau den Stand von „npm run kopf-einbetten“ (Prüfmodus)', soll === html, 'bitte „npm run kopf-einbetten“ ausführen');
  g.pruefe('kopf-einbetten ist idempotent (zweimal angewandt = einmal angewandt)', (await einbetten(soll)) === soll);
  const marken = ['STIL', 'HTML', 'VERHALTEN', 'FUSS'].map((n) => [n, html.split(`<!--KOPF:${n}:BEGIN-->`).length - 1, html.split(`<!--KOPF:${n}:END-->`).length - 1]);
  g.pruefe('Je Baustein genau ein Markierungspaar (STIL, HTML, VERHALTEN, FUSS), kein FARBSCHEMA- und kein QUELLCODE-Block mehr', marken.every(([, a, e]) => a === 1 && e === 1) && !html.includes('KOPF:FARBSCHEMA') && !html.includes('KOPF:QUELLCODE'), JSON.stringify(marken));
  const lf = (s) => s.replace(/\r\n/g, '\n');
  const zwischen = (n) => html.slice(html.indexOf(`<!--KOPF:${n}:BEGIN-->`), html.indexOf(`<!--KOPF:${n}:END-->`));
  g.pruefe('kopf.css byte-gleich eingebettet (eigener Block); kein farbschema.js mehr im Modul',
    !existsSync(join(KOPF_ORDNER, 'farbschema.js')) &&
      zwischen('STIL').includes('<style>\n' + lf(readFileSync(join(KOPF_ORDNER, 'kopf.css'), 'utf8')) + '</style>'));
  const verhalten = zwischen('VERHALTEN');
  g.pruefe('Verhalten als IIFE ohne Typen und ohne import/export, ruft kopfStarten() auf',
    /<script>\n\(\(\) => \{\n'use strict';/.test(verhalten) && /\nkopfStarten\(\);\n\}\)\(\);\n<\/script>/.test(verhalten) &&
      !/^\s*(import|export)\b/m.test(verhalten) && !/\bas (const|HTML\w*)\b|: (void|Schema|HTMLElement)\b|<HTML\w+>/.test(verhalten));
  const kopfTeil = html.split('</head>')[0];
  g.pruefe('Reihenfolge im <head>: Stil der Kopfleiste vor dem Stil der Seite; Kopfleisten-HTML direkt nach „Zum Inhalt springen“',
    kopfTeil.indexOf('<!--KOPF:STIL:BEGIN-->') > 0 && kopfTeil.indexOf('<!--KOPF:STIL:END-->') < kopfTeil.indexOf('<style>\n  /* Farben und Schriften') &&
      /<a class="springen" href="#haupt">Zum Inhalt springen<\/a>\n<!--KOPF:HTML:BEGIN-->/.test(html));
  g.pruefe('Nur noch hell: kein Hell/Dunkel-Schalter, kein data-farbschema, kein prefers-color-scheme, keine Dunkel-Regeln, color-scheme „light“',
    !/schema-schalter|schema-knopf|farbschemaSchalter|data-farbschema[=\]-]|\[data-farbschema|dk-schalter|class="leiste"|\.leiste\b/.test(html) && !/@media\s*\(prefers-color-scheme/.test(html) &&
      !/color-scheme:\s*dark/.test(html) && html.includes('<meta name="color-scheme" content="light">'));
  g.pruefe('Genau ein theme-color-Meta mit #F2F3F2 (heller Seitengrund wie www.dusberger.com)', (html.match(/<meta name="theme-color"/g) ?? []).length === 1 && html.includes('<meta name="theme-color" content="#f2f3f2">'));
  const csp = VERCEL_JSON.headers.flatMap((r) => r.headers).find((h) => h.key === 'Content-Security-Policy').value;
  g.pruefe("CSP in vercel.json passt zu index.html (npm run csp), nur Hashes in script-src/style-src, kein 'unsafe-inline', keine neuen Quellen",
    csp === cspFuer(html) && !/unsafe-|https?:|\*|blob:.*blob:/.test(csp) &&
      csp.replace(/'sha256-[A-Za-z0-9+/]{43}='/g, 'H') === "default-src 'none'; script-src H H H; style-src H H H; img-src data:; font-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    csp.replace(/'sha256-[^']+'/g, 'H'));
  g.pruefe('Kein innerHTML im eingebetteten Kopfleisten-Code', !/\.innerHTML\b|insertAdjacentHTML|document\.write/.test(verhalten));

  g.abschnitt('Kopfleiste im Browser: Navigation und Aufklappmenü „Werkzeuge ▾“ (ab 1000 px)');
  const { ctx, befund } = await ueberwachterKontext(browser, url, { viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  try {
    await pg.goto(url + '/');
    const nav = await pg.evaluate(() => ({
      marke: document.querySelector('.dk-marke').getAttribute('href'),
      links: [...document.querySelectorAll('.dk-kopf__nav > a')].filter((a) => a.getClientRects().length).map((a) => [a.textContent.trim(), a.getAttribute('href')]),
      knopf: document.getElementById('werkzeuge-knopf').textContent.trim(),
      sprache: document.querySelectorAll('.dk-segment, .dk-sprachwahl, .dk-vollmenue__sprache, [hreflang]').length,
      szene: document.querySelectorAll('.dk-kopf--szene, .szene').length,
      h1: [...document.querySelectorAll('h1')].filter((h) => h.checkVisibility()).map((h) => h.textContent),
      vorH1: !!(document.querySelector('.dk-kopf').compareDocumentPosition(document.querySelector('main h1')) & Node.DOCUMENT_POSITION_FOLLOWING),
    }));
    g.pruefe('Logo → https://www.dusberger.com/, Knopf „Werkzeuge“, „Quellcode“ → eigenes Repository, „Über mich“ → …/#ueber, „Kontakt“ → …/#kontakt; keine Sprachwahl, keine Nachtszene; Werkzeug-Überschrift (h1) im Inhalt unter der Kopfleiste',
      nav.marke === START && nav.knopf === 'Werkzeuge' && nav.sprache === 0 && nav.szene === 0 && nav.vorH1 &&
        JSON.stringify(nav.h1) === JSON.stringify(['Screen-Recorder']) &&
        JSON.stringify(nav.links) === JSON.stringify([['Quellcode', QUELLCODE], ['Über mich', START + '#ueber'], ['Kontakt', START + '#kontakt']]), JSON.stringify(nav));
    const auf = () => pg.evaluate(() => ({ expanded: document.getElementById('werkzeuge-knopf').getAttribute('aria-expanded'), hidden: document.getElementById('werkzeuge-menue').hidden,
      fokus: document.activeElement?.id || document.activeElement?.textContent?.trim().slice(0, 30) }));
    let z = await auf();
    g.pruefe('Aufklappmenü anfangs zu (aria-expanded=false), Knopf „Menü“ unsichtbar', z.expanded === 'false' && z.hidden && !(await pg.isVisible('#menue-knopf')), JSON.stringify(z));
    await pg.focus('#werkzeuge-knopf');
    await pg.keyboard.press('Enter');
    z = await auf();
    const menue = await pg.evaluate(() => ({
      kategorien: [...document.querySelectorAll('#werkzeuge-menue .dk-menue__kategoriename')].map((e) => e.textContent.trim()),
      aktuell: [...document.querySelectorAll('#werkzeuge-menue [aria-current="page"]')].map((a) => [a.getAttribute('href'), a.querySelector('.dk-menue__aktuell')?.textContent]),
      live: [...document.querySelectorAll('#werkzeuge-menue a.dk-menue__link')].length,
    }));
    g.pruefe('Enter öffnet das Aufklappmenü: alle Kategorien in der Reihenfolge aus apps.ts (ohne leere), „Screen-Recorder“ als aktuell markiert (aria-current="page", „geöffnet“), alle fertigen Werkzeuge aus apps.ts verlinkt',
      z.expanded === 'true' && !z.hidden && JSON.stringify(menue.kategorien) === JSON.stringify(KATEGORIEN) && JSON.stringify(KATEGORIEN) === JSON.stringify(SOLL_KATEGORIEN) &&
        JSON.stringify(menue.aktuell) === JSON.stringify([['https://screenrecorder.dusberger.com', 'geöffnet']]) && menue.live === liveApps().length, JSON.stringify({ z, menue }));
    await pg.keyboard.press('Escape');
    z = await auf();
    g.pruefe('Escape schließt das Aufklappmenü und gibt den Fokus an „Werkzeuge“ zurück', z.expanded === 'false' && z.hidden && z.fokus === 'werkzeuge-knopf', JSON.stringify(z));
    await pg.click('#werkzeuge-knopf');
    await pg.mouse.click(5, 880);
    z = await auf();
    g.pruefe('Klick außerhalb schließt das Aufklappmenü', z.expanded === 'false' && z.hidden, JSON.stringify(z));

    g.abschnitt('Unter 1000 px: nur Logo und „Menü“, Vollbild-Menü');
    for (const breite of [999, 390]) {
      await pg.setViewportSize({ width: breite, height: 844 });
      const k = await pg.evaluate(() => {
        const sichtbar = [...document.querySelectorAll('.dk-kopf__innen > *')].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none');
        return { sichtbar: sichtbar.map((e) => e.id || e.className.split(' ')[0]), mitten: sichtbar.map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)),
          hoehe: document.getElementById('menue-knopf').getBoundingClientRect().height, scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      g.pruefe(`${breite} px: Kopfleiste nur Logo und „Menü“ in einer Zeile, Knopf ≥ 44 px, kein waagrechtes Scrollen`,
        JSON.stringify(k.sichtbar) === JSON.stringify(['dk-marke', 'menue-knopf']) && Math.abs(k.mitten[0] - k.mitten[1]) < 4 && k.hoehe >= 44 && k.scroll <= 0, JSON.stringify(k));
    }
    const v = () => pg.evaluate(() => ({ expanded: document.getElementById('menue-knopf').getAttribute('aria-expanded'), hidden: document.getElementById('vollmenue').hidden,
      fokus: document.activeElement?.id || document.activeElement?.textContent?.trim().slice(0, 30), scroll: getComputedStyle(document.documentElement).overflow }));
    await pg.focus('#menue-knopf');
    await pg.keyboard.press('Enter');
    let m = await v();
    const dialog = await pg.$eval('#vollmenue', (d) => ({ rolle: d.getAttribute('role'), modal: d.getAttribute('aria-modal'),
      voll: d.getBoundingClientRect().width === innerWidth && d.getBoundingClientRect().height === innerHeight,
      haupt: [...d.querySelectorAll('.dk-vollmenue__haupt a')].map((a) => [a.textContent, a.getAttribute('href')]),
      sprache: d.querySelectorAll('.dk-segment, .dk-vollmenue__sprache, [hreflang]').length,
      schema: d.querySelectorAll('[data-farbschema-wahl]').length,
      kategorien: d.querySelectorAll('.dk-menue__kategorie').length,
      aktuell: [...d.querySelectorAll('[aria-current="page"]')].map((a) => a.getAttribute('href')) }));
    g.pruefe('„Menü“ öffnet das Vollbild-Menü (role=dialog, aria-modal, Fokus auf „Schließen“, Seite scrollt nicht): Start, Werkzeuge, Über mich, Kontakt (www.dusberger.com), alle Kategorien, Quellcode, Screen-Recorder aktuell, kein Hell/Dunkel, keine Sprachwahl',
      m.expanded === 'true' && !m.hidden && m.fokus === 'Schließen' && m.scroll === 'hidden' && dialog.rolle === 'dialog' && dialog.modal === 'true' && dialog.voll &&
        JSON.stringify(dialog.haupt) === JSON.stringify([['Start', START], ['Werkzeuge', START + '#werkzeuge'], ['Quellcode', QUELLCODE], ['Über mich', START + '#ueber'], ['Kontakt', START + '#kontakt']]) &&
        dialog.sprache === 0 && dialog.schema === 0 && dialog.kategorien === KATEGORIEN.length &&
        JSON.stringify(dialog.aktuell) === JSON.stringify(['https://screenrecorder.dusberger.com']), JSON.stringify({ m, dialog }));
    await pg.focus('#vollmenue [data-menue-zu]');
    const fokusFolge = [];
    for (let i = 0; i < 30; i++) { await pg.keyboard.press('Tab'); fokusFolge.push(await pg.evaluate(() => !!document.activeElement?.closest('#vollmenue'))); }
    g.pruefe('Fokus bleibt beim Tabben im Vollbild-Menü (Fokusfalle, 30 × Tab)', fokusFolge.every(Boolean));
    await pg.keyboard.press('Escape');
    m = await v();
    g.pruefe('Escape schließt das Vollbild-Menü, Fokus zurück auf „Menü“, Seite scrollt wieder', m.expanded === 'false' && m.hidden && m.fokus === 'menue-knopf' && m.scroll !== 'hidden', JSON.stringify(m));

    g.abschnitt('Saubere Konsole (Kopfleiste)');
    g.pruefe('Keine CSP-Verstöße, Skriptfehler, Konsolenfehler', befund.csp.length === 0 && befund.skriptfehler.length === 0 && unerwartet(befund.konsole).length === 0,
      [...befund.csp, ...befund.skriptfehler, ...unerwartet(befund.konsole)].join(' | '));
    g.pruefe('Keine externen Anfragen (Links auf www.dusberger.com sind nur Links)', befund.extern.length === 0, befund.extern.join(' | '));
  } finally {
    await ctx.close();
  }
  return g;
}
