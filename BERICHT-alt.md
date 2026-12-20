# Ergebnisbericht – Bildschirmaufnahme für Schulungsvideos

Stand: 07.11.2026, mit Nachtrag PowerPoint-Kompatibilität und Abschlussauftrag vom selben Tag · Datei: `index.html` (eine Datei, 308 KB, keine externen Abhängigkeiten, kein Netzzugriff zur Laufzeit)

Weitere Dateien und Ordner (für die App nicht nötig):
- `KURZANLEITUNG.html` und `KURZANLEITUNG.pdf`: Anleitung für Anwender auf einer DIN-A4-Seite (Abschnitt 8).
- `test\`: PowerPoint-Testpräsentation und zwei Testvideos. Per `.gitignore` ausgeschlossen, weil sie Bildschirmaufnahmen enthalten.
- `tools\`: Build-Skripte für die eingebettete Bibliothek (`build-remux.mjs`) und für die Anleitung (`build-guide.mjs`).

## Kurzfassung

Die App ist fertig und läuft per Doppelklick auf `index.html` in Chrome oder Edge, ohne Installation und ohne Adminrechte. Ein automatisierter Test in **Chrome 156** hat **29 von 29 Prüfungen** bestanden: Aufnahme als echte MP4 (H.264/AAC), Pause, Minimieren, Stopp über das Ende der Freigabe, Speichern und WebM-Fallback. Inzwischen sind **alle Testreihen auch in Edge 157 bestanden** (Abschnitt 9), einschließlich eines echten Minimierens über Windows.

Einige Punkte lassen sich nicht automatisch testen, vor allem der echte Klick auf „Freigabe beenden“, der echte Systemton und der Mauszeiger im Video. Dafür gibt es unten eine Checkliste.

---

## 1. Was umgesetzt ist

| Anforderung | Umsetzung |
|---|---|
| **Quelle wählen** | `getDisplayMedia` mit `displaySurface: "monitor"`. Der Dialog öffnet damit gleich auf „Gesamter Bildschirm“. Zusätzlich gesetzt: `cursor: "always"`, `selfBrowserSurface: "exclude"` (der eigene Tab wird nicht angeboten) und `surfaceSwitching: "exclude"`. |
| **Hinweis vor dem Start** | Ein Dialog erklärt vor der Auswahl: ganzen Bildschirm wählen, bei Bedarf „Systemaudio teilen“ anhaken, das Aufnahmefenster minimieren oder auf einen anderen Monitor schieben, mit „Freigabe beenden“ stoppen. Der Dialog lässt sich mit „Nicht mehr anzeigen“ abschalten. |
| **Prüfung nach der Auswahl** | Wurde nur ein **Fenster oder Tab** statt des ganzen Bildschirms gewählt oder fehlt der **Systemton**, obwohl er gewünscht war, erscheint ein Dialog mit Erklärung. Man kann dann „Neu auswählen“ oder „Trotzdem aufnehmen“. So entsteht keine unbrauchbare Aufnahme. |
| **Mikrofon** | Geräteauswahl mit deutschen Namen, Lautstärkeregler (0–300 %) und Pegelanzeige mit Spitzenwert sowie „zu laut“ / „sehr leise“. Die Pegelanzeige läuft vor und während der Aufnahme. Während der Aufnahme gibt es außerdem den Knopf „Mikrofon stumm“. Die Gerätewahl wird gespeichert, ein abgezogenes Headset wird gemeldet. |
| **Systemton** | Optional. Mikrofon und Systemton werden über Web Audio zu **einer** Tonspur gemischt. Fehlt der Systemton, erscheint der Hinweis „Systemaudio teilen anhaken, nur bei Gesamter Bildschirm“. Während der Aufnahme zeigt eine eigene Pegelanzeige den Systemton. |
| **Countdown** | 3 Sekunden, abbrechbar. Der Countdown steht auch im Tab-Titel, man kann also schon währenddessen minimieren. |
| **Steuerung** | Start, Pause/Fortsetzen und Stopp. Die Laufzeit wird groß angezeigt (Pausen werden nicht mitgezählt), dazu die bisherige Dateigröße. |
| **Laufzeit bei minimiertem Fenster** | Status und Zeit stehen im **Tab-/Fenstertitel** und sind damit auch in der Taskleiste zu sehen („● REC 00:12:34“, „❚❚ Pause“, „■ Aufnahme beendet – bitte speichern“). |
| **Format** | Bevorzugt MP4 mit H.264 und AAC. In Chrome 156 kommt `video/mp4;codecs=avc1.640028,mp4a.40.2` heraus (H.264 High Profile). Nur wenn MP4 nicht unterstützt wird, nimmt die App WebM (VP9/Opus) und zeigt einen gelben Hinweis, schon vor dem Start. |
| **Qualität** | Drei Stufen: Standard (30 Bilder/s, 5 Mbit/s), Hohe Schärfe (30 Bilder/s, 10 Mbit/s) und Kleine Datei (15 Bilder/s, 2 Mbit/s). Die Auflösung entspricht der des Bildschirms. |
| **Vorschau** | Videoplayer mit Angaben zu Dauer, Größe, Format und Auflösung. Bei WebM wird die fehlende Dauer für die Vorschau korrigiert. |
| **Speichern** | Über `showSaveFilePicker` mit dem Vorschlag „Videos“ als Ordner. Gibt es den Dialog nicht oder schlägt er fehl, wird die Datei automatisch als Download gespeichert. Der Knopf „In Downloads speichern“ ist immer zusätzlich da. |
| **Dateiname** | Vorbelegt ist `Schulung_JJJJ-MM-TT_HH-MM`. Das Titelfeld lässt sich vor der Aufnahme ändern. Wer den Titel nicht ändert, bekommt beim Start die aktuelle Uhrzeit eingesetzt. Nach dem Stopp kann man den Dateinamen nochmals ändern. Für Windows unzulässige Zeichen (`\ / : * ? " < > \|`) werden ersetzt. |
| **„Freigabe beenden“** | Beendet der Browser die Videospur, stoppt die Aufnahme sauber: Die letzten Daten werden übernommen, alle Spuren freigegeben, und Vorschau sowie Speichern werden angezeigt. Das klappt auch im minimierten oder pausierten Zustand und während des Countdowns. |
| **Minimieren** | Die App zeichnet direkt die Bildschirmspur auf, ohne Canvas oder Timer als Zwischenschritt. Deshalb läuft die Aufnahme weiter, wenn das Fenster minimiert oder verdeckt ist. Das ist getestet. |
| **Schutz vor Datenverlust** | Beim Schließen des Tabs während der Aufnahme oder mit einer ungespeicherten Aufnahme fragt der Browser nach. „Neue Aufnahme“ fragt ebenfalls nach, wenn noch nicht gespeichert wurde. |
| **PowerPoint-tauglich** | Nach dem Stopp wird die MP4 ohne Neukodierung in eine normale MP4 mit vollständigem Index umgepackt (siehe Abschnitt 6). Keyframes kommen spätestens alle 2 s, damit genaues Springen möglich ist. |
| **Datenschutz** | Es gibt keine Netzwerkzugriffe. Die Datei lädt nichts nach, enthält keine Fonts aus dem Netz und keine Analyse-Skripte. URLs kommen nur als Text vor: im Lizenzkommentar und in Fehlermeldungstexten der Bibliothek. Gespeichert werden nur Einstellungen im `localStorage`: Mikrofon, Lautstärke, Qualität, Haken bei Systemton und Mikrofon sowie „Hinweis nicht mehr zeigen“. |
| **Oberfläche** | Auf Deutsch, große Schrift (17 px), drei nummerierte Schritte und ein großer Startknopf. |

## 2. Was nicht umgesetzt ist (bewusst)

- **Kein Schnitt und keine Nachbearbeitung.** Man kann weder kürzen noch Teile entfernen. Mit Pause lassen sich Stellen vermeiden.
- **Keine globalen Tastenkürzel.** Eine Webseite kann keine Tasten abfangen, während SAP GUI im Vordergrund ist. Gestoppt wird über „Freigabe beenden“ oder das App-Fenster.
- **Keine Lautstärkeregelung für den Systemton.** Er wird mit 100 % eingemischt, nur das Mikrofon ist regelbar.
- **Keine Webcam-Einblendung, keine Mausklick-Hervorhebung, keine Zeichenwerkzeuge.**
- **Kein Zwischenspeichern während der Aufnahme.** Die Aufnahme liegt bis zum Speichern im Browser (siehe Grenzen). Darauf wurde **bewusst** verzichtet: Fortlaufend in die Zieldatei zu schreiben, ginge im Browser nur über `FileSystemWritableFileStream`. Dieser schreibt zunächst in eine temporäre Datei und übernimmt den Inhalt erst beim `close()` in die eigentliche Datei. Stürzt der Browser vorher ab, ist auch dort nichts gespeichert. Das wäre also kein Absturzschutz, nur mehr Aufwand. Hinzu kommt: Vor der Aufnahme müsste immer ein Speicherort abgefragt werden, und die fragmentierte Rohdatei müsste trotzdem noch für PowerPoint umgepackt werden. Stattdessen weist die App ab 20 Minuten darauf hin, in Abschnitten aufzunehmen (Abschnitt 8).

## 3. Bekannte Grenzen

