# Lager – Lagerverwaltung, die komplett auf dem Handy läuft

Eine Handy-App (PWA): Sie wird einmal vom Internet aufs Handy geladen und läuft danach **ohne Computer und ohne Internet**.
Alle Artikel und Bilder werden **nur auf dem Handy** gespeichert (im Browser-Speicher, nicht in einer Cloud).

## Funktionen
- Artikel anlegen/bearbeiten/löschen: Name, Artikelnummer (optional), Stückzahl, Einkaufspreis, Verkaufspreis
- Automatische Produktbild-Vorschläge: Name eintippen (z. B. „Oral-B Pro Vitality“) → passende Bilder werden gesucht,
  das erste ist vorgewählt, ein Tipp wählt ein anderes. Das gewählte Bild wird auf dem Handy gespeichert.
- Eigenes Foto mit der Handykamera oder aus der Galerie
- Bestand mit +/− ändern, auf die Zahl tippen = Stückzahl direkt eingeben
- Kennzahlen (Lagerwert Einkauf/Verkauf, Marge), Suche
- **Sicherung** (⋯ → „Sicherung speichern“) als Datei inkl. Bildern, „Sicherung laden“ stellt sie wieder her
- CSV-Export für Excel

## Auf dem Handy installieren
1. Die veröffentlichte Adresse der App im Handy-Browser öffnen (iPhone: **Safari**, Android: **Chrome**).
2. iPhone: Teilen-Symbol → „Zum Home-Bildschirm“. Android: Menü ⋮ → „App installieren“ / „Zum Startbildschirm hinzufügen“.
3. Danach startet die App wie jede andere App – auch im Flugmodus.

## Wichtig
- **Daten nur auf diesem Handy:** Wenn du die App/Browserdaten löschst oder das Handy wechselst, sind die Daten weg –
  deshalb ab und zu **Sicherung speichern** (und die Datei z. B. in iCloud/Google Drive/E-Mail ablegen).
- Nicht im „Privaten Modus“ des Browsers benutzen (dort wird nichts dauerhaft gespeichert).
- Die Bildsuche braucht Internet. Ohne Internet kannst du Fotos machen.

## Bildsuche – wie gut?
- **Mit Such-Funktion (Ordner `netlify/functions`)**: volle Web-Bildsuche (DuckDuckGo, optional Brave) plus Produktdatenbanken
  (Open Beauty/Products/Food Facts) und Wikimedia. Gefundene Bilder werden über die Funktion abgeholt und auf dem Handy gespeichert.
  Die Funktion speichert nichts und kennt deine Artikel nicht.
- **Ohne Such-Funktion (nur die Dateien hochgeladen)**: Der Browser darf Suchmaschinen nicht direkt abfragen, deshalb gibt es dann
  nur Treffer aus den Produktdatenbanken und Wikimedia – bei Drogerie-/Lebensmittelprodukten oft gut, bei exotischen Artikeln weniger.
  Zusätzlich geht immer: Foto machen oder eine Bild-Adresse einfügen.
- Optional für noch bessere Treffer: kostenlosen Brave-Search-API-Schlüssel als Umgebungsvariable `BRAVE_API_KEY` beim Hosting hinterlegen.

## Dateien
- `index.html` – die komplette App
- `sw.js` – macht die App offline-fähig
- `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` – Installation auf dem Startbildschirm
- `netlify/functions/search.mjs`, `netlify.toml` – optionale Such-Funktion (Netlify)

Hinweis: Gefundene Produktbilder gehören den jeweiligen Rechteinhabern. Für die interne Lagerverwaltung unproblematisch;
für Veröffentlichung (z. B. Onlineshop) bitte die Bildrechte klären.
