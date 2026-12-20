// Auftrag 08: deckendes Aufklappmenü, Fußzeile am unteren Fensterrand, Name auf dem Handy ohne
// Abschneiden, geplante Werkzeuge neutral grau, mitlaufende Kopfleiste und Knopf „Nach oben“.
// Vorlage: ../dusberger-com/tests/feinheiten.test.mjs. Die Seite ist bei 1920×950 nur rund 100 px
// scrollbar (zu kurz für den Knopf, der erst nach einer Fensterhöhe erscheint) – geprüft wird deshalb
// mit einem niedrigen Fenster (1920×420) und auf dem Handy (390×844), ohne Platzhalter in der Seite.
// Die Ansichten Vorbereitung/Aufnahme/Ergebnis werden wie in seite.test.mjs über die Klasse „hidden“
// umgeschaltet. Bilder nach tests/.tmp/a08-*.png.
import { gruppe, tmpPfad, unerwartet, ueberwachterKontext } from './hilfen.mjs';

const ANSICHTEN = ['viewSetup', 'viewRec', 'viewResult'];
const LINKNAME = 'Dusberger · Werkzeuge';

/** rgb(a)-Text → [r, g, b, a] */
const rgba = (s) => { const z = s.match(/[\d.]+/g).map(Number); return [z[0], z[1], z[2], z[3] ?? 1]; };
const grauNeutral = (s) => { const [r, g, b] = rgba(s); return Math.max(r, g, b) - Math.min(r, g, b) <= 6; };
const leuchtdichte = ([r, g, b]) => {
  const k = [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
};
/** Kontrast nach WCAG zweier deckender Farben (rgb-Texte). */
const kontrast = (a, b) => { const [h, d] = [leuchtdichte(rgba(a)), leuchtdichte(rgba(b))].sort((x, y) => y - x); return (h + 0.05) / (d + 0.05); };

/** Zwei Animationsbilder warten (Scroll-Ereignisse sind dann verarbeitet). */
const bilder = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
async function scrollen(p, y) {
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
  await bilder(p);
}
const ansichtZeigen = (p, v) => p.evaluate((v) => { for (const id of ['viewSetup', 'viewRec', 'viewResult']) document.getElementById(id).classList.toggle('hidden', id !== v); }, v);
const kopfZustand = (p) => p.evaluate(() => {
  const k = document.querySelector('.dk-kopf'), r = k.getBoundingClientRect(), cs = getComputedStyle(k);
  const knopf = document.getElementById('nach-oben'), kr = knopf?.getBoundingClientRect();
  // Liegt etwas über der Kopfleiste? Element in der Mitte des Logo-Links muss zur Kopfleiste gehören.
  const m = k.querySelector('.dk-marke').getBoundingClientRect();
  const oben = r.bottom > 0 ? document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2) : null;
  return { oben: r.top, unten: r.bottom, hg: cs.backgroundColor, linie: cs.boxShadow, position: cs.position, versteckt: k.classList.contains('dk-kopf--versteckt'),
    frei: oben ? !!oben.closest('.dk-kopf') : null, scrollY, vh: innerHeight,
    knopf: knopf && !knopf.hidden && getComputedStyle(knopf).display !== 'none' ? { b: kr.width, h: kr.height, unten: kr.bottom, rechts: kr.right } : null };
});

