// Die Seite im Browser (Edge headless) unter den Headern aus vercel.json: lädt ohne CSP-Verstöße,
// Konsolenfehler und externe Anfragen; keine Anmeldung; Links; Dialoge; keine personenbezogenen Verweise.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gruppe, unerwartet, ueberwachterKontext } from './hilfen.mjs';
import { pdfText } from './pdftext.mjs';
import { PROJEKT } from './server.mjs';

const VERBOTEN = ['Passwort', 'Benutzername', 'Ansprechpartner', 'Thorsten', 'Upstash', 'Anmeldung'];
const DATENSCHUTZ = 'https://www.dusberger.com/datenschutz/';
const IMPRESSUM = 'https://www.dusberger.com/impressum/';

/**
 * Läuft im Browser: alle sichtbaren Texte, deren Kontrast zum tatsächlichen Hintergrund unter 4,5:1
 * liegt (große Schrift ab 24 px bzw. 18,66 px fett: 3:1). Deaktivierte Bedienelemente sind ausgenommen
 * (WCAG 1.4.3). Halbtransparente Flächen und opacity werden eingerechnet.
 */
function kontrastMaengel() {
  const rgba = (s) => {
    const m = (s.match(/[\d.]+/g) ?? []).map(Number);
    return m.length < 3 ? [0, 0, 0, 0] : [m[0], m[1], m[2], m.length > 3 ? m[3] : 1];
  };
  const ueber = (o, u) => {
    const a = o[3] + u[3] * (1 - o[3]);
    return a ? [0, 1, 2].map((i) => (o[i] * o[3] + u[i] * u[3] * (1 - o[3])) / a).concat(a) : [0, 0, 0, 0];
  };
  const lum = (c) => {
    const k = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
  };
  const hintergrund = (e) => {
    const schichten = [];
    for (let x = e; x; x = x.parentElement) {
      const b = rgba(getComputedStyle(x).backgroundColor);
      if (b[3] > 0) { schichten.push(b); if (b[3] >= 1) break; }
    }
    let c = schichten.length && schichten.at(-1)[3] >= 1 ? schichten.pop() : [255, 255, 255, 1];
    while (schichten.length) c = ueber(schichten.pop(), c);
    return c;
  };
  const maengel = [];
  let minimum = Infinity, anzahl = 0;
  for (const e of document.querySelectorAll("body *")) {
    if (!["SCRIPT", "STYLE", "OPTION", "CANVAS", "svg"].every((t) => e.tagName !== t)) continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!e.checkVisibility({ opacityProperty: false, visibilityProperty: true })) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (e.closest(":disabled, [aria-disabled=true]")) continue;
    const cs = getComputedStyle(e);
    let deckkraft = 1;
    for (let x = e; x; x = x.parentElement) deckkraft *= Number(getComputedStyle(x).opacity);
    const t = rgba(cs.color);
    const hg = hintergrund(e);
    const text = ueber([t[0], t[1], t[2], t[3] * deckkraft], hg);
    const [a, b] = [lum(text), lum(hg)].sort((x, y) => y - x);
    const wert = (a + 0.05) / (b + 0.05);
    const gross = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
    anzahl++;
    minimum = Math.min(minimum, wert);
    if (wert < (gross ? 3 : 4.5)) {
      const name = e.id ? `#${e.id}` : `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""}`;
      maengel.push(`${name} „${e.textContent.trim().slice(0, 30)}“ ${wert.toFixed(2)}:1`);
    }
  }
  return { maengel, minimum: Math.round(minimum * 100) / 100, anzahl };
}

/** Läuft im Browser: berechnete Farben aller Elemente (Vergleich helles/dunkles System). */
function alleFarben() {
  return [...document.querySelectorAll('body, body *')].map((e) => { const cs = getComputedStyle(e); return `${cs.color}|${cs.backgroundColor}|${cs.borderTopColor}|${cs.outlineColor}`; });
}

