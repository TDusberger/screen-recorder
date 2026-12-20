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

/** Läuft im Browser: berechnete Farben aller Elemente (Vergleich helles/dunkles Schema). */
function alleFarben() {
  return [...document.querySelectorAll('body, body *')].map((e) => { const cs = getComputedStyle(e); return `${cs.color}|${cs.backgroundColor}|${cs.borderTopColor}|${cs.outlineColor}`; });
}

/** Läuft im Browser: sichtbare Elemente mit heller, deckender Fläche (im dunklen Schema nur erlaubte Ausnahmen). */
function helleFlaechen() {
  const erlaubt = 'button.primary, .dk-schalter__knopf[aria-pressed=true], .dk-marke__zeichen, .dk-pill--werkzeuge[aria-expanded=true], .dk-menueknopf, .dk-vollmenue__zu, .meter .bar, .meter .peak, .dk-nach-oben';
  return [...document.querySelectorAll('body, body *')].filter((e) => {
    if (e.closest(erlaubt) || !e.checkVisibility()) return false;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const m = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    if (m.length < 3 || (m.length > 3 && m[3] < 1)) return false;
    const k = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2] > 0.4;
  }).map((e) => (e.id ? `#${e.id}` : `${e.tagName.toLowerCase()}.${String(e.className).trim().split(/\s+/).join('.')}`));
}

