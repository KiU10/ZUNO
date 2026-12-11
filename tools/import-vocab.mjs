#!/usr/bin/env node
/*
  Übernimmt Vokabeln aus dem OCR-Prompt (docs/prompts/franzoesisch-vokabeln-ocr.md,
  Format "zuno-vokabeln/1") nach data/fr-units.js.

    node tools/import-vocab.mjs pfad/zur/datei.json

  Regeln:
  - Nur ergänzen: Vorhandene Units, Abschnitte und Wörter bleiben, wie sie
    sind, und behalten ihre Reihenfolge (davon hängen die Wort-IDs und damit
    Florians Fortschritt ab). Neue Abschnitte und Wörter kommen ans Ende.
  - Ein Wort, das im Abschnitt schon steht (gleiches Französisch und
    Deutsch), wird übersprungen. Ein erneuter Import ist also harmlos.
  - Der Prompt liefert keine Beispielsätze mehr. Enthält eine ältere Datei
    noch beispiel_fr/beispiel_de, werden sie nur übernommen, wenn sie selbst
    formuliert sind ("pruefung" enthält "selbst formuliert"). Sätze aus dem
    Buch bleiben draußen, weil das Repo öffentlich ist.
  - Einträge mit "unsicher": true werden nicht übernommen, sondern gemeldet.
  - Die Kapitel- und Abschnittstitel des Buchs werden nicht übernommen.
    Neue Units heißen "Unité N", Abschnitte bekommen einen neutralen Namen
    aus ihrem Key (z. B. "Wiederholung", "Atelier A", "Überblick"). Ein
    eigenes kurzes Thema kann man danach in data/fr-units.js ergänzen
    (z. B. "Unité 3 · Paris").

  Danach prüfen:
    node baseline/snapshot-static-app.mjs /tmp/zuno-candidate.json
    node baseline/validate-data-integrity.mjs --candidate /tmp/zuno-candidate.json --ignore-code-assets --allow-additions --allow-reworded-examples --allow-renamed-titles
*/

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = path.join(ROOT, "data", "fr-units.js");

const input = process.argv[2];

if (!input) {
  console.error("Aufruf: node tools/import-vocab.mjs datei.json");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(input, "utf8"));

if (data.format !== "zuno-vokabeln/1") {
  throw new Error(`Unbekanntes Format: ${data.format}`);
}

if (data.sprache !== "fr") {
  throw new Error(`Bisher nur Französisch unterstützt, nicht "${data.sprache}".`);
}

function loadExisting() {
  if (!fs.existsSync(TARGET)) return {};

  const context = { window: { ZUNO_DATA: { fr: {} } } };
  vm.runInNewContext(fs.readFileSync(TARGET, "utf8"), context);
  return context.window.ZUNO_DATA.fr.units || {};
}

const clean = value => String(value ?? "")
  .normalize("NFC")
  .replace(/[’‘]/g, "'")
  .replace(/\s+/g, " ")
  .trim();

/* Neutrale Titel statt der Überschriften aus dem Buch */
function unitTitle(key) {
  const number = key.match(/\d+/);
  return number ? `Unité ${Number(number[0])}` : "Unité";
}

function sectionTitle(key, index) {
  if (/^rappel/i.test(key)) return "Wiederholung";
  const atelier = key.match(/^atelier(\w+)$/i);
  if (atelier) return `Atelier ${atelier[1].toUpperCase()}`;
  if (/^dico/i.test(key)) return "Extra";
  if (/^blick/i.test(key)) return "Überblick";
  return `Abschnitt ${index + 1}`;
}

const isOwnSentence = entry =>
  /selbst formuliert/i.test(String(entry.pruefung || ""));

const units = loadExisting();
const report = { added: 0, skipped: 0, unsure: [], examples: 0, bookExamples: 0 };

for (const unit of data.units) {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(unit.key)) {
    throw new Error(`Ungültiger Unit-Key: ${unit.key}`);
  }

  const targetUnit = units[unit.key] ||= { title: unitTitle(unit.key), sections: [] };

  for (const section of unit.abschnitte) {
    let targetSection = targetUnit.sections.find(item => item.key === section.key);

    if (!targetSection) {
      targetSection = {
        key: section.key,
        title: sectionTitle(section.key, targetUnit.sections.length),
        words: []
      };
      targetUnit.sections.push(targetSection);
    }

    for (const entry of section.woerter) {
      const fr = clean(entry.fr);
      const de = clean(entry.de);

      if (!fr || !de) continue;

      if (entry.unsicher) {
        report.unsure.push(`${unit.key}/${section.key}: ${fr} – ${de} (${entry.pruefung || "ohne Grund"})`);
        continue;
      }

      if (targetSection.words.some(([word, translation]) => word === fr && translation === de)) {
        report.skipped += 1;
        continue;
      }

      const word = [fr, de];

      if (entry.beispiel_fr && entry.beispiel_de) {
        if (isOwnSentence(entry)) {
          word.push(clean(entry.beispiel_fr), clean(entry.beispiel_de));
          report.examples += 1;
        } else {
          report.bookExamples += 1;
        }
      }

      targetSection.words.push(word);
      report.added += 1;
    }
  }
}

const lines = [
  "/* =========================================",
  "   ZUNO – Französische Schulvokabeln (Unités)",
  "   Erzeugt mit tools/import-vocab.mjs aus dem OCR-Prompt.",
  "   Reine Daten, kein Programmcode. Wird nach data/fr.js geladen.",
  "",
  "   Ein Wort: [Französisch, Deutsch, Beispiel FR, Beispiel DE]",
  "   (Beispiele optional, nur selbst formulierte Sätze).",
  "   Nur ans Ende anhängen: Die Wort-IDs hängen von der Position ab.",
  "========================================= */",
  "",
  "window.ZUNO_DATA.fr.units = {"
];

const unitKeys = Object.keys(units);

unitKeys.forEach((key, unitIndex) => {
  const unit = units[key];
  lines.push(`  ${key}: {`);
  lines.push(`    title: ${JSON.stringify(unit.title)},`);
  lines.push("    sections: [");

  unit.sections.forEach((section, sectionIndex) => {
    lines.push("      {");
    lines.push(`        key: ${JSON.stringify(section.key)},`);
    lines.push(`        title: ${JSON.stringify(section.title)},`);
    lines.push("        words: [");
    section.words.forEach((word, wordIndex) => {
      const comma = wordIndex < section.words.length - 1 ? "," : "";
      lines.push(`          ${JSON.stringify(word).replace(/","/g, '", "')}${comma}`);
    });
    lines.push("        ]");
    lines.push(`      }${sectionIndex < unit.sections.length - 1 ? "," : ""}`);
  });

  lines.push("    ]");
  lines.push(`  }${unitIndex < unitKeys.length - 1 ? "," : ""}`);
});

lines.push("};", "");

fs.writeFileSync(TARGET, lines.join("\n"));

console.log(`Neu: ${report.added} Wörter, schon vorhanden: ${report.skipped}.`);
console.log(`Beispielsätze übernommen: ${report.examples}, Buch-Sätze ausgelassen: ${report.bookExamples}.`);

if (report.unsure.length) {
  console.log(`\nNicht übernommen, weil unsicher (${report.unsure.length}):`);
  report.unsure.forEach(line => console.log("  " + line));
}