export async function ausfuehren({ url, browser }) {
  const g = gruppe('Auftrag 08: Menü deckend, Fußzeile, Name, Bald-Grau, mitlaufende Kopfleiste, „Nach oben“');

  async function kontext(schema, opt = {}) {
    const k = await ueberwachterKontext(browser, url, { colorScheme: 'light', reducedMotion: 'reduce', deviceScaleFactor: 1, ...opt });
    if (schema === 'hell') await k.ctx.addInitScript(() => { try { localStorage.setItem('farbschema', 'hell'); } catch { /* about:blank */ } });
    return k;
  }
  const befundOk = (b) => !b.extern.length && !unerwartet(b.konsole).length && !b.skriptfehler.length && !b.csp.length;
  const befundText = (b) => JSON.stringify({ extern: b.extern, konsole: unerwartet(b.konsole), skript: b.skriptfehler, csp: b.csp });

  // ---------- 1. Aufklappmenü deckend ----------
  g.abschnitt('Aufklappmenü vollständig deckend (nichts scheint durch)');
  for (const schema of ['dunkel', 'hell']) {
    const { ctx, befund } = await kontext(schema, { viewport: { width: 1920, height: 950 } });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    await p.evaluate(() => document.fonts.ready);
    await p.click('#werkzeuge-knopf');
    const m = await p.evaluate(() => {
      const menue = document.getElementById('werkzeuge-menue'), cs = getComputedStyle(menue);
      const h1 = document.querySelector('main h1').getBoundingClientRect();
      const oben = document.elementFromPoint(h1.left + 40, h1.top + h1.height / 2);
      return { hg: cs.backgroundColor, deckkraft: cs.opacity, ueberH1: !!oben?.closest('#werkzeuge-menue') };
    });
    g.pruefe(`${schema}: Hintergrund des Aufklappmenüs mit Alpha = 1 (${m.hg}), Deckkraft 1, Menü liegt über der Überschrift`,
      rgba(m.hg)[3] === 1 && m.deckkraft === '1' && m.ueberH1, JSON.stringify(m));
    g.pruefe(`${schema}: Menü – keine CSP-Verstöße, Konsolenfehler oder externen Anfragen`, befundOk(befund), befundText(befund));
    await ctx.close();
  }

  // ---------- 2. Fußzeile am unteren Fensterrand ----------
  g.abschnitt('Fußzeile: bei kurzem Inhalt am unteren Fensterrand, bei langem darunter (Seitenende)');
  {
    const { ctx, befund } = await kontext('dunkel', { viewport: { width: 1920, height: 950 } });
    const p = await ctx.newPage();
    const kurz = [], lang = [];
    for (const [w, h] of [[1920, 950], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.goto(url + '/');
      await p.evaluate(() => document.fonts.ready);
      for (const v of ANSICHTEN) {
        await ansichtZeigen(p, v);
        const m = await p.evaluate(() => {
          const f = document.querySelector('footer.fuss').getBoundingClientRect(), doc = document.documentElement;
          const kinder = [...document.querySelector('main').children].filter((e) => e.getClientRects().length);
          const inhaltEnde = Math.max(...kinder.map((e) => e.getBoundingClientRect().bottom)) + scrollY;
          return { fussUnten: f.bottom + scrollY, fussOben: f.top + scrollY, inhaltEnde: Math.round(inhaltEnde), seite: doc.scrollHeight, vh: innerHeight, inhaltKurz: doc.scrollHeight <= innerHeight + 1 };
        });
        (m.inhaltKurz ? kurz : lang).push(`${v} ${w}×${h}`);
        const soll = Math.max(m.vh, m.seite);
        g.pruefe(`${v} ${w}×${h}: Unterkante der Fußzeile ${Math.round(m.fussUnten)} = ${m.inhaltKurz ? 'Fensterhöhe' : 'Seitenende'} ${soll}` +
          (m.inhaltKurz ? `, Leerraum zwischen Inhalt (${m.inhaltEnde}) und Fußzeile (${Math.round(m.fussOben)})` : ''),
        Math.abs(m.fussUnten - soll) <= 1 && (m.inhaltKurz ? Math.abs(m.fussUnten - m.vh) <= 1 && m.inhaltEnde < m.fussOben - 24 : m.fussUnten > m.vh), JSON.stringify(m));
      }
    }
    g.pruefe('Mindestens ein kurzer und ein langer Fall wirklich geprüft', kurz.length > 0 && lang.length > 0, `kurz: ${kurz.join(', ')} · lang: ${lang.join(', ')}`);
    g.pruefe('Fußzeile: keine CSP-Verstöße, Konsolenfehler oder externen Anfragen', befundOk(befund), befundText(befund));
    await ctx.close();
  }

  // ---------- 3. Name auf dem Handy ----------
  // Geprüft wird der Überlauf der Kopfleiste selbst: Bei 320 px ragt die Mikrofon-Pegelzeile der Vorbereitung
  // (Lautstärke-Regler) um rund 37 px über den Rand – ein älterer Punkt der Seite, im Bericht als offen vermerkt.
  g.abschnitt('Name in der Kopfleiste: unter 430 px nur „Dusberger“, nichts abgeschnitten, eine Zeile mit „Menü“');
  {
    const { ctx } = await kontext('dunkel', { viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    await p.evaluate(() => document.fonts.ready);
    for (const w of [320, 360, 390, 429, 430]) {
      await p.setViewportSize({ width: w, height: 844 });
      const m = await p.evaluate(() => {
        const name = document.querySelector('.dk-kopf .dk-marke__name'), zusatz = name.querySelector('.dk-marke__zusatz');
        const marke = document.querySelector('.dk-kopf .dk-marke').getBoundingClientRect(), knopf = document.getElementById('menue-knopf').getBoundingClientRect();
        const zr = zusatz.getBoundingClientRect(), cs = getComputedStyle(name), zs = getComputedStyle(zusatz);
        return { linkname: document.querySelector('.dk-kopf .dk-marke').textContent.trim(), abgeschnitten: name.scrollWidth > name.clientWidth + 1,
          punkte: cs.textOverflow, zusatzSichtbar: zr.width > 2, zusatzAnzeige: zs.display, zusatzVis: zs.visibility,
          eineZeile: Math.abs((marke.top + marke.bottom) / 2 - (knopf.top + knopf.bottom) / 2) < 4 && marke.right <= knopf.left,
          rechts: knopf.right, vw: document.documentElement.clientWidth, kopfUeberlauf: (() => { const i = document.querySelector('.dk-kopf__innen'); return i.scrollWidth - i.clientWidth; })() };
      });
      const zusatzSoll = w >= 430;
      g.pruefe(`${w} px: ${zusatzSoll ? 'ganzer Name' : 'nur „Dusberger“'} sichtbar, kein Abschneiden, keine Auslassungspunkte, eine Zeile mit „Menü“; Linkname vollständig`,
        !m.abgeschnitten && m.punkte !== 'ellipsis' && m.zusatzSichtbar === zusatzSoll && m.zusatzAnzeige !== 'none' && m.zusatzVis !== 'hidden' &&
          m.eineZeile && m.rechts <= m.vw && m.kopfUeberlauf <= 0 && m.linkname === LINKNAME, JSON.stringify(m));
    }
    await ctx.close();
  }

  // ---------- 5. Geplante Werkzeuge neutral grau ----------
  g.abschnitt('Geplante Werkzeuge: neutrales Grau, kleiner als fertige, „Bald“ als Etikett, kein Link, kein Hover');
  for (const schema of ['dunkel', 'hell']) {
    const { ctx } = await kontext(schema, { viewport: { width: 1920, height: 950 } });
    const p = await ctx.newPage();
    const anzahl = [];
    for (const [art, breite, oeffnen, wurzel] of [['Aufklappmenü', 1920, '#werkzeuge-knopf', '#werkzeuge-menue'], ['Vollbild-Menü', 390, '#menue-knopf', '#vollmenue']]) {
      await p.setViewportSize({ width: breite, height: 950 });
      await p.goto(url + '/');
      await p.evaluate(() => document.fonts.ready);
      await p.click(oeffnen);
      const m = await p.evaluate((wurzel) => {
        const w = document.querySelector(wurzel);
        const bald = [...w.querySelectorAll('.dk-menue__bald')].map((b) => {
          const cs = getComputedStyle(b), et = b.querySelector('.dk-menue__baldetikett');
          return { text: b.textContent, farbe: cs.color, schrift: parseFloat(cs.fontSize), gewicht: cs.fontWeight, links: b.querySelectorAll('a').length + (b.closest('a') ? 1 : 0),
            etikett: et?.textContent, etikettFarbe: et && getComputedStyle(et).color, etikettRahmen: et && getComputedStyle(et).borderTopStyle };
        });
        const live = [...w.querySelectorAll('.dk-menue__name')].map((n) => parseFloat(getComputedStyle(n).fontSize));
        return { bald, live, hg: getComputedStyle(w).backgroundColor };
      }, wurzel);
      anzahl.push(m.bald.length);
      const b0 = m.bald[0];
      g.pruefe(`${schema} ${art}: ${m.bald.length} geplante Einträge neutral grau (max − min ≤ 6), normales Gewicht, kleiner (${b0?.schrift} px) als fertige (${Math.min(...m.live)} px)`,
        m.bald.length > 0 && m.live.length > 0 && m.bald.every((b) => grauNeutral(b.farbe) && Number(b.gewicht) === 400 && b.schrift < Math.min(...m.live)), JSON.stringify(b0));
      g.pruefe(`${schema} ${art}: „Bald“ als kleines graues Etikett hinter dem Namen (statt „· Bald“), kein Pfeil, kein Link`,
        m.bald.every((b) => b.etikett === 'Bald' && grauNeutral(b.etikettFarbe) && b.etikettRahmen === 'solid' && !b.text.includes('·') && !b.text.includes('→') && b.links === 0),
        JSON.stringify(b0));
      const k = b0 ? kontrast(b0.farbe, m.hg) : 0;
      g.pruefe(`${schema} ${art}: Kontrast der geplanten Einträge ≥ 4,5:1 auf ${m.hg} (${k.toFixed(2)}:1), Menü deckend`,
        rgba(m.hg)[3] === 1 && m.bald.every((b) => kontrast(b.farbe, m.hg) >= 4.5), k.toFixed(2));
      const eintrag = p.locator(`${wurzel} .dk-menue__bald`).first();
      const zustand = (e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor, getComputedStyle(e).textDecorationLine, getComputedStyle(e).cursor].join();
      const vorher = await eintrag.evaluate(zustand);
      await eintrag.hover();
      const nachher = await eintrag.evaluate(zustand);
      g.pruefe(`${schema} ${art}: kein Hover-Effekt an geplanten Einträgen`, vorher === nachher, `${vorher} → ${nachher}`);
    }
    g.pruefe(`${schema}: Aufklapp- und Vollbild-Menü zeigen gleich viele geplante Werkzeuge`, anzahl[0] === anzahl[1], anzahl.join(' / '));
    await ctx.close();
  }

  // ---------- 6. Mitlaufende Kopfleiste und „Nach oben“ ----------
  g.abschnitt('Mitlaufende Kopfleiste und Knopf „Nach oben“ (Vorbereitung; niedriges Fenster 1920×420 und Handy 390×844)');
  for (const schema of ['dunkel', 'hell']) {
    for (const [w, h] of [[1920, 420], [390, 844]]) {
      const { ctx, befund } = await kontext(schema, { viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      await p.goto(url + '/');
      await p.evaluate(() => document.fonts.ready);
      const wo = `${w}×${h} ${schema}`;
      const anfang = await kopfZustand(p);
      g.pruefe(`${wo}: ganz oben sichtbar, deckend, sticky, kein Knopf „Nach oben“`,
        anfang.oben === 0 && !anfang.versteckt && rgba(anfang.hg)[3] === 1 && anfang.position === 'sticky' && anfang.knopf === null, JSON.stringify(anfang));
      const umgebung = await p.evaluate(() => {
        const vorfahren = [];
        for (let e = document.querySelector('.dk-kopf').parentElement; e; e = e.parentElement) {
          const cs = getComputedStyle(e);
          if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') vorfahren.push(`${e.tagName} ${cs.overflowX}/${cs.overflowY}`);
        }
        const hoch = [...document.querySelectorAll('body *')].filter((e) => {
          const cs = getComputedStyle(e);
          return e.checkVisibility() && cs.position !== 'static' && Number(cs.zIndex) >= 15 && !e.closest('.dk-kopf, .dk-vollmenue') && !e.matches('.springen');
        }).map((e) => `${e.id || e.className} ${getComputedStyle(e).zIndex}`);
        return { vorfahren, hoch };
      });
      g.pruefe(`${wo}: keine Vorfahren mit overflow, kein sichtbares Element mit z-index ≥ 15 über der Kopfleiste`,
        umgebung.vorfahren.length === 0 && umgebung.hoch.length === 0, JSON.stringify(umgebung));
      const inhaltLage = () => p.evaluate(() => Math.round(document.getElementById('haupt').getBoundingClientRect().top + scrollY));
      const lage0 = await inhaltLage();
      const hoehe = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const mitte = Math.min(hoehe, Math.round(h * 1.6));
      if (mitte <= h + 150) { g.pruefe(`${wo}: Seite lang genug für den Test`, false, `scrollbar ${hoehe}`); await ctx.close(); continue; }
      await scrollen(p, Math.round(mitte / 2));
      await scrollen(p, mitte);
      const runter = await kopfZustand(p);
      g.pruefe(`${wo}: nach Herunterscrollen ausgeblendet (Unterkante ${Math.round(runter.unten)} ≤ 0)`, runter.versteckt && runter.unten <= 0.5, JSON.stringify(runter));
      g.pruefe(`${wo}: kein Layout-Sprung (Inhalt bleibt bei ${lage0} px)`, (await inhaltLage()) === lage0);
      g.pruefe(`${wo}: Knopf „Nach oben“ nach mehr als einer Fensterhöhe sichtbar, ≥ 44 × 44 px, mit Abstand zum Rand`,
        runter.knopf && runter.knopf.b >= 44 && runter.knopf.h >= 44 && runter.knopf.unten <= h - 12 && runter.knopf.rechts <= w - 12, JSON.stringify(runter.knopf));
      await scrollen(p, mitte - 5);
      const hoch = await kopfZustand(p);
      g.pruefe(`${wo}: nach 5 px Hochscrollen sofort oben sichtbar, deckend (${hoch.hg}), feine Trennlinie, nichts liegt darüber`,
        !hoch.versteckt && Math.abs(hoch.oben) < 0.5 && rgba(hoch.hg)[3] === 1 && hoch.linie !== 'none' && hoch.frei === true, JSON.stringify(hoch));
      if (schema === 'dunkel') await p.screenshot({ path: tmpPfad(`a08-screen-recorder-${w}x${h}-hochgescrollt.png`) });
      const k = await p.evaluate(() => {
        const b = document.getElementById('nach-oben'), cs = getComputedStyle(b);
        return { fg: cs.color, hg: cs.backgroundColor, seite: getComputedStyle(document.body).backgroundColor, name: b.getAttribute('aria-label') };
      });
      const kSymbol = kontrast(k.fg, k.hg), kFlaeche = kontrast(k.hg, k.seite);
      g.pruefe(`${wo}: Knopf „${k.name}“: Symbol ${kSymbol.toFixed(2)}:1, Fläche zur Seite ${kFlaeche.toFixed(2)}:1 (je ≥ 3:1)`,
        kSymbol >= 3 && kFlaeche >= 3 && k.name === 'Nach oben', JSON.stringify(k));
      // Dialoge (Datenschutz-Hinweis, Anleitung …) und der Countdown liegen über dem Knopf
      const ueberdeckt = await p.evaluate(() => {
        const knopfOben = () => { const r = document.getElementById('nach-oben').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#nach-oben'); };
        const erg = {};
        for (const d of document.querySelectorAll('dialog')) { d.showModal(); erg[d.id] = knopfOben(); d.close(); }
        const cd = document.getElementById('countdown');
        cd.classList.remove('hidden'); erg.countdown = knopfOben(); cd.classList.add('hidden');
        return erg;
      });
      g.pruefe(`${wo}: Knopf liegt unter allen Dialogen und dem Countdown (${Object.keys(ueberdeckt).join(', ')})`,
        Object.keys(ueberdeckt).length >= 5 && Object.values(ueberdeckt).every((x) => x === false), JSON.stringify(ueberdeckt));
      if (w >= 1000) {
        await scrollen(p, mitte - 100);
        await p.click('#werkzeuge-knopf');
        await scrollen(p, mitte);
        const offen = await kopfZustand(p);
        g.pruefe(`${wo}: bei offenem Aufklappmenü bleibt die Kopfleiste beim Herunterscrollen sichtbar`, !offen.versteckt && Math.abs(offen.oben) < 0.5, JSON.stringify(offen));
        await p.keyboard.press('Escape');
      } else {
        await p.click('#menue-knopf');
        const voll = await p.evaluate(() => ({ knopf: getComputedStyle(document.getElementById('nach-oben')).display, menue: !document.getElementById('vollmenue').hidden }));
        g.pruefe(`${wo}: bei offenem Vollbild-Menü ist der Knopf „Nach oben“ ausgeblendet`, voll.menue && voll.knopf === 'none', JSON.stringify(voll));
        await p.keyboard.press('Escape');
      }
      await p.evaluate(() => document.activeElement?.blur());
      await scrollen(p, mitte - 100);
      await scrollen(p, mitte);
      const weg = await kopfZustand(p);
      await p.focus('.dk-kopf .dk-marke');
      await bilder(p);
      const fokus = await kopfZustand(p);
      g.pruefe(`${wo}: ausgeblendete Kopfleiste erscheint, sobald ein Element darin den Fokus hat`, weg.versteckt && !fokus.versteckt && Math.abs(fokus.oben) < 0.5, JSON.stringify([weg.versteckt, fokus]));
      await p.evaluate(() => document.activeElement?.blur());
      await scrollen(p, mitte - 100);
      await scrollen(p, mitte);
      await p.click('#nach-oben');
      await p.waitForFunction(() => scrollY === 0, null, { timeout: 3000 }).catch(() => {});
      await bilder(p);
      const zurueck = await p.evaluate(() => ({ y: scrollY, fokus: document.activeElement?.className ?? '', knopf: !document.getElementById('nach-oben').hidden }));
      g.pruefe(`${wo}: „Nach oben“ scrollt an den Anfang und setzt den Fokus auf den Logo-Link; Knopf verschwindet wieder`,
        zurueck.y === 0 && zurueck.fokus.includes('dk-marke') && !zurueck.knopf, JSON.stringify(zurueck));
      g.pruefe(`${wo}: keine CSP-Verstöße, Konsolenfehler oder externen Anfragen`, befundOk(befund), befundText(befund));
      await ctx.close();
    }
  }

  g.abschnitt('Knopf „Nach oben“ verdeckt keine Aufnahme-Bedienelemente (jede Scrollstellung, 10-px-Schritte)');
  {
    const { ctx, befund } = await kontext('dunkel', { viewport: { width: 1920, height: 420 } });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    await p.evaluate(() => document.fonts.ready);
    for (const [w, h] of [[1920, 420], [1280, 500], [390, 844], [390, 600], [360, 500]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const v of ['viewRec', 'viewResult']) {
        await ansichtZeigen(p, v);
        const m = await p.evaluate(async (v) => {
          const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const max = document.documentElement.scrollHeight - innerHeight, treffer = new Set();
          let sichtbar = 0;
          for (let y = 0; y <= max; y += 10) {
            scrollTo({ top: y, behavior: 'instant' });
            await raf();
            const knopf = document.getElementById('nach-oben');
            if (knopf.hidden) continue;
            sichtbar++;
            const k = knopf.getBoundingClientRect();
            for (const e of document.querySelectorAll(`#${v} button, #${v} input, #${v} select, #${v} video, #${v} a`)) {
              if (!e.checkVisibility()) continue;
              const r = e.getBoundingClientRect();
              if (r.left < k.right && k.left < r.right && r.top < k.bottom && k.top < r.bottom) treffer.add(e.id || e.textContent.trim().slice(0, 20));
            }
          }
          scrollTo({ top: 0, behavior: 'instant' });
          await raf();
          return { max, sichtbar, treffer: [...treffer] };
        }, v);
        g.pruefe(`${v} ${w}×${h}: Knopf ${m.sichtbar ? `in ${m.sichtbar} Scrollstellungen sichtbar,` : 'nie sichtbar,'} verdeckt keine Bedienelemente (Pause, Stumm, Stopp, Vorschau, Speichern …)`,
          m.treffer.length === 0, JSON.stringify(m));
      }
    }
    // Seitenende jeder Ansicht: Knopf über keinem Link und keinem Bedienelement (auch nicht in der Fußzeile)
    for (const [w, h] of [[1920, 420], [390, 600]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const v of ANSICHTEN) {
        await ansichtZeigen(p, v);
        await scrollen(p, 0);
        await scrollen(p, 99999);
        const ende = await p.evaluate(() => {
          const knopf = document.getElementById('nach-oben'), k = knopf.getBoundingClientRect();
          const ueber = [...document.querySelectorAll('a, button, summary, input, select, label, video')].filter((e) => {
            if (e.closest('#nach-oben, .dk-kopf, .dk-vollmenue, dialog') || !e.checkVisibility()) return false;
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.left < k.right && k.left < r.right && r.top < k.bottom && k.top < r.bottom;
          }).map((e) => e.id || e.textContent.trim().slice(0, 30) || e.tagName);
          return { sichtbar: !knopf.hidden, ueber };
        });
        g.pruefe(`${v} ${w}×${h}: am Seitenende ${ende.sichtbar ? 'verdeckt der Knopf keine Links oder Bedienelemente' : 'kein Knopf (Seite zu kurz)'}`, ende.ueber.length === 0, JSON.stringify(ende));
      }
    }
    await ansichtZeigen(p, 'viewSetup');
    g.pruefe('Bedienelemente: keine CSP-Verstöße, Konsolenfehler oder externen Anfragen', befundOk(befund), befundText(befund));
    await ctx.close();
  }

  {
    // Schwellwert: genau eine Fensterhöhe → noch kein Knopf, ein Pixel mehr → Knopf
    const { ctx } = await kontext('dunkel', { viewport: { width: 1280, height: 400 } });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    await scrollen(p, 400);
    const a = (await kopfZustand(p)).knopf;
    await scrollen(p, 401);
    const b = (await kopfZustand(p)).knopf;
    g.pruefe('Knopf „Nach oben“: bei genau einer Fensterhöhe Scrollweg noch nicht, darüber sichtbar', a === null && b !== null, JSON.stringify([a, b]));
    await scrollen(p, 200);
    g.pruefe('Knopf „Nach oben“: verschwindet unterhalb des Schwellwerts wieder', (await kopfZustand(p)).knopf === null);
    const t = await p.evaluate(() => getComputedStyle(document.querySelector('.dk-kopf')).transitionDuration);
    g.pruefe('prefers-reduced-motion: reduce → Kopfleiste ohne Gleit-Animation', /^0s(, 0s)*$/.test(t), t);
    await ctx.close();
  }
  {
    const { ctx } = await kontext('dunkel', { viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    const t = await p.evaluate(() => getComputedStyle(document.querySelector('.dk-kopf')).transitionDuration);
    g.pruefe('Mit Bewegung: Kopfleiste gleitet (Übergang > 0 s)', !/^0s(, 0s)*$/.test(t), t);
    await ctx.close();
  }
  {
    const { ctx } = await ueberwachterKontext(browser, url, { viewport: { width: 1280, height: 400 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(url + '/');
    await p.evaluate(() => window.scrollTo(0, 2000));
    const m = await p.evaluate(() => ({ position: getComputedStyle(document.querySelector('.dk-kopf')).position, knopf: getComputedStyle(document.getElementById('nach-oben')).display,
      oben: document.querySelector('.dk-kopf').getBoundingClientRect().top, scrollY }));
    g.pruefe('Ohne JavaScript: Kopfleiste normal oben (nicht fixiert, scrollt mit weg), kein Knopf „Nach oben“',
      !['fixed', 'sticky'].includes(m.position) && m.oben < -100 && m.knopf === 'none', JSON.stringify(m));
    await ctx.close();
  }
  return g;
}