export async function ausfuehren({ url, browser }) {
  const g = gruppe('Seite – Laden, Header-Verträglichkeit, Texte, Links');
  const { ctx, befund } = await ueberwachterKontext(browser, url);
  const page = await ctx.newPage();
  try {
    g.abschnitt('Laden ohne Anmeldung');
    const antwort = await page.goto(url + '/');
    g.pruefe('Antwort 200, keine Anmeldeabfrage (kein WWW-Authenticate)', antwort.status() === 200 && !(await antwort.allHeaders())['www-authenticate']);
    g.pruefe('Titel „Bildschirmaufnahme“', (await page.title()) === 'Bildschirmaufnahme');
    g.pruefe('App-Skript und Mediabunny laufen (von der CSP per Hash zugelassen)',
      await page.evaluate(() => typeof window.__recorder === 'object' && typeof window.MP4Remux?.remuxMp4 === 'function'));
    g.pruefe('Stile wirken (CSP-Hash für <style>): Hintergrund (Standard dunkel #071A1B wie www.dusberger.com) und Schrift gesetzt',
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(7, 26, 27)' && /Segoe UI/.test(getComputedStyle(document.body).fontFamily)));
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
    const fuss = await page.$$eval('footer .fuss__nav a', (as) => as.map((a) => ({ href: a.href, text: a.textContent.trim(), target: a.target, rel: a.rel })));
    g.pruefe('Fußzeile verlinkt Impressum und Datenschutzerklärung auf www.dusberger.com (Reihenfolge wie auf der Startseite)',
      fuss.length === 2 && fuss[0].href === IMPRESSUM && fuss[1].href === DATENSCHUTZ, fuss.map((a) => a.href).join(' | '));
    {
      // Auftrag 09: „Quellcode (MIT)“ direkt nach „Lizenzen“, Adresse aus apps.ts, selber Tab (beim Aufnehmen warnt beforeunload), Kontrast in beiden Schemata
      const { APPS } = await import('../src/gemeinsam/kopf/apps.ts');
      const repo = APPS.find((a) => a.id === 'screen-recorder').quellcode;
      const alle = await page.$$eval('footer a', (as) => as.map((a) => a.getAttribute('href')));
      const q = await page.$$eval('footer a.fuss__quellcode', (as) => as.map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.rel,
        nach: a.previousElementSibling?.id, h: a.getBoundingClientRect().height })));
      g.pruefe(`Fußzeile: „Quellcode (MIT)“ direkt nach „Lizenzen“ auf ${repo} (aus apps.ts), selber Tab, rel="noopener", Ziel ≥ 44 px; sonst nur Impressum und Datenschutz`,
        repo === 'https://github.com/TDusberger/screen-recorder' && q.length === 1 && q[0].text === 'Quellcode (MIT)' && q[0].href === repo && q[0].target === null && q[0].rel === 'noopener' &&
          q[0].nach === 'lizenzen' && q[0].h >= 44 && alle.length === 3, JSON.stringify({ q, alle }));
      const vorher = await page.evaluate(() => document.documentElement.getAttribute('data-farbschema'));
      for (const schema of ['dunkel', 'hell']) {
        const k = await page.evaluate((s) => {
          document.documentElement.setAttribute('data-farbschema', s);
          const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
          const lum = (c) => { const k = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
          let e = document.querySelector('.fuss__quellcode'), hg = 'rgba(0, 0, 0, 0)';
          const fg = getComputedStyle(e).color;
          while (e && /rgba\(0, 0, 0, 0\)|transparent/.test(hg)) { hg = getComputedStyle(e).backgroundColor; e = e.parentElement; }
          const [a, b] = [lum(rgb(fg)), lum(rgb(hg))].sort((x, y) => y - x);
          return { fg, hg, k: (a + 0.05) / (b + 0.05) };
        }, schema);
        g.pruefe(`${schema === 'hell' ? 'Hell' : 'Dunkel'}: „Quellcode (MIT)“ Kontrast ≥ 4,5:1 (${k.fg} auf ${k.hg}: ${k.k.toFixed(2)}:1)`, k.k >= 4.5);
      }
      await page.evaluate((v) => v === null ? document.documentElement.removeAttribute('data-farbschema') : document.documentElement.setAttribute('data-farbschema', v), vorher);
    }
    const fussText = (await page.textContent('footer.fuss')).replace(/\s+/g, ' ');
    g.pruefe('Fußzeile wie die Startseite: „© <aktuelles Jahr> Thorsten Dusberger“, Lizenzen, eigener Satz zur lokalen Verarbeitung; kein „Fragen, Fehler …“-Satz',
      (await page.textContent('.fuss__copy')).trim() === `© ${new Date().getFullYear()} Thorsten Dusberger` && (await page.$('#lizenzen > summary')) !== null &&
        /Verarbeitung lokal im Browser/.test(fussText) && !/Fragen|Fehler oder|kontakt@/.test(fussText), (await page.textContent('.fuss__copy')).trim());
    g.pruefe('Links öffnen in neuem Tab mit noopener (laufende Aufnahme bleibt erhalten)', fuss.every((a) => a.target === '_blank' && /noopener/.test(a.rel)));
    await page.click('#btnPrivacy');
    g.pruefe('Datenschutz-Hinweis öffnet', await page.evaluate(() => document.getElementById('dlgPrivacy').open));
    const dsText = await page.textContent('#dlgPrivacy');
    const dsLinks = await page.$$eval('#dlgPrivacy a', (as) => as.map((a) => a.href));
    g.pruefe('Hinweis: Aufnahme nur lokal im Browser, nichts übertragen; Hell/Dunkel-Wahl nur im Browser (localStorage)',
      /ausschließlich lokal in Ihrem Browser/.test(dsText) && /nicht übertragen/.test(dsText) && /heller und dunkler Darstellung bleiben ebenfalls nur in Ihrem Browser \(localStorage\)/.test(dsText));
    g.pruefe('Hinweis verlinkt Datenschutzerklärung und Impressum', JSON.stringify(dsLinks) === JSON.stringify([DATENSCHUTZ, IMPRESSUM]), dsLinks.join(' | '));
    g.pruefe('Kein „Verantwortlich: … (private, nicht geschäftliche Seite)“ mehr', !/Verantwortlich|private, nicht geschäftliche/.test(dsText));
    await page.click('#privacyClose');
    g.pruefe('Datenschutz-Hinweis schließt', !(await page.evaluate(() => document.getElementById('dlgPrivacy').open)));

    g.abschnitt('Rahmen wie www.dusberger.com: gemeinsame Kopfleiste, Seitenkopf, Fußzeile, Schriften, Farben (Petrol & Kupfer)');
    const marke = await page.$eval('header.dk-kopf .dk-marke', (a) => ({ href: a.getAttribute('href'), logo: !!a.querySelector('.dk-marke__zeichen svg') && a.querySelector('.dk-marke__zeichen').textContent.trim() === '', name: a.querySelector('.dk-marke__name').textContent }));
    g.pruefe('Kopfleiste: Logo „Schlüsselloch“ (statt „TD“) und „Dusberger · Werkzeuge“ mit Link auf https://www.dusberger.com/',
      marke.href === 'https://www.dusberger.com/' && marke.logo && marke.name === 'Dusberger · Werkzeuge', JSON.stringify(marke));
    const kopf = await page.evaluate(() => ({ h1: document.querySelectorAll('main h1').length, titel: document.querySelector('main h1').textContent, sub: document.querySelector('main .sub')?.textContent,
      springen: document.querySelector('.springen')?.getAttribute('href'), haupt: !!document.querySelector('main#haupt'), fussInMain: !!document.querySelector('main footer') }));
    g.pruefe('Seitentitel (h1) mit Einleitungssatz darunter, „Zum Inhalt springen“ auf <main id="haupt">, Fußzeile außerhalb von <main>',
      kopf.h1 === 1 && kopf.titel === 'Bildschirmaufnahme für Schulungsvideos' && /bleiben auf diesem PC/.test(kopf.sub ?? '') && kopf.springen === '#haupt' && kopf.haupt && !kopf.fussInMain, JSON.stringify(kopf));
    g.pruefe('Fußzeile: Schloss-Symbol und „Verarbeitung lokal im Browser – keine Übertragung, kein Tracking.“',
      (await page.textContent('.fuss__text')).trim() === 'Verarbeitung lokal im Browser – keine Übertragung, kein Tracking.' && (await page.$('.fuss__text svg')) !== null);
    await page.click('#lizenzen > summary');
    const liz = await page.textContent('#lizenzen');
    g.pruefe('Lizenzen aufklappbar: Mediabunny 1.65.2, Mozilla Public License 2.0, Quellcode-Hinweis',
      await page.isVisible('#lizenzen .lizenztext') && /Mediabunny/.test(liz) && /1\.65\.2/.test(liz) && /Mozilla Public License/.test(liz) && /github\.com\/Vanilagy\/mediabunny/.test(liz), liz.slice(0, 120));
    const ofl = (datei) => readFileSync(join(PROJEKT, 'fonts', datei), 'utf8').replace(/\s+/g, ' ').trim();
    const lizNorm = liz.replace(/\s+/g, ' ');
    g.pruefe('Lizenzen: Inter und Source Serif 4 mit vollem OFL-Text (wörtlich wie fonts/OFL-*.txt), kein Hinweis „Schriftdateien werden nicht mitgeliefert“',
      /Inter/.test(liz) && /Source Serif 4/.test(liz) && lizNorm.includes(ofl('OFL-Inter.txt')) && lizNorm.includes(ofl('OFL-Source-Serif-4.txt')) &&
        (liz.match(/SIL OPEN FONT LICENSE Version 1\.1/g) ?? []).length === 2 && !/nicht mitgeliefert/.test(liz));
    await page.click('#lizenzen > summary');
    const schrift = await page.evaluate(async () => {
      await document.fonts.ready;
      const fam = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
      return { titel: fam('main h1'), karte: fam('.card h2'), marke: fam('.dk-marke__name'), text: fam('body'), knopf: fam('#btnStart, button.primary'), gewicht: getComputedStyle(document.querySelector('main h1')).fontWeight,
        anleitung: fam('#dlgGuide .guide h1'),
        geladen: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight),
        dateien: performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.woff2$/.test(n)),
        nutzbar: document.fonts.check('600 20px "Source Serif 4"') && document.fonts.check('400 17px Inter') };
    });
    g.pruefe('Schriften wie www.dusberger.com: Überschriften und Marke „Source Serif 4“ (600), Text und Knöpfe „Inter“; Kurzanleitung in der Textschrift',
      [schrift.titel, schrift.karte, schrift.marke].every((f) => f.startsWith('"Source Serif 4"')) && schrift.gewicht === '600' && schrift.text.startsWith('Inter') && schrift.knopf.startsWith('Inter') &&
        schrift.anleitung.startsWith('Inter'), JSON.stringify({ ...schrift, geladen: undefined, dateien: undefined }));
    g.pruefe('Schriftdateien tatsächlich geladen: Source Serif 4 (600) und Inter (400) – von dieser Seite (/fonts/), nicht von fremden Servern',
      schrift.nutzbar && schrift.geladen.includes('Source Serif 4 600') && schrift.geladen.includes('Inter 400') &&
        schrift.dateien.length >= 2 && schrift.dateien.every((n) => n.startsWith(url + '/fonts/')), JSON.stringify({ geladen: schrift.geladen, dateien: schrift.dateien.map((n) => n.replace(url, '')) }));
    const farbe = await page.evaluate(() => {
      const cs = (s) => getComputedStyle(document.querySelector(s));
      return { kopf: cs('header.dk-kopf').backgroundColor, fuss: cs('footer.fuss').backgroundColor, fussText: cs('.fuss__text').color, fussLink: cs('.fuss__nav a').color,
        start: cs('button.primary').backgroundColor, startText: cs('button.primary').color, rec: getComputedStyle(document.documentElement).getPropertyValue('--rec').trim(),
        schema: getComputedStyle(document.documentElement).colorScheme, themenfarbe: document.querySelector('meta[name=theme-color]')?.content };
    });
    g.pruefe('Farben (Standard dunkel): Kopfleiste #030C0D, Fußzeile Petrol; Startknopf Kupfer mit Petrol-Schrift; Fußtext weiß bzw. #C3D5D3; Aufnahme-Rot bleibt; color-scheme „dark“, theme-color #030C0D',
      farbe.kopf === 'rgb(3, 12, 13)' && farbe.fuss === 'rgb(15, 59, 61)' && farbe.start === 'rgb(232, 185, 138)' && farbe.startText === 'rgb(15, 59, 61)' &&
        farbe.fussText === 'rgb(255, 255, 255)' && farbe.fussLink === 'rgb(195, 213, 211)' && farbe.rec === '#c62828' && farbe.schema === 'dark' && farbe.themenfarbe === '#030c0d', JSON.stringify(farbe));
    await page.locator('#lizenzen > summary').focus();
    await page.keyboard.press('Tab');
    const fq = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return { text: a.textContent.trim(), stil: s.outlineStyle, farbe: s.outlineColor, breite: parseFloat(s.outlineWidth) }; });
    g.pruefe('Fußzeile: nach „Lizenzen“ folgt per Tab „Quellcode (MIT)“ mit sichtbarem Fokusrahmen (≥ 2 px, helles Kupfer)', fq.text === 'Quellcode (MIT)' && fq.stil === 'solid' && fq.breite >= 2 && fq.farbe === 'rgb(232, 185, 138)', JSON.stringify(fq));
    await page.keyboard.press('Tab');
    const fokus = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return { text: a.textContent.trim(), stil: s.outlineStyle, farbe: s.outlineColor, breite: parseFloat(s.outlineWidth) }; });
    g.pruefe('Fokusrahmen (Tastatur) auf Petrol in hellem Kupfer (#E8B98A), mindestens 2 px', fokus.text === 'Datenschutz-Hinweis' && fokus.stil === 'solid' && fokus.farbe === 'rgb(232, 185, 138)' && fokus.breite >= 2, JSON.stringify(fokus));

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
      (quellen['index.html'].match(/Thorsten/g) ?? []).length === 1 && /© <span id="jahr">\d{4}<\/span> Thorsten Dusberger/.test(quellen['index.html']));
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

  g.abschnitt('Farbschema: Standard dunkel (unabhängig vom System), hell über den Schalter – vollständig und kontrastsicher');
  const DUNKEL_HG = 'rgb(7, 26, 27)', HELL_HG = 'rgb(244, 246, 245)';
  /** Gespeicherte Wahl vor dem ersten Skript setzen (auf about:blank wirft localStorage → abfangen). */
  const wahlSetzen = (c, wahl) => c.addInitScript((s) => { try { localStorage.setItem('farbschema', s); } catch { /* about:blank */ } }, wahl);
  {
    const zustaendePruefen = async (system, gewaehlt = null) => {
      const { ctx: c, befund: b } = await ueberwachterKontext(browser, url, { colorScheme: system, viewport: { width: 1280, height: 900 } });
      if (gewaehlt) await wahlSetzen(c, gewaehlt);
      const pg = await c.newPage();
      await pg.goto(url + '/');
      await pg.evaluate(() => document.fonts.ready);
      const erg = { maengel: [], hell: [], minimum: Infinity, anzahl: 0, zustaende: 0 };
      const sammeln = async (name) => {
        const k = await pg.evaluate(kontrastMaengel);
        erg.maengel.push(...k.maengel.map((m) => `${name}: ${m}`));
        erg.minimum = Math.min(erg.minimum, k.minimum);
        erg.anzahl += k.anzahl;
        erg.zustaende++;
        erg.hell.push(...(await pg.evaluate(helleFlaechen)).map((m) => `${name}: ${m}`));
      };
      await sammeln('Start');
      erg.farben = await pg.evaluate(alleFarben);
      erg.werte = await pg.evaluate(() => {
        const cs = (s) => getComputedStyle(document.querySelector(s));
        return { seite: cs('body').backgroundColor, karte: cs('.card').backgroundColor, text: cs('main h1').color, leise: cs('.sub').color,
          kopf: cs('header.dk-kopf').backgroundColor, fuss: cs('footer.fuss').backgroundColor, start: cs('#btnStart').backgroundColor, startText: cs('#btnStart').color,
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
        const cs = (s) => getComputedStyle(dlg.querySelector(s));
        const w = { hg: getComputedStyle(dlg).backgroundColor, text: cs('.guide p').color, kreis: cs('.guide .g-num').borderTopColor, tabelle: cs('.guide td').borderTopColor };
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
        return { balken: w, spitze: getComputedStyle(document.getElementById('recMicPeak')).backgroundColor, punkt: getComputedStyle(document.getElementById('recDot')).backgroundColor };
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
    const ohneWahlHell = await zustaendePruefen('light'), ohneWahlDunkel = await zustaendePruefen('dark');
    const hell = await zustaendePruefen('dark', 'hell'), gewaehltDunkel = await zustaendePruefen('light', 'dunkel');
    const DUNKEL_WERTE = { seite: DUNKEL_HG, karte: 'rgb(12, 43, 45)', text: 'rgb(233, 239, 237)', leise: 'rgb(168, 188, 184)',
      kopf: 'rgb(3, 12, 13)', fuss: 'rgb(15, 59, 61)', start: 'rgb(232, 185, 138)', startText: 'rgb(15, 59, 61)', zweitRand: 'rgb(93, 119, 116)',
      feld: 'rgb(15, 50, 52)', rec: 'rgb(198, 40, 40)', recText: 'rgb(255, 255, 255)', schema: 'dark', themenfarbe: '#030c0d' };
    g.pruefe('Ohne eigene Wahl dunkel – bei hellem UND dunklem System: Seite #071A1B, Karten #0C2B2D, Text #E9EFED/#A8BCB8, Kopfleiste #030C0D, Fußleiste Petrol, Startknopf Kupfer mit Petrol-Schrift, Zweitknopf-Rand #5D7774, Felder #0F3234, Stopp-Rot unverändert, color-scheme „dark“, theme-color #030C0D',
      JSON.stringify(ohneWahlHell.werte) === JSON.stringify(DUNKEL_WERTE) && JSON.stringify(ohneWahlDunkel.werte) === JSON.stringify(DUNKEL_WERTE), JSON.stringify([ohneWahlHell.werte, ohneWahlDunkel.werte]));
    g.pruefe('Wahl „hell“ (bei dunklem System): Werte des hellen Schemas wie bisher (Seite #F4F6F5, Karten weiß, Text #1B2423/#55625F, Kopfleiste #DFE9E6, Startknopf Petrol mit weißer Schrift, color-scheme „light“, theme-color #DFE9E6)',
      JSON.stringify(hell.werte) === JSON.stringify({ seite: HELL_HG, karte: 'rgb(255, 255, 255)', text: 'rgb(27, 36, 35)', leise: 'rgb(85, 98, 95)',
        kopf: 'rgb(223, 233, 230)', fuss: 'rgb(15, 59, 61)', start: 'rgb(15, 59, 61)', startText: 'rgb(255, 255, 255)', zweitRand: 'rgb(213, 222, 219)',
        feld: 'rgb(255, 255, 255)', rec: 'rgb(198, 40, 40)', recText: 'rgb(255, 255, 255)', schema: 'light', themenfarbe: '#dfe9e6' }), JSON.stringify(hell.werte));
    const abweichend = ohneWahlHell.farben.filter((f, i) => f !== hell.farben[i]).length;
    g.pruefe(`Hell und Dunkel unterscheiden sich deutlich (${abweichend} von ${hell.farben.length} Elementen anders)`,
      ohneWahlHell.farben.length === hell.farben.length && abweichend > hell.farben.length / 3, `${abweichend} abweichend`);
    g.pruefe('System ohne Einfluss: ohne Wahl bei hellem und dunklem System sowie Wahl „dunkel“ ergeben genau dieselben Farben',
      JSON.stringify(ohneWahlHell.farben) === JSON.stringify(ohneWahlDunkel.farben) && JSON.stringify(gewaehltDunkel.farben) === JSON.stringify(ohneWahlDunkel.farben) &&
        JSON.stringify(gewaehltDunkel.werte) === JSON.stringify(DUNKEL_WERTE));
    g.pruefe('Dunkles Schema: keine hellen Flächen übrig (außer Startknopf, Schalter, Menüknöpfen, Pegel, Knopf „Nach oben“ in Kupfer)', ohneWahlHell.hell.length === 0 && ohneWahlDunkel.hell.length === 0,
      [...new Set([...ohneWahlHell.hell, ...ohneWahlDunkel.hell])].join(', '));
    g.pruefe('Kurzanleitung im dunklen Schema lesbar: dunkle Fläche, heller Text, Kreise und Tabellenlinien in Textfarbe; im hellen Schema weiß',
      JSON.stringify(ohneWahlHell.anleitung) === JSON.stringify({ hg: 'rgb(12, 43, 45)', text: 'rgb(233, 239, 237)', kreis: 'rgb(233, 239, 237)', tabelle: 'rgb(233, 239, 237)' }) &&
        hell.anleitung.hg === 'rgb(255, 255, 255)', JSON.stringify({ hell: hell.anleitung, dunkel: ohneWahlHell.anleitung }));
    g.pruefe('Pegel (grün/gelb/rot) und Aufnahmepunkt (Rot) in beiden Schemata bedeutungsgleich; Spitzenmarke im Dunklen hell',
      JSON.stringify(ohneWahlHell.pegel.balken) === JSON.stringify(hell.pegel.balken) && JSON.stringify(hell.pegel.balken) === JSON.stringify(['rgb(67, 160, 71)', 'rgb(249, 168, 37)', 'rgb(229, 57, 53)']) &&
        ohneWahlHell.pegel.punkt === 'rgb(198, 40, 40)' && hell.pegel.punkt === 'rgb(198, 40, 40)' && ohneWahlHell.pegel.spitze === 'rgb(233, 239, 237)', JSON.stringify({ hell: hell.pegel, dunkel: ohneWahlHell.pegel }));
    g.pruefe(`Hell: Kontrast aller sichtbaren Texte ≥ 4,5:1 (große Schrift 3:1) in ${hell.zustaende} Zuständen inkl. Menüs (${hell.anzahl} Prüfungen, kleinster Wert ${hell.minimum}:1)`,
      hell.maengel.length === 0 && hell.anzahl > 100, hell.maengel.join(' | '));
    g.pruefe(`Dunkel: Kontrast aller sichtbaren Texte ≥ 4,5:1 (große Schrift 3:1) in ${ohneWahlDunkel.zustaende} Zuständen inkl. Menüs (${ohneWahlDunkel.anzahl} Prüfungen, kleinster Wert ${Math.min(ohneWahlHell.minimum, ohneWahlDunkel.minimum)}:1)`,
      [...ohneWahlHell.maengel, ...ohneWahlDunkel.maengel, ...gewaehltDunkel.maengel].length === 0 && ohneWahlDunkel.anzahl > 100,
      [...new Set([...ohneWahlHell.maengel, ...ohneWahlDunkel.maengel, ...gewaehltDunkel.maengel])].join(' | '));
    const alleCsp = [...ohneWahlHell.csp, ...ohneWahlDunkel.csp, ...hell.csp, ...gewaehltDunkel.csp];
    g.pruefe('Farbschema: keine CSP-Verstöße, Skriptfehler oder externen Anfragen', alleCsp.length === 0, alleCsp.join(' | '));
  }

  g.abschnitt('Hell/Dunkel-Schalter der Kopfleiste (localStorage, aria-pressed, theme-color, ohne JavaScript dunkel)');
  {
    const zustand = (pg) => pg.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-farbschema'), gespeichert: localStorage.getItem('farbschema'),
      dunkel: document.querySelector('.dk-kopf [data-farbschema-wahl="dunkel"]').getAttribute('aria-pressed'),
      hell: document.querySelector('.dk-kopf [data-farbschema-wahl="hell"]').getAttribute('aria-pressed'),
      seite: getComputedStyle(document.body).backgroundColor, thema: document.querySelector('meta[name="theme-color"]').content,
    }));
    for (const system of ['light', 'dark']) {
      const c = await browser.newContext({ colorScheme: system, viewport: { width: 1280, height: 900 } });
      const pg = await c.newPage();
      await pg.goto(url + '/');
      if (system === 'light') {
        const aufbau = await pg.evaluate(() => {
          const gr = document.querySelector('.dk-kopf .dk-schalter');
          return { rolle: gr.getAttribute('role'), label: gr.getAttribute('aria-label'), sichtbar: gr.checkVisibility(),
            knoepfe: [...gr.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return { typ: b.type, name: b.getAttribute('aria-label'), w: r.width, h: r.height, svg: !!b.querySelector('svg') }; }),
            rechts: gr.getBoundingClientRect().right > document.querySelector('.dk-marke').getBoundingClientRect().right + 200 };
        });
        g.pruefe('Gruppe role=group „Darstellung“ rechts in der Kopfleiste mit zwei Knöpfen „Dunkel“ und „Hell“ (Symbol, ≥ 44×44 px)',
          aufbau.rolle === 'group' && aufbau.label === 'Darstellung' && aufbau.sichtbar && aufbau.rechts && aufbau.knoepfe.length === 2 &&
            aufbau.knoepfe.every((k, i) => k.typ === 'button' && k.name === ['Dunkel', 'Hell'][i] && k.w >= 44 && k.h >= 44 && k.svg), JSON.stringify(aufbau));
      }
      const z0 = await zustand(pg);
      g.pruefe(`System „${system}“ ohne Wahl: dunkel, „Dunkel“ gedrückt, nichts gespeichert, kein Attribut, theme-color #030C0D`,
        z0.dunkel === 'true' && z0.hell === 'false' && z0.gespeichert === null && z0.attr === null && z0.seite === DUNKEL_HG && z0.thema === '#030c0d', JSON.stringify(z0));
      await pg.click('.dk-kopf [data-farbschema-wahl="hell"]');
      const z1 = await zustand(pg);
      g.pruefe(`System „${system}“: Klick auf „Hell“ – sofort hell, data-farbschema und localStorage „hell“, aria-pressed und theme-color (#DFE9E6) nachgeführt`,
        z1.attr === 'hell' && z1.gespeichert === 'hell' && z1.hell === 'true' && z1.dunkel === 'false' && z1.seite === HELL_HG && z1.thema === '#dfe9e6', JSON.stringify(z1));
      await pg.reload();
      const z2 = await zustand(pg);
      g.pruefe(`System „${system}“: nach Neuladen bleibt „hell“`, z2.attr === 'hell' && z2.hell === 'true' && z2.seite === HELL_HG, JSON.stringify(z2));
      await pg.locator('.dk-kopf [data-farbschema-wahl="dunkel"]').focus();
      await pg.keyboard.press('Enter');
      const z3 = await zustand(pg);
      g.pruefe(`System „${system}“: „Dunkel“ per Tastatur (Enter) – dunkel und gespeichert`, z3.attr === 'dunkel' && z3.gespeichert === 'dunkel' && z3.dunkel === 'true' && z3.seite === DUNKEL_HG, JSON.stringify(z3));
      g.pruefe(`System „${system}“: keine Cookies`, (await c.cookies()).length === 0 && (await pg.evaluate(() => document.cookie)) === '');
      await c.close();
    }
    const c3 = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'light', viewport: { width: 1280, height: 900 } });
    const pg3 = await c3.newPage();
    await pg3.goto(url + '/');
    const o = await pg3.evaluate(() => ({ hg: getComputedStyle(document.body).backgroundColor,
      knoepfe: [...document.querySelectorAll('#werkzeuge-knopf, #menue-knopf, [data-farbschema-wahl]')].filter((e) => e.getClientRects().length).length,
      links: [...document.querySelectorAll('.dk-kopf__nav > a')].filter((e) => e.getClientRects().length).map((a) => a.getAttribute('href')) }));
    g.pruefe('Ohne JavaScript: dunkles Standardschema (bei hellem System), Navigation als sichtbare Links, keine wirkungslosen Knöpfe',
      o.hg === DUNKEL_HG && o.knoepfe === 0 && JSON.stringify(o.links) === JSON.stringify(['https://www.dusberger.com/#werkzeuge', 'https://www.dusberger.com/#ueber', 'https://www.dusberger.com/#kontakt']), JSON.stringify(o));
    await c3.close();
  }

  g.abschnitt('Kein Aufblitzen: gespeicherte Wahl greift vor dem ersten Zeichnen');
  {
    const html = readFileSync(join(PROJEKT, 'index.html'), 'utf8');
    const kopfTeil = html.split('</head>')[0];
    const modul = readFileSync(join(PROJEKT, 'src', 'gemeinsam', 'kopf', 'farbschema.js'), 'utf8').replace(/\r\n/g, '\n');
    const skript = kopfTeil.indexOf('<script>\n' + modul + '</script>'), stil = kopfTeil.indexOf('<style>');
    g.pruefe('farbschema.js aus src/gemeinsam/kopf unverändert als erstes Skript im <head> vor allen Style-Blöcken, synchron (kein async/defer/module)',
      skript > 0 && stil > skript && kopfTeil.indexOf('<script') === skript, `Skript ${skript}, Style ${stil}`);
    {
      // Gespeichertes „hell“ (gegen den dunklen Standard): schon gesetzt, wenn der erste Style-Block eingelesen wird
      const c = await browser.newContext({ colorScheme: 'dark' });
      await c.addInitScript(() => {
        try { localStorage.setItem('farbschema', 'hell'); } catch { /* about:blank */ }
        window.__frueh = [];
        new MutationObserver(() => {
          if (!window.__frueh.length && document.querySelector('style')) window.__frueh.push(document.documentElement.getAttribute('data-farbschema'));
        }).observe(document, { childList: true, subtree: true });
      });
      const pg = await c.newPage();
      await pg.goto(url + '/');
      const frueh = await pg.evaluate(() => [window.__frueh[0], getComputedStyle(document.body).backgroundColor]);
      g.pruefe('Gespeichertes „hell“ ist gesetzt, bevor der erste Style-Block eingelesen wird; die Seite ist hell', frueh[0] === 'hell' && frueh[1] === HELL_HG, JSON.stringify(frueh));
      await c.close();
    }
    const c = await browser.newContext({ colorScheme: 'dark' });
    await wahlSetzen(c, 'hell');
    // Seite ohne App-Skript und ohne Kopfleisten-Verhalten ausliefern: die Farbe darf nur vom Kopf-Skript kommen
    await c.route(url + '/', async (route) => {
      const r = await route.fetch();
      const text = (await r.text()).replace(/<script>\n\(\(\) => \{[\s\S]*?<\/script>/g, '');
      await route.fulfill({ response: r, body: text });
    });
    const pg = await c.newPage();
    await pg.goto(url + '/', { waitUntil: 'domcontentloaded' });
    const frueh = await pg.evaluate(() => ({ attr: document.documentElement.getAttribute('data-farbschema'), seite: getComputedStyle(document.body).backgroundColor, app: typeof window.__recorder,
      gedrueckt: document.querySelector('[data-farbschema-wahl][aria-pressed="true"]') }));
    g.pruefe('Mit gespeichertem „hell“ ist die Seite schon ohne App-Skript und ohne Kopfleisten-Verhalten hell (bei dunklem System)',
      frueh.attr === 'hell' && frueh.seite === HELL_HG && frueh.app === 'undefined' && frueh.gedrueckt === null, JSON.stringify(frueh));
    await c.close();
  }

  g.abschnitt('Logo und Favicon „Schlüsselloch“');
  {
    const c = await browser.newContext();
    const pg = await c.newPage();
    await pg.goto(url + '/');
    const marke = await pg.$eval('header.dk-kopf .dk-marke', (a) => {
      const z = a.querySelector('.dk-marke__zeichen'), svg = z.querySelector('svg'), r = z.getBoundingClientRect();
      return { href: a.getAttribute('href'), text: z.textContent.trim(), name: a.querySelector('.dk-marke__name').textContent,
        svg: svg ? `${svg.getAttribute('viewBox')} ${svg.getAttribute('aria-hidden')} ${svg.getAttribute('focusable')} ${svg.querySelectorAll('rect, circle, path').length}` : null,
        schloss: !!svg?.querySelector('path[d="M44.5 50 L40 70 H60 L55.5 50 Z"][fill="#e8b98a"]'), hg: getComputedStyle(z).backgroundColor, w: r.width, h: r.height,
        stil: [...z.querySelectorAll('*')].some((e) => e.hasAttribute('style')) };
    });
    g.pruefe('Kopfleiste: Logo „Schlüsselloch“ (SVG 40×40, Petrol, ohne „TD“ und ohne style-Attribut), „Dusberger · Werkzeuge“, Link auf https://www.dusberger.com/',
      marke.href === 'https://www.dusberger.com/' && marke.text === '' && marke.svg === '0 0 100 100 true false 3' && marke.schloss && !marke.stil &&
        marke.hg === 'rgb(15, 59, 61)' && marke.w === 40 && marke.h === 40 && marke.name === 'Dusberger · Werkzeuge', JSON.stringify(marke));
    const icon = decodeURIComponent((await pg.getAttribute('link[rel=icon]', 'href')).replace(/^data:image\/svg\+xml,/, ''));
    g.pruefe('Favicon: Schlüsselloch als data:-SVG (wie favicon.svg von www.dusberger.com)',
      icon.includes("d='M44.5 50 L40 70 H60 L55.5 50 Z'") && icon.includes("fill='#0f3b3d'") && !/e3241b/.test(icon), icon.slice(0, 80));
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
        return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, main: w('main'), leiste: w('.dk-kopf__innen'), fuss: w('.fuss__innen'),
          spalten: new Set(karten).size, h1: parseFloat(getComputedStyle(document.querySelector('main h1')).fontSize), start: w('#btnStart') };
      });
    }
    await c.close();
    g.pruefe('Kein waagrechtes Scrollen bei 375, 1280, 2560 und 3840 px', Object.values(m).every((x) => x.scroll <= 0), Object.entries(m).map(([b, x]) => `${b}: ${x.scroll}`).join(', '));
    g.pruefe('Rahmenbreite wächst: 1280 → 860 px wie bisher, 2560 → über 1500 px, 3840 → höchstens 1600 px; Kopf, Inhalt und Fuß gleich breit',
      m[1280].main === 860 && m[2560].main > 1500 && m[3840].main <= 1600 && m[3840].main >= m[2560].main && [1280, 2560, 3840].every((b) => m[b].leiste === m[b].main && m[b].fuss === m[b].main),
      JSON.stringify({ 1280: m[1280].main, 2560: m[2560].main, 3840: m[3840].main }));
    g.pruefe('Vorbereitung auf breiten Bildschirmen zweispaltig (bei 1280 px einspaltig), Überschrift wächst leicht (≤ 3,5rem)',
      m[1280].spalten === 1 && m[2560].spalten === 2 && m[3840].spalten === 2 && m[3840].h1 > m[1280].h1 && m[3840].h1 <= 56, JSON.stringify({ spalten: [m[1280].spalten, m[2560].spalten], h1: [m[1280].h1, m[3840].h1] }));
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
