// vercel.json und .vercelignore: kein Build, keine Middleware, Sicherheits-Header, CSP-Hashes passend
// zu index.html, Permissions-Policy, Cache-Regeln. Header werden über @vercel/routing-utils berechnet
// (wie Vercel) und zusätzlich per HTTP am Testserver geprüft.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cspFuer } from '../tools/csp-hashes.mjs';
import { gruppe } from './hilfen.mjs';
import { hochgeladeneDateien, PROJEKT, routenAnwenden, VERCEL_JSON } from './server.mjs';

export async function ausfuehren({ url, routen }) {
  const g = gruppe('vercel.json – kein Build, keine Anmeldung, Header, CSP, Cache');

  g.abschnitt('Aufbau: statische Einzeldatei, keine Middleware');
  g.pruefe('framework: null, kein buildCommand/installCommand/outputDirectory',
    VERCEL_JSON.framework === null && !('buildCommand' in VERCEL_JSON) && !('installCommand' in VERCEL_JSON) && !('outputDirectory' in VERCEL_JSON));
  g.pruefe('Keine middleware.js/.ts und kein api/-Ordner mehr',
    !existsSync(join(PROJEKT, 'middleware.js')) && !existsSync(join(PROJEKT, 'middleware.ts')) && !existsSync(join(PROJEKT, 'api')));
  const hoch = hochgeladeneDateien();
  g.pruefe('.vercelignore lädt genau index.html, KURZANLEITUNG.pdf, apple-touch-icon.png, vercel.json und den Ordner fonts/ hoch',
    JSON.stringify([...hoch].sort()) === JSON.stringify(['KURZANLEITUNG.pdf', 'apple-touch-icon.png', 'fonts/', 'index.html', 'vercel.json']), hoch.join(', '));
  const SCHRIFTEN = ['inter-latin-400-normal.woff2', 'inter-latin-500-normal.woff2', 'inter-latin-600-normal.woff2',
    'outfit-latin-300-normal.woff2', 'outfit-latin-500-normal.woff2'];
  g.pruefe('fonts/ enthält genau die 5 Schriftdateien (Inter 400/500/600, Outfit 300/500) und die 2 OFL-Lizenztexte; kein Source Serif 4',
    JSON.stringify(readdirSync(join(PROJEKT, 'fonts')).sort()) === JSON.stringify([...SCHRIFTEN, 'OFL-Inter.txt', 'OFL-Outfit.txt'].sort()));
  g.pruefe('Jede Schriftdatei ist ein echtes WOFF2 (Signatur wOF2)',
    SCHRIFTEN.every((d) => readFileSync(join(PROJEKT, 'fonts', d)).subarray(0, 4).toString('latin1') === 'wOF2'));
  g.pruefe('BERICHT, tools/, tests/, test/, src/ (Kopie der gemeinsamen Kopfleiste, wird eingebettet), package.json werden nicht hochgeladen',
    !hoch.some((d) => /BERICHT|tools|tests|^test$|^src|package/.test(d)));
  g.pruefe('vercel.json hat keine Umleitungen/Rewrites (nichts mehr für /admin o. Ä.)', !VERCEL_JSON.redirects && !VERCEL_JSON.rewrites);

  g.abschnitt('Sicherheits-Header');
  const h = routenAnwenden(routen, '/').header;
  const csp = h['content-security-policy'] ?? '';
  const dir = Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [n, ...w] = d.split(/\s+/); return [n, w]; }));
  g.pruefe('CSP passt exakt zu den Inline-Blöcken von index.html (Hashes aktuell)', csp === cspFuer(readFileSync(join(PROJEKT, 'index.html'), 'utf8')));
  g.pruefe("CSP: default-src 'none'", dir['default-src']?.join(' ') === "'none'");
  g.pruefe("CSP: script-src nur sha256-Hashes (3 Blöcke: Mediabunny, App, Kopfleisten-Verhalten; kein Farbschema-Skript mehr)", dir['script-src']?.length === 3 && dir['script-src'].every((w) => /^'sha256-[A-Za-z0-9+/]{43}='$/.test(w)), dir['script-src']?.length + ' Einträge');
  g.pruefe("CSP: style-src nur sha256-Hashes (3 Blöcke: Kopfleiste, App, Anleitung)", dir['style-src']?.length === 3 && dir['style-src'].every((w) => /^'sha256-[A-Za-z0-9+/]{43}='$/.test(w)));
  g.pruefe('CSP: img-src data: (Favicon), media-src blob: (Videovorschau) – sonst nichts erlaubt',
    dir['img-src']?.join(' ') === 'data:' && dir['media-src']?.join(' ') === 'blob:' &&
    Object.keys(dir).sort().join(',') === 'base-uri,default-src,font-src,form-action,frame-ancestors,img-src,media-src,script-src,style-src', Object.keys(dir).join(','));
  g.pruefe("CSP-Struktur unverändert, nur Hashes (je ein Hash mehr für Verhalten und Stil der gemeinsamen Kopfleiste); keine neuen Quellen",
    csp.replace(/'sha256-[A-Za-z0-9+/]{43}='/g, 'H') ===
      "default-src 'none'; script-src H H H; style-src H H H; img-src data:; font-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", csp.replace(/'sha256-[^']+'/g, 'H'));
  g.pruefe("CSP: base-uri 'none', form-action 'none', frame-ancestors 'none'",
    dir['base-uri']?.join() === "'none'" && dir['form-action']?.join() === "'none'" && dir['frame-ancestors']?.join() === "'none'");
  g.pruefe("CSP ohne 'unsafe-inline', 'unsafe-eval', http(s):, *; 'self' nur in font-src",
    !/unsafe-|https?:|\*/.test(csp) && Object.entries(dir).every(([n, w]) => n === 'font-src' ? w.join(' ') === "'self'" : !w.includes("'self'")));
  g.pruefe('X-Content-Type-Options: nosniff, Referrer-Policy: no-referrer', h['x-content-type-options'] === 'nosniff' && h['referrer-policy'] === 'no-referrer');
  g.pruefe('X-Frame-Options: DENY, COOP: same-origin, HSTS 1 Jahr',
    h['x-frame-options'] === 'DENY' && h['cross-origin-opener-policy'] === 'same-origin' && h['strict-transport-security'] === 'max-age=31536000');

  g.abschnitt('Permissions-Policy');
  const pp = Object.fromEntries((h['permissions-policy'] ?? '').split(',').map((f) => f.trim().split('=')));
  const erlaubt = Object.entries(pp).filter(([, v]) => v !== '()').map(([k, v]) => `${k}=${v}`).sort();
  g.pruefe('Nur display-capture, microphone, fullscreen für self erlaubt', JSON.stringify(erlaubt) === JSON.stringify(['display-capture=(self)', 'fullscreen=(self)', 'microphone=(self)']), erlaubt.join(', '));
  g.pruefe('Kamera, Autoplay, Bild-im-Bild, Standort, Zahlung, USB gesperrt', ['camera', 'autoplay', 'picture-in-picture', 'geolocation', 'payment', 'usb'].every((f) => pp[f] === '()'));

  g.abschnitt('Cache-Header');
  const cache = (p) => routenAnwenden(routen, p).header['cache-control'];
  g.pruefe('/ und /index.html: no-cache', cache('/') === 'no-cache' && cache('/index.html') === 'no-cache');
  g.pruefe('/KURZANLEITUNG.pdf: 1 Woche', cache('/KURZANLEITUNG.pdf') === 'public, max-age=604800');
  g.pruefe('/apple-touch-icon.png: 1 Woche', cache('/apple-touch-icon.png') === 'public, max-age=604800');
  g.pruefe('/fonts/…: 1 Woche (Dateinamen ohne Inhalts-Hash, daher nicht immutable)',
    SCHRIFTEN.every((d) => cache('/fonts/' + d) === 'public, max-age=604800'));
  g.pruefe('Sicherheits-Header gelten auch für das PDF', routenAnwenden(routen, '/KURZANLEITUNG.pdf').header['content-security-policy'] === csp);

  g.abschnitt('Auslieferung über den Testserver (ohne Anmeldung)');
  let r = await fetch(url + '/');
  g.pruefe('/: 200 ohne Anmeldung, kein WWW-Authenticate, CSP und no-cache',
    r.status === 200 && !r.headers.has('www-authenticate') && r.headers.get('content-security-policy') === csp && r.headers.get('cache-control') === 'no-cache', String(r.status));
  r = await fetch(url + '/KURZANLEITUNG.pdf');
  const pdf = Buffer.from(await r.arrayBuffer());
  g.pruefe('/KURZANLEITUNG.pdf: 200, echtes PDF, ohne Anmeldung', r.status === 200 && pdf.subarray(0, 5).toString() === '%PDF-' && !r.headers.has('www-authenticate'));
  r = await fetch(url + '/apple-touch-icon.png');
  const apple = Buffer.from(await r.arrayBuffer());
  g.pruefe('/apple-touch-icon.png: 200, PNG 180×180 (eigenes Icon: Schlüsselloch mit Abzeichen), byte-gleich, ohne Anmeldung',
    r.status === 200 && !r.headers.has('www-authenticate') && apple.equals(readFileSync(join(PROJEKT, 'apple-touch-icon.png'))) &&
      apple.readUInt32BE(0) === 0x89504e47 && apple.readUInt32BE(16) === 180 && apple.readUInt32BE(20) === 180, String(r.status));
  for (const d of [...SCHRIFTEN, 'OFL-Inter.txt', 'OFL-Outfit.txt']) {
    r = await fetch(url + '/fonts/' + d);
    const inhalt = Buffer.from(await r.arrayBuffer());
    g.pruefe(`/fonts/${d}: 200, byte-gleich, mit CSP und Cache-Header`,
      r.status === 200 && inhalt.equals(readFileSync(join(PROJEKT, 'fonts', d))) && r.headers.get('content-security-policy') === csp &&
      r.headers.get('cache-control') === 'public, max-age=604800' && (!d.endsWith('.woff2') || r.headers.get('content-type') === 'font/woff2'), String(r.status));
  }
  for (const p of ['/fonts/', '/fonts', '/fonts/gibts-nicht.woff2']) {
    r = await fetch(url + p);
    g.pruefe(`${p}: 404`, r.status === 404, String(r.status));
  }
  for (const p of ['/admin', '/admin/', '/admin/api/users', '/middleware.js', '/package.json', '/BERICHT.md', '/KURZANLEITUNG.html', '/tools/csp-hashes.mjs']) {
    r = await fetch(url + p, { method: p === '/admin/api/users' ? 'GET' : 'GET' });
    g.pruefe(`${p}: 404 (gibt es nicht bzw. wird nicht hochgeladen)`, r.status === 404 && !r.headers.has('www-authenticate'), String(r.status));
  }
  r = await fetch(url + '/admin/api/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  g.pruefe('POST /admin/api/action: 404', r.status === 404, String(r.status));
  return g;
}
