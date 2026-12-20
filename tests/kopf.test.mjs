// Gemeinsame Kopfleiste (src/gemeinsam/kopf, Kopie aus ../dusberger-com): Prüfsumme der Kopie,
// index.html enthält genau den Stand von „npm run kopf-einbetten“ (idempotent), CSP nur um Hashes
// erweitert, alter eigener Schalter entfernt; im Browser: Navigation, Aufklappmenü, Vollbild-Menü.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cspFuer } from '../tools/csp-hashes.mjs';
import { einbetten, KOPF_ORDNER } from '../tools/kopf-einbetten.mjs';
import { pruefsummePruefen } from '../src/gemeinsam/kopf/pruefsumme.mjs';
import { gruppe, unerwartet, ueberwachterKontext } from './hilfen.mjs';
import { PROJEKT, VERCEL_JSON } from './server.mjs';

const START = 'https://www.dusberger.com/';
const KATEGORIEN = ['Dokumente & PDF', 'Datenschutz', 'KI', 'Bildschirm & Video', 'Text & Daten', 'IT am Arbeitsplatz'];

export async function ausfuehren({ url, browser }) {
  const g = gruppe('Gemeinsame Kopfleiste – Prüfsumme, Einbettung, CSP, Menüs');

  g.abschnitt('Kopie src/gemeinsam/kopf und Einbettung in index.html');
  const abw = pruefsummePruefen(KOPF_ORDNER);
  g.pruefe('Kopie src/gemeinsam/kopf passt zu PRUEFSUMME.txt (nicht von Hand geändert)', abw.length === 0, abw.join(', '));
  const html = readFileSync(join(PROJEKT, 'index.html'), 'utf8');
  const soll = await einbetten(html);
  g.pruefe('index.html enthält genau den Stand von „npm run kopf-einbetten“ (Prüfmodus)', soll === html, 'bitte „npm run kopf-einbetten“ ausführen');
  g.pruefe('kopf-einbetten ist idempotent (zweimal angewandt = einmal angewandt)', (await einbetten(soll)) === soll);
  const marken = ['FARBSCHEMA', 'STIL', 'HTML', 'VERHALTEN', 'QUELLCODE'].map((n) => [n, html.split(`<!--KOPF:${n}:BEGIN-->`).length - 1, html.split(`<!--KOPF:${n}:END-->`).length - 1]);
  g.pruefe('Je Baustein genau ein Markierungspaar (FARBSCHEMA, STIL, HTML, VERHALTEN, QUELLCODE)', marken.every(([, a, e]) => a === 1 && e === 1), JSON.stringify(marken));
  const lf = (s) => s.replace(/\r\n/g, '\n');
  const zwischen = (n) => html.slice(html.indexOf(`<!--KOPF:${n}:BEGIN-->`), html.indexOf(`<!--KOPF:${n}:END-->`));
  g.pruefe('farbschema.js und kopf.css byte-gleich eingebettet (je eigener Block)',
    zwischen('FARBSCHEMA').includes('<script>\n' + lf(readFileSync(join(KOPF_ORDNER, 'farbschema.js'), 'utf8')) + '</script>') &&
      zwischen('STIL').includes('<style>\n' + lf(readFileSync(join(KOPF_ORDNER, 'kopf.css'), 'utf8')) + '</style>'));
  const verhalten = zwischen('VERHALTEN');
  g.pruefe('Verhalten als IIFE ohne Typen und ohne import/export, ruft kopfStarten() auf',
    /<script>\n\(\(\) => \{\n'use strict';/.test(verhalten) && /\nkopfStarten\(\);\n\}\)\(\);\n<\/script>/.test(verhalten) &&
      !/^\s*(import|export)\b/m.test(verhalten) && !/\bas (const|HTML\w*)\b|: (void|Schema|HTMLElement)\b|<HTML\w+>/.test(verhalten));
  const kopfTeil = html.split('</head>')[0];
  g.pruefe('Reihenfolge im <head>: Farbschema-Skript vor dem Stil der Kopfleiste vor dem Stil der Seite; Kopfleisten-HTML direkt nach „Zum Inhalt springen“',
    kopfTeil.indexOf('<!--KOPF:FARBSCHEMA:BEGIN-->') < kopfTeil.indexOf('<!--KOPF:STIL:BEGIN-->') && kopfTeil.indexOf('<!--KOPF:STIL:END-->') < kopfTeil.indexOf('<style>\n  /* Farben') &&
      /<a class="springen" href="#haupt">Zum Inhalt springen<\/a>\n<!--KOPF:HTML:BEGIN-->/.test(html));
  g.pruefe('Alter eigener Schalter und alte Kopfleiste entfernt (schema-schalter, schema-knopf, farbschemaSchalter, header.leiste); kein prefers-color-scheme für Farben, kein eigener „dunkel“-Block',
    !/schema-schalter|schema-knopf|farbschemaSchalter|class="leiste"|\.leiste\b/.test(html) && !/@media\s*\(prefers-color-scheme/.test(html) && !/:root\[data-farbschema="dunkel"\]/.test(html) &&
      /:root:not\(\[data-farbschema="hell"\]\) \{[^}]*color-scheme: dark;/.test(html));
  g.pruefe('Genau ein theme-color-Meta mit #030C0D (dunkler Standard; der Schalter passt es an)', (html.match(/<meta name="theme-color"/g) ?? []).length === 1 && html.includes('<meta name="theme-color" content="#030c0d">'));
  const csp = VERCEL_JSON.headers.flatMap((r) => r.headers).find((h) => h.key === 'Content-Security-Policy').value;
  g.pruefe("CSP in vercel.json passt zu index.html (npm run csp), nur Hashes in script-src/style-src, kein 'unsafe-inline', keine neuen Quellen",
    csp === cspFuer(html) && !/unsafe-|https?:|\*|blob:.*blob:/.test(csp) &&
      csp.replace(/'sha256-[A-Za-z0-9+/]{43}='/g, 'H') === "default-src 'none'; script-src H H H H; style-src H H H; img-src data:; font-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    csp.replace(/'sha256-[^']+'/g, 'H'));
  g.pruefe('Kein innerHTML im eingebetteten Kopfleisten-Code', !/\.innerHTML\b|insertAdjacentHTML|document\.write/.test(verhalten + zwischen('FARBSCHEMA')));

  g.abschnitt('Kopfleiste im Browser: Navigation und Aufklappmenü „Werkzeuge ▾“ (ab 1000 px)');
  const { ctx, befund } = await ueberwachterKontext(browser, url, { viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  try {
    await pg.goto(url + '/');
    const nav = await pg.evaluate(() => ({
      marke: document.querySelector('.dk-marke').getAttribute('href'),
      links: [...document.querySelectorAll('.dk-kopf__nav > a')].filter((a) => a.getClientRects().length).map((a) => [a.textContent.trim(), a.getAttribute('href')]),
      knopf: document.getElementById('werkzeuge-knopf').textContent.trim(),
      sprache: document.querySelectorAll('.dk-sprachwahl, .dk-vollmenue__sprache, [hreflang]').length,
      szene: document.querySelectorAll('.dk-kopf--szene, .szene').length,
      h1: [...document.querySelectorAll('h1')].filter((h) => h.checkVisibility()).map((h) => h.textContent),
      vorH1: !!(document.querySelector('.dk-kopf').compareDocumentPosition(document.querySelector('main h1')) & Node.DOCUMENT_POSITION_FOLLOWING),
    }));
    g.pruefe('Logo → https://www.dusberger.com/, Knopf „Werkzeuge“, „Über mich“ → …/#ueber, „Kontakt“ → …/#kontakt; keine Sprachwahl, keine Nachtszene; Werkzeug-Überschrift (h1) im Inhalt unter der Kopfleiste',
      nav.marke === START && nav.knopf === 'Werkzeuge' && nav.sprache === 0 && nav.szene === 0 && nav.vorH1 &&
        JSON.stringify(nav.h1) === JSON.stringify(['Bildschirmaufnahme für Schulungsvideos']) &&
        JSON.stringify(nav.links) === JSON.stringify([['Über mich', START + '#ueber'], ['Kontakt', START + '#kontakt']]), JSON.stringify(nav));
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
    g.pruefe('Enter öffnet das Aufklappmenü: alle 6 Kategorien, „Screen-Recorder“ als aktuell markiert (aria-current="page", „geöffnet“)',
      z.expanded === 'true' && !z.hidden && JSON.stringify(menue.kategorien) === JSON.stringify(KATEGORIEN) &&
        JSON.stringify(menue.aktuell) === JSON.stringify([['https://screenrecorder.dusberger.com', 'geöffnet']]) && menue.live === 4, JSON.stringify({ z, menue }));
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
      sprache: d.querySelectorAll('.dk-vollmenue__sprache').length,
      schema: [...d.querySelectorAll('[data-farbschema-wahl]')].filter((b) => b.getClientRects().length).map((b) => b.dataset.farbschemaWahl),
      kategorien: d.querySelectorAll('.dk-menue__kategorie').length,
      aktuell: [...d.querySelectorAll('[aria-current="page"]')].map((a) => a.getAttribute('href')) }));
    g.pruefe('„Menü“ öffnet das Vollbild-Menü (role=dialog, aria-modal, Fokus auf „Schließen“, Seite scrollt nicht): Start, Werkzeuge, Über mich, Kontakt (www.dusberger.com), 6 Kategorien, Screen-Recorder aktuell, Hell/Dunkel, keine Sprachwahl',
      m.expanded === 'true' && !m.hidden && m.fokus === 'Schließen' && m.scroll === 'hidden' && dialog.rolle === 'dialog' && dialog.modal === 'true' && dialog.voll &&
        JSON.stringify(dialog.haupt) === JSON.stringify([['Start', START], ['Werkzeuge', START + '#werkzeuge'], ['Über mich', START + '#ueber'], ['Kontakt', START + '#kontakt']]) &&
        dialog.sprache === 0 && JSON.stringify(dialog.schema) === JSON.stringify(['dunkel', 'hell']) && dialog.kategorien === 6 &&
        JSON.stringify(dialog.aktuell) === JSON.stringify(['https://screenrecorder.dusberger.com']), JSON.stringify({ m, dialog }));
    await pg.click('#vollmenue [data-farbschema-wahl="hell"]');
    const imMenue = await pg.evaluate(() => [document.documentElement.dataset.farbschema, localStorage.getItem('farbschema'), document.querySelector('#vollmenue [data-farbschema-wahl="hell"]').getAttribute('aria-pressed')]);
    g.pruefe('Hell/Dunkel im Vollbild-Menü schaltet und speichert', JSON.stringify(imMenue) === JSON.stringify(['hell', 'hell', 'true']), JSON.stringify(imMenue));
    await pg.click('#vollmenue [data-farbschema-wahl="dunkel"]');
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
