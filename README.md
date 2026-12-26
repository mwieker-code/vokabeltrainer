# English Basecamp – kurze Lernrunden

Statischer Englisch-Trainer für Jahrgang 5, 6, 9, 10 und Oberstufe. Die HTML-Seiten behalten ihre Vokabeldaten und ihre bestehenden lokalen Fortschrittsschlüssel. `assets/learning.js` und `assets/learning.css` ergänzen alle fünf Trainingsseiten gemeinsam.

## Änderungen

- Direkter Einstieg in die Units, ohne erneute Jahrgangsauswahl.
- Lernrunden beginnen direkt über Units und Themen; keine Rubrik „Heute lernen“.
- Analysis Skills ist unter Oberstufe → ALL (Jahrgangsübergreifend) eingeordnet. Die Übungsadresse `all/analysis/` bleibt für bestehende Links und Lernstände erhalten.
- Je unsicherem oder falschem Wort höchstens eine Wiederholung nach drei anderen Karten oder am Rundenende; maximal 20 Antworten bei zehn Wörtern.
- Eingaben bleiben sichtbar; Unterschiede zur nächstliegenden Lösung werden markiert. Komma-, Semikolon- und Schrägstrich-Varianten sowie optionale Wortteile werden berücksichtigt.
- Objektiv falsche Antworten können nicht als gewusst weitergestuft werden. Höchstens eine Beförderung pro Wort und Runde; nach einem Fehler bleibt es in dieser Runde in Fach 1.
- Übersichtlicheres Layout, größere Bedienelemente und aufklappbare Lernfächer.
- Nicht vorhandene Jahrgänge von der Startseite entfernt. Wiederholungsintervalle an die Anleitung angeglichen: sofort / 1 / 2 / 4 / 8 Tage. Bereits gespeicherte Fälligkeiten werden nicht nachträglich verändert.

## Gestaltung: Nachtaufstieg

- Dunkler Nachtgrund, Alpenglühen (#FF7A59) und Gletscher (#8FE3D2) als Akzente; Schriften Bricolage Grotesque und Instrument Sans, selbst ausgeliefert unter `assets/fonts/` (SIL Open Font License).
- Die Startseite (`index.html`) bringt ihre Gestaltung selbst mit. Die Lernseiten behalten ihre Stylesheets; `tools/nacht.cjs` erzeugt zu jeder Farbregel ein dunkles Gegenstück (`*-nacht.css` bzw. `<style data-nacht>`), `assets/nacht-marke.css` legt die Marke darüber. Alles davon gilt nur für den Bildschirm – der Druck bleibt hell.
- Nach jeder Farbänderung in einer Seite oder unter `assets/`: `node tools/nacht.cjs`. `npm test` meldet, wenn das vergessen wurde.

## Shopping Trip (Year 6)

3D-Supermarkt unter `year6/shop/` (Kachel auf der Year-6-Spieleseite): Shopping list, Listen and shop, Budget challenge, Recipe mission, Where is …?, Price detective, Team duel (auch mit zwei Controllern im Splitscreen) und Look around. Musik und Geräusche entstehen im Browser (`musik.js`).

Wichtig bei Änderungen an den Spieldateien: Die Versionsnummer hinter den Dateien in `year6/shop/index.html` erhöhen und `year6/shop/stand.json` anpassen – sonst liefert der Offline-Speicher den alten Stand aus. `tests/shop.cjs` meldet eine vergessene Erhöhung.

## Town Race (Year 6)

Go-Kart-Rennen durch eine kleine englische Stadt unter `year6/stadt/` (Kachel auf der Year-6-Spieleseite), passend zu Unit 3 „Out and about“. Ein Navigator gibt Wegbeschreibungen (*Turn left at the post office. Go straight on past the church. At the roundabout, turn right.*); wer falsch abbiegt, bekommt eine neue Route und verliert Zeit. Spielarten: Navigator race (allein oder zwei Teams im Splitscreen mit zwei Controllern oder W A S D / Pfeiltasten) und Free drive mit Karte. Läden und Straßennamen werden bei jedem Rennen neu verteilt. Die Logik (`logik.js`) läuft ohne 3D und wird in `tests/stadt.cjs` mit einem Autopiloten durchgefahren.

Grafikstufen: Performance, Quality (Standard), Ultra und Maximum. „Maximum“ lädt beim ersten Start Fototexturen aus `year6/stadt/fotos/` (knapp 4 MB, CC0, Quellen in `QUELLEN.md`) und fällt ohne sie auf Ultra zurück.

Die Einstellung „Road arrows“ (Directions, standardmäßig aus) legt gelbe Pfeile auf die Fahrbahn, die der geplanten Route bis ins Ziel folgen; orange Pfeile zeigen nach falschem Abbiegen zurück. Im Splitscreen sieht jedes Team seine eigene Route, im Co-Driver-Spiel bleiben sie aus.

Autos, Bäume und Figuren entstehen in `year6/stadt/modelle.js` (nur Geometrie); `render.js` stellt sie auf und bewegt sie.

Auch hier gilt: Nach Änderungen an den Spieldateien die Versionsnummer in `year6/stadt/index.html` erhöhen und `year6/stadt/stand.json` anpassen.

## Starten und prüfen

Die Ordnerstruktur inklusive `assets/` vollständig beibehalten. Zum lokalen Start beispielsweise `python3 -m http.server 8765`, danach http://localhost:8765 öffnen. Für GitHub Pages die sechs HTML-Seiten und `assets/` gemeinsam übernehmen; die Sites-Konfiguration ist dafür nicht erforderlich.

`npm ci` installiert nur die Entwicklungsabhängigkeit für die Tests. `npm test` prüft die fünf Varianten mit einem simulierten Dokument und Speicher. `npm run build` erzeugt `dist/` und prüft JavaScript-Syntax und lokale Verweise. Der Trainer selbst braucht keine installierten Pakete.

## Noch offen

- Sichtprüfung und Bedienprobe auf echten Handys, insbesondere Bildschirmtastatur und Aussprache.
- Vollständige sprachliche Prüfung der Vokabeldaten und Sonderformen. Die Antwortprüfung ist regelbasiert; freie Synonyme werden nicht automatisch verstanden.
- Die bestehende automatische Lückenerkennung bleibt bestehen und sollte gesondert überarbeitet werden.
- Zusätzliche Funktionen wie Testvorbereitung, teilbare Lernaufträge und Vokabelimport sind noch nicht umgesetzt.

Die private Sites-Vorschau liegt auf einer anderen Adresse. Der Lernstand der bisherigen GitHub-Seite erscheint dort deshalb nicht automatisch; er kann über „Fortschritt sichern/laden“ übertragen werden.
