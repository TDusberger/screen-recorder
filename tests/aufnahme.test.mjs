// Kurze Testaufnahme in Edge headless unter den Headern aus vercel.json:
// Bildschirmfreigabe und Mikrofon automatisch (Startoptionen), MP4 entsteht, wird für PowerPoint
// umgepackt (nicht fragmentiert, vollständiger Index, Keyframes ≤ 2 s), Speichern als Download.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gruppe, tmpPfad, unerwartet, ueberwachterKontext } from './hilfen.mjs';
import { mp4Analyse } from './mp4.mjs';
import { PROJEKT } from './server.mjs';

const SEKUNDEN = 6;

export async function ausfuehren({ url, browser }) {
  const g = gruppe(`Aufnahme – ${SEKUNDEN} s Testaufnahme, MP4 für PowerPoint`);
  const { ctx, befund } = await ueberwachterKontext(browser, url, { acceptDownloads: true });
  const page = await ctx.newPage();
  try {
    await page.goto(url + '/');
    await page.click('h1'); // Nutzeraktion (Audio darf starten)
    await page.click('#btnStart');
    g.pruefe('Hinweis vor dem Start erscheint', await page.evaluate(() => document.getElementById('dlgIntro').open));
    await page.click('#introOk');
    await page.waitForFunction(() => ['countdown', 'recording'].includes(window.__recorder.state.phase) || document.getElementById('dlgCheck').open, null, { timeout: 15000 });
    if (await page.evaluate(() => document.getElementById('dlgCheck').open)) await page.click('#checkContinue');
    await page.waitForFunction(() => window.__recorder.state.phase === 'recording', null, { timeout: 10000 });
    g.pruefe('Bildschirmfreigabe erteilt, Countdown abgelaufen, Aufnahme läuft', true);
    const fl = await page.evaluate(() => window.__recorder.state.displayStream.getVideoTracks()[0].getSettings().displaySurface);
    g.pruefe('Quelle ist „monitor“ (ganzer Bildschirm)', fl === 'monitor', fl);
    await page.waitForTimeout(SEKUNDEN * 1000);
    g.pruefe('Pegel während der Aufnahme aktiv', /dB|leise|laut/.test(await page.textContent('#recMicText')), await page.textContent('#recMicText'));
    await page.click('#btnStop');
    await page.waitForFunction(() => ['ok', 'failed'].includes(window.__recorder.state.remux), null, { timeout: 20000 });
    const st = await page.evaluate(() => ({ remux: window.__recorder.state.remux, fehler: window.__recorder.state.remuxError, mime: window.__recorder.state.recordedMime, dauer: window.__recorder.state.durationMs, format: document.getElementById('resFormat').textContent }));
    g.pruefe('Aufnahme als MP4 (H.264/AAC)', /video\/mp4;codecs=avc1.*mp4a/.test(st.mime), st.mime);
    g.pruefe('Für PowerPoint umgepackt (Mediabunny unter der CSP)', st.remux === 'ok' && /für PowerPoint aufbereitet/.test(st.format), st.fehler || st.format);

    // Vorschau (blob: unter media-src)
    const pv = await page.evaluate(async () => {
      const v = document.getElementById('preview');
      if (v.readyState < 1) await new Promise((r) => { v.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 4000); });
      return { dauer: v.duration, rs: v.readyState };
    });
    g.pruefe('Videovorschau lädt (media-src blob:) mit bekannter Dauer', pv.rs >= 1 && Number.isFinite(pv.dauer) && pv.dauer > SEKUNDEN - 1, JSON.stringify(pv));

    // Speichern als Download (blob:-Link) – Datei auf Platte prüfen
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#btnDownload')]);
    const ziel = tmpPfad('testaufnahme.mp4');
    await download.saveAs(ziel);
    g.pruefe('„In Downloads speichern“ liefert Schulung_JJJJ-MM-TT_HH-MM.mp4', /^Schulung_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.mp4$/.test(download.suggestedFilename()), download.suggestedFilename());
    const a = mp4Analyse(readFileSync(ziel));
    const video = a.spuren.find((s) => s.art === 'vide');
    const audio = a.spuren.find((s) => s.art === 'soun');
    g.pruefe('MP4 gültig: ftyp → moov → mdat, nicht fragmentiert (kein moof/mvex)', !a.defekt && !a.fragmentiert && a.moovVorMdat && a.oben.join(',') === 'ftyp,moov,mdat', a.oben.join(','));
    g.pruefe('Videospur H.264 mit vollständigem Index (stss, Samples)', video?.codec === 'avc1' && video.hatStss && video.samples > 0, JSON.stringify(video));
    g.pruefe('Tonspur AAC vorhanden', audio?.codec === 'mp4a' && audio.samples > 0, JSON.stringify(audio));
    g.pruefe('Dauer passt zur Aufnahmezeit (±1 s)', Math.abs(a.dauer - st.dauer / 1000) < 1, `Datei ${a.dauer.toFixed(2)} s, Timer ${(st.dauer / 1000).toFixed(2)} s`);
    g.pruefe('Keyframes höchstens ca. 2 s auseinander (genaues Springen)', video.keyframes >= 2 && video.keyframeAbstandMax <= 2.2, `${video.keyframes} Keyframes, max. ${video.keyframeAbstandMax?.toFixed(2)} s`);

    g.pruefe('Keine CSP-Verstöße während Aufnahme und Speichern', befund.csp.length === 0, befund.csp.join(' | '));
    g.pruefe('Keine unerwarteten Konsolen-/Browser-Meldungen, keine Skriptfehler',
      unerwartet(befund.konsole).length === 0 && unerwartet(befund.browserLog).length === 0 && befund.skriptfehler.length === 0,
      [...unerwartet(befund.konsole), ...unerwartet(befund.browserLog), ...befund.skriptfehler].join(' | '));
    g.pruefe('Keine externen Anfragen', befund.extern.length === 0, befund.extern.join(' | '));
  } finally {
    await ctx.close();
  }

  g.abschnitt('Lokal per Doppelklick (file://, ohne Server und ohne Header)');
  const lokal = await browser.newContext({ acceptDownloads: true });
  try {
    const p = await lokal.newPage();
    const fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(pathToFileURL(join(PROJEKT, 'index.html')).href);
    g.pruefe('file://: Seite und Skripte laufen, MP4 erkannt',
      (await p.evaluate(() => typeof window.__recorder === 'object' && typeof window.MP4Remux?.remuxMp4 === 'function')) && /MP4/.test(await p.textContent('#formatInfo')));
    await p.evaluate(() => localStorage.setItem('skipIntro', '1'));
    await p.click('h1');
    await p.click('#btnStart');
    await p.waitForFunction(() => window.__recorder.state.phase === 'recording' || document.getElementById('dlgCheck').open, null, { timeout: 15000 });
    if (await p.evaluate(() => document.getElementById('dlgCheck').open)) await p.click('#checkContinue');
    await p.waitForFunction(() => window.__recorder.state.phase === 'recording', null, { timeout: 10000 });
    await p.waitForTimeout(3000);
    await p.click('#btnStop');
    await p.waitForFunction(() => ['ok', 'failed'].includes(window.__recorder.state.remux), null, { timeout: 20000 });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click('#btnDownload')]);
    const ziel = tmpPfad('lokal.mp4');
    await dl.saveAs(ziel);
    const a = mp4Analyse(readFileSync(ziel));
    g.pruefe('file://: Aufnahme → nicht fragmentierte MP4 mit Index', !a.fragmentiert && a.moovVorMdat && a.spuren.some((s) => s.art === 'vide' && s.hatStss), a.oben.join(','));
    g.pruefe('file://: keine Skriptfehler', fehler.length === 0, fehler.join(' | '));
  } finally {
    await lokal.close();
  }
  return g;
}
