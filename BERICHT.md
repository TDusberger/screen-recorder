# Bericht – Screen-Recorder öffentlich, ohne Anmeldung

Stand: 29.11.2026 · Adresse unverändert: https://screenrecorder.dusberger.com (Vercel, Auto-Deploy bei Push auf `master`).
Die Vorgeschichte (Aufbau der App, MP4/PowerPoint, Zugangsschutz, Nutzerverwaltung) steht in **BERICHT-alt.md**.

**Ausgangslage:** `git pull` ergab „Already up to date“. Der Arbeitsbaum war sauber, `master` stimmte mit `origin/master` überein (6494b0f). Es gab keine Abweichungen.

## 1. Was geändert wurde

| Bereich | Änderung |
|---|---|
| **Anmeldung entfernt** | `middleware.js` ist gelöscht: kein Basic Auth, keine Redis-Nutzerverwaltung, kein `/admin`. Es gibt **keine Middleware mehr**. `/admin` und `/admin/api/*` liefern 404. |
| `.vercelignore` | Positivliste: nur noch `index.html`, `KURZANLEITUNG.pdf` und `vercel.json` werden hochgeladen. `middleware.js` und `package.json` sind nicht mehr dabei. Ohne `package.json` gibt es auf Vercel weder Installation noch Build. |
| `package.json` | Neue Beschreibung (öffentlich, ohne Anmeldung, nicht hochgeladen). Sie dient nur noch den Tests: `npm test`, `npm run csp`, `npm run preview`. Entwicklungsabhängigkeiten wie in `dusberger-com`: `playwright-core` 1.65.1 und `@vercel/routing-utils` 6.6.1. |
| `vercel.json` (neu) | `framework: null`, kein Build. Sicherheits-Header und Cache-Regeln, siehe Abschnitt 2. |
| `tools/csp-hashes.mjs` (neu) | Berechnet die CSP-Hashes der Inline-Blöcke von `index.html` und trägt sie in `vercel.json` ein; mit `--check` prüft es nur. `build-guide.mjs` und `build-remux.mjs` rufen es automatisch auf. |
| `.gitattributes` (neu), `.gitignore` | LF-Zeilenenden überall. `tests/.tmp/` ist ausgeschlossen, doppelte Einträge sind entfernt. |
| **index.html** | Datenschutz-Dialog: kurzer Hinweis „Aufnahme entsteht ausschließlich lokal im Browser, nichts wird übertragen; Einstellungen nur im Browser, keine Cookies, kein Tracking“ plus Links auf https://www.dusberger.com/datenschutz/ und https://www.dusberger.com/impressum/. Upstash, Hosting-Details und „Verantwortlich …“ sind entfernt. Die Fußzeile hat jetzt „Datenschutz-Hinweis“ (Dialog), „Datenschutzerklärung“ und „Impressum“. Die Links öffnen in einem **neuen Tab**, damit eine laufende Aufnahme nicht verloren geht. Die 5 `style`-Attribute sind durch Klassen ersetzt (Voraussetzung für die strenge CSP). |
| **KURZANLEITUNG.html/.pdf** | Entfernt sind der Schritt „Benutzername und Passwort eingeben … Thorsten Dusberger“, die Fehlerhilfe-Zeile „Passwort wird nicht angenommen“ und die Zeile „Ansprechpartner bei Fragen“. SAP bleibt als Beispiel stehen. Die PDF ist mit `node tools/build-guide.mjs` neu erzeugt: **1 Seite**, A4. |
| **robots** | `<meta name="robots" content="noindex, nofollow">` bleibt **vorerst** in `index.html` und `KURZANLEITUNG.html` stehen. Es soll entfernt werden, sobald der Passwortschutz der Startseite www.dusberger.com abgeschaltet ist. |

**Auf Vercel überflüssig**, das Löschen übernimmst du:
- Umgebungsvariablen: `USERS` (Production), `KV_REST_API_URL`, `KV_REST_API_TOKEN`, `KV_REST_API_READ_ONLY_TOKEN`, `KV_URL`, `REDIS_URL` (Production und Preview).
- Die Upstash-Redis-Datenbank samt Verbindung im Vercel-Projekt (Storage → Upstash → Disconnect, danach die Datenbank bei Upstash löschen).

