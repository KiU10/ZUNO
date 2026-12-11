#!/usr/bin/env node

/*
  Builds a candidate snapshot from the unpacked, static ZUNO app (data/,
  js/ and the root modules) in the same format as zuno-data-integrity.json.

  The data and logic files are executed in the same order as index.html
  loads them, with the same DOM/storage stub the baseline generator uses.
  Nothing is fetched.

    node baseline/snapshot-static-app.mjs [output.json]
    node baseline/validate-data-integrity.mjs --candidate output.json --ignore-code-assets
*/

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import {
  ASSET_FILES,
  ROOT,
  buildDataInventories,
  createContext,
  instrumentBeforeIifeEnd,
  sha256
} from "./generate-data-integrity-baseline.mjs";

const output = path.resolve(process.argv[2] || "zuno-candidate.json");
const read = relativePath => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

/* Script order as in index.html, so the check covers what the browser runs. */
const scriptOrder = [...read("index.html").matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map(match => match[1]);

const snapshotAfter = {
  "js/core.js":
    "\nglobalThis.__coreSnapshot={languageDatabases,unitVocabulary,exampleSentences,state};"
};

/* The baseline still lists what the old patch (commit e91adbe) added as its
   own source. That data now sits in data/en.js: curatedExamples,
   answerAlternatives, and the "Nona" words, which were appended to the last
   section of unit1 after its first 7 words. */
const PATCH_WORDS_AFTER = 7;

function patchSnapshotFrom(en) {
  const sections = en.units.unit1.sections;

  return {
    zunoCuratedExamples: en.curatedExamples,
    zunoAnswerAlternatives: en.answerAlternatives,
    zunoNonaVocabulary: sections[sections.length - 1].words.slice(PATCH_WORDS_AFTER)
  };
}

const snapshotInsideIife = {
  "js/zuno-ai.js":
    "__aiSnapshot={synonymData,translationData,frenchSynonymData,frenchTranslationData};",
  "js/zuno-examples.js":
    "__examplesSnapshot={exampleSentences,frenchExampleSentences,germanExamples,vocabulary};"
};

const { context } = createContext();
const sandbox = vm.createContext(context);

/* Pure UI scripts hold no learning data and need a real DOM; the baseline
   generator did not run them either. */
const uiOnly = new Set([
  "js/speech.js",
  "js/navigation.js",
  "js/french-units.js",
  "js/progress.js",
  "js/games.js",
  "js/offline.js"
]);

for (const file of scriptOrder) {
  if (uiOnly.has(file)) continue;

  let source = read(file);

  if (snapshotAfter[file]) source += snapshotAfter[file];
  if (snapshotInsideIife[file]) {
    source = instrumentBeforeIifeEnd(source, snapshotInsideIife[file], file);
  }

  new vm.Script(source, { filename: file }).runInContext(sandbox);
}

context.__patchSnapshot = patchSnapshotFrom(context.window.ZUNO_DATA.en);

for (const name of ["__coreSnapshot", "__aiSnapshot", "__examplesSnapshot"]) {
  if (!context[name]) {
    throw new Error(`Snapshot ${name} missing – is the script still loaded by index.html?`);
  }
}

/* Assets under their baseline path; moved files are read from their new place. */
const { moves } = JSON.parse(read("baseline/asset-moves.json"));

const assets = ASSET_FILES.map(baselinePath => {
  const content = fs.readFileSync(path.join(ROOT, moves[baselinePath] || baselinePath));

  return {
    path: baselinePath,
    bytes: content.length,
    sha256: sha256(content)
  };
});

const { inventories, duplicateReport, hashes } = buildDataInventories({
  coreSnapshot: context.__coreSnapshot,
  coreExamples: exampleEntriesFrom(context.window.ZUNO_DATA.en.examples),
  patchSnapshot: context.__patchSnapshot,
  examplesSnapshot: context.__examplesSnapshot,
  aiSnapshot: context.__aiSnapshot,
  assets,
  frenchUnits: context.window.ZUNO_DATA.fr.units || {}
});

function exampleEntriesFrom(map) {
  /* identical to exampleEntries() in the generator */
  const normalizeKey = value => String(value ?? "")
    .toLowerCase().normalize("NFC").trim()
    .replace(/[’‘]/g, "'").replace(/\s+/g, " ");

  return Object.entries(map).map(([key, sentences]) => ({
    key,
    normalizedKey: normalizeKey(key),
    sentences: [...sentences]
  })).sort((left, right) => left.normalizedKey.localeCompare(right.normalizedKey));
}

/* LocalStorage keys: every key the baseline lists must still be used by
   the app, and the app must not use keys the baseline does not know. */
const appSource = ["index.html", ...scriptOrder].map(read).join("\n");
const listedKeys = inventories.localStorage.map(entry => entry.key);

for (const key of listedKeys) {
  if (!appSource.includes(`"${key}"`) && !appSource.includes(`'${key}'`)) {
    throw new Error(`LocalStorage key ${key} is no longer used by the app.`);
  }
}

const literalKeys = [...appSource.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*["']([^"']+)["']/g)]
  .map(match => match[1])
  .filter(key => !listedKeys.includes(key));

if (literalKeys.length) {
  throw new Error(`LocalStorage keys not covered by the baseline: ${literalKeys.join(", ")}`);
}



fs.writeFileSync(output, JSON.stringify({
  schemaVersion: 1,
  scripts: scriptOrder,
  inventories,
  duplicates: duplicateReport,
  hashes
}, null, 2) + "\n");

console.log(`Wrote ${output}`);