export async function ausfuehren({ url, browser }) {
  const g = gruppe('Seite – Laden, Header-Verträglichkeit, Texte, Links');
  const { ctx, befund } = await ueberwachterKontext(browser, url);
  const page = await ctx.newPage();
  try {
    g.abschnitt('Laden ohne Anmeldung');
    const antwort = await page.goto(url + '/');
    g.pruefe('Antwort 200, keine Anmeldeabfrage (kein WWW-Authenticate)', antwort.status() === 200 && !(await antwort.allHeaders())['www-authenticate']);
    g.pruefe('Titel „Screen-Recorder – Dusberger · Tools“ (wie der Name im Menü)', (await page.title()) === 'Screen-Recorder – Dusberger · Tools');
    g.pruefe('App-Skript und Mediabunny laufen (von der CSP per Hash zugelassen)',
      await page.evaluate(() => typeof window.__recorder === 'object' && typeof window.MP4Remux?.remuxMp4 === 'function'));
    g.pruefe('Stile wirken (CSP-Hash für <style>): Hintergrund (hell #F2F3F2) und Schrift gesetzt',
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(242, 243, 242)' && /Segoe UI/.test(getComputedStyle(document.body).fontFamily)));
    g.pruefe('Format MP4 erkannt (MediaRecorder unter den Headern verfügbar)', /MP4/.test(await page.textContent('#formatInfo')));
    g.pruefe('Kein <meta name="robots"> mehr (Seite darf indexiert werden)',
      (await page.$('meta[name=robots]')) === null);

    g.abschnitt('Mikrofon unter der Permissions-Policy');
    await page.click('h1');
    await page.waitForFunction(() => /dB|leise|laut/.test(document.getElementById('micText').textContent), null, { timeout: 8000 }).catch(() => {});
    g.pruefe('Pegelanzeige misst nach einem Klick (microphone=(self), Audio trotz autoplay=())',
      /dB|leise|laut/.test(await page.textContent('#micText')), await page.textContent('#micText'));
    g.pruefe('Mikrofonliste gefüllt', (await page.locator('#micSelect option').count()) > 0);

    g.abschnitt('Datenschutz und Links');
    const fuss = await page.$$eval('footer .dk-fuss__nav a', (as) => as.map((a) => ({ href: a.href, text: a.textContent.trim(), target: a.target, rel: a.rel })));
    g.pruefe('Fußzeile verlinkt Impressum und Datenschutzerklärung auf www.dusberger.com (Reihenfolge wie auf der Startseite)',
      fuss.length === 2 && fuss[0].href === IMPRESSUM && fuss[1].href === DATENSCHUTZ, fuss.map((a) => a.href).join(' | '));
    {
      // „Quellcode (MIT)“ direkt vor „Lizenzen“ (gemeinsame Fußzeile, Auftrag 13), Adresse aus apps.ts, selber Tab (beim Aufnehmen warnt beforeunload), Kontrast in beiden Schemata
      const { APPS } = await import('../src/gemeinsam/kopf/apps.ts');
      const repo = APPS.find((a) => a.id === 'screen-recorder').quellcode;
      const alle = await page.$$eval('footer a', (as) => as.map((a) => a.getAttribute('href')));
      const q = await page.$$eval("footer a[href*='github.com']", (as) => as.map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.rel,
        vor: a.nextElementSibling?.id, h: a.getBoundingClientRect().height })));
      g.pruefe(`Gemeinsame Fußzeile: „Quellcode (MIT)“ direkt vor „Lizenzen“ auf ${repo} (aus apps.ts), selber Tab, rel="noopener", Ziel ≥ 44 px; sonst nur Impressum und Datenschutz`,
        repo === 'https://github.com/TDusberger/screen-recorder' && q.length === 1 && q[0].text === 'Quellcode (MIT)' && q[0].href === repo && q[0].target === null && q[0].rel === 'noopener' &&
          q[0].vor === 'lizenzen' && q[0].h >= 44 && alle.length === 3, JSON.stringify({ q, alle }));
      const k = await page.evaluate(() => {
        const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
        const lum = (c) => { const k = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
        let e = document.querySelector("footer a[href*='github.com']"), hg = 'rgba(0, 0, 0, 0)';
        const fg = getComputedStyle(e).color;
        while (e && /rgba\(0, 0, 0, 0\)|transparent/.test(hg)) { hg = getComputedStyle(e).backgroundColor; e = e.parentElement; }
        const [a, b] = [lum(rgb(fg)), lum(rgb(hg))].sort((x, y) => y - x);
        return { fg, hg, k: (a + 0.05) / (b + 0.05) };
      });
      g.pruefe(`„Quellcode (MIT)“ Kontrast ≥ 4,5:1 (${k.fg} auf ${k.hg}: ${k.k.toFixed(2)}:1)`, k.k >= 4.5);
    }
    const fussText = (await page.textContent('footer.dk-fuss')).replace(/\s+/g, ' ');
    g.pruefe('Fußzeile wie die Startseite: „© <aktuelles Jahr> Thorsten Dusberger“, Lizenzen, eigener Satz zur lokalen Verarbeitung; kein „Fragen, Fehler …“-Satz',
      (await page.locator('footer').count()) === 1 && (await page.textContent('.dk-fuss__copy')).trim() === `© ${new Date().getFullYear()} Thorsten Dusberger` && (await page.$('#lizenzen > summary')) !== null &&
        /Verarbeitung lokal im Browser/.test(fussText) && !/Fragen|Fehler oder|kontakt@/.test(fussText), (await page.textContent('.dk-fuss__copy')).trim());
    g.pruefe('Links öffnen in neuem Tab mit noopener (laufende Aufnahme bleibt erhalten)', fuss.every((a) => a.target === '_blank' && /noopener/.test(a.rel)));
    await page.click('#btnPrivacy');
    g.pruefe('Datenschutz-Hinweis öffnet', await page.evaluate(() => document.getElementById('dlgPrivacy').open));
    const dsText = await page.textContent('#dlgPrivacy');
    const dsLinks = await page.$$eval('#dlgPrivacy a', (as) => as.map((a) => a.href));
    g.pruefe('Hinweis: Aufnahme nur lokal im Browser, nichts übertragen; Einstellungen nur im Browser (localStorage); keine Hell/Dunkel-Wahl mehr',
      /ausschließlich lokal in Ihrem Browser/.test(dsText) && /nicht übertragen/.test(dsText) && /Qualität bleiben ebenfalls nur in Ihrem Browser \(localStorage\)/.test(dsText) && !/dunkler Darstellung/.test(dsText));
    g.pruefe('Hinweis verlinkt Datenschutzerklärung und Impressum', JSON.stringify(dsLinks) === JSON.stringify([DATENSCHUTZ, IMPRESSUM]), dsLinks.join(' | '));
    g.pruefe('Kein „Verantwortlich: … (private, nicht geschäftliche Seite)“ mehr', !/Verantwortlich|private, nicht geschäftliche/.test(dsText));
    await page.click('#privacyClose');
    g.pruefe('Datenschutz-Hinweis schließt', !(await page.evaluate(() => document.getElementById('dlgPrivacy').open)));

    g.abschnitt('Rahmen wie www.dusberger.com: gemeinsame Kopfleiste, Seitenkopf, Fußzeile, Schriften, Farben (Schieferblau wie die Startseite)');
    const marke = await page.$eval('header.dk-kopf .dk-marke', (a) => ({ href: a.getAttribute('href'), logo: !!a.querySelector('.dk-marke__zeichen svg') && a.querySelector('.dk-marke__zeichen').textContent.trim() === '', name: a.querySelector('.dk-marke__name').textContent }));
    g.pruefe('Kopfleiste: Logo „Schlüsselloch“ und „Dusberger · Tools“ mit Link auf https://www.dusberger.com/',
      marke.href === 'https://www.dusberger.com/' && marke.logo && marke.name === 'Dusberger · Tools', JSON.stringify(marke));
    const kopf = await page.evaluate(() => ({ h1: document.querySelectorAll('main h1').length, titel: document.querySelector('main h1').textContent, sub: document.querySelector('main .dk-seitenkopf .dk-unterzeile')?.textContent,
      springen: document.querySelector('.springen')?.getAttribute('href'), haupt: !!document.querySelector('main#haupt'), fussInMain: !!document.querySelector('main footer') }));
    g.pruefe('Seitentitel (h1) mit Einleitungssatz darunter, „Zum Inhalt springen“ auf <main id="haupt">, Fußzeile außerhalb von <main>',
      kopf.h1 === 1 && kopf.titel === 'Screen-Recorder' && /^Bildschirmaufnahmen für Schulungsvideos – alle Aufnahmen bleiben auf diesem PC, nichts wird an einen Server gesendet\.$/.test(kopf.sub ?? '') && kopf.springen === '#haupt' && kopf.haupt && !kopf.fussInMain, JSON.stringify(kopf));
    g.pruefe('Fußzeile: Schloss-Symbol und „Verarbeitung lokal im Browser – keine Übertragung, kein Tracking.“',
      (await page.textContent('.dk-fuss__hinweis')).trim() === 'Verarbeitung lokal im Browser – keine Übertragung, kein Tracking.' && (await page.$('.dk-fuss__hinweis svg')) !== null);
    await page.click('#lizenzen > summary');
    const liz = await page.textContent('#lizenzen');
    g.pruefe('Lizenzen aufklappbar: Mediabunny 1.65.2, Mozilla Public License 2.0, Quellcode-Hinweis',
      await page.isVisible('#lizenzen .lizenztext') && /Mediabunny/.test(liz) && /1\.65\.2/.test(liz) && /Mozilla Public License/.test(liz) && /github\.com\/Vanilagy\/mediabunny/.test(liz), liz.slice(0, 120));
    const ofl = (datei) => readFileSync(join(PROJEKT, 'fonts', datei), 'utf8').replace(/\s+/g, ' ').trim();
    const lizNorm = liz.replace(/\s+/g, ' ');
    g.pruefe('Lizenzen: Inter und Outfit mit vollem OFL-Text (wörtlich wie fonts/OFL-*.txt), kein Source Serif 4 mehr, kein Hinweis „Schriftdateien werden nicht mitgeliefert“',
      /Inter/.test(liz) && !/Source Serif/.test(liz) && /Outfit/.test(liz) && lizNorm.includes(ofl('OFL-Inter.txt')) && lizNorm.includes(ofl('OFL-Outfit.txt')) &&
        (liz.match(/SIL OPEN FONT LICENSE Version 1\.1/g) ?? []).length === 2 && !/nicht mitgeliefert/.test(liz));
    await page.click('#lizenzen > summary');
    const schrift = await page.evaluate(async () => {
      await document.fonts.ready;
      const fam = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
      return { titel: fam('main h1'), karte: fam('.card h2'), karteGewicht: getComputedStyle(document.querySelector('.card h2')).fontWeight, marke: fam('.dk-marke__name'), text: fam('body'), knopf: fam('#btnStart, button.primary'), gewicht: getComputedStyle(document.querySelector('main h1')).fontWeight,
        anleitung: fam('#dlgGuide .guide h1'),
        geladen: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight),
        dateien: performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.woff2$/.test(n)),
        nutzbar: document.fonts.check('300 40px Outfit') && document.fonts.check('400 17px Inter') && document.fonts.check('500 22px Outfit') };
    });
    g.pruefe('Schriften wie www.dusberger.com: Seitentitel „Outfit“ 300, Kartenüberschriften „Outfit“ 500, Marke „Outfit“, Text und Knöpfe „Inter“; Kurzanleitung in der Textschrift',
      [schrift.titel, schrift.karte, schrift.marke].every((f) => f.startsWith('Outfit')) && schrift.gewicht === '300' && schrift.karteGewicht === '500' && schrift.text.startsWith('Inter') && schrift.knopf.startsWith('Inter') &&
        schrift.anleitung.startsWith('Inter'), JSON.stringify({ ...schrift, geladen: undefined, dateien: undefined }));
    g.pruefe('Schriftdateien tatsächlich geladen: Outfit (300 und 500) und Inter (400) – von dieser Seite (/fonts/), nicht von fremden Servern; kein Source Serif 4',
      schrift.nutzbar && schrift.geladen.includes('Outfit 300') && !schrift.geladen.some((f) => /Source Serif/.test(f)) && schrift.geladen.includes('Inter 400') && schrift.geladen.includes('Outfit 500') &&
        schrift.dateien.length >= 3 && schrift.dateien.every((n) => n.startsWith(url + '/fonts/')), JSON.stringify({ geladen: schrift.geladen, dateien: schrift.dateien.map((n) => n.replace(url, '')) }));
    // Ruhezustand der Kopfleiste: ganz oben (nach dem Scrollen durch die Lizenzen erscheint sonst die mitlaufende Glasleiste)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    const farbe = await page.evaluate(() => {
      const cs = (s) => getComputedStyle(document.querySelector(s));
      return { kopf: cs('header.dk-kopf').backgroundColor, fuss: cs('footer.dk-fuss').backgroundColor, fussText: cs('.dk-fuss__hinweis').color, fussLink: cs('.dk-fuss__nav a').color,
        start: cs('button.primary').backgroundColor, startText: cs('button.primary').color, rec: getComputedStyle(document.documentElement).getPropertyValue('--rec').trim(),
        schema: getComputedStyle(document.documentElement).colorScheme, themenfarbe: document.querySelector('meta[name=theme-color]')?.content };
    });
    g.pruefe('Farben (nur hell): Kopfleiste ohne eigene Fläche, Fußzeile Schieferblau; Startknopf Schieferblau mit weißer Schrift; Fußtext weiß bzw. #D5DEEA; Aufnahme-Rot bleibt; color-scheme „light“, theme-color #F2F3F2',
      farbe.kopf === 'rgba(0, 0, 0, 0)' && farbe.fuss === 'rgb(31, 58, 95)' && farbe.start === 'rgb(31, 58, 95)' && farbe.startText === 'rgb(255, 255, 255)' &&
        farbe.fussText === 'rgb(255, 255, 255)' && farbe.fussLink === 'rgb(213, 222, 234)' && farbe.rec === '#c62828' && farbe.schema === 'light' && farbe.themenfarbe === '#f2f3f2', JSON.stringify(farbe));
    await page.locator('.dk-fuss__nav a:last-child').focus();
    await page.keyboard.press('Tab');
    const fq = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return { text: a.textContent.trim(), stil: s.outlineStyle, farbe: s.outlineColor, breite: parseFloat(s.outlineWidth) }; });
    g.pruefe('Fußzeile: nach „Datenschutz“ folgt per Tab „Quellcode (MIT)“ mit sichtbarem Fokusrahmen (≥ 2 px, weiß)', fq.text === 'Quellcode (MIT)' && fq.stil === 'solid' && fq.breite >= 2 && fq.farbe === 'rgb(255, 255, 255)', JSON.stringify(fq));
    await page.keyboard.press('Tab');
    const fokus = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return { text: a.textContent.trim(), stil: s.outlineStyle, farbe: s.outlineColor, breite: parseFloat(s.outlineWidth) }; });
    g.pruefe('Fokusrahmen (Tastatur) auf Schieferblau in Weiß, mindestens 2 px (danach „Lizenzen“)', fokus.text === 'Lizenzen' && fokus.stil === 'solid' && fokus.farbe === 'rgb(255, 255, 255)' && fokus.breite >= 2, JSON.stringify(fokus));

    g.pruefe('Ergebnisansicht: Hinweis „Prüfen Sie die Aufnahme, bevor Sie sie weitergeben.“ (wie metadaten im Ergebnisbereich)',
      (await page.textContent('#viewResult #pruefHinweis')) === 'Prüfen Sie die Aufnahme, bevor Sie sie weitergeben.');

    g.abschnitt('Anleitung in der App');
    await page.click('#btnGuide');
    const an = await page.evaluate(() => ({ open: document.getElementById('dlgGuide').open, schritte: document.querySelectorAll('#dlgGuide .g-step').length, zeilen: document.querySelectorAll('#dlgGuide tbody tr').length }));
    g.pruefe('Anleitung öffnet: 5 Schritte, 4 Zeilen Fehlerhilfe', an.open && an.schritte === 5 && an.zeilen === 4, JSON.stringify(an));
    await page.click('#guideClose');

    g.abschnitt('Keine personenbezogenen Verweise und keine Anmeldung mehr');
    const quellen = {
      'index.html': readFileSync(join(PROJEKT, 'index.html'), 'utf8'),
      'KURZANLEITUNG.html': readFileSync(join(PROJEKT, 'KURZANLEITUNG.html'), 'utf8'),
      'KURZANLEITUNG.pdf': pdfText(readFileSync(join(PROJEKT, 'KURZANLEITUNG.pdf'))),
      'angezeigter Seitentext': await page.evaluate(() => document.body.innerText),
    };
    const kompakt = (s) => s.replace(/\s+/g, '').toLowerCase();
    // Ausnahme: die Copyright-Zeile der Fußzeile („© <Jahr> Thorsten Dusberger“, wie auf der Startseite) – genau einmal
    const ohneCopyright = (s) => s.replace(/©\s*(<span id="jahr">)?\d{4}(<\/span>)?\s*Thorsten Dusberger/g, '©');
    g.pruefe('Name nur in der Copyright-Zeile der Fußzeile (genau einmal in index.html)',
      (quellen['index.html'].match(/Thorsten/g) ?? []).length === 1 && /© \d{4} Thorsten Dusberger/.test(quellen['index.html']));
    g.pruefe('PDF-Text lesbar (Kontrolle: „Kurzanleitung“, „Gesamter Bildschirm“, „PowerPoint“ gefunden)',
      ['Kurzanleitung', 'GesamterBildschirm', 'PowerPoint'].every((w) => kompakt(quellen['KURZANLEITUNG.pdf']).includes(w.toLowerCase())));
    for (const [name, text] of Object.entries(quellen)) {
      const treffer = VERBOTEN.filter((w) => kompakt(ohneCopyright(text)).includes(w.toLowerCase()));
      g.pruefe(`${name}: kein ${VERBOTEN.join('/')}`, treffer.length === 0, treffer.join(', '));
    }
    g.pruefe('Kein Verweis auf /admin in der Seite', !quellen['index.html'].includes('/admin'));

    g.abschnitt('Saubere Konsole');
    g.pruefe('Keine CSP-Verstöße', befund.csp.length === 0, befund.csp.join(' | '));
    g.pruefe('Keine Konsolenfehler/-warnungen, Skriptfehler oder Browser-Meldungen',
      unerwartet(befund.konsole).length === 0 && befund.skriptfehler.length === 0 && unerwartet(befund.browserLog).length === 0,
      [...unerwartet(befund.konsole), ...befund.skriptfehler, ...unerwartet(befund.browserLog)].join(' | '));
    g.pruefe('Keine externen Anfragen', befund.extern.length === 0, befund.extern.join(' | '));
    g.pruefe('Keine HTTP-Fehler (auch kein /favicon.ico)', befund.httpFehler.length === 0, befund.httpFehler.join(' | '));
    const weitere = befund.anfragen.filter((a) => a !== url + '/');
    g.pruefe('Anfragen an den Server: die Seite selbst plus nur Schriftdateien unter /fonts/ (sonst alles in einer Datei)',
      befund.anfragen.filter((a) => a === url + '/').length === 1 && weitere.every((a) => /^\/fonts\/[a-z0-9-]+\.woff2$/.test(a.slice(url.length))) && weitere.length <= 5,
      befund.anfragen.map((a) => a.slice(url.length)).join(' | '));
  } finally {
    await ctx.close();
  }

  g.abschnitt('Nur noch helles Erscheinungsbild – unabhängig vom System, vollständig und kontrastsicher');
  const HELL_HG = 'rgb(242, 243, 242)';
  {
    const zustaendePruefen = async (system) => {
      const { ctx: c, befund: b } = await ueberwachterKontext(browser, url, { colorScheme: system, viewport: { width: 1280, height: 900 } });
      const pg = await c.newPage();
      await pg.goto(url + '/');
      await pg.evaluate(() => document.fonts.ready);
      const erg = { maengel: [], minimum: Infinity, anzahl: 0, zustaende: 0 };
      const sammeln = async (name) => {
        const k = await pg.evaluate(kontrastMaengel);
        erg.maengel.push(...k.maengel.map((m) => `${name}: ${m}`));
        erg.minimum = Math.min(erg.minimum, k.minimum);
        erg.anzahl += k.anzahl;
        erg.zustaende++;
      };
      await sammeln('Start');
      erg.farben = await pg.evaluate(alleFarben);
      erg.werte = await pg.evaluate(() => {
        const cs = (s) => getComputedStyle(document.querySelector(s));
        return { seite: cs('body').backgroundColor, karte: cs('.card').backgroundColor, text: cs('main h1').color, leise: cs('.dk-unterzeile').color,
          kopf: cs('header.dk-kopf').backgroundColor, fuss: cs('footer.dk-fuss').backgroundColor, start: cs('#btnStart').backgroundColor, startText: cs('#btnStart').color,
          zweitRand: cs('#btnNew').borderTopColor, feld: cs('#title').backgroundColor, rec: cs('button.danger').backgroundColor, recText: cs('button.danger').color,
          schema: cs(':root').colorScheme, themenfarbe: document.querySelector('meta[name=theme-color]').content };
      });
      await pg.click('#werkzeuge-knopf');
      await sammeln('Aufklappmenü offen');
      await pg.keyboard.press('Escape');
      // Meldungen aller Arten (wie sie die App in #globalMsgs einblendet)
      await pg.evaluate(() => {
        for (const art of ['ok', 'warn', 'err', 'info']) {
          const m = document.createElement('div'); m.className = `msg ${art}`;
          const t = document.createElement('b'); t.textContent = `Testmeldung ${art}`;
          m.append(t, 'Erklärender Text zur Meldung.'); document.getElementById('globalMsgs').append(m);
        }
      });
      await sammeln('Meldungen');
      await pg.click('#lizenzen > summary');
      await sammeln('Lizenzen offen');
      await pg.click('#lizenzen > summary');
      for (const d of ['dlgGuide', 'dlgPrivacy', 'dlgIntro', 'dlgCheck']) {
        await pg.evaluate((id) => document.getElementById(id).showModal(), d);
        await sammeln(`Dialog ${d}`);
        await pg.evaluate((id) => document.getElementById(id).close(), d);
      }
      erg.anleitung = await pg.evaluate(() => {
        const dlg = document.getElementById('dlgGuide'); dlg.showModal();
        const w = getComputedStyle(dlg).backgroundColor;
        dlg.close(); return w;
      });
      for (const ansicht of ['viewRec', 'viewResult']) {
        await pg.evaluate((v) => { for (const id of ['viewSetup', 'viewRec', 'viewResult']) document.getElementById(id).classList.toggle('hidden', id !== v); }, ansicht);
        await sammeln(`Ansicht ${ansicht}`);
      }
      await pg.evaluate(() => document.getElementById('countdown').classList.remove('hidden'));
      await sammeln('Countdown');
      await pg.evaluate(() => document.getElementById('countdown').classList.add('hidden'));
      erg.pegel = await pg.evaluate(() => {
        const bar = document.getElementById('recMicBar'), cs = () => getComputedStyle(bar).backgroundColor, w = [];
        w.push(cs()); bar.classList.add('mid'); w.push(cs()); bar.classList.replace('mid', 'high'); w.push(cs()); bar.classList.remove('high');
        return { balken: w, punkt: getComputedStyle(document.getElementById('recDot')).backgroundColor };
      });
      await pg.setViewportSize({ width: 390, height: 844 });
      await sammeln('390 px');
      await pg.click('#menue-knopf');
      await sammeln('Vollbild-Menü offen');
      await pg.keyboard.press('Escape');
      erg.csp = [...b.csp, ...b.skriptfehler, ...b.extern];
      await c.close();
      return erg;
    };
    const sysHell = await zustaendePruefen('light'), sysDunkel = await zustaendePruefen('dark');
    const HELL_WERTE = { seite: HELL_HG, karte: 'rgb(255, 255, 255)', text: 'rgb(31, 58, 95)', leise: 'rgb(93, 101, 116)',
      kopf: 'rgba(0, 0, 0, 0)', fuss: 'rgb(31, 58, 95)', start: 'rgb(31, 58, 95)', startText: 'rgb(255, 255, 255)', zweitRand: 'rgb(213, 222, 234)',
      feld: 'rgb(255, 255, 255)', rec: 'rgb(198, 40, 40)', recText: 'rgb(255, 255, 255)', schema: 'light', themenfarbe: '#f2f3f2' };
    g.pruefe('Hell bei hellem UND dunklem System: Seite #F2F3F2, Karten weiß, Titel Schieferblau, Nebentext #5D6574, Kopfleiste ohne eigene Fläche, Fußleiste und Startknopf Schieferblau mit weißer Schrift, Felder weiß, Stopp-Rot, color-scheme „light“, theme-color #F2F3F2',
      JSON.stringify(sysHell.werte) === JSON.stringify(HELL_WERTE) && JSON.stringify(sysDunkel.werte) === JSON.stringify(HELL_WERTE), JSON.stringify([sysHell.werte, sysDunkel.werte]));
    g.pruefe('System ohne Einfluss: helles und dunkles System ergeben genau dieselben Farben (alle Elemente)',
      sysHell.farben.length > 100 && JSON.stringify(sysHell.farben) === JSON.stringify(sysDunkel.farben));
    g.pruefe('Kurzanleitung auf weißer Fläche', sysHell.anleitung === 'rgb(255, 255, 255)', sysHell.anleitung);
    g.pruefe('Pegel grün/gelb/rot und Aufnahmepunkt Rot',
      JSON.stringify(sysHell.pegel.balken) === JSON.stringify(['rgb(67, 160, 71)', 'rgb(249, 168, 37)', 'rgb(229, 57, 53)']) && sysHell.pegel.punkt === 'rgb(198, 40, 40)', JSON.stringify(sysHell.pegel));
    g.pruefe(`Kontrast aller sichtbaren Texte ≥ 4,5:1 (große Schrift 3:1) in ${sysHell.zustaende} Zuständen inkl. Menüs, beide Systeme (${sysHell.anzahl + sysDunkel.anzahl} Prüfungen, kleinster Wert ${Math.min(sysHell.minimum, sysDunkel.minimum)}:1)`,
      sysHell.maengel.length === 0 && sysDunkel.maengel.length === 0 && sysHell.anzahl > 100, [...new Set([...sysHell.maengel, ...sysDunkel.maengel])].join(' | '));
    const alleCsp = [...sysHell.csp, ...sysDunkel.csp];
    g.pruefe('Keine CSP-Verstöße, Skriptfehler oder externen Anfragen', alleCsp.length === 0, alleCsp.join(' | '));
  }

  g.abschnitt('Kein Hell/Dunkel-Schalter mehr; früher gespeicherter Wert wird gelöscht; ohne JavaScript');
  {
    const c = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 900 } });
    // Simuliert einen Besucher mit gespeicherter Wahl aus der Zeit vor Auftrag 09
    await c.addInitScript(() => { try { if (location.protocol.startsWith('http')) localStorage.setItem('farbschema', 'dunkel'); } catch { /* about:blank */ } });
    const pg = await c.newPage();
    await pg.goto(url + '/');
    const z = await pg.evaluate(() => ({ gespeichert: localStorage.getItem('farbschema'), attr: document.documentElement.getAttribute('data-farbschema'),
      schalter: document.querySelectorAll('[data-farbschema-wahl], .dk-schalter').length, seite: getComputedStyle(document.body).backgroundColor }));
    g.pruefe('Alter Wert „farbschema“ im localStorage wird beim Start gelöscht; kein data-farbschema, kein Schalter, Seite hell',
      z.gespeichert === null && z.attr === null && z.schalter === 0 && z.seite === HELL_HG, JSON.stringify(z));
    g.pruefe('Keine Cookies', (await c.cookies()).length === 0 && (await pg.evaluate(() => document.cookie)) === '');
    await c.close();
    const c3 = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'dark', viewport: { width: 1280, height: 900 } });
    const pg3 = await c3.newPage();
    await pg3.goto(url + '/');
    const o = await pg3.evaluate(() => ({ hg: getComputedStyle(document.body).backgroundColor,
      knoepfe: [...document.querySelectorAll('#werkzeuge-knopf, #menue-knopf')].filter((e) => e.getClientRects().length).length,
      links: [...document.querySelectorAll('.dk-kopf__nav > a')].filter((e) => e.getClientRects().length).map((a) => a.getAttribute('href')) }));
    g.pruefe('Ohne JavaScript (dunkles System): hell, Navigation als sichtbare Links, keine wirkungslosen Knöpfe',
      o.hg === HELL_HG && o.knoepfe === 0 && JSON.stringify(o.links) === JSON.stringify(['https://www.dusberger.com/#werkzeuge', 'https://github.com/TDusberger/screen-recorder', 'https://www.dusberger.com/#ueber', 'https://www.dusberger.com/#kontakt']), JSON.stringify(o));
    await c3.close();
    const kopfTeil = readFileSync(join(PROJEKT, 'index.html'), 'utf8').split('</head>')[0];
    g.pruefe('Kein Skript mehr im <head> (das frühere farbschema.js entfällt)', !kopfTeil.includes('<script'));
  }

  g.abschnitt('Logo „Schlüsselloch“ und eigenes Favicon');
  {
    const c = await browser.newContext();
    const pg = await c.newPage();
    await pg.goto(url + '/');
    const marke = await pg.$eval('header.dk-kopf .dk-marke', (a) => {
      const z = a.querySelector('.dk-marke__zeichen'), svg = z.querySelector('svg'), r = z.getBoundingClientRect();
      return { href: a.getAttribute('href'), text: z.textContent.trim(), name: a.querySelector('.dk-marke__name').textContent,
        svg: svg ? `${svg.getAttribute('viewBox')} ${svg.getAttribute('aria-hidden')} ${svg.getAttribute('focusable')} ${svg.querySelectorAll('rect, circle, path').length}` : null,
        hg: getComputedStyle(z).backgroundColor, w: r.width, h: r.height,
        stil: [...z.querySelectorAll('*')].some((e) => e.hasAttribute('style')) };
    });
    g.pruefe('Kopfleiste: Logo „Schlüsselloch“ (weißes SVG auf Schieferblau #1F3A5F, ohne style-Attribut), „Dusberger · Tools“, Link auf https://www.dusberger.com/',
      marke.href === 'https://www.dusberger.com/' && marke.text === '' && marke.svg === '0 0 20 24 true false 2' && !marke.stil &&
        marke.hg === 'rgb(31, 58, 95)' && marke.w >= 36 && marke.h >= 36 && marke.name === 'Dusberger · Tools', JSON.stringify(marke));
    const icon = decodeURIComponent((await pg.getAttribute('link[rel=icon]', 'href')).replace(/^data:image\/svg\+xml,/, ''));
    const apple = await pg.$('link[rel="apple-touch-icon"]');
    g.pruefe('Eigenes Favicon (Auftrag 11): roter Aufnahmepunkt (#C62828) mit weißem Ring auf Schieferblau als data:-SVG, kein Schlüsselloch (vereinfachte Fassung), kein Petrol/Kupfer; Apple-Touch-Icon ohne <link> (Safari sucht /apple-touch-icon.png selbst; ein Link verstieße gegen img-src data:)',
      icon.includes("data-zeichen='aufnahme'") && icon.includes("fill='#1f3a5f'") && icon.includes("fill='#c62828'") && icon.includes("stroke='#ffffff'") &&
        !icon.includes('M6.5 11 L13.5 11') && !/#0f3b3d|#e8b98a/i.test(icon) && apple === null, icon.slice(0, 120));
    await c.close();
  }

  g.abschnitt('Breite Bildschirme: Rahmen wächst mit, kein waagrechtes Scrollen');
  {
    const c = await browser.newContext();
    const pg = await c.newPage();
    const m = {};
    for (const breite of [375, 1280, 2560, 3840]) {
      await pg.setViewportSize({ width: breite, height: 900 });
      await pg.goto(url + '/');
      m[breite] = await pg.evaluate(() => {
        const w = (s) => Math.round(document.querySelector(s).getBoundingClientRect().width);
        const karten = [...document.querySelectorAll('#viewSetup > .card')].map((k) => Math.round(k.getBoundingClientRect().left));
        return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, main: w('main'), leiste: w('.dk-kopf__innen'), fuss: w('.dk-fuss__innen'),
          spalten: new Set(karten).size, h1: parseFloat(getComputedStyle(document.querySelector('main h1')).fontSize), start: w('#btnStart') };
      });
    }
    await c.close();
    g.pruefe('Kein waagrechtes Scrollen bei 375, 1280, 2560 und 3840 px', Object.values(m).every((x) => x.scroll <= 0), Object.entries(m).map(([b, x]) => `${b}: ${x.scroll}`).join(', '));
    g.pruefe('Gemeinsame Inhaltsbreite wie metadaten (--dk-breite): 1280 → 960 px, 2560 → über 1500 px, 3840 → höchstens 1600 px; Kopf, Inhalt und Fuß gleich breit',
      m[1280].main === 960 && m[2560].main > 1500 && m[3840].main <= 1600 && m[3840].main >= m[2560].main && [1280, 2560, 3840].every((b) => m[b].leiste === m[b].main && m[b].fuss === m[b].main),
      JSON.stringify({ 1280: m[1280].main, 2560: m[2560].main, 3840: m[3840].main }));
    g.pruefe('Vorbereitung auf breiten Bildschirmen zweispaltig (bei 1280 px einspaltig), Überschrift wächst leicht (≤ 3,5rem)',
      m[1280].spalten === 1 && m[2560].spalten === 2 && m[3840].spalten === 2 && m[3840].h1 > m[1280].h1 && m[3840].h1 <= 56, JSON.stringify({ spalten: [m[1280].spalten, m[2560].spalten], h1: [m[1280].h1, m[3840].h1] }));
  }

  g.abschnitt('Erster Bildschirm (Auftrag 15): Fußzeile bei Full HD sichtbar, Start rechts unter „2. Ton“, sinnvolle Reihenfolge');
  {
    const c = await browser.newContext();
    const pg = await c.newPage();
    const m = {};
    for (const [w, h] of [[1920, 940], [1280, 800], [375, 812]]) {
      await pg.setViewportSize({ width: w, height: h });
      await pg.goto(url + '/');
      await pg.evaluate(() => document.fonts.ready);
      // Mikrofon-Zustand abwarten (im Test automatisch freigegeben: Auswahl und Pegel machen „2. Ton“ höher)
      await pg.waitForFunction(() => ['micSelectBox', 'micPermBox'].some((id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); }), null, { timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(300);
      m[w] = await pg.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect(), u = document.querySelector('.dk-unterzeile');
        const [titel, ton, qual] = [...document.querySelectorAll('#viewSetup > .card')].map((k) => k.getBoundingClientRect());
        const start = r('#btnStart');
        return { fussUnten: Math.round(r('footer.dk-fuss').bottom + scrollY), vh: innerHeight, unterzeile: Math.round(u.getBoundingClientRect().height / parseFloat(getComputedStyle(u).lineHeight)),
          startUnterTon: Math.abs(start.left - ton.left) < 1 && start.top > ton.bottom && start.top - ton.bottom < 30, startAmEnde: start.top > qual.bottom, karteImStart: !!document.querySelector('#btnStart').closest('.card'),
          links: [Math.round(titel.left), Math.round(qual.left)].every((x) => Math.abs(x - titel.left) < 1) };
      });
    }
    // Tastatur: vom Titel-Feld aus kommt „Bildschirm wählen …“ erst nach den Bedienelementen von Ton und Qualität
    await pg.setViewportSize({ width: 1920, height: 940 });
    await pg.focus('#title');
    const folge = [];
    for (let i = 0; i < 12; i++) {
      await pg.keyboard.press('Tab');
      const id = await pg.evaluate(() => document.activeElement.id);
      folge.push(id);
      if (id === 'btnStart') break;
    }
    await c.close();
    g.pruefe('1920 × 940: Fußzeile der Startansicht ohne Scrollen vollständig sichtbar', m[1920].fussUnten <= m[1920].vh, JSON.stringify(m[1920]));
    g.pruefe('Titel „Screen-Recorder“ mit Unterzeile in höchstens zwei Zeilen (1280 und 1920 px)', m[1920].unterzeile <= 2 && m[1280].unterzeile <= 2, `${m[1920].unterzeile}/${m[1280].unterzeile}`);
    g.pruefe('Ab 1800 px: Start ohne eigene Karte direkt rechts unter „2. Ton“, links „1. Titel“ und „3. Qualität“', m[1920].startUnterTon && m[1920].links && !m[1920].karteImStart, JSON.stringify(m[1920]));
    g.pruefe('Einspaltig (1280 und 375 px): Start am Ende unter „3. Qualität“', m[1280].startAmEnde && m[375].startAmEnde);
    g.pruefe('1280 × 800 und 375 × 812: nicht schlechter als vorher (Fußzeile endete mit freigegebenem Mikrofon bei 1297 bzw. 1813 px)', m[1280].fussUnten < 1297 && m[375].fussUnten < 1813, `1280: ${m[1280].fussUnten}, 375: ${m[375].fussUnten}`);
    g.pruefe('Tab-Reihenfolge Titel → Ton (Mikrofon, Systemton) → Qualität → Start', folge.at(-1) === 'btnStart' && folge.indexOf('useMic') < folge.indexOf('useSys') && folge.indexOf('useSys') < folge.indexOf('quality') && folge.indexOf('quality') < folge.indexOf('btnStart'), folge.join(' → '));
  }

  g.abschnitt('Gegenprobe: CSP wird wirklich durchgesetzt');
  const gegen = await browser.newContext();
  try {
    const verstoesse = [];
    await gegen.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP-Verstoß: ' + e.violatedDirective)));
    await gegen.route(url + '/', async (route) => {
      const r = await route.fetch();
      const h = r.headers();
      // Skript-Hashes durch einen falschen Hash ersetzen → kein Inline-Skript darf laufen
      h['content-security-policy'] = h['content-security-policy'].replace(/script-src [^;]+/, "script-src 'sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='");
      await route.fulfill({ response: r, headers: h });
    });
    const p = await gegen.newPage();
    p.on('console', (m) => { if (m.text().startsWith('CSP-Verstoß')) verstoesse.push(m.text()); });
    await p.goto(url + '/');
    await p.waitForTimeout(300);
    g.pruefe('Mit falschem Hash laufen die Skripte NICHT und es gibt CSP-Verstöße',
      (await p.evaluate(() => typeof window.__recorder)) === 'undefined' && verstoesse.length >= 2, `${verstoesse.length} Verstöße`);
  } finally {
    await gegen.close();
  }
  return g;
}