1. **Mauszeiger.** Chrome und Edge ignorieren die Einstellung `cursor: "always"`, der Browser entscheidet selbst. Bei „Gesamter Bildschirm“ unter Windows wird der Zeiger normalerweise mit aufgenommen. Im automatischen Test meldete Chrome als Einstellung allerdings `cursor: "never"`; das lag an der Test-Quelle ohne echte Auswahl. **Bitte von Hand prüfen** (Checkliste Punkt 3).
2. **Systemton gibt es nur bei „Gesamter Bildschirm“** (oder bei Browser-Tabs). Aufgenommen wird dann der **gesamte** PC-Ton, also auch Benachrichtigungstöne von Teams, Outlook usw. Vorher Benachrichtigungen abschalten (Windows: „Nicht stören“).
3. **Echo.** Wer mit Lautsprechern statt Headset arbeitet und Systemton aufnimmt, hat PC-Töne unter Umständen doppelt im Video, einmal direkt und einmal über das Mikrofon. Empfehlung: Headset.
4. **Die Chrome/Edge-Leiste „… gibt Ihren Bildschirm frei“** ist ein eigenes kleines Fenster und kann **im Video zu sehen sein**. Man kann sie an den Rand ziehen. „Ausblenden“ entfernt sie, danach lässt sich aber nicht mehr über die Leiste stoppen, sondern nur noch über das App-Fenster (Taskleiste) und den Knopf **Stopp**.
5. **Nur ein Monitor.** Bei mehreren Monitoren wird genau der gewählte aufgenommen. Bildschirm wechseln während der Aufnahme geht nicht.
6. **Aufnahme liegt im Browser-Speicher.** Bis zum Speichern ist die Aufnahme nur im Browser. Stürzt der Browser ab oder wird der Tab geschlossen, ist sie verloren. Chrome lagert große Datenmengen auf die Festplatte aus. Bei „Standard“ entstehen grob 40 MB pro Minute; bei bewegtem Inhalt kann es mehr werden, bei ruhigen SAP-Masken deutlich weniger (im Test etwa 4–5 MB pro Minute). Für sehr lange Aufnahmen über etwa 1–2 Stunden empfiehlt sich, in mehreren Teilen aufzunehmen.
7. **~~MP4 aus dem Browser ist eine „fragmentierte“ MP4.~~** Das ist inzwischen behoben, siehe Abschnitt 6. Es bleibt eine Grenze: Beim Umpacken liegt die Aufnahme kurzzeitig **zweimal im Arbeitsspeicher**. Bei sehr großen Aufnahmen (mehrere GB) kann das fehlschlagen. Dann bietet die App die Originaldatei mit Hinweis zum Speichern an.
8. **Windows N/KN-Editionen** haben ohne das „Media Feature Pack“ keinen AAC- bzw. H.264-Encoder. Dann bietet der Browser kein MP4 an, und die App nimmt automatisch WebM auf und zeigt einen Hinweis.
9. **Titelanzeige bei minimiertem Fenster.** Chrome drosselt Timer in Hintergrund-Tabs. Die Zeit im Tab-Titel wird deshalb anfangs etwa jede Sekunde aktualisiert, nach 5 Minuten im Hintergrund unter Umständen nur noch einmal pro Minute. **Die Aufnahme selbst ist davon nicht betroffen**, nur die Anzeige.
10. **Mikrofon-Berechtigung bei `file://`.** Chrome merkt sich die Freigabe für lokale Dateien nicht immer und fragt dann bei jedem Öffnen neu. Auch die gespeicherten Einstellungen gelten nur für genau diesen Speicherort der Datei. Wird `index.html` verschoben, sind sie weg. **Bei der veröffentlichten Seite (`https://`) entfällt das:** Dort merkt sich der Browser die Mikrofon-Freigabe für die Adresse dauerhaft, und die Einstellungen gelten für diese Adresse, unabhängig von einem Dateispeicherort.
11. **Mikrofon zwischen Stopp und Speichern.** Seit dem Abschlussauftrag wird das Mikrofon **nach dem Speichern** freigegeben. Zwischen Stopp und Speichern bleibt es noch aktiv, damit bei „Neue Aufnahme“ ohne Speichern nicht neu gefragt werden muss. Wird die Aufnahme gar nicht gespeichert, bleibt es an, bis der Tab geschlossen oder der Haken „Mikrofon aufnehmen“ entfernt wird.
12. **Geschützte Inhalte.** Inhalte, die Windows schützt, erscheinen im Video schwarz oder gar nicht: UAC-Abfragen („Möchten Sie zulassen …“), manche Anmeldedialoge und DRM-Videos.
13. **Andere Browser.** Firefox nimmt nur WebM auf und bietet unter Windows keinen Systemton an. Safari wurde nicht berücksichtigt.
14. **Testschnittstelle.** In der Seite steht ein kleines Objekt `window.__recorder` für die automatischen Tests. Es sendet nichts nach außen. Es **bleibt drin**, weil alle Testreihen es brauchen: Sie lesen damit Zustand, Aufnahmedaten und Mikrofonstatus aus und verkürzen die 20-Minuten-Schwelle.

## 4. Was getestet wurde

**Statisch:** Die JavaScript-Syntax wurde mit Node.js geprüft. Die Datei lädt nichts von außen. URLs stehen nur als Text im Lizenzkommentar und in Fehlermeldungen.

**Automatischer End-to-End-Test** in einem echten Chrome-Fenster (156.0.8078.76), gesteuert über das DevTools-Protokoll, mit Test-Mikrofon und automatisch gewähltem Bildschirm. Ergebnis: **29/29 bestanden**, keine JavaScript-Fehler in der Konsole.

| Test | Ergebnis |
|---|---|
| MP4 wird erkannt, Titel ist vorbelegt, `showSaveFilePicker` ist unter `file://` verfügbar | ✔ |
| Mikrofonliste und Pegelanzeige vor und während der Aufnahme | ✔ |
| Hinweisdialog vor dem Start, Countdown von 3 s (gemessen 2,96–2,98 s) | ✔ |
| Pause und Fortsetzen, Status im Tab-Titel | ✔ |
| **Fenster minimiert** (visibility = hidden): Die Aufnahme lief weiter, die Datenmenge wuchs | ✔ |
| Datei: echte MP4 (`ftyp`, `avc1`, `mp4a`), 1920×1080, Videodauer 10,69 s bei 10,65 s Laufzeit (die Pause ist korrekt herausgeschnitten), Tonspur vorhanden und nicht stumm | ✔ |
| Speichern über einen nachgebildeten Speichern-Dialog: Dateiname bereinigt (`Test: SAP/Buchung?` wird zu `Test_ SAP_Buchung_.mp4`), alle Bytes geschrieben | ✔ |
| Speichern-Dialog schlägt fehl: automatischer Wechsel zum Download-Link | ✔ |
| **Ende der Freigabe im minimierten Zustand**: gültige Datei, Hinweis „über Freigabe beenden gestoppt“ | ✔ (nachgestellt, siehe unten) |
| Abbruch im Countdown: Freigabe wird beendet, zurück zur Vorbereitung | ✔ |
| WebM-Fallback (MP4 künstlich abgeschaltet): WebM-Datei mit Hinweis, Vorschau mit korrekter Dauer | ✔ |
| Prüfdialog bei fehlendem Systemton und bei Fenster statt Bildschirm, „Neu auswählen“ führt zurück | ✔ (nachgestellt) |
| Übergebene Einstellungen: `displaySurface: monitor`, `cursor: always`, `systemAudio: include` | ✔ |

**Was davon nachgestellt ist:** Den echten Klick auf „Freigabe beenden“ kann man nicht automatisieren. Der Test hat stattdessen genau das ausgelöst, was der Browser dabei tut: die Videospur beenden und das Ereignis `ended` senden. Ebenso wurden „kein Systemton“ und „Fenster gewählt“ durch Veränderung der gelieferten Spur nachgebildet.

**Edge 157:** Inzwischen ebenfalls 29/29 bestanden, siehe Abschnitt 9.

## 5. Was du manuell testen musst

Stand nach dem Abschlussauftrag. Automatisch erledigt und deshalb nicht mehr aufgeführt sind:
- MP4-Format, Pause, Minimieren und Speichern
- Einfügen in PowerPoint (per COM, auch mit deiner echten Aufnahme)
- vollständiger Index und Keyframes alle 2 s
- Mikrofon-Freigabe nach dem Speichern
- 20-Minuten-Hinweis (mit verkürzter Schwelle)
- einseitiges PDF

Edge ist inzwischen ebenfalls automatisch getestet (Abschnitt 9). Offen ist nur noch, was echte Hardware oder echte Bedienung braucht. Am besten mit einem echten SAP-GUI-Vorgang von 1–2 Minuten, in dem Browser, den die Anwender nutzen werden:

1. [ ] **Echter Durchlauf mit dem echten Mikrofon:** `index.html` öffnen, aufnehmen, stoppen, speichern. Bisher liefen alle Tests mit dem Test-Mikrofon des Browsers. Ist die Stimme gut verständlich?
2. [ ] **Mauszeiger:** Im fertigen Video ist der Mauszeiger zu sehen.
3. [ ] **Auswahl-Dialog:** Er öffnet auf dem Reiter „Gesamter Bildschirm“, und „Systemaudio teilen“ wird angeboten.
4. [ ] **Systemton echt:** Den Haken bei Systemton setzen, „Systemaudio teilen“ **nicht** anhaken: Der Prüfdialog erscheint. Danach noch einmal **mit** Haken: Der Systemton-Pegel schlägt aus, und der Ton ist im Video.
5. [ ] **SAP mit Dialogen und Popups** (z. B. F4-Hilfe, Meldungsfenster) bei minimiertem App-Fenster: Alles ist im Video.
6. [ ] **Echter Klick auf „Freigabe beenden“** im minimierten Zustand. Danach das App-Fenster öffnen: Vorschau ist da, mit dem Hinweis „Aufnahme beendet über Freigabe beenden“. Der Test hat das nur nachgestellt.
7. [ ] **Mikrofon-Symbol des Browsers:** Nach „Speichern …“ verschwindet die Anzeige „Mikrofon wird verwendet“ in der Adressleiste bzw. Taskleiste. Nach „Neue Aufnahme“ erscheint sie wieder, und der Pegel läuft.
8. [ ] **Medienwiedergabe:** Gespeicherte Datei öffnen und auf die Zeitleiste klicken. Sprünge landen höchstens etwa 2 s neben der Klickstelle. Schnelltest: `test\Testaufnahme_umgepackt.mp4` im Vergleich zu `…_original_fragmentiert.mp4`.
9. [ ] **Ziel-System** (LMS, SharePoint, Stream o. ä.): Die Datei wird angenommen. Ton synchron zum Bild, Stimme gut verständlich.
10. [ ] **Freigabe-Leiste im Video?** Falls ja und es stört: an den Rand ziehen oder „Ausblenden“ (dann über das App-Fenster stoppen).
11. [ ] **Echte lange Aufnahme** (20–30 Min.):
    - Nach 20 Minuten erscheint der Hinweis „Lange Aufnahme …“ in der App. Im Tab-Titel kann es bei minimiertem Fenster bis zu etwa einer Minute später sein, siehe Grenze 9.
    - „Video wird vorbereitet …“ erscheint kurz, danach lässt sich speichern.
    - Die Dateigröße ist akzeptabel.
12. [ ] **Mehrere Monitore:** Das App-Fenster auf dem anderen Monitor erscheint nicht im Video.
13. [ ] **Hohe Bildschirmskalierung** (125 % / 150 %): Text im Video scharf genug? Sonst „Hohe Schärfe“ wählen.
14. [ ] **Firmen-PC ohne Adminrechte:** Gruppenrichtlinien können Bildschirmaufnahme oder Mikrofon sperren (`ScreenCaptureAllowed`, `AudioCaptureAllowed`). Dann erscheint eine Fehlermeldung.
15. [ ] **Kurzanleitung:**
    - `KURZANLEITUNG.pdf` auf einem echten Drucker in Schwarz-Weiß ausdrucken.
    - Von einer Person ohne Vorkenntnisse durchspielen lassen: Ist jeder Schritt verständlich?
    - Die Ansprechpartner-Zeile ausfüllen oder entfernen.
    - Prüfen, ob der Dialog „Anleitung“ in der App gut lesbar ist. Dass er sich öffnet und vollständig ist, ist in Chrome und Edge getestet.
16. [ ] **Zugangsschutz nach dem ersten Deployment auf Vercel** (Abschnitt 10, „Prüfung nach dem Deployment“): Ohne Anmeldung erscheint die Passwortabfrage, auch für das PDF. Mit gültigen Daten öffnet sich die App, und die Aufnahme funktioniert über `https://`. Nach Sperren eines Nutzers und neuem Deployment kommt dieser nicht mehr hinein.

## 6. PowerPoint-Kompatibilität (Nachtrag)

