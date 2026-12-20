// Baut das minimale Mediabunny-Bundle (nur MP4 lesen + MP4 schreiben, ohne Neukodierung)
// und setzt es mit Lizenzhinweis zwischen <!--MP4REMUX:BEGIN--> und <!--MP4REMUX:END--> in index.html ein.
//
// Nur für Entwickler – die App selbst braucht weder Node noch dieses Skript.
// Vorbereitung (einmalig, in einem beliebigen leeren Ordner):
//   npm install mediabunny@1.65.2 esbuild
// Aufruf:
//   node tools/build-remux.mjs <Ordner mit node_modules>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.resolve(process.argv[2] || '.');
const req = createRequire(path.join(buildDir, 'package.json'));
const esbuild = req('esbuild');
const mbPkg = JSON.parse(readFileSync(path.join(buildDir, 'node_modules', 'mediabunny', 'package.json'), 'utf8'));

const result = await esbuild.build({
  entryPoints: [path.join(here, 'remux-entry.js')],
  absWorkingDir: buildDir,
  nodePaths: [path.join(buildDir, 'node_modules')],
  bundle: true, minify: true, format: 'iife', globalName: 'MP4Remux',
  target: ['chrome110', 'edge110'], platform: 'browser', legalComments: 'none', write: false,
});
const code = result.outputFiles[0].text.trim();
if (/<\/script/i.test(code)) throw new Error('Bundle enthält </script> – kann nicht inline eingebettet werden');

const banner = `/*!
 * Eingebettet: Mediabunny ${mbPkg.version} (Teilmenge: MP4-Demuxer, MP4-Muxer, Paket-Ein-/Ausgabe)
 * Copyright (c) ${mbPkg.author} und Mitwirkende – https://github.com/Vanilagy/mediabunny
 *
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Quellcode (unverändert, nur gebündelt und minifiziert): npm-Paket "mediabunny@${mbPkg.version}"
 * bzw. https://github.com/Vanilagy/mediabunny (Tag v${mbPkg.version}).
 * Bündelung: tools/build-remux.mjs + tools/remux-entry.js (eigener Code dieses Projekts).
 * Dieser Code wird nur lokal ausgeführt und baut keine Netzwerkverbindungen auf.
 */`;

const file = path.join(here, '..', 'index.html');
const html = readFileSync(file, 'utf8');
const re = /<!--MP4REMUX:BEGIN-->[\s\S]*?<!--MP4REMUX:END-->/;
if (!re.test(html)) throw new Error('Markierungen in index.html nicht gefunden');
const block = `<!--MP4REMUX:BEGIN-->\n<script id="mp4remux">\n${banner}\n${code}\n</script>\n<!--MP4REMUX:END-->`;
writeFileSync(file, html.replace(re, () => block));
console.log(`Eingebettet: ${(Buffer.byteLength(code) / 1024).toFixed(1)} KiB Code + ${Buffer.byteLength(banner)} B Lizenzhinweis`);
// Der eingebettete <script>-Block hat sich geändert → CSP-Hashes in vercel.json nachziehen
execFileSync(process.execPath, [path.join(here, 'csp-hashes.mjs')], { stdio: 'inherit' });
