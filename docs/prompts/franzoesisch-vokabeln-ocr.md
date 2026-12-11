# Prompt: Französische Vokabeln aus dem Schulbuch auslesen

Für einen KI-Chat mit Bildeingabe (z. B. Claude). Fotos der Vokabelseiten
einer Unité hochladen, den Prompt unten einfügen und in der ersten Zeile die
Unité eintragen. Das Ergebnis (JSON) danach in die Code-Session geben bzw.
als `vocab-import/<unite>.json` speichern – dort wird es geprüft und in
`data/fr.js` übernommen.

Tipps für die Fotos: gerade von oben, ganze Seite im Bild, kein Schatten,
eine Seite pro Foto, Seiten in Buchreihenfolge hochladen.

---

```text
Unité: [z. B. Unité 1 · De l'ouest à l'est dans le Grand Est]

Du hilfst, die Vokabeln aus einem französischen Schulbuch in eine
Vokabel-App zu übernehmen. Die Fotos zeigen die Vokabelseiten dieser Unité
(Spalten Französisch | Deutsch, evtl. mit Beispielsätzen und Hinweisen).

Arbeite in drei Schritten.

SCHRITT 1 – ABSCHREIBEN (OCR)
- Schreibe jede Vokabel genau so ab, wie sie im Buch steht, in der
  Reihenfolge des Buchs (Seite für Seite, Spalte für Spalte).
- Übernimm die Abschnittsüberschriften (z. B. „Tu te rappelles?“,
  „Atelier A“ … „Atelier D“, „Mon dico personnel“) und die Seitenzahlen.
- Ein Eintrag = ein französischer Ausdruck mit seiner deutschen Bedeutung.
  Zeilenumbrüche innerhalb eines Eintrags gehören zusammen.
- Lass nichts weg, auch keine kurzen Wörter, Wendungen oder Eigennamen.

SCHRITT 2 – PRÜFEN
Prüfe jeden Eintrag auf Lesefehler und korrigiere nur diese:
- Akzente und Sonderzeichen: é è ê ë à â î ï ô ù û ü ç œ æ, Großbuchstaben
  mit Akzent (É, À), deutsche Umlaute und ß.
- Typische Verwechslungen: l/I/1, rn/m, cl/d, ii/ü, o/ö, fehlende oder
  doppelte Buchstaben, Silbentrennung am Zeilenende.
- Apostrophe immer als gerades ' schreiben (l'école, aujourd'hui).
- Artikel und Genus so wie im Buch (le/la/l'/les, un/une, Angaben wie
  m./f., pl.).
- Passt die deutsche Bedeutung zum französischen Wort? Wenn nicht: zuerst
  prüfen, ob ein Lesefehler oder ein verrutschter Eintrag vorliegt.
- Inhalte des Buchs nicht „verbessern“: keine eigenen Übersetzungen,
  Beispiele oder Ergänzungen erfinden, keine Einträge zusammenlegen.
- Bist du bei einem Eintrag nicht sicher (unleserlich, abgeschnitten,
  mehrdeutig), schreib deine beste Lesart hin, setze "unsicher": true und
  begründe es in "pruefung".
- Zähle am Ende die Einträge je Abschnitt und vergleiche mit den Fotos,
  damit keiner fehlt oder doppelt ist.

SCHRITT 3 – AUSGABE
Gib genau EINEN JSON-Codeblock in diesem Format aus:

{
  "format": "zuno-vokabeln/1",
  "sprache": "fr",
  "buch": "Titel des Buchs, falls auf den Fotos erkennbar, sonst leer",
  "units": [
    {
      "key": "unite1",
      "titel": "Unité 1 · De l'ouest à l'est dans le Grand Est",
      "abschnitte": [
        {
          "key": "rappelles",
          "titel": "Tu te rappelles?",
          "seiten": "180–181",
          "woerter": [
            {
              "fr": "la région",
              "de": "die Region; das Gebiet",
              "seite": 180,
              "hinweis": "",
              "beispiel_fr": "",
              "beispiel_de": "",
              "unsicher": false,
              "pruefung": ""
            }
          ]
        }
      ]
    }
  ]
}

Regeln für die Felder:
- "key" der Unité: unite1, unite2, … (Nummer aus dem Buch).
- "key" der Abschnitte: rappelles („Tu te rappelles?“), atelierA,
  atelierB, atelierC, atelierD, dico („Mon dico personnel“). Gibt es
  andere Abschnitte, bilde einen kurzen Schlüssel ohne Leer- und
  Sonderzeichen und erwähne das unten.
- "fr": der französische Ausdruck mit Artikel, wie im Buch.
- "de": die deutsche Bedeutung. Mehrere Bedeutungen mit "; " trennen
  (Semikolon und Leerzeichen). Klammern und Abkürzungen (jdn., etw.,
  qn, qc) wie im Buch.
- "hinweis": Angaben wie Genus, Plural, unregelmäßige Formen, „ugs.“ –
  nur wenn sie im Buch stehen, sonst "".
- "beispiel_fr" / "beispiel_de": nur wenn das Buch einen Beispielsatz zu
  genau diesem Eintrag zeigt, sonst "".
- "seite": Seitenzahl als Zahl, falls erkennbar, sonst null.
- "unsicher" / "pruefung": siehe Schritt 2. Bei Korrekturen eines
  Lesefehlers ebenfalls kurz in "pruefung" notieren, was geändert wurde.
- Reihenfolge der Einträge = Reihenfolge im Buch.

Nach dem JSON-Block, außerhalb davon, kurz auf Deutsch:
1. Anzahl der Einträge je Abschnitt.
2. Liste aller Einträge mit "unsicher": true und der Grund.
3. Fotos oder Stellen, die schlecht lesbar waren oder fehlen könnten.
```

---

## Was danach in der Code-Session passiert

1. JSON prüfen: Format, Pflichtfelder, doppelte Einträge, Zeichen
   (Apostrophe, Leerzeichen), unsichere Einträge auflisten.
2. Unsichere Einträge mit dem Buch abgleichen (Mensch).
3. Übernehmen mit `node tools/import-vocab.mjs datei.json` nach
   `data/fr-units.js`. Neue Unités und Abschnitte erscheinen automatisch in
   der Auswahl „Nach Unités üben“. Beispielsätze aus dem Buch werden dabei
   ausgelassen, nur selbst formulierte übernommen.
4. Datenprüfung mit `--allow-additions`: Alle bisherigen Vokabeln müssen
   unverändert bleiben.

Wichtig für später: Der Lernfortschritt hängt an der Position eines Worts
in seinem Abschnitt. Neue Vokabeln werden deshalb ans Ende eines Abschnitts
angehängt, bestehende nicht umsortiert oder gelöscht.