### Problem
PowerPoint meldete beim Einfügen „PowerPoint kann kein Video aus der gewählten Datei einfügen“. In der Windows-App „Medienwiedergabe“ funktionierte das Springen auf der Zeitleiste nicht.

### Ursache (vor dem Umbau geprüft und bestätigt)
Geprüft wurden deine beiden Aufnahmen `Schulung_2026-11-07_16-32.mp4` und `…_16-34.mp4` aus dem Download-Ordner, mit ffprobe 4.0.2 und einem eigenen Box-Parser:

| Merkmal | Befund |
|---|---|
| Struktur | `ftyp` → `moov` (leer, 1.222 B) → **9 bzw. 12 `moof`/`mdat`-Fragmente**, dazu eine `mvex`-Box |
| `moov` | steht am Anfang, enthält aber **keinen Index**: Dauer im `mvhd` = 0, `stts`/`stsz` ohne Einträge, **keine `stss`-Keyframe-Tabelle** |
| Codecs | H.264 High (1920×1080) + AAC-LC 48 kHz Stereo, also PowerPoint-kompatibel |

Die Vermutung trifft also zu. Die Codecs sind in Ordnung, nur der **Container** ist fragmentiert. Chrome schreibt so, weil MediaRecorder während der Aufnahme fortlaufend Stücke ausgibt und den Index am Ende nicht nachträgt. PowerPoint und die Zeitleiste der Medienwiedergabe brauchen aber den vollständigen Index im `moov`.

### Lösung
- **Umpacken nach dem Stopp, ohne Neukodierung:** Die Pakete beider Spuren werden 1:1 in eine normale MP4 übernommen. Danach steht `moov` mit vollständigem Index am Dateianfang („faststart“), gefolgt von **einem** `mdat`.
- **Bibliothek:** Mediabunny 1.65.2, eingebettet in `index.html`. Genutzt wird nur die Low-Level-Schnittstelle (Pakete lesen, Pakete schreiben). Damit ist technisch ausgeschlossen, dass neu kodiert wird, und der gesamte Konvertierungs- und Encoder-Teil der Bibliothek entfällt.
- **Anzeige während des Umpackens:** „Video wird für PowerPoint vorbereitet … xx %“ mit Fortschrittsbalken. Speichern ist so lange gesperrt, der Tab-Titel zeigt „Video wird vorbereitet …“.
- **Wenn das Umpacken fehlschlägt:** Die Originaldatei bleibt speicherbar. Ein gelber Hinweis sagt dann, dass sie möglicherweise nicht in PowerPoint funktioniert und das Vorspulen nicht überall geht.
- **WebM:** Dieser Weg bleibt unverändert. Die Hinweise sagen jetzt zusätzlich, dass WebM nicht in PowerPoint eingefügt werden kann.
- **Keyframe-Abstand:** siehe unten.

### Größe der eingebetteten Bibliothek
| | Größe |
|---|---|
| Mediabunny komplett (`mediabunny.min.mjs`) | 723 KB |
| **Eingebettete Teilmenge** (MP4 lesen + MP4 schreiben, mit esbuild auf das Nötige reduziert) | **236 KB** (gezippt 64 KB) |
| Lizenzkommentar | 0,7 KB |
| `index.html` gesamt | 300 KB |

Den größten Anteil haben der MP4-Demuxer (54 KB), die Codec-Beschreibungen (28 + 20 KB) und der MP4-Muxer (25 KB). Neu erzeugen lässt sich das Bundle mit `node tools/build-remux.mjs <Ordner mit npm install mediabunny@1.65.2 esbuild>`. Das Skript setzt Code und Lizenzhinweis zwischen die Markierungen `<!--MP4REMUX:BEGIN/END-->`.

### ⚠ Lizenz: MPL-2.0, nicht MIT
Mediabunny steht laut `package.json` und `LICENSE` **nicht unter MIT, sondern unter der Mozilla Public License 2.0**. Die MPL-2.0 erlaubt die Einbettung in eine eigene Datei, auch für interne oder kommerzielle Nutzung. Der eigene Code der App bleibt davon unberührt. Pflichten bei Weitergabe:
- Der MPL-Hinweis muss erhalten bleiben. Er ist als Kommentar eingebettet.
- Empfänger müssen erfahren, wo der Quellcode der verwendeten Mediabunny-Dateien zu bekommen ist. Der Kommentar nennt dafür npm `mediabunny@1.65.2` und das GitHub-Repository.

Änderungen an Mediabunny selbst wurden nicht vorgenommen. Wenn MPL-2.0 bei euch nicht freigegeben ist, wäre die Alternative ein eigener, kleiner MP4-Umpacker (geschätzt 10–20 KB). Der ist aber nicht umgesetzt.

### Keyframe-Abstand
| Aufnahme | Keyframes | Abstand Ø | Abstand max. |
|---|---|---|---|
| Deine Aufnahme 16-32 (35,9 s) | 9 | 4,39 s | **7,41 s** |
| Deine Aufnahme 16-34 (54,6 s) | 12 | 4,60 s | **7,69 s** |
| Testaufnahme, App ohne Einstellung (20 s) | 4 | 5,05 s | 5,06 s |
| **Testaufnahme, App mit Einstellung (20 s)** | 10 | **2,02 s** | **2,06 s** |

**Auswirkung des alten Werts:** Player springen in der Regel zum letzten Keyframe vor der gewünschten Stelle. Bei bis zu 7,7 s Abstand landet ein Sprung also bis zu 7 s zu früh, oder der Player braucht spürbar länger, weil er ab dem Keyframe hochrechnen muss.

**Änderung:** Den Abstand kann man beim Umpacken nicht ändern, ohne neu zu kodieren. Man kann ihn aber **ohne Neukodierung bereits beim Aufnehmen** festlegen: Dafür gibt es die MediaRecorder-Option `videoKeyFrameIntervalDuration: 2000`. Chrome 156 hält sie nachweislich ein, der gemessene Höchstwert ist 2,06 s. Die Datei wurde dadurch um etwa **1,7 % größer**, weil der Encoder die eingestellte Bitrate trotzdem einhält. Die Option ist deshalb jetzt in der App aktiv. Ältere Browser ohne diese Option ignorieren sie, dann gilt wieder der alte Abstand.

Ein Hinweis zu Pausen ohne Bewegung: Chrome liefert bei völlig unverändertem Bildschirm kaum neue Bilder. Ein Keyframe entsteht dann erst mit dem nächsten Bild, und der Abstand kann in solchen Standbild-Phasen über 2 s liegen. Beim Springen fällt das nicht auf, weil dort ohnehin dasselbe Bild steht.

### Testergebnis
| Prüfung | Ergebnis |
|---|---|
| Umgepackte Datei laut Box-Parser | `ftyp@0` → `moov@28` → `mdat@15476`, **0 `moof`, kein `mvex`** |
| ffprobe: Index vollständig | `nb_frames` = 402 (Video) / 940 (Audio). Beim Original steht hier `N/A`, weil der Index fehlt. |
| Keyframe-Tabelle `stss` | vorhanden, 10 Einträge. ffprobe zählt dieselben Keyframes: 0,00 / 2,04 / 4,05 / … / 18,23 s |
| Dauer | 20,14 s (Timer der App: 20,11 s), im `mvhd` korrekt eingetragen |
| Ton | AAC-LC-Spur vorhanden, 20,06 s; dekodiert nicht stumm (Test aus dem ersten Bericht) |
| Keine Neukodierung | Paketzahl identisch, `mdat`-Nutzdaten byte-genau gleich groß wie im Original |
| Springen in der Vorschau (Chrome) | auf 15 s gesprungen, `seeked`-Ereignis kam |
| Dauer des Umpackens | 25–35 ms für 20 s Video; 65 ms für deine 15,7-MB-Aufnahme |
| Fortschrittsanzeige / Speichern gesperrt | angezeigt (0 % → 100 %), Speichern währenddessen gesperrt |
| Fehlerfall (Umpacken scheitert, simuliert) | Hinweis erscheint, Original ist speicherbar, Format zeigt „Original, nicht aufbereitet“ |
| Deine beiden echten Aufnahmen | lassen sich fehlerfrei umpacken: 830/1.678 bzw. 1.178/2.555 Pakete, Dauer 35,86 bzw. 54,55 s |
| Alle bisherigen Tests (Abschnitt 4) | weiterhin **29/29 bestanden** |

**PowerPoint 16.0 über COM** (`Slides.AddSlide` + `Shapes.AddMediaObject2`, eingebettet, nicht verknüpft):

