# Prompt: Französische Vokabeln aus dem Schulbuch auslesen

Für einen KI-Chat mit Bildeingabe (z. B. Claude). Fotos der Vokabelseiten
einer Unité hochladen, den Prompt unten einfügen und in der ersten Zeile die
Unité eintragen. Das Ergebnis (JSON) als Datei speichern und wie unten unter
„Neue Unité in die App übernehmen“ beschrieben importieren.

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
- Übernimm die Gliederung in Abschnitte und die Seitenzahlen. Die
  Überschriften selbst werden nicht gebraucht.
- Ein Eintrag = ein französischer Ausdruck mit seiner deutschen Bedeutung.
  Zeilenumbrüche innerhalb eines Eintrags gehören zusammen.
- Lass nichts weg, auch keine kurzen Wörter, Wendungen oder Eigennamen.
- Beispielsätze und längere Erklärtexte des Buchs (z. B. Landeskunde-
  Kästen) NICHT abschreiben: Sie werden nicht gebraucht.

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
      "titel": "Unité 1",
      "abschnitte": [
        {
          "key": "rappelles",
          "titel": "Wiederholung",
          "seiten": "180–181",
          "woerter": [
            {
              "fr": "la région",
              "de": "die Region; das Gebiet",
              "seite": 180,
              "hinweis": "",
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
- "key" der Abschnitte: rappelles (Wiederholung am Anfang der Unité),
  atelierA, atelierB, atelierC, atelierD (die Übungsbereiche A–D), dico
  (Zusatzwortschatz am Ende). Gibt es andere Abschnitte, bilde einen
  kurzen Schlüssel ohne Leer- und Sonderzeichen und erwähne das unten.
- "titel": nur ein neutraler Name wie „Unité 3“ oder „Atelier B“, nicht
  die Kapitelüberschrift des Buchs. Die App vergibt eigene Titel.
- "fr": der französische Ausdruck mit Artikel, wie im Buch.
- "de": die deutsche Bedeutung. Mehrere Bedeutungen mit "; " trennen
  (Semikolon und Leerzeichen). Klammern und Abkürzungen (jdn., etw.,
  qn, qc) wie im Buch.
- "hinweis": kurze Angaben wie Genus, Plural, unregelmäßige Formen,
  „ugs.“ – nur wenn sie im Buch stehen, sonst "". Keine ganzen Sätze.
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

## Neue Unité in die App übernehmen

1. **JSON speichern**, z. B. als `unite3.json`. Die Datei **nicht ins Repo**
   legen: Sie ist ein Abbild der Vokabelliste des Buchs, und das Repo ist
   öffentlich.
2. **Unsichere Einträge klären.** Die KI listet sie nach dem JSON auf. Mit dem
   Buch abgleichen, im JSON korrigieren und `"unsicher"` auf `false` setzen.
   Einträge, die `"unsicher": true` bleiben, übernimmt der Import nicht.
3. **Importieren:**

   ```bash
   node tools/import-vocab.mjs unite3.json
   ```

   Das ergänzt `data/fr-units.js`. Am einfachsten in einer Claude-Code-Session:
   Datei hochladen und „Importiere die französischen Vokabeln“ schreiben.
   - Der Import **hängt nur an**: Vorhandene Wörter, Abschnitte und Units
     bleiben unverändert und in ihrer Reihenfolge. Neue Abschnitte und Wörter
     kommen ans Ende.
   - Wörter, die schon da sind (gleiches Französisch und Deutsch), werden
     übersprungen. Ein erneuter Import derselben Datei ist harmlos.
   - **Unsichere Einträge** meldet der Import am Ende, statt sie zu übernehmen.
   - Hinweise (`"hinweis"`), Seitenzahlen und Titel werden nicht übernommen.
     Neue Units heißen „Unité N“, Abschnitte z. B. „Wiederholung“,
     „Atelier A“, „Überblick“. Ein eigenes kurzes Thema (nicht die
     Kapitelüberschrift des Buchs) kann man danach in `data/fr-units.js`
     ergänzen, z. B. „Unité 3 · Paris“. Titel ändern ist erlaubt, die
     Reihenfolge der Wörter nicht.
   - Der Prompt liefert keine Beispielsätze. Eigene Sätze für die neuen
     Wörter kann Claude in der Code-Session schreiben („Schreib eigene
     Beispielsätze für die neuen Wörter“). Enthält eine ältere JSON-Datei
     noch `beispiel_fr`/`beispiel_de`, übernimmt der Import nur Sätze, die
     als „selbst formuliert“ markiert sind.
4. **Prüfen**, dass keine bisherige Vokabel verloren ging:

   ```bash
   node baseline/snapshot-static-app.mjs /tmp/zuno-candidate.json
   ```

   ```bash
   node baseline/validate-data-integrity.mjs --candidate /tmp/zuno-candidate.json --allow-additions
   ```

   Erwartet: `PASS` und „units has additions (allowed)“.
   Dann die neuen Wörter in die Referenz übernehmen, damit sie ab jetzt
   ebenfalls geschützt sind:

   ```bash
   node baseline/snapshot-static-app.mjs baseline/zuno-data-integrity.json
   ```
5. **Committen und als Pull Request einreichen.** Neue Units und Bereiche
   erscheinen nach dem Veröffentlichen automatisch unter „Nach Unités üben“.
   Am Code muss dafür nichts geändert werden.

Wichtig: Der Lernfortschritt hängt an der Position eines Worts in seinem
Abschnitt. Deshalb Wörter in `data/fr-units.js` nicht umsortieren oder
löschen, auch nicht von Hand.
