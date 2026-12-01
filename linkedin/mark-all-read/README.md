# LinkedIn: Alle Mitteilungen als gelesen markieren

Userscript für [Tampermonkey](https://www.tampermonkey.net/), das auf der LinkedIn-Mitteilungsseite einen Button **✓ Alle gelesen** einblendet.

## Problem

LinkedIn bietet keine Funktion, alle Mitteilungen auf einmal als gelesen zu markieren. Wer viele Mitteilungen bekommt, etwa "gefällt Ihr Kommentar", muss jede einzeln anklicken, um den blauen Punkt loszuwerden.

## Lösung

Das Skript setzt einen Button rechts in die Filterleiste der Mitteilungsseite (neben Alle, Stellenanzeigen, Ihre Beiträge, Erwähnungen). Ein Klick darauf markiert alle ungelesenen Mitteilungen nacheinander als gelesen:

- Es öffnet sich dabei **kein** zusätzlicher Reiter, die Seite bleibt, wo sie ist.
- Der Fortschritt steht im Button selbst ("3 markiert …", am Ende "3 Mitteilungen markiert.").
- Sind keine ungelesenen Mitteilungen da, ist der Button ausgegraut. Kommt eine neue Mitteilung herein, wird er von selbst wieder aktiv.
- Das Skript scrollt bei Bedarf nach unten, damit LinkedIn ältere Mitteilungen nachlädt, und hört von selbst auf, sobald nichts Ungelesenes mehr kommt.

Der Button erscheint auf Deutsch oder Englisch, je nach Spracheinstellung von LinkedIn.

## Installation

1. Tampermonkey installieren: [Firefox](https://addons.mozilla.org/firefox/addon/tampermonkey/) oder [Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
2. [`linkedin-mark-all-read.user.js`](https://raw.githubusercontent.com/itsbrody/free-software/main/linkedin/mark-all-read/linkedin-mark-all-read.user.js) öffnen, Tampermonkey bietet automatisch die Installation an
3. Die [LinkedIn-Mitteilungsseite](https://www.linkedin.com/notifications/) öffnen, der Button steht rechts in der Filterleiste

Über diese Installationsart prüft Tampermonkey regelmäßig auf neue Versionen und spielt sie ein.

## Einstellungen

Oben im Skript (Tampermonkey-Dashboard → Skript anklicken → Editor) stehen im Abschnitt **Konfiguration** zwei Schalter, die man bei Bedarf umstellen kann:

| Schalter   | Standard | Wirkung |
|------------|----------|---------|
| `DEBUG`    | `false`  | `true` schreibt den Ablauf in die Browser-Konsole (F12 → Konsole). Hilfreich, wenn etwas nicht funktioniert und man einen Fehler melden möchte. |
| `OPEN_TAB` | `false`  | `true` öffnet jede Mitteilung zusätzlich in einem Hintergrund-Reiter. Rückfallebene für den Fall, dass LinkedIn den Gelesen-Status künftig erst setzt, wenn der Beitrag tatsächlich geladen wird. |

Bei einem automatischen Update kann Tampermonkey eigene Änderungen am Skript überschreiben. In dem Fall den Schalter danach erneut setzen.

## Wie das Skript Mitteilungen erkennt

LinkedIn verwendet seit dem Umbau der Oberfläche (November 2026) nur noch automatisch erzeugte Klassennamen, die sich mit jeder neuen LinkedIn-Version ändern. Das Skript verlässt sich deshalb nicht auf Klassennamen, sondern nur auf den Aufbau der Seite:

- **Ungelesen:** Der blaue Punkt ist ein leeres Element `<div aria-hidden="true">`, das direkt vor dem Bild der Mitteilung steht (Profilbild oder Symbol).
- **Mitteilung anklicken:** Der Link der Mitteilung steht direkt hinter einer Trennlinie `<hr role="presentation">`.
- **Button-Position:** Die Filterleiste wird über den Link "Ihre Beiträge" (`/notifications/?filter=…`) gefunden.

Ändert LinkedIn diesen Aufbau, findet das Skript die Mitteilungen oder die Filterleiste nicht mehr.

## Warum das Skript auf ganz LinkedIn läuft

Tampermonkey zeigt das Skript auf allen LinkedIn-Seiten als aktiv an, nicht nur auf der Mitteilungsseite. Das ist Absicht: LinkedIn lädt beim Wechsel zwischen seinen Bereichen (etwa von Start zu Mitteilungen) die Seite nicht neu. Wäre das Skript nur für die Mitteilungsseite freigegeben, würde Tampermonkey es beim Verlassen beenden und beim Zurückwechseln nicht wieder starten. Der Button fehlte dann bis zum nächsten Neuladen mit F5.

Außerhalb der Mitteilungsseite tut das Skript nichts. Es sendet keine Daten irgendwohin und fordert keine besonderen Rechte an (`@grant none`).

## Fehler melden

Funktioniert das Skript nicht mehr, bitte ein [Issue](https://github.com/itsbrody/free-software/issues) erstellen mit:

- Browser und Version
- Skriptversion (steht im Tampermonkey-Dashboard)
- Was passiert (Button fehlt, Button grau trotz ungelesener Mitteilungen, Mitteilungen bleiben ungelesen …)
- Wenn möglich die Konsolenausgabe mit `DEBUG = true`

## Getestet

- Firefox (aktuell) auf Ubuntu
- Firefox 115 ESR unter Windows 7
- LinkedIn-Oberfläche Stand November 2026

## Lizenz

MIT

---

<p align="center">Erstellt im November 2026 · Clear Consulting LLC · <a href="https://klare-beratung.de">klare-beratung.de</a></p>