| Datei | Ergebnis |
|---|---|
| `test\Testaufnahme_umgepackt.mp4` | ✔ eingefügt, `MediaFormat.Length` = 20.136 ms |
| `test\Testaufnahme_original_fragmentiert.mp4` | ✘ „PowerPoint cannot insert the file you specified“. Das ist dein Fehler und bestätigt die Ursache. |
| Deine Aufnahme 16-32, umgepackt | ✔ eingefügt, 35.857 ms. Diese Folie wurde danach gelöscht, damit deine Bildschirminhalte nicht in `test\` liegen. |

Die Präsentation liegt unter `test\PowerPoint-Test.pptx`: Folie 1 mit eingebettetem Video, Folie 2 mit der Fehlermeldung. Die Testvideos sind Aufnahmen **deines Bildschirms** während des Tests. Bei Bedarf bitte ansehen und löschen, bevor der Ordner weitergegeben wird.

Was hier noch von Hand zu prüfen ist, steht gesammelt in der Checkliste in Abschnitt 5.

## 7. Tipps für die Aufnahme (für Anwender)

- Vorher **„Nicht stören“** in Windows einschalten und unnötige Programme mit Benachrichtigungen schließen.
- Ein **Headset** statt Lautsprecher verwenden.
- Bei sehr hoher Bildschirmauflösung (4K) werden die Dateien groß. Für Schulungsvideos reicht oft ein Monitor mit Full HD.
- Die ausführliche Anleitung für Anwender steht in `KURZANLEITUNG.pdf` und in der App unter „Anleitung“.

## 8. Abschlussauftrag

### Änderungen
| Punkt | Umsetzung |
|---|---|
| **1. Mikrofon freigeben** | Nach erfolgreichem Speichern werden alle Mikrofon-Spuren gestoppt, egal ob über „Speichern …“ oder „In Downloads speichern“. Damit endet die Anzeige „Mikrofon wird verwendet“. Schlägt das Speichern fehl, bleibt das Mikrofon an. „Neue Aufnahme“ fordert das Mikrofon wieder an, die Pegelanzeige startet erneut. Gerätewahl und Lautstärke bleiben erhalten, weil sie in der Oberfläche und im `localStorage` stehen. |
| **2. Hinweis bei langer Aufnahme** | Ab **20 Minuten reiner Aufnahmezeit** (Pausen zählen nicht, Konstante `LONG_REC_MS`) erscheint unter der Aufnahmeanzeige ein blauer Hinweis: „Lange Aufnahme – Tipp: in Abschnitten aufnehmen. Das Video liegt bis zum Speichern nur im Browser. Die Aufnahme läuft weiter.“ Der Tab-Titel lautet dann z. B. „● REC 00:20:01 · Lange Aufnahme – Tipp: in Abschnitten aufnehmen“. Die Aufnahme läuft unverändert weiter. Jede neue Aufnahme beginnt ohne Hinweis. |
| **3a. KURZANLEITUNG.html** | Eine A4-Seite (`@page { size: A4 }`), Schwarz-Weiß-tauglich (keine Farben, Nummern als Kreise mit Rand, Tabelle mit Linien), kurze Sätze ohne Technikbegriffe. Inhalt: 5 nummerierte Schritte, Tipps, Fehlerhilfe als Tabelle „Problem / Lösung“ mit 4 Zeilen, Zeile für einen Ansprechpartner. |
| **3b. KURZANLEITUNG.pdf** | Wird mit `node tools/build-guide.mjs` erzeugt. Das Skript prüft automatisch, dass das PDF genau eine Seite hat. **Edge 157 hat bei `--print-to-pdf` auf diesem Rechner stillschweigend keine Datei geschrieben**, mit `--headless` und `--headless=new` gleichermaßen, ohne Richtlinie und ohne Fehlermeldung. Deshalb nimmt das Skript **Chrome im Headless-Modus** und Edge nur als zweite Wahl. |
| **3c. Anleitung in der App** | Knopf **„📖 Anleitung“** oben rechts, öffnet einen Dialog. Er lässt sich über „Schließen“, die Esc-Taste oder einen Klick daneben schließen. **Inhalt wird nur einmal gepflegt:** in `KURZANLEITUNG.html` zwischen `<!--GUIDE:BEGIN-->` und `<!--GUIDE:END-->`. `tools/build-guide.mjs` kopiert diesen Block unverändert in `index.html` und erzeugt danach das PDF. Nach jeder Änderung an der Anleitung also einmal das Skript ausführen. Die App bleibt eine einzelne Datei. |
| **4. Aufräumen** | Die `.gitignore` gab es schon, mit `test/`. Sie wurde um einen Kommentar und `node_modules/` ergänzt. Geprüft: Keine Datei aus `test/` ist im Repository eingecheckt, und `git check-ignore` bestätigt die Ausnahme. Es wurde nichts committet. `window.__recorder` **bleibt**, weil alle drei Testreihen es brauchen (Abschnitt 3, Grenze 14). |

### Testergebnisse (Chrome 156, automatisch)
| Testreihe | Ergebnis |
|---|---|
| Grundfunktionen (Abschnitt 4) | **29/29** bestanden |
| Umpacken und PowerPoint-Vorbereitung (Abschnitt 6) | **9/9** bestanden (inkl. deiner zwei echten Aufnahmen) |
| Frische Aufnahme mit ffprobe / Box-Parser | nicht fragmentiert, `stss` vorhanden, 402 Video- und 939 Audio-Frames, 10 Keyframes, max. Abstand 2,06 s |
| Frische Aufnahme in PowerPoint (COM) | eingefügt, Länge 20.077 ms |
| **Neu: Mikrofon, Langzeit-Hinweis, Anleitung** | **17/17** bestanden, siehe unten |
| Kurzanleitung als PDF | 1 Seite, A4 (595 × 842 pt), visuell geprüft: nichts abgeschnitten, auch die letzte Zeile ist auf der Seite |
| Konsole | in keinem Lauf JavaScript-Fehler |

Die 17 neuen Prüfungen im Einzelnen:
- Die Schwelle steht im Code auf 20 Minuten (1.200.000 ms).
- Für den Test wurde sie über `window.__recorder.state.longRecMs` auf 4 s verkürzt. Nach dem Neuladen steht sie nachweislich wieder auf 20 Minuten, die Datei selbst wurde dafür nicht geändert.
- 2 s Aufnahme plus 4,5 s Pause ergeben **keinen** Hinweis, die Pause zählt also nicht. Nach weiteren 3 s Aufnahme erscheint der Hinweis in der App, und der Titel lautet „● REC 00:00:04 · Lange Aufnahme – Tipp: in Abschnitten aufnehmen – Bildschirmaufnahme“.
- Die Aufnahme läuft nach dem Hinweis weiter, die Datenmenge wächst.
- Das Mikrofon ist während der Aufnahme und nach dem Stopp aktiv.
- **Nach „Speichern …“: 0 von 2 Mikrofon-Spuren aktiv.** Auch nach „In Downloads speichern“ sind alle Spuren beendet.
- „Neue Aufnahme“: Das Mikrofon ist wieder aktiv. Es ist **dasselbe Gerät** wie vorher gewählt (Gerätekennung von Auswahl und Spur identisch), die **Lautstärke steht noch auf 150 %**, auch im Audio-Graph, und die Pegelanzeige misst wieder.
- Eine neue Aufnahme startet ohne den alten Hinweis.
- Der Knopf „Anleitung“ ist sichtbar und öffnet einen Dialog mit 5 Schritten und 4 Fehlerhilfe-Zeilen. Der Dialog lässt sich schließen.

**Nicht automatisch prüfbar:** ob das Mikrofon-Symbol in der Browser-Oberfläche wirklich verschwindet. Getestet wurde, dass alle Mikrofon-Spuren beendet sind; daran knüpft der Browser seine Anzeige. Das steht als Punkt 7 in der Checkliste.

## 9. Edge 157 (Nachtrag)

Alle automatischen Testreihen sind in **Microsoft Edge 157.0.4341.42** gelaufen, mit derselben `index.html` wie in Chrome:

| Testreihe | Edge 157 |
|---|---|
| Grundfunktionen (Abschnitt 4) | **29/29** bestanden: MP4 `avc1.640028,mp4a.40.2`, Video 10,65 s bei 10,62 s Laufzeit, Ton nicht stumm, Speichern, WebM-Fallback, Prüfdialog, Countdown 2,98 s |
| Umpacken und PowerPoint-Vorbereitung (Abschnitt 6) | **9/9** bestanden, auch mit deinen zwei echten Aufnahmen. Vorschau: Sprung auf 15 s klappt |
| Abschlussauftrag (Abschnitt 8) | **17/17** bestanden: Mikrofon-Freigabe nach dem Speichern, Gerät und Lautstärke bleiben erhalten, 20-Minuten-Hinweis, Anleitung |
| **Echtes Minimieren über Windows** | **6/6** bestanden, siehe unten |
| Edge-Aufnahme mit ffprobe / Box-Parser | nicht fragmentiert, `stss` vorhanden, 244 Video- und 571 Audio-Frames, Dauer 12,19 s bei 12,23 s Laufzeit, Keyframes max. 2,04 s auseinander |
| Edge-Aufnahme in PowerPoint (COM) | eingefügt, Länge 12.189 ms |
| Konsole | keine JavaScript-Fehler |

**Echtes Minimieren:** Beim Test stellte sich heraus, dass Edge den Minimieren-Befehl der Teststeuerung (DevTools-Protokoll) ignoriert; das Fenster blieb im Zustand `normal`. Der Minimieren-Test aus Abschnitt 4 hat in Edge also nicht wirklich minimiert, obwohl er „bestanden“ meldete. Deshalb gibt es einen eigenen Test, der das Edge-Fenster über Windows minimiert, wie ein Klick auf den Strich oben rechts:
- Das Fenster ist minimiert, die Seite meldet `hidden`.
- Die Aufnahme lief in 8 s von 300 KB auf 766 KB weiter, und der Tab-Titel zeigte „● REC 00:00:11“.
- Das Ende der Freigabe im minimierten Zustand führte zu einer sauberen Datei, und das Umpacken lief ebenfalls minimiert durch.

In Chrome war das Minimieren über die Teststeuerung wirksam: Dort meldete die Seite `hidden`.

**PDF mit Edge:** `--print-to-pdf` schreibt in Edge 157 auf diesem Rechner weiterhin keine Datei (Abschnitt 8). Für die App selbst spielt das keine Rolle.

## 10. Zugangsschutz auf Vercel

### Was umgesetzt ist
| Datei | Zweck |
|---|---|
| `middleware.js` | Vercel Routing Middleware. Verlangt HTTP Basic Auth für **alle** Pfade. Es gibt bewusst keinen `matcher`; laut Vercel-Doku läuft die Middleware dann auf jeder Anfrage, auch auf statische Dateien wie das PDF. Keine Abhängigkeiten, kein Build-Schritt. |
| `package.json` | Nur `"type": "module"`, keine Abhängigkeiten. Laut Vercel-Doku nötig, damit eine `middleware.js` mit `export default` ohne Framework als ES-Modul läuft. |
| `.vercelignore` | Positivliste erweitert: Hochgeladen werden jetzt `index.html`, `KURZANLEITUNG.pdf`, `middleware.js` und `package.json`, sonst nichts. |
| `.gitignore` | Ergänzt um `.vercel/` und `.env*`. `vercel link` und `vercel env pull` legen dort Dateien ab, `.env`-Dateien enthalten die Passwörter im Klartext. |
| `KURZANLEITUNG.html/.pdf` | Schritt 2 ergänzt um „Beim ersten Öffnen Benutzername und Passwort eingeben (erhalten Sie von Thorsten Dusberger). Der Browser kann sie sich merken.“ Die Fehlerhilfe hat eine neue Zeile „Passwort wird nicht angenommen“ → „Wenden Sie sich an Thorsten Dusberger.“ **Zusätzlich angepasst:** Der erste Satz von Schritt 2 sprach nur vom Doppelklick auf `index.html`. Er lautet jetzt „Öffnen Sie den Link zum Aufnahme-Programm in Edge oder Chrome. Haben Sie die Datei „index.html“, genügt ein Doppelklick darauf.“ Damit alles auf eine Seite passt, wurde die Schrift von 9,6 auf 9,2 pt und der Rand von 11 auf 10 mm verkleinert. Ergebnis: weiterhin genau eine Seite, visuell geprüft. Die App zeigt im Dialog denselben Text, über `tools/build-guide.mjs` übernommen. |

### Verhalten
- **Zugangsdaten:**
  - Sie kommen **nur** aus der Umgebungsvariable `USERS` im Format `name1:passwort1,name2:passwort2`.
  - Im Code, in Git und in diesem Bericht steht kein Passwort.
  - Der Name endet am ersten `:`. Das Passwort darf `:` enthalten, aber **kein Komma**, weil das Komma die Einträge trennt.
  - Leerzeichen am Anfang und Ende eines Eintrags werden entfernt.
  - Einträge ohne Namen oder ohne Passwort werden ignoriert.
  - Umlaute funktionieren, weil die Antwort `charset="UTF-8"` mitschickt.
- **Fail closed:** Fehlt `USERS`, ist sie leer oder enthält sie keinen gültigen Eintrag, wird **jede** Anfrage mit 401 abgewiesen. Zusätzlich steht ein Hinweis im Vercel-Funktionslog: „Zugangsschutz: Umgebungsvariable USERS fehlt oder ist leer …“.
- **Abweisung:**
  - Status `401` mit `WWW-Authenticate: Basic realm="Schulungsvideo", charset="UTF-8"`.
  - Dazu eine kurze deutsche Seite: „Zugang nur mit Benutzername und Passwort. Bitte an Thorsten Dusberger wenden.“
  - Außerdem `Cache-Control: no-store`.
  - Auch unbekannte Pfade bekommen ohne Anmeldung 401. So verrät die Seite nicht, welche Dateien es gibt.
- **Zeitkonstanter Vergleich, ohne Abhängigkeiten:**
  - Name und Passwort werden gemeinsam per SHA-256 (Web Crypto) gehasht.
  - Die 32-Byte-Hashes werden Byte für Byte per XOR verglichen, ohne vorzeitigen Abbruch.
  - Es werden immer **alle** Einträge geprüft, auch nach einem Treffer.
  - Die Antwortzeit verrät daher weder, wie viele Zeichen stimmen, noch, ob es einen Namen gibt. Gemessen: falsches Passwort 142 µs, unbekannter Name 140 µs.
- **Lokal unverändert:** `index.html` per Doppelklick braucht kein Passwort. Die Middleware wirkt nur auf Vercel. Die App-Tests über `file://` bestehen weiterhin (29/29 und 17/17 in Chrome).

