# Screen-Recorder

Zum Ausprobieren: [screenrecorder.dusberger.com](https://screenrecorder.dusberger.com) – weitere Werkzeuge finden Sie auf [www.dusberger.com](https://www.dusberger.com).

Bildschirmvideos lokal im Browser aufnehmen und als MP4 speichern – unter
https://screenrecorder.dusberger.com. Alles läuft lokal; nichts wird übertragen. Technik, Tests und
Entscheidungen: [BERICHT.md](BERICHT.md).

## Lizenz und Haftung

Der eigene Quellcode dieses Werkzeugs steht unter der **MIT-Lizenz** (siehe [LICENSE](LICENSE)),
Copyright 2026 Thorsten Dusberger.

- Das Werkzeug wird **kostenlos** und **ohne Gewähr** bereitgestellt – ohne Zusicherung, dass es
  fehlerfrei ist oder für einen bestimmten Zweck taugt (siehe LICENSE).
- Es wird **nicht kommerziell** und außerhalb einer Geschäftstätigkeit bereitgestellt: keine
  Bezahlung, keine Werbung, kein Tracking, keine Gegenleistung in Form von Daten.
- Fremdbestandteile behalten ihre eigenen Lizenzen; die Texte stehen im Repository und in der
  ausgelieferten Seite unter „Lizenzen“:
  - Mediabunny 1.65.2 (Teilmenge, gebündelt und minifiziert) – Mozilla Public License 2.0. Der Block
    zwischen `<!--MP4REMUX:BEGIN-->` und `<!--MP4REMUX:END-->` in `index.html` steht unter der MPL 2.0,
    nicht unter der MIT-Lizenz; der unveränderte Quellcode ist das npm-Paket `mediabunny@1.65.2`
    (https://github.com/Vanilagy/mediabunny, Tag v1.65.2). Gebaut mit `tools/build-remux.mjs`.
  - Schriften Inter und Source Serif 4 – SIL Open Font License 1.1 (`fonts/OFL-*.txt`).