Ein neues Deployment ist dafür nicht nötig, weil nichts diese Variablen mehr liest. Lokal liegt noch `.env.local` mit heruntergeladenen Variablen. Ich habe sie nicht gelesen; sie ist von Git ausgeschlossen und kann gelöscht werden.

## 2. Header (vercel.json) und Begründung

Für alle Pfade gelten: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security: max-age=31536000`.
Cache: `/` und `/index.html` bekommen `no-cache`, `/KURZANLEITUNG.pdf` und `/fonts/…` bekommen `public, max-age=604800` (1 Woche; die Schriftdateien haben keinen Inhalts-Hash im Namen, daher nicht `immutable`).

### Content-Security-Policy
```
default-src 'none'; script-src 'sha256-…' 'sha256-…' 'sha256-…' 'sha256-…'; style-src 'sha256-…' 'sha256-…' 'sha256-…';
img-src data:; font-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```
| Direktive | Begründung |
|---|---|
| `default-src 'none'` | Grundsätzlich ist alles verboten. Es gibt keine externen Quellen, kein `connect-src` (die App sendet nichts), keine Worker, keine Frames. |
| `script-src` 4 Hashes | Die vier Inline-Skripte: Farbschema im Kopf (`farbschema.js` der gemeinsamen Kopfleiste, setzt nur die gespeicherte Wahl hell/dunkel, kein Aufblitzen), Mediabunny, die App und das Verhalten der gemeinsamen Kopfleiste (Menüs, Hell/Dunkel). **Kein `'unsafe-inline'`.** **Kein `'unsafe-eval'`**, weil geprüft ist, dass das Mediabunny-Bundle und die App weder `eval`, `new Function`, Worker, WebAssembly noch `fetch` nutzen. |
| `style-src` 3 Hashes | Die drei `<style>`-Blöcke (gemeinsame Kopfleiste, App und Anleitungsdialog). **Kein `'unsafe-inline'`**, weil die `style`-Attribute entfernt sind. Änderungen per JavaScript (`element.style…`) sind von der CSP ohnehin nicht betroffen. |
| `img-src data:` | Das Favicon ist als `data:`-SVG eingebettet. |
| `font-src 'self'` | Inter und Source Serif 4 unter `/fonts/` (selbst gehostet, wie www.dusberger.com; `.vercelignore` gibt `fonts/` frei). Seit Auftrag 04 die einzige `'self'`-Angabe. |
| `media-src blob:` | Die Videovorschau der fertigen Aufnahme nutzt `URL.createObjectURL`. Der Download per `blob:`-Link ist eine Navigation und fällt nicht unter die CSP. |
| `base-uri`, `form-action`, `frame-ancestors` = `'none'` | Kein `<base>`, keine Formulare, kein Einbetten in fremde Seiten. |

**Hashes sind hier sinnvoll und stabil:**
- Die Seite ist eine Einzeldatei; die Blöcke ändern sich nur bei bewussten Änderungen.
- `tools/csp-hashes.mjs` normalisiert Zeilenenden auf LF, genau wie der HTML-Parser des Browsers. Der Hash stimmt deshalb unabhängig von CRLF oder LF beim Auschecken.
- Die Build-Werkzeuge aktualisieren die Hashes automatisch.
- `npm test` prüft, dass `vercel.json` zu `index.html` passt.
- Eine Gegenprobe zeigt, dass ein falscher Hash die Skripte tatsächlich blockiert.

**Gemeinsame Kopfleiste (Auftrag 07):** Kopfleiste, Hell/Dunkel und Handy-Menü kommen aus `src/gemeinsam/kopf/` (Kopie aus `../dusberger-com`, dort pflegen und mit `npm run kopf-verteilen` verteilen; `src/` wird nicht hochgeladen). `npm run kopf-einbetten` setzt HTML, CSS, `farbschema.js` und das Verhalten (TypeScript ohne Typen, als IIFE) zwischen die Markierungen `<!--KOPF:…:BEGIN/END-->` in `index.html` und berechnet danach die Hashes neu; `npm run kopf-einbetten -- --check` prüft nur. `npm test` (tests/kopf.test.mjs) prüft Prüfsumme, Einbettungsstand und CSP-Struktur. Standard ist dunkel (unabhängig vom System).

**Wichtig:** Wer einen `<script>`- oder `<style>`-Block in `index.html` von Hand ändert, muss danach `npm run csp` ausführen. Sonst blockiert der Browser die Seite live. **Vor jedem Push `npm test` laufen lassen.** Ein Git-Pre-Commit-Hook mit `node tools/csp-hashes.mjs --check` wäre eine einfache Absicherung, ist aber nicht eingerichtet.

### Permissions-Policy
| Funktion | Einstellung | Grund |
|---|---|---|
| `display-capture` | `(self)` | Bildschirmaufnahme (`getDisplayMedia`) |
| `microphone` | `(self)` | Mikrofon (`getUserMedia`, Pegel, Geräteliste) |
| `fullscreen` | `(self)` | Vollbild-Knopf der Videovorschau |
| `camera` | `()` | Wird nicht benutzt; die Aufnahme funktioniert nachweislich ohne. |
| `autoplay` | `()` | Nicht nötig: Der Audio-Kontext startet nach dem ersten Klick (geprüft, Pegel misst). |
| `picture-in-picture` und alle übrigen (Standort, Zahlung, USB, Sensoren …) | `()` | Nicht benutzt. Die Liste entspricht der von `dusberger-com`, die Edge ohne Warnung akzeptiert. |

Die Header-Werte sind mit `@vercel/routing-utils` geprüft. Dabei fiel ein Fehler auf und wurde behoben: Das Muster `/(index\.html)?` trifft `/` **nicht**, weil die Bibliothek den ganzen Pfad optional macht. Deshalb stehen jetzt zwei Regeln da, `/` und `/index.html`.

## 3. Tests (`npm test`, Edge headless über Playwright)

Testserver: `tests/server.mjs`. Er übersetzt `vercel.json` mit `@vercel/routing-utils` und liefert nur die laut `.vercelignore` hochgeladenen Dateien aus, alles andere mit 404.

**Ergebnis: 77 bestanden, 0 fehlgeschlagen** (ca. 18 s).

| Testreihe | Ergebnis | Inhalt |
|---|---|---|
| vercel.json | 30/30 | kein Build, keine Middleware, Positivliste, CSP passt zu `index.html`, alle Direktiven, Permissions-Policy, Cache. `/admin`, `/admin/api/*`, `middleware.js`, `package.json`, `BERICHT.md` und `KURZANLEITUNG.html` liefern 404; nirgends `WWW-Authenticate`. |
| Seite | 28/28 | lädt ohne Anmeldung; Skripte und Stile laufen unter der CSP; **keine CSP-Verstöße, keine Konsolenfehler, keine externen Anfragen, nur 1 Anfrage**; Mikrofonpegel; Fußzeilen- und Dialog-Links zeigen auf `https://www.dusberger.com/…`; kein „Passwort/Benutzername/Ansprechpartner/Thorsten/Upstash/Anmeldung“ in `index.html`, `KURZANLEITUNG.html`, im angezeigten Text und **im PDF**. Die PDF-Textauslese ist gegengeprüft: Sie findet die Begriffe in der alten PDF. Dazu kommt die Gegenprobe mit falschem CSP-Hash. |
| Aufnahme | 19/19 | 6 s Testaufnahme mit automatisch erlaubter Bildschirmfreigabe und Test-Mikrofon: MP4 (H.264/AAC) → umgepackt → Download. Die Datei ist **nicht fragmentiert** (`ftyp → moov → mdat`), hat Index (`stss`), Dauer 6,05 s (Timer 6,07 s) und Keyframes ≤ 2,04 s. Die Vorschau lädt über `blob:`. Dieselbe Aufnahme funktioniert auch **lokal per `file://`**. |

Zusätzlich hat **PowerPoint 16** die in Edge headless entstandene Testaufnahme per COM eingefügt (Länge 5.993 ms; die Präsentation wurde nicht gespeichert).

Eine bekannte Ausnahme lassen die Tests zu: Edge headless meldet beim automatisch bestätigten `getDisplayMedia` „Permissions policy violation: camera is not allowed“. Das stammt von der Teststartoption, die Aufnahme funktioniert trotzdem. Siehe offene Punkte.

## 4. Nur im echten Browser prüfbar
- **Echte Bildschirmauswahl** im Dialog („Gesamter Bildschirm“, „Systemaudio teilen“) und der echte Klick auf **„Freigabe beenden“**.
- **Echter Ton:** Mikrofonqualität, Systemton, Echo, Synchronität.
- **Mauszeiger** im Video und Darstellung von **SAP-Dialogen/Popups**.
- **Konsole (F12) im echten Edge und Chrome** nach der Bildschirmauswahl: Erscheint „camera is not allowed“? Wenn ja, ist das harmlos. Wer die Meldung nicht will, kann `camera=(self)` setzen.
- **Nach dem Deployment** (`curl.exe -I https://screenrecorder.dusberger.com/` und `/KURZANLEITUNG.pdf`):
  - Kommen alle Header an, mit 200 ohne Anmeldung und 404 für `/admin`?
  - Ist `/vercel.json` abrufbar? Das ist unkritisch, weil die Datei nichts Geheimes enthält.

## 5. Offene Punkte
1. **robots-Meta-Tag** entfernen, sobald der Passwortschutz von www.dusberger.com abgeschaltet ist (in `index.html` und `KURZANLEITUNG.html`, danach `node tools/build-guide.mjs`).
2. **Vercel aufräumen:** Umgebungsvariablen und Upstash-Datenbank löschen (Abschnitt 1), lokal `.env.local`.
3. **Kamera-Meldung** im echten Browser prüfen (Abschnitt 4).
4. **Vor jedem Push `npm test`**, damit die CSP-Hashes zu `index.html` passen.
5. Die PDF wird mit **Chrome** erzeugt, weil `--print-to-pdf` in Edge auf diesem Rechner keine Datei schreibt (siehe BERICHT-alt.md).

Es wurde **nichts committet, gepusht oder deployt**. Außerhalb von `C:\Projekte\screen-recorder` wurde nichts geändert; `C:\Projekte\dusberger-com` wurde nur gelesen.

## Auftrag 08 – Feinheiten der Kopfleiste, Fußzeile am Fensterrand (20.12.2026)

- **Kopf-Modul neu eingebettet** (`npm run kopf-einbetten`, danach `npm run csp`): Aufklappmenü deckend, Name unter 430 px nur „Dusberger“ (ohne Auslassungspunkte), geplante Werkzeuge neutral grau mit Etikett „Bald“, mitlaufende Kopfleiste (`position: sticky`, beim Herunterscrollen ausgeblendet, beim Hochscrollen sofort deckend mit Trennlinie) und Knopf „Nach oben“. `src/gemeinsam/kopf/` ist unverändert die verteilte Kopie.
- **Fußzeile:** `body` war schon eine Flex-Spalte mit `min-height: 100vh`; neu ist zusätzlich `min-height: 100svh` (Handy ohne die ein- und ausfahrende Adressleiste). Bei kurzem Inhalt (Ansicht „Aufnahme“, 1920×950) steht die Fußzeile am unteren Fensterrand, sonst am Seitenende.
- **CSP:** nur neu berechnete Hashes (Kopfleisten-Skript, Kopfleisten-Stil, Stil der Seite), weiterhin 4 Skript- und 3 Style-Hashes, keine neuen Quellen, kein `'unsafe-inline'`.
- **Knopf „Nach oben“ verdeckt nichts:** Er liegt unter allen vier Dialogen und dem Countdown (z-index 14 gegenüber 50 bzw. oberster Ebene) und in keiner Scrollstellung über Pause, Mikrofon stumm, Stopp, Vorschau oder den Speichern-Knöpfen; am Seitenende über keinem Link der Fußzeile. Bei 1920×950 ist die Seite nur rund 100 px scrollbar – der Knopf (erst nach einer Fensterhöhe) erscheint dort nie; geprüft wird mit 1920×420 und auf dem Handy.
- **Tests:** neu `tests/feinheiten.test.mjs` (105 Prüfungen nach der Vorlage `dusberger-com/tests/feinheiten.test.mjs`); in `tests/seite.test.mjs` ist der kupferfarbene Knopf „Nach oben“ als erlaubte helle Fläche im dunklen Schema ergänzt. `npm test`: 262 bestanden, 0 fehlgeschlagen.
- **Behoben:** In der Fußzeile stand „©2026Thorsten Dusberger“ ohne Leerzeichen (`.fuss__copy` ist ein `inline-flex`-Container, die Leerzeichen um `<span id="jahr">` fielen weg). Die Zeile steht jetzt in einem eigenen `<span>`.
- **Offen (älter als Auftrag 08):** Bei 320 px ragt die Mikrofon-Pegelzeile (Lautstärke-Regler, `#micGainOut`) rund 37 px über den rechten Rand (waagrechtes Scrollen).