### Tests
`npx vercel dev` habe ich **nicht** ausgeführt. Die Vercel-CLI ist auf dem Rechner zwar angemeldet, aber der Projektordner ist nicht verknüpft (kein `.vercel/`). `vercel dev` hätte als Erstes eine Verknüpfung angelegt und je nach Antwort ein neues Projekt in deinem Vercel-Konto erstellt. Das wollte ich nicht ungefragt tun. Stattdessen läuft ein Node-Testskript (Node 24, gleiche Web-APIs wie die Vercel-Node-Laufzeit) in zwei Teilen:
- **Direkt gegen die exportierte Funktion:** 24 Prüfungen.
- **Über einen lokalen HTTP-Server, der Vercel nachbildet:** erst die Middleware, dann die statische Datei, und nur die Dateien aus der `.vercelignore`-Positivliste. 9 Prüfungen.

Ergebnis **33/33 bestanden**, mit ausgedachten Testzugängen, die nur im Testskript außerhalb des Projekts stehen:

| Fall | Ergebnis |
|---|---|
| Ohne Zugangsdaten | 401, `realm="Schulungsvideo"`, deutsche Seite, `no-store` |
| Falsches Passwort / unbekannter Name / Passwort eines anderen Nutzers / falsche Groß-/Kleinschreibung / leeres Passwort | jeweils 401 |
| Richtige Daten | wird durchgelassen. Über HTTP: **200**, die App wird ausgeliefert |
| Passwort mit `:`, Name und Passwort mit Umlauten | wird durchgelassen |
| **PDF** ohne Daten / mit richtigen Daten | **401** / **200** mit echtem PDF (`%PDF-`, `application/pdf`) |
| `USERS` **leer**, **fehlt**, nur Leerzeichen und Kommas, Eintrag ohne Passwort | jeweils **401**, auch mit sonst gültigen Daten, auch für das PDF |
| Kaputter Header (kein Base64), anderes Schema (`Bearer`), Base64 ohne `:`, überlanger Header | 401, keine Ausnahme |
| Unbekannter Pfad ohne / mit Anmeldung | 401 / 404 |

**Was lokal nicht prüfbar ist:** ob Vercel die Datei tatsächlich als Middleware erkennt, ob „nichts zurückgeben“ dort wie erwartet zur Datei durchreicht und ob `process.env.USERS` in der Middleware ankommt. Das prüft man einmal nach dem ersten Deployment.

Zum Durchreichen: Die Vercel-Doku zeigt es in Beispielen, beschreibt es aber nicht ausdrücklich. Ausdrücklich dokumentiert ist `next()` aus `@vercel/functions`; das wäre eine Abhängigkeit mit Installationsschritt. Sollte das Durchreichen nicht klappen, gibt es einen Fehler statt freiem Zugang.

### Prüfung nach dem Deployment
Mit deiner Vercel-Adresse statt `<adresse>`:

    curl -I https://<adresse>/                             # erwartet: HTTP 401 + www-authenticate: Basic realm="Schulungsvideo"
    curl -I https://<adresse>/KURZANLEITUNG.pdf            # erwartet: HTTP 401
    curl -I -u <name> https://<adresse>/                   # fragt das Passwort ab; erwartet: HTTP 200
    curl -I -u <name> https://<adresse>/KURZANLEITUNG.pdf  # erwartet: HTTP 200, content-type: application/pdf

`-u <name>` ohne Passwort fragt dieses verdeckt ab, so landet es nicht im Befehlsverlauf. Unter Windows-PowerShell `curl.exe` statt `curl` schreiben. Danach die Adresse im Browser öffnen: Die Anmeldeabfrage erscheint, und nach der Anmeldung läuft die App mit Aufnahme und Speichern.

### Nutzer verwalten
Alle Nutzer stehen in **einer** Variable `USERS`. Anlegen, Ändern und Sperren heißt daher immer: **die komplette Liste neu setzen und danach neu deployen.**

> **Wichtig:** Laut Vercel-Doku gelten Änderungen an Umgebungsvariablen **nur für neue Deployments**: „Any change you make to environment variables are not applied to previous deployments, they only apply to new deployments.“ Ohne neues Deployment gelten weiter die alten Zugangsdaten, auch für gesperrte Nutzer.

**Format der Liste:** `name1:passwort1,name2:passwort2,…`. Kein Komma im Passwort, keine Leerzeichen am Anfang oder Ende eines Passworts. Produktionsvariablen speichert Vercel standardmäßig als **„Secret“** (nur schreiben, nicht wieder anzeigen). Die aktuelle Liste lässt sich im Dashboard deshalb nicht mehr ablesen. **Pflege die Liste daher an einem sicheren Ort**, etwa in einem Passwortmanager, und gib bei jeder Änderung die vollständige neue Liste ein.

**Variante A: Vercel-Dashboard**
1. vercel.com → dein Projekt → **Settings** → **Environment Variables**.
2. *Erstmalig:* **Add New** → Key `USERS`, Value die Liste, Environment **Production** (bei Bedarf auch Preview), Typ **Secret** → **Save**.
3. *Nutzer anlegen:* Eintrag `USERS` → **Edit** → vollständige Liste mit dem neuen Eintrag eingeben → **Save**.
4. *Passwort ändern:* wie 3, nur den Eintrag des Nutzers mit neuem Passwort.
5. *Nutzer sperren:* wie 3, Eintrag des Nutzers weglassen.
6. **Neu deployen:** **Deployments** → oberstes Production-Deployment → Menü **⋯** → **Redeploy**.

**Variante B: CLI** (im Projektordner; `npx` lädt die CLI bei Bedarf, oder global mit `npm i -g vercel`)

    npx vercel link                          # einmalig: Ordner mit dem Vercel-Projekt verknüpfen (legt .vercel/ an, ist in .gitignore)
    npx vercel env ls production             # vorhandene Variablen anzeigen (ohne Werte von Secrets)
    npx vercel env add USERS production      # erstmalig anlegen; fragt den Wert ab
    npx vercel env update USERS production   # Nutzer anlegen/ändern/sperren: fragt die komplette neue Liste ab
    npx vercel --prod                        # neu deployen (lädt nur die 4 Dateien aus der .vercelignore-Positivliste)

- Falls `env update` in deiner CLI-Version fehlt: `npx vercel env rm USERS production --yes`, danach `npx vercel env add USERS production`.
- Den Wert **nicht** per `echo … | vercel env add` übergeben, sonst steht die Passwortliste im Befehlsverlauf.

**Zum Sperren gut zu wissen:**
- Nach dem neuen Deployment wird **jede** Anfrage des gesperrten Nutzers abgewiesen, auch wenn sein Browser die Daten gespeichert hat.
- Eine bereits geöffnete App läuft in diesem Browserfenster bis zum Neuladen weiter. Sie braucht nach dem Laden keinen Server mehr.
- Alle Daten bleiben ohnehin lokal.

**Preview-Deployments:** Ist `USERS` nur für Production gesetzt, sind Vorschau-Deployments komplett gesperrt (fail closed). Wer sie nutzen will, legt `USERS` zusätzlich für **Preview** an.

### Grenzen des Zugangsschutzes
- **Kein Schutz gegen Durchprobieren:** Es gibt keine Sperre nach mehreren Fehlversuchen. Bitte lange, zufällige Passwörter vergeben (z. B. 16+ Zeichen aus dem Passwortmanager).
- **Kein Abmelden:** Bei Basic Auth gibt es keinen „Abmelden“-Knopf. Der Browser schickt die Daten, bis er geschlossen wird oder man sie in den Browser-Einstellungen löscht.
- **Nur über HTTPS sicher:** Die Daten werden bei jeder Anfrage nur Base64-kodiert mitgeschickt. Vercel liefert immer über HTTPS aus, daher ist das unkritisch.
- **Gemeinsame Liste:** Alle Nutzer haben denselben Zugriff. Es gibt keine Rollen.

## 11. Veröffentlichung (Vercel, private Seite)

### Änderungen
| Punkt | Umsetzung |
|---|---|
| **Kurzanleitung** | Schritt 2 lautet jetzt „Öffnen Sie den Link zum Aufnahme-Programm in Edge oder Chrome. Tipp: als Favorit speichern.“ Eine konkrete Adresse wird nicht genannt. Die Fehlerhilfe „Aufnahme lässt sich nicht starten“ heißt jetzt „Link in Edge oder Chrome öffnen (nicht im Internet Explorer oder Firefox).“, der Hinweis auf eine mögliche Sperre durch die IT bleibt. Die Ansprechpartner-Zeile heißt „Ansprechpartner bei Fragen: Thorsten Dusberger“. App und PDF wurden per `node tools/build-guide.mjs` aktualisiert. **Das PDF hat weiterhin genau 1 Seite (A4)**, visuell geprüft, nichts abgeschnitten. |
| **Datenschutz-Dialog** | Unauffälliger Link „Datenschutz“ in der Fußzeile der App, öffnet einen Dialog. Schließen geht über „Schließen“, die Esc-Taste oder einen Klick daneben. Inhalt, jeweils als eigener Punkt: Aufnahmen nur im eigenen Browser und auf dem eigenen PC, keine Inhalte werden übertragen; Hosting bei Vercel Inc. mit technisch notwendigen Zugriffsdaten (IP-Adresse, Zeitpunkt, Browser) in Server-Protokollen; Zugang mit Benutzername und Passwort, die bei jedem Aufruf nur geprüft, nicht protokolliert werden (Ergänzung); Einstellungen nur lokal (`localStorage`), keine Cookies, keine Analyse- oder Tracking-Dienste; verantwortlich Thorsten Dusberger, private, nicht geschäftliche Seite. |
| **Zwei App-Texte präzisiert** | Sie hätten dem Datenschutzhinweis widersprochen, weil beim Aufruf über Vercel Zugriffsdaten anfallen. Unterzeile: „Es werden keine ~~Daten~~ **Aufnahmen** an einen Server gesendet.“ Fußzeile: „Läuft vollständig im Browser (Chrome oder Edge). Keine Installation, ~~keine Datenübertragung~~ **Aufnahmen werden nicht übertragen**.“ |
| **Suchmaschinen** | `<meta name="robots" content="noindex, nofollow">` in `index.html` und `KURZANLEITUNG.html`. Zusätzlich setzt `middleware.js` bei jeder 401-Antwort den Header `X-Robots-Tag: noindex` (Ergänzung). Ohne Anmeldung kommt ohnehin niemand an Seite oder PDF; ein PDF kann kein Meta-Tag tragen, dort wirkt also der Zugangsschutz. |
| **Grenze 10** (Abschnitt 3) | Ergänzt: Bei der veröffentlichten Seite (`https://`) entfällt das Problem mit der Mikrofon-Freigabe und dem Speicherort. |

