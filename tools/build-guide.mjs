// Kurzanleitung: KURZANLEITUNG.html ist die einzige Quelle.
//  1. Kopiert den Block zwischen <!--GUIDE:BEGIN--> und <!--GUIDE:END--> in index.html (Dialog „Anleitung“).
//  2. Erzeugt KURZANLEITUNG.pdf mit Edge (oder Chrome) im Headless-Modus und prüft die Seitenzahl.
// Aufruf: node tools/build-guide.mjs [Pfad zu msedge.exe/chrome.exe]
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const guideFile = path.join(root, 'KURZANLEITUNG.html');
const appFile = path.join(root, 'index.html');
const pdfFile = path.join(root, 'KURZANLEITUNG.pdf');
const re = /<!--GUIDE:BEGIN-->[\s\S]*?<!--GUIDE:END-->/;

// 1. In die App übernehmen
const block = readFileSync(guideFile, 'utf8').match(re);
if (!block) throw new Error('GUIDE-Markierungen in KURZANLEITUNG.html fehlen');
const app = readFileSync(appFile, 'utf8');
if (!re.test(app)) throw new Error('GUIDE-Markierungen in index.html fehlen');
const newApp = app.replace(re, () => block[0]);
if (newApp !== app) { writeFileSync(appFile, newApp); console.log('index.html: Anleitung aktualisiert'); }
else console.log('index.html: Anleitung war bereits aktuell');
// Der Anleitungsblock enthält einen <style>-Block → CSP-Hashes in vercel.json nachziehen
execFileSync(process.execPath, [path.join(root, 'tools', 'csp-hashes.mjs')], { stdio: 'inherit' });

// 2. PDF erzeugen
// Chrome zuerst: Edge 157 hat bei --print-to-pdf auf dem Entwicklungsrechner stillschweigend keine Datei geschrieben.
const browser = process.argv[2] || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
console.log('PDF mit: ' + browser);
try { rmSync(pdfFile, { force: true }); } catch { /* egal */ }
if (!browser) throw new Error('Edge/Chrome nicht gefunden');
const prof = mkdtempSync(path.join(tmpdir(), 'guide-pdf-'));
try {
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${prof}`,
    '--no-pdf-header-footer', '--print-to-pdf-no-header', `--print-to-pdf=${pdfFile}`,
    pathToFileURL(guideFile).href,
  ], { stdio: 'ignore', timeout: 60000 });
} finally {
  try { rmSync(prof, { recursive: true, force: true }); } catch { /* egal */ }
}
if (!existsSync(pdfFile)) { console.error('FEHLER: Der Browser hat kein PDF geschrieben. Anderen Browser als Parameter angeben.'); process.exit(1); }
const pdf = readFileSync(pdfFile).toString('latin1');
const pages = (pdf.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
const box = (pdf.match(/\/MediaBox\s*\[\s*([\d.\s]+)\]/) || [])[1];
console.log(`KURZANLEITUNG.pdf: ${pages} Seite(n), MediaBox [${box ? box.trim() : '?'}] (A4 = 0 0 595.92 842.88), ${(pdf.length / 1024).toFixed(0)} KB`);
if (pages !== 1) { console.error('FEHLER: Die Anleitung muss genau eine Seite haben.'); process.exit(1); }
