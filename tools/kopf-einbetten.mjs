// Gemeinsame Kopfleiste (src/gemeinsam/kopf, Kopie aus ../dusberger-com – dort pflegen und mit
// „npm run kopf-verteilen“ hierher kopieren) in index.html einbetten. Die Seite ist eine einzige
// statische Datei mit Hash-CSP; src/ wird nicht hochgeladen (.vercelignore), deshalb steht alles
// eingebettet zwischen festen Markierungen in index.html:
//
//   <!--KOPF:STIL:BEGIN--> … <!--KOPF:STIL:END-->               kopf.css als eigener <style>-Block vor dem Stil der Seite
//   <!--KOPF:HTML:BEGIN--> … <!--KOPF:HTML:END-->               kopfHtml({ sprache: "de", aktuell: "screen-recorder" })
//   <!--KOPF:VERHALTEN:BEGIN--> … <!--KOPF:VERHALTEN:END-->     kopf-verhalten.ts ohne Typen als IIFE mit Aufruf von kopfStarten()
//   <!--KOPF:FUSS:BEGIN--> … <!--KOPF:FUSS:END-->               gemeinsame Fußzeile: fussHtml({ aktuell: "screen-recorder", lizenzen, zusatz })
//                                                               (Lizenzen aus src/lizenzen.html, Knopf „Datenschutz-Hinweis“ vor Impressum)
//
//   npm run kopf-einbetten              → index.html aktualisieren, danach CSP-Hashes neu (tools/csp-hashes.mjs)
//   npm run kopf-einbetten -- --check   → nur prüfen (Exit-Code 1, wenn index.html nicht dem Stand entspricht)
//
// Wiederholtes Ausführen liefert dasselbe Ergebnis (idempotent). Zeilenenden: LF (wie .gitattributes).
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HTML_DATEI = path.join(ROOT, 'index.html');
export const KOPF_ORDNER = path.join(ROOT, 'src', 'gemeinsam', 'kopf');
export const APP_ID = 'screen-recorder';

const lf = (s) => s.replace(/\r\n?/g, '\n');
const lesen = (name) => lf(readFileSync(path.join(KOPF_ORDNER, name), 'utf8'));

/** Ein Block darf das umgebende Element nicht vorzeitig schließen. */
function sicher(text, tag, name) {
  if (new RegExp(`</${tag}`, 'i').test(text)) throw new Error(`${name} enthält „</${tag}“ – kann nicht eingebettet werden`);
  return text;
}

/** kopf-verhalten.ts → einbettbares Skript: Typen entfernen, „export“ entfernen, in eine IIFE mit kopfStarten() packen. */
export function verhaltenAlsSkript(quelltext) {
  let js = stripTypeScriptTypes(lf(quelltext), { mode: 'strip' });
  js = js.replace(/^export\s+(?=(const|let|function|async\s+function|class)\b)/gm, '');
  if (/^\s*(export|import)\b/m.test(js)) throw new Error('kopf-verhalten.ts: unerwartete import-/export-Anweisung');
  if (!/\bfunction kopfStarten\(\)/.test(js)) throw new Error('kopf-verhalten.ts: kopfStarten() nicht gefunden');
  // Leerraum, den das Entfernen der Typen hinterlässt (z. B. „f()        {“, „querySelectorAll      (“,
  // „{ … }         ;“): zusammenziehen, Zeilenenden säubern, leere Zeilenfolgen zusammenfassen
  js = js
    .replace(/\) {2,}\{/g, ') {')
    .replace(/(\w) {2,}\(/g, '$1(')
    .replace(/(\S) {2,}(?=[;,)])/g, '$1')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const skript = `(() => {\n'use strict';\n// Eingebettet aus src/gemeinsam/kopf/kopf-verhalten.ts (tools/kopf-einbetten.mjs) – nicht hier ändern.\n${js}\n\nkopfStarten();\n})();\n`;
  new vm.Script(skript, { filename: 'kopf-verhalten (eingebettet)' }); // Syntaxprüfung: wirft bei Fehlern
  return skript;
}

/** Inhalt von „Lizenzen“ (src/lizenzen.html ohne den einleitenden Kommentar). */
export function lizenzenHtml() {
  return lf(readFileSync(path.join(ROOT, 'src', 'lizenzen.html'), 'utf8')).replace(/^<!--[\s\S]*?-->\n/, '').trim();
}

/** Eigener Eintrag vor „Impressum“: öffnet den Datenschutz-Hinweis des Werkzeugs (Dialog #dlgPrivacy). */
export const ZUSATZ = '\n        <button type="button" class="dk-fuss__link" id="btnPrivacy">Datenschutz-Hinweis</button>';

/** Die vier Bausteine aus dem Modul (seit Auftrag 09 der Startseite kein farbschema.js mehr). */
export async function bausteine() {
  const { fussHtml, kopfHtml } = await import(pathToFileURL(path.join(KOPF_ORDNER, 'kopf.ts')).href);
  return {
    STIL: `<style>\n${sicher(lesen('kopf.css'), 'style', 'kopf.css')}</style>`,
    HTML: lf(kopfHtml({ sprache: 'de', aktuell: APP_ID })),
    VERHALTEN: `<script>\n${sicher(verhaltenAlsSkript(lesen('kopf-verhalten.ts')), 'script', 'kopf-verhalten.ts')}</script>`,
    FUSS: lf(fussHtml({ aktuell: APP_ID, lizenzen: sicher(lizenzenHtml(), 'footer', 'src/lizenzen.html'), zusatz: ZUSATZ })),
  };
}

/** Setzt die Bausteine zwischen die Markierungen; jede Markierung muss genau einmal vorkommen. */
export async function einbetten(html) {
  const b = await bausteine();
  let neu = lf(html);
  for (const [name, inhalt] of Object.entries(b)) {
    const anfang = `<!--KOPF:${name}:BEGIN-->`, ende = `<!--KOPF:${name}:END-->`;
    const i = neu.indexOf(anfang), j = neu.indexOf(ende);
    if (i < 0 || j < i || neu.indexOf(anfang, i + 1) >= 0 || neu.indexOf(ende, j + 1) >= 0) {
      throw new Error(`index.html: Markierungen ${anfang} … ${ende} fehlen oder sind doppelt`);
    }
    neu = neu.slice(0, i + anfang.length) + '\n' + inhalt + '\n' + neu.slice(j);
  }
  return neu;
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const alt = readFileSync(HTML_DATEI, 'utf8');
  const neu = await einbetten(alt);
  if (process.argv.includes('--check')) {
    if (neu !== alt) {
      console.error('index.html entspricht NICHT dem Stand von src/gemeinsam/kopf. Bitte „npm run kopf-einbetten“ ausführen.');
      process.exit(1);
    }
    console.log('index.html enthält die gemeinsame Kopfleiste im aktuellen Stand.');
  } else {
    if (neu !== alt) writeFileSync(HTML_DATEI, neu);
    console.log(neu !== alt ? 'index.html: Kopfleiste eingebettet.' : 'index.html: Kopfleiste war bereits aktuell.');
  }
  // CSP-Hashes neu berechnen bzw. prüfen (tools/csp-hashes.mjs)
  const csp = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'csp-hashes.mjs'), ...(process.argv.includes('--check') ? ['--check'] : [])], { stdio: 'inherit' });
  process.exit(csp.status ?? 1);
}