**Zur Aussage „nicht protokolliert“:** Die Middleware schreibt nur dann etwas ins Log, wenn `USERS` fehlt, und auch dann nur diesen Hinweis, nie Namen oder Passwörter. Was Vercel selbst in seinen Request-Logs festhält (Pfad, Status, IP-Adresse, Zeitpunkt usw.), liegt außerhalb dieses Codes. Nach Vercels Beschreibung gehören Request-Header wie `Authorization` nicht dazu. Ich habe das aber nicht selbst nachgeprüft; ein Blick ins Log nach dem ersten Deployment klärt es.

**Zur Aussage „keine Cookies“:** Die App und die Middleware setzen keine Cookies. Auf **Preview**-Deployments kann Vercel für seine eigene Vorschau-Werkzeugleiste bzw. Deployment Protection Cookies setzen. Auf der Production-Adresse ist das ohne aktivierte Vercel-Funktionen nicht der Fall.

### Weitere Stellen mit „Datei öffnen/Doppelklick“
- **Kurzanleitung:** Es gibt keine weitere Stelle mehr. „Der Titel wird der Name der Datei“ in Schritt 2 meint die Videodatei und bleibt.
- **Bericht:** Nur vermerkt, nicht geändert, weil diese Stellen die lokale Nutzung beschreiben, die weiterhin funktioniert:
  - Kurzfassung („läuft per Doppelklick auf `index.html`“)
  - Abschnitt 3 Grenze 10 (jetzt ergänzt)
  - Abschnitt 4 (Tests unter `file://`)
  - Abschnitt 5 Punkt 1 („`index.html` öffnen“). Für die veröffentlichte Seite bedeutet das: den Link öffnen.
  - Abschnitt 10 („Lokal unverändert … per Doppelklick“)

### Testergebnisse (Chrome 156, App über `file://`)
| Testreihe | Ergebnis |
|---|---|
| Grundfunktionen (Abschnitt 4) | **29/29** bestanden |
| Umpacken und PowerPoint-Vorbereitung (Abschnitt 6) | **9/9** bestanden |
| Abschlussauftrag (Abschnitt 8) **plus Datenschutz** | **22/22** bestanden. Neu: Link sitzt sichtbar in der Fußzeile; Dialog öffnet mit allen 11 geprüften Pflichtformulierungen; schließt über „Schließen“ und über Esc; `robots`-Meta-Tag gesetzt. Außerdem enthält die Anleitung in der App jetzt 5 Fehlerhilfe-Zeilen. |
| Middleware (Abschnitt 10) | **36/36** bestanden. Neu: `X-Robots-Tag: noindex` bei der 401-Antwort, direkt geprüft sowie über HTTP für `/` und für das PDF |
| Kurzanleitung als PDF | 1 Seite, A4 |
| Konsole | in keinem Lauf JavaScript-Fehler |

Die App funktioniert lokal über `file://` unverändert: Alle App-Testreihen laufen genau so, ohne Passwortabfrage. Es wurde **nichts committet und nichts deployt**.

## 12. Fehlerbehebung Umgebungsvariable

### Symptom
Nach dem ersten Deployment lief die Middleware: 401 mit `realm="Schulungsvideo"` und `X-Robots-Tag`. Jede Anfrage loggte aber „Umgebungsvariable USERS fehlt oder ist leer“, obwohl `vercel env ls` die Variable `USERS` zeigte (Typ Secret, Production). Ein Redeploy mit `--force` half nicht.

### Ursache
**Die Variable kommt an. Ihr Wert hat aber nicht das erwartete Format `name:passwort`.** Die ursprüngliche Log-Meldung war irreführend: Sie erschien bei *jedem* Fall „keine gültigen Nutzer“, auch wenn `USERS` gesetzt war.

Belege aus der vorübergehenden Diagnose auf Vercel. Geloggt wurden nur Laufzeit, Schlüssel und Strukturmerkmale, **keine Werte, keine Teile davon, keine Längen**.

| Merkmal (Production-Deployment) | Ergebnis |
|---|---|
| Laufzeit | `nodejs 26.13.0` |
| `VERCEL_ENV` / `VERCEL_TARGET_ENV` | `production` / `production` |
| Schlüssel `USERS` in `process.env` | **vorhanden**, Typ `string`, **nicht leer** |
| Einträge nach Komma-Trennung | **1** |
| davon mit gültigem `:` (Name und Passwort nicht leer) | **0** |
| enthält überhaupt einen Doppelpunkt `:` | **nein** |
| enthält Komma / Semikolon / `=` / Anführungszeichen / Zeilenumbruch / Vollbreiten-Doppelpunkt | jeweils nein |

Der gespeicherte Wert ist also **ein einzelner Eintrag ohne Doppelpunkt**, es fehlt die Trennung zwischen Benutzername und Passwort. Vermutlich wurde nur das Passwort eingetragen, oder der Doppelpunkt ging bei der Eingabe verloren. Die Middleware findet keinen gültigen Nutzer und sperrt korrekt alles (fail closed).

