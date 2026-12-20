// Content-Security-Policy für index.html: SHA-256-Hashes aller Inline-<script>- und <style>-Blöcke
// berechnen und in vercel.json eintragen.
//
//   node tools/csp-hashes.mjs          → vercel.json aktualisieren
//   node tools/csp-hashes.mjs --check  → nur prüfen (Exit-Code 1, wenn vercel.json nicht passt)
//
// Wird automatisch von tools/build-guide.mjs und tools/build-remux.mjs aufgerufen. Nach JEDER anderen
// Änderung an einem <script>- oder <style>-Block in index.html ebenfalls ausführen – sonst blockiert
// der Browser den geänderten Block (die Tests in tests/ schlagen dann fehl).
//
// Der Browser hasht den Textinhalt des Elements NACH dem HTML-Parsing. Der Parser vereinheitlicht
// Zeilenenden (CRLF/CR → LF); deshalb wird hier ebenfalls auf LF normalisiert. So stimmt der Hash
// unabhängig davon, ob Git die Datei mit CRLF oder LF auscheckt.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = path.join(ROOT, 'index.html');
const VERCEL = path.join(ROOT, 'vercel.json');

const sha = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/** Inline-Blöcke einer HTML-Datei (ohne src-Attribut), Zeilenenden auf LF normalisiert. */
export function inlineBloecke(html) {
  const text = html.replace(/\r\n?/g, '\n');
  const scripts = [...text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const styles = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  return { scripts, styles };
}

/** Vollständige CSP für die gegebene index.html. */
export function cspFuer(html) {
  const { scripts, styles } = inlineBloecke(html);
  return [
    "default-src 'none'",
    `script-src ${scripts.map(sha).join(' ')}`,
    `style-src ${styles.map(sha).join(' ')}`,
    'img-src data:',          // Favicon als data:-SVG
    "font-src 'self'",        // Schriften unter /fonts/ (Inter, Source Serif 4)
    'media-src blob:',        // Videovorschau der fertigen Aufnahme (URL.createObjectURL)
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

function cspEintrag(cfg) {
  for (const regel of cfg.headers ?? []) {
    for (const h of regel.headers ?? []) if (h.key === 'Content-Security-Policy') return h;
  }
  throw new Error('vercel.json enthält keinen Content-Security-Policy-Header');
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const soll = cspFuer(readFileSync(HTML, 'utf8'));
  const rohtext = readFileSync(VERCEL, 'utf8');
  const cfg = JSON.parse(rohtext);
  const eintrag = cspEintrag(cfg);
  const { scripts, styles } = inlineBloecke(readFileSync(HTML, 'utf8'));
  if (process.argv.includes('--check')) {
    if (eintrag.value === soll) {
      console.log(`CSP in vercel.json passt zu index.html (${scripts.length} Skript-, ${styles.length} Style-Blöcke).`);
    } else {
      console.error('CSP in vercel.json passt NICHT zu index.html. Bitte „node tools/csp-hashes.mjs“ ausführen.');
      process.exit(1);
    }
  } else if (eintrag.value === soll) {
    console.log('vercel.json: CSP war bereits aktuell.');
  } else {
    eintrag.value = soll;
    writeFileSync(VERCEL, JSON.stringify(cfg, null, 2) + '\n');
    console.log(`vercel.json: CSP aktualisiert (${scripts.length} Skript-, ${styles.length} Style-Blöcke).`);
  }
}
