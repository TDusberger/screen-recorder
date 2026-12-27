// Lokaler Testserver – so nah an Vercel wie lokal möglich:
//  1. vercel.json wird mit @vercel/routing-utils (derselben Bibliothek, mit der Vercel die Datei
//     übersetzt) in Routen umgewandelt; deren Header werden auf jede Antwort angewendet.
//  2. Ausgeliefert werden nur Dateien, die die Positivliste in .vercelignore freigibt
//     („/“ → index.html). Alles andere → 404 (wie bei Vercel ohne Middleware).
// Nicht nachgebildet (nur auf Vercel prüfbar): CDN-Cache, Komprimierung, HTTPS, Vercels 404-Seite.
//
// Vorschau: `npm run preview` → http://127.0.0.1:4174/
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import routingUtils from '@vercel/routing-utils';

export const PROJEKT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const VERCEL_JSON = JSON.parse(readFileSync(join(PROJEKT, 'vercel.json'), 'utf8'));

/** Dateien bzw. Ordner (mit „/“ am Ende), die laut .vercelignore hochgeladen werden ("/*" + "!datei" / "!ordner/"). */
export function hochgeladeneDateien() {
  const zeilen = readFileSync(join(PROJEKT, '.vercelignore'), 'utf8').split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
  if (zeilen[0] !== '/*') throw new Error('.vercelignore muss mit „/*“ beginnen (Positivliste)');
  return zeilen.slice(1).map((z) => {
    if (!z.startsWith('!') || z.includes('*') || /\/./.test(z) || z.startsWith('!/')) throw new Error('Unerwartete Zeile in .vercelignore: ' + z);
    return z.slice(1);
  });
}

const TYPEN = { '.html': 'text/html; charset=utf-8', '.pdf': 'application/pdf', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };

/** Ist der Pfad (ohne führenden „/“) laut Positivliste freigegeben? Ordner gelten nur eine Ebene tief. */
export function freigegeben(liste, name) {
  return liste.some((e) => (e.endsWith('/') ? name.startsWith(e) && !name.slice(e.length).includes('/') && name.length > e.length : name === e));
}

/** Routen wie auf Vercel aus vercel.json. */
export function routenAusVercelJson(cfg = VERCEL_JSON) {
  const { routes, error } = routingUtils.getTransformedRoutes({
    cleanUrls: cfg.cleanUrls, trailingSlash: cfg.trailingSlash, headers: cfg.headers, redirects: cfg.redirects, rewrites: cfg.rewrites,
  });
  if (error) throw new Error(`vercel.json ungültig: ${error.message}`);
  return routes.map((r) => ({ ...r, regex: new RegExp(r.src) }));
}

/** Wendet die Routen auf einen Pfad an → { header } */
export function routenAnwenden(routen, pfad) {
  const header = {};
  for (const r of routen) {
    if (r.handle) break;
    if (!r.regex.test(pfad)) continue;
    if (r.headers) for (const [k, v] of Object.entries(r.headers)) header[k.toLowerCase()] = v;
    if (!r.continue) break;
  }
  return { header };
}

export function serverStarten({ port = 0 } = {}) {
  const routen = routenAusVercelJson();
  const erlaubt = hochgeladeneDateien();
  const protokoll = [];
  const server = createServer((req, res) => {
    try {
      const pfad = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
      const { header } = routenAnwenden(routen, pfad);
      const senden = (status, typ, body) => {
        protokoll.push({ pfad, status });
        res.writeHead(status, { ...header, 'Content-Type': typ });
        res.end(req.method === 'HEAD' ? undefined : body);
      };
      const name = pfad === '/' ? 'index.html' : pfad.slice(1);
      const datei = join(PROJEKT, name);
      if (!freigegeben(erlaubt, name) || name.includes('..') || !existsSync(datei) || !statSync(datei).isFile()) return senden(404, 'text/plain; charset=utf-8', 'Not Found');
      senden(200, TYPEN[extname(datei)] ?? 'application/octet-stream', readFileSync(datei));
    } catch (e) {
      console.error(e);
      res.writeHead(500).end('Interner Fehler im Testserver');
    }
  });
  return new Promise((ok) =>
    server.listen(port, '127.0.0.1', () => {
      ok({ url: `http://127.0.0.1:${server.address().port}`, routen, protokoll, schliessen: () => new Promise((f) => server.close(f)) });
    }),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serverStarten({ port: 4174 });
  console.log(`Vorschau (Header aus vercel.json, Dateien laut .vercelignore): ${url}/  – Beenden mit Strg+C`);
}