**Was es nicht war:**
- **Laufzeit:** Laut Vercel-Doku ist die Standardlaufzeit für Routing Middleware Node.js („TypeScript and JavaScript Routing Middleware runs on the Node.js runtime by default.“, https://vercel.com/docs/routing-middleware). Das Deployment zeigt die Middleware entsprechend als Node.js-Funktion (λ), und die Diagnose bestätigt `nodejs`.
- **Einsetzen der Werte beim Bündeln:** Für Middleware oder Edge ist das nicht dokumentiert. Laut Doku liest man Variablen mit `process.env` („You can use `process.env` to access Environment Variables.“, https://vercel.com/docs/functions/runtimes/edge). Ein Einsetzen beim Bauen beschreibt die Doku nur für Next.js-Variablen mit `NEXT_PUBLIC_`.
- **Secret-Typ:** Für Secret-Variablen ist keine Einschränkung zur Laufzeit dokumentiert (https://vercel.com/docs/environment-variables/sensitive-environment-variables), und die Diagnose zeigt, dass der Wert ankommt.
- **Falsches Ziel (Preview statt Production):** Die Doku warnt: „To create a Production Deployment, push a commit to the Production Branch … or run `vercel --prod`.“ Ohne `--prod` entsteht ein Preview-Deployment, das nur Preview-Variablen bekommt. Hier war es aber nachweislich `production`.

### Lösung
**Im Code**, alles in `middleware.js`:
- `export const config = { runtime: 'nodejs' };` ist jetzt **ausdrücklich** gesetzt. Laut Getting-Started-Doku ist das auch ohne Framework zulässig: „The `runtime` config is optional and defaults to `nodejs`.“ (https://vercel.com/docs/routing-middleware/getting-started). Am Verhalten ändert das nichts, es macht die Laufzeit nur eindeutig.
- **Präzise Log-Meldung ohne Werte**, einmal pro Funktionsinstanz statt bei jeder Anfrage:
  - `USERS` fehlt oder ist leer → „Umgebungsvariable USERS fehlt oder ist leer …“
  - `USERS` ist gesetzt, aber ohne gültigen Eintrag → „USERS ist gesetzt, enthält aber keinen gültigen Eintrag im Format name:passwort (mehrere mit Komma getrennt) …“
- **Fail closed** ist unverändert: In beiden Fällen wird jede Anfrage mit 401 abgewiesen.
- **Die vorübergehende Diagnose ist wieder entfernt.** Im Code ist kein Diagnose-Log mehr vorhanden, das ist geprüft.

**Bei dir (notwendig):** `USERS` im richtigen Format neu setzen und neu deployen, siehe Abschnitt 10 „Nutzer verwalten“:

    npx vercel@latest env update USERS production    # vollständige Liste eingeben: name1:passwort1,name2:passwort2
    npx vercel@latest --prod

Format-Check vor dem Speichern:
- Jeder Eintrag hat genau die Form `Benutzername:Passwort`.
- Mehrere Einträge werden mit Komma getrennt, ohne Anführungszeichen.
- Ein Passwort darf kein Komma enthalten.

### Durchgeführte Deployments und Prüfungen
Mit deiner Freigabe habe ich dreimal deployt (`npx vercel@latest --prod`, CLI 65.12.1), jeweils als Ziel **production**, Alias `screen-recorder-alpha-five.vercel.app`:

| # | Deployment | Inhalt | Prüfung |
|---|---|---|---|
| 1 | `screen-recorder-k1255n33p-…` | Laufzeit-Diagnose | `curl.exe -I` ohne Daten: `/` und `/KURZANLEITUNG.pdf` → **401**, `realm="Schulungsvideo"`, `X-Robots-Tag: noindex`. Log: siehe Tabelle oben (Laufzeit, Schlüssel vorhanden) |
| 2 | `screen-recorder-4kdg8t96b-…` | zusätzlich Strukturmerkmale | `/` → **401**. Log: 1 Eintrag, kein Doppelpunkt |
| 3 | `screen-recorder-l2i1dt3im-…` | **Diagnose entfernt**, präzise Meldung | `/` und PDF → **401** mit `realm` und `X-Robots-Tag`. Log: „USERS ist gesetzt, enthält aber keinen gültigen Eintrag im Format name:passwort …“; Status Ready |

**Lokale Tests:** Der Middleware-Test besteht mit **37/37**. Neu ist der Fall aus der Produktion (`USERS` ohne Doppelpunkt → 401). Zugangsdaten habe ich nicht verwendet und nicht erfragt. Der Test mit echten Zugangsdaten (Erwartung 200) steht bei dir aus, **nachdem `USERS` korrigiert und neu deployt ist**.

**Nicht angefasst:**
- Die `.env.local`, die im Projektordner liegt (vermutlich von `vercel link` bzw. `vercel env pull`), habe ich nicht gelesen. Sie ist durch `.gitignore` von Git ausgeschlossen und wird durch die Positivliste in `.vercelignore` nicht hochgeladen.
- Es wurde nichts committet.

## 13. Favicon

### Änderungen
- **Symbol:** Ein kräftig blauer Monitor (`#1f5fbf`) mit weißer Bildfläche und rotem Aufnahme-Punkt (`#e3241b`) in der Mitte, dazu ein Standfuß aus zwei Balken. Gezeichnet auf einem 32×32-Raster mit Linien von mindestens 3 px. So bleiben bei 16×16 noch etwa 1,5 px Rahmen und ein Punkt von rund 5 px Durchmesser. Der Hintergrund ist transparent.
- **Sichtbarkeit:** Geprüft per Vorschau in 16, 32 und 64 px auf sechs Hintergründen von Weiß über Grau bis Schwarz, dazu in einer nachgebildeten hellen und dunklen Tab-Leiste. Auf hellem Grund trägt der blaue Rahmen, auf dunklem Grund die weiße Bildfläche. Der rote Punkt ist in allen Fällen klar erkennbar.
- **`index.html`:** `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,…">` steht im `<head>` direkt nach dem `<title>`, als SVG mit URL-Kodierung (419 Zeichen). Es gibt **keine zusätzliche Datei**, deshalb bleiben `.vercelignore` und `middleware.js` unverändert. Weil die Seite selbst ein Symbol angibt, braucht sie keine eigene `favicon.ico`-Datei.
- **`KURZANLEITUNG.html`:** dasselbe `<link>` im `<head>`, **außerhalb** des Blocks `GUIDE:BEGIN/END`. Es landet also weder im Dialog der App noch im Ausdruck.
- **`KURZANLEITUNG.pdf`:** bleibt unverändert, die committete Fassung. Ein Favicon gehört nicht zur Druckansicht. `tools/build-guide.mjs` hatte das PDF zwar neu erzeugt, mit identischem Inhalt (1 Seite, keine Bilder) und nur anderen internen Zeitstempeln. Damit kein überflüssiger Unterschied live geht, wurde die committete Datei wiederhergestellt.
- **Immer dasselbe Symbol:** Es wechselt nicht mit dem Aufnahmezustand. Den Zustand zeigt weiterhin nur der Tab-Titel.

### Testergebnisse (Chrome 156, App über `file://`)
| Testreihe | Ergebnis |
|---|---|
| Grundfunktionen (Abschnitt 4) | **29/29** bestanden |
| Umpacken und PowerPoint-Vorbereitung (Abschnitt 6) | **9/9** bestanden |
| Abschluss, Datenschutz und **Favicon** (Abschnitte 8, 11, 13) | **27/27** bestanden, davon 5 neue Favicon-Prüfungen, siehe unten |
| Middleware (Abschnitte 10, 12) | **37/37** bestanden |
| Kurzanleitung als PDF | 1 Seite |
| Konsole | keine JavaScript-Fehler |

Die neuen Favicon-Prüfungen:
1. Genau **ein** `<link rel="icon">`, im `<head>`, Typ `image/svg+xml`, als `data:`-URL.
2. **Chrome lädt und dekodiert das Symbol.** Dafür wird es in ein Canvas gezeichnet und Pixel für Pixel geprüft: Mitte rot (227, 36, 27), Rahmen blau (31, 95, 191), Bildfläche weiß, Ecke transparent.
3. `KURZANLEITUNG.html` hat dasselbe Symbol im `<head>`, und es fehlt im Anleitungsblock.
4. Das Symbol ist **während der Aufnahme** unverändert.
5. Das Symbol ist **nach Stopp und Speichern** unverändert.

**Nicht automatisch prüfbar:** wie das Symbol in der echten Tab-Leiste von Chrome und Edge aussieht. Die Teststeuerung sieht die Browser-Oberfläche nicht. Geprüft wurde, dass Chrome die Grafik korrekt dekodiert; dazu kommt die visuelle Vorschau in Tab-Größe. Ein kurzer Blick nach dem nächsten Deployment genügt.

Es wurde **nichts committet, gepusht oder deployt**. Hinweis: Das Projekt ist mit GitHub verbunden, jeder Push geht sofort live.

## 14. Nutzerverwaltung

### Aufbau
| Teil | Umsetzung |
|---|---|
| **Wo** | Alles in `middleware.js` (739 Zeilen, ohne Abhängigkeiten, ohne Build). Die Admin-Seite `/admin`, die Liste `/admin/api/users` und die Aktionen `/admin/api/action` liefert direkt die Middleware aus. **Bewusst eine einzige Datei:** Das ist die einzige Form, die auf Vercel nachweislich korrekt gebündelt und ausgeliefert wurde (Abschnitt 12). Bei sofortigem Live-Gang wollte ich kein Risiko mit weiteren Modulen eingehen. Deshalb ist `.vercelignore` **unverändert**: weiterhin eine Positivliste mit `index.html`, `KURZANLEITUNG.pdf`, `middleware.js` und `package.json`. `BERICHT.md`, `tools/` und `test/` werden nicht hochgeladen. |
| **Rollen** | **Admins** sind nur die Einträge aus `USERS`. Sie werden wie bisher zeitkonstant per SHA-256 geprüft, ohne Redis, und funktionieren daher auch bei einem Redis-Ausfall (Notzugang). **Nutzer** liegen in Upstash Redis. Ist Redis nicht erreichbar, nicht konfiguriert oder das Token falsch, bekommen Nutzer **401** (fail closed). Im Log steht dann „Nutzerdatenbank nicht verfügbar (Grund)“, wobei der Grund nur ein fester Begriff ist (z. B. `HTTP 503`, `Zeitüberschreitung`), nie ein Wert. Namen aus `USERS` lassen sich nicht anlegen, auch nicht in anderer Groß-/Kleinschreibung. |
| **Redis** | Zugriff über die Upstash-REST-API per `fetch` (`/pipeline`, Bearer-Token aus `KV_REST_API_URL`/`KV_REST_API_TOKEN`, Zeitlimit 2,5 s). **Hash `sr:users`:** Feld = Name, Wert = JSON `{v, name, alg:"PBKDF2-SHA256", iter, salt, hash, locked, created}`. **Hash `sr:lastused`:** Feld = Name, Wert = `JJJJ-MM-TT`. „Zuletzt genutzt“ steht getrennt vom Datensatz. So kann das Schreiben des Datums nie eine gleichzeitige Sperre überschreiben. |
| **Passwörter** | PBKDF2-SHA256 über Web Crypto, **150.000 Iterationen** (im Datensatz gespeichert, Mindestwert 100.000 wird beim Lesen geprüft), eigener 16-Byte-Salt je Nutzer, 32-Byte-Hash. Eine Prüfung dauert lokal etwa 20 ms. Klartext wird nie gespeichert und nie geloggt. Erzeugte Passwörter haben 16 Zeichen aus 56 Zeichen, ohne `0 O o 1 l I`, gleichverteilt per `crypto.getRandomValues` mit Verwerfen. Das ergibt etwa 93 Bit Zufall. |
| **Namen** | 2–32 Zeichen, `a–z 0–9 . - _`. Sie werden beim Anlegen **und** beim Anmelden klein geschrieben. |
| **Zwischenspeicher** | Je Funktionsinstanz höchstens **60 s**: (1) alle Nutzer plus „zuletzt genutzt“, mit **2 Befehlen** geladen; (2) erfolgreiche Passwortprüfungen. Der Schlüssel für (2) ist SHA-256 aus Name, Passwort, Salt und Hash. Ein neues Passwort ändert Salt und Hash, damit ist der Schlüssel ungültig. Die Sperre wird bei jeder Anmeldung am (≤ 60 s alten) Datensatz geprüft. **Neues Passwort, Sperre und Löschen greifen deshalb spätestens nach 60 s**, auf der Instanz, die die Admin-Aktion ausführt, sofort. |
| **Zeitverhalten** | Unbekannte Namen, ungültige Namen und Admin-Namen mit falschem Passwort laufen über **dieselben Schritte** wie bekannte Namen: Die Liste kommt aus dem Speicher, und es wird gegen einen Dummy-Hash mit gleicher Iterationszahl gerechnet. Gemessen: bekannter Name 20,9 ms, unbekannter 20,8 ms, Admin-Name 21,1 ms. Weil die Existenz eines Namens im Speicher entschieden wird, **verbrauchen erfundene Namen kein Redis-Kontingent**: 30 Fehlversuche kosteten 0 zusätzliche Befehle. |
| **„Zuletzt genutzt“** | Nur das Datum in deutscher Zeit, ohne Uhrzeit. Geschrieben wird höchstens einmal pro Nutzer und Tag, und nur, wenn das heutige Datum nicht schon in Redis steht. Starten zwei Funktionsinstanzen innerhalb derselben Minute gleichzeitig zum ersten Mal am Tag, können es ausnahmsweise zwei Schreibzugriffe werden. Für Admins aus `USERS` wird nichts geschrieben. |
| **Admin-Seite** | Liste mit Name, Status, angelegt am und zuletzt genutzt. Funktionen: Nutzer anlegen, neues Passwort (mit Bestätigung), Sperren/Entsperren, Löschen (mit Bestätigung). Das Passwort erscheint **einmal** in einer hervorgehobenen Box mit drei Knöpfen: „Fertigen Text kopieren“ (genau der vorgegebene Text), „Nur Link und Benutzername kopieren“ und „Nur Passwort kopieren“. Dazu kommt der Hinweis, Passwort und Link getrennt zu versenden. „Fertig – Passwort ausblenden“ entfernt es aus der Seite. Gestaltung wie die App, Deutsch, mit Favicon. **In der App gibt es keinen Link zur Admin-Seite.** |
| **Sicherheit Admin** | Nicht angemeldet: 401. Angemeldet, aber kein Admin: **403**. Schreibende Aktionen nur per **POST mit `Content-Type: application/json`** (sonst 415/405). Außerdem muss `Sec-Fetch-Site: same-origin` gesetzt sein; fehlt der Header, muss `Origin` exakt der eigenen Herkunft entsprechen. Sonst **403**, das schützt gegen CSRF. Die Liste wird bei `Sec-Fetch-Site: cross-site` abgewiesen. Alle Admin-Antworten haben `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `X-Frame-Options: DENY` und `Referrer-Policy: no-referrer`. Die Seite bekommt eine strenge **Content-Security-Policy** mit Nonce: kein fremdes Skript, kein Einbetten in fremde Seiten, Verbindungen nur zur eigenen Adresse. Alle Eingaben werden serverseitig geprüft (Aktion, Name, JSON, höchstens 2 KB). Die Oberfläche setzt Texte nur per `textContent`, kein HTML. |
| **Datenschutz** | Im Dialog der App, Punkt „Zugang“, steht zusätzlich: „Für die Zugangsverwaltung werden Benutzername, Passwort-Hash, Status und das Datum der letzten Nutzung (ohne Uhrzeit) bei Upstash (Region Frankfurt) gespeichert.“ Sonst ist er unverändert. |

### Tests
Alle Tests liefen lokal. Ich habe keine echte Datenbank angefasst, kein `vercel env pull` gemacht und keine Umgebungsvariable geändert. Redis ist durch einen **nachgebildeten Upstash-REST-Server** im Arbeitsspeicher ersetzt, der jeden Befehl mitzählt. Zwei getrennt geladene Kopien der Middleware stellen zwei Funktionsinstanzen dar, eine verschiebbare Uhr den Ablauf der 60 s.

| Testreihe | Ergebnis |
|---|---|
| **Nutzerverwaltung (neu)** | **77/77** bestanden |
| **Admin-Oberfläche im echten Chrome (neu)** | **19/19** bestanden |
| Grundfunktionen der App (`file://`) | 29/29 |
| Umpacken und PowerPoint-Vorbereitung | 9/9 |
| Abschluss, Datenschutz (inkl. neuem Satz), Favicon | 27/27 |
| Middleware bisher (Basic Auth, `X-Robots-Tag` usw.) | 37/37 |

Die Pflichtfälle aus dem Auftrag, alle bestanden:
- Admin aus `USERS` → 200.
- Redis-Nutzer → 200, auch für das PDF; Name in Großschreibung → 200.
- Falsches Passwort → 401; unbekannter Name → 401; Admin-Passwort mit Nutzernamen → 401.
- **Gesperrter Nutzer → 401:** auf der Admin-Instanz sofort, auf der anderen Instanz **nach Ablauf des Zwischenspeichers** (vorher noch 200, höchstens 60 s). Nach dem Entsperren wieder 200.
- **Gelöschter Nutzer → 401:** sofort bzw. nach ≤ 60 s. Datensatz und „zuletzt genutzt“ sind entfernt.
- **Neues Passwort:** Das alte gilt sofort bzw. nach ≤ 60 s nicht mehr, das neue funktioniert; der Status bleibt erhalten.
- **Redis nicht erreichbar** (HTTP 503) → Admin 200, Nutzer 401, Liste und Anlegen 503, Log-Meldung ohne Werte. Danach wieder erreichbar → Nutzer nach ≤ 60 s wieder 200.
- **Redis hängt** (3 s) → Zeitüberschreitung → Nutzer 401.
- **Redis nicht konfiguriert** oder **falsches Token** → Admin 200, Nutzer 401.
- `USERS` leer → Nutzer funktionieren, `/admin` für niemanden.
- **Nicht-Admin auf `/admin`**, `/admin/api/users` und Aktionen → **403**; ohne Anmeldung → 401.
- **POST ohne gleiche Herkunft → 403**: `Sec-Fetch-Site: cross-site`, `same-site` (andere Subdomain), fremde `Origin`, weder Header noch `Origin`. Mit eigener `Origin` ohne `Sec-Fetch-Site` → erlaubt.
- Formular-POST (`text/plain`) → 415 ohne Änderung; GET auf die Aktion → 405; kaputtes JSON → 400; unbekannte Aktion → 400; über 2 KB → 413.
- **Passwort nie im Klartext:** Alle erzeugten Passwörter wurden in allen Redis-Werten gesucht und nicht gefunden. Gespeichert sind nur `PBKDF2-SHA256`, `iter=150000`, 16-Byte-Salt und 32-Byte-Hash; jeder Nutzer hat einen eigenen Salt. Die Liste gibt weder Salt noch Hash heraus.
- **Name aus `USERS` nicht anlegbar:** `chef`, `CHEF` und `christiane` (in `USERS` als `Christiane`) → 409 „reserviert“; danach liegt nichts in Redis.
- Ungültige Namen (`a`, 33 Zeichen, `äb`, `a b`, `a/b`, `a:b`, leer, Zahl) → 400.
- **Kein Passwort, kein Redis-Token und keine Redis-Adresse im Log.**
- **Kontingent:** 20 Aufrufe einer Instanz in einer Minute → 2 Befehle. Am nächsten Tag genau ein Schreibzugriff „zuletzt genutzt“. Eine zweite Instanz am selben Tag liest, schreibt aber nicht erneut.

Im **echten Chrome** über einen lokalen Server mit Middleware und Redis-Nachbildung:
- Seite laden, Nutzer anlegen (Name wird klein geschrieben, Passwort mit 16 Zeichen erscheint).
- Chrome sendet tatsächlich `Sec-Fetch-Site: same-origin` und JSON.
- „Fertigen Text kopieren“ liefert **exakt** „Zugang zur Bildschirmaufnahme: https://screenrecorder.dusberger.com – Benutzername: anna.mueller – Passwort: … – Anleitung: https://screenrecorder.dusberger.com/KURZANLEITUNG.pdf“.
- „Nur Link und Benutzername“ enthält kein Passwort.
- Ausblenden entfernt das Passwort aus der Seite.
- Sperren, Entsperren, Neues Passwort, Fehlermeldung bei Admin-Namen und bei ungültigem Namen sowie Löschen funktionieren.
- Die App hat keinen Admin-Link.
- **Keine CSP-Verstöße, keine Skriptfehler.**

### Befehls-Schätzung (Upstash Free: 500.000 Befehle/Monat)
Upstash zählt jeden Befehl einer Pipeline einzeln.
- **Anmeldung eines Nutzers:** höchstens 2 Lesebefehle je Funktionsinstanz und Minute (Nutzerliste plus „zuletzt genutzt“, für **alle** Nutzer zusammen), dazu höchstens 1 Schreibbefehl je Nutzer und Tag.
- **Admins** aus `USERS` verbrauchen bei der Anmeldung nichts.
- **Admin-Seite:** 2 Befehle je Aufruf der Liste, 1–2 je Aktion.

| Annahme für 50 Nutzer, tägliche Nutzung, 30 Tage | Befehle/Tag | Befehle/Monat | Anteil am Kontingent |
|---|---|---|---|
| Üblich: je Nutzer 3 Seitenaufrufe pro Tag (App, ggf. PDF), jeder Aufruf trifft einen kalten Zwischenspeicher | 50 × 3 × 2 + 50 = 350 | ≈ 10.500 | ≈ 2 % |
| Ungünstig: 10 Aufrufe je Nutzer und Tag, **jeder** mit kaltem Zwischenspeicher | 50 × 10 × 2 + 50 = 1.050 | ≈ 31.500 | ≈ 6 % |
| Dazu Admin-Arbeit (z. B. 20 Listenaufrufe und Aktionen pro Monat) | – | < 100 | – |

Selbst im ungünstigen Fall bleiben über 90 % des Kontingents frei. Das ist eher großzügig gerechnet, weil gleichzeitige Nutzer sich eine Instanz und ihre 2 Befehle teilen. Die App lädt nach dem Öffnen nichts mehr nach, Arbeit in der geöffneten App kostet also keine Befehle. Angriffe mit erfundenen Namen kosten höchstens 2 Befehle je Instanz und Minute. Pro Laden werden alle Nutzerdatensätze übertragen; bei 50 Nutzern sind das etwa 15 KB, also unerheblich.

### Anleitung für dich
**Voraussetzung:** Die Änderung ist committet und gepusht (geht sofort live). `KV_REST_API_URL` und `KV_REST_API_TOKEN` sind gesetzt, laut deiner Angabe bereits für Production und Preview. In `USERS` bleibt **mindestens ein Admin** stehen, sonst kommt niemand mehr auf `/admin`.

**Admin-Seite öffnen:** `https://screenrecorder.dusberger.com/admin` aufrufen und mit deinem Admin-Zugang aus `USERS` anmelden.

**Nutzer anlegen**
1. Unter „Nutzer anlegen“ den Benutzernamen eingeben, z. B. `anna.mueller`, und auf **Nutzer anlegen** klicken.
2. Die Seite zeigt Benutzername und Passwort **nur dieses eine Mal**.
3. Versenden, am besten getrennt: **Nur Link und Benutzername kopieren** z. B. per E-Mail, **Nur Passwort kopieren** z. B. per Telefon oder Messenger. Für einen Versand in einer Nachricht gibt es **Fertigen Text kopieren**.
4. **Fertig – Passwort ausblenden** klicken. Das Passwort lässt sich später nicht mehr anzeigen, nur neu erzeugen.
5. Der Nutzer kann sich sofort anmelden, spätestens nach einer Minute auf allen Servern.

**Nutzer sperren / entsperren**
1. In der Liste beim Nutzer auf **Sperren** klicken. Der Status wird „gesperrt“.
2. Spätestens nach einer Minute wird jede Anfrage dieses Nutzers abgewiesen. Eine bereits geöffnete App läuft bis zum Neuladen weiter, alle Daten bleiben ohnehin lokal.
3. **Entsperren** gibt den Zugang mit dem bisherigen Passwort wieder frei.

**Passwort zurücksetzen**
1. Beim Nutzer auf **Neues Passwort** klicken und bestätigen.
2. Das neue Passwort erscheint einmal, Versand wie beim Anlegen.
3. Das alte Passwort gilt spätestens nach einer Minute nicht mehr. Der Status (aktiv/gesperrt) bleibt erhalten.

**Nutzer löschen:** **Löschen** und bestätigen. Datensatz und „zuletzt genutzt“ werden entfernt. Der Name kann danach neu angelegt werden.

**Für Admins gilt weiter Abschnitt 10:** Admins ändert man nur über `USERS` plus neues Deployment.

### christiane aus `USERS` nach Redis umziehen
Solange `christiane` in `USERS` steht, ist der Name für Redis gesperrt („reserviert“). Deshalb in dieser Reihenfolge, **nach** dem Deployment dieser Änderung:
1. **`USERS` ohne christiane setzen.** Dashboard → Settings → Environment Variables → `USERS` → Edit → vollständige Liste **ohne** den Eintrag von christiane (mindestens ein Admin muss bleiben) → Save. Oder per CLI: `npx vercel@latest env update USERS production`.
2. **Neu deployen**, damit die Änderung wirkt. Bei GitHub-Verbindung am besten im Dashboard unter **Deployments** → oberstes Production-Deployment → **⋯** → **Redeploy**. Das baut denselben Commit mit der neuen Variable. Ein `npx vercel --prod` aus dem lokalen Ordner würde dagegen den **lokalen** Stand hochladen, auch nicht committete Änderungen.
3. **Prüfen:** Mit dem alten christiane-Passwort kommt jetzt 401.
4. Auf `/admin` den Nutzer **`christiane`** anlegen. Das klappt jetzt, weil der Name nicht mehr reserviert ist. Das erzeugte Passwort an christiane schicken (getrennt vom Link).
5. **Prüfen:** christiane kommt mit dem neuen Passwort in die App, `/admin` liefert ihr **403**. Sie ist damit kein Admin mehr.

Zwischen Schritt 2 und 4 hat christiane keinen Zugang, das sind nur wenige Minuten. Ihr bisheriges Passwort lässt sich nicht übernehmen, weil es nur im Klartext in `USERS` steht und die Middleware Passwörter nur selbst erzeugt.

### Grenzen
- **Bis zu 60 s Verzögerung** für Sperre, neues Passwort, Löschen und neu angelegte Nutzer auf anderen Funktionsinstanzen. Das ist der geforderte Zwischenspeicher.
- **Preview-Deployments:** `USERS` ist dort nicht gesetzt, es gibt also keinen Admin und keine Admin-Seite. Redis-Nutzer können sich anmelden, weil `KV_*` auch für Preview gesetzt ist.
- **Zwei Admins gleichzeitig** am selben Nutzer (z. B. Sperren und neues Passwort in derselben Sekunde): Die zuletzt gespeicherte Aktion gewinnt. Bei einer Ein-Personen-Verwaltung praktisch ausgeschlossen.
- **Keine Sperre nach Fehlversuchen:** Mit 16 zufälligen Zeichen und je etwa 20 ms Rechenzeit pro Versuch ist Raten aussichtslos. Admin-Passwörter in `USERS` sollten ebenso lang und zufällig sein.
- **Lokal unverändert:** `index.html` per Doppelklick braucht weder Passwort noch Redis.

Es wurde **nichts committet, gepusht oder deployt**, und **keine Umgebungsvariable geändert**.
