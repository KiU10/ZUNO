#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "zuno-data-integrity.json");

const SOURCES = {
  core: "https://raw.githubusercontent.com/KiU10/ZUNO/3ade70981b096db00dd74d30e5eaf067d50263bc/index.html",
  patch: "https://raw.githubusercontent.com/KiU10/ZUNO/e91adbeb9ffd118ca3eeccee2fc6db094dbb6bad/index.html"
};

/* Stand der Dateien, aus denen die Baseline erzeugt wurde ("Add ZUNO data
   integrity baseline"). Die Dateien wurden seitdem verschoben und geändert;
   der Generator liest sie deshalb aus diesem Commit statt aus dem Ordner. */
const BASELINE_FILES = "https://raw.githubusercontent.com/KiU10/ZUNO/01f1e703ed387f2c6469b38d28ce0cfca1610276/";

const LOCAL_MODULES = [
  "zuno-ai.js",
  "zuno-examples.js",
  "games.js",
  "progress.js"
];

export const ASSET_FILES = [
  "app-icon.png",
  "IMG_2557.png",
  "IMG_2558.png",
  "IMG_2559.png",
  "IMG_2560.png",
  "IMG_2561.png",
  "IMG_2562.png",
  "games.css",
  "animations.css",
  "index.html",
  "zuno-ai.js",
  "zuno-examples.js",
  "games.js",
  "progress.js"
];

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function canonical(value) {
  if (Array.isArray(value)) {
    return "[" + value.map(canonical).join(",") + "]";
  }

  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ":" + canonical(value[key])
    ).join(",") + "}";
  }

  return JSON.stringify(value);
}

export function hashData(value) {
  return sha256(canonical(value));
}

export function normalizeKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFC")
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
}

function extractScript(html) {
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);

  if (!match) {
    throw new Error("Historical core HTML has no inline script.");
  }

  return match[1];
}

function extractPatch(html) {
  const marker = "const patch = String.raw";
  const markerPosition = html.indexOf(marker);
  const openingBacktick = html.indexOf("`", markerPosition + marker.length);
  const tryMarker = "\n    try {";
  const tryPosition = html.indexOf(tryMarker, openingBacktick + 1);
  const closingBacktick = html.lastIndexOf("`", tryPosition);

  if (
    markerPosition === -1 ||
    openingBacktick === -1 ||
    tryPosition === -1 ||
    closingBacktick <= openingBacktick
  ) {
    throw new Error("Could not extract the historical vocabulary patch.");
  }

  return html.slice(openingBacktick + 1, closingBacktick);
}

function createElement(id = "") {
  const element = {
    id,
    value: id === "unitSelect" ? "acrossCultures" : "",
    textContent: "",
    innerHTML: "",
    src: "",
    dataset: {},
    options: [],
    children: [],
    style: {},
    classList: {
      add() {},
      remove() {},
      toggle() {}
    },
    addEventListener() {},
    appendChild() {},
    removeChild() {},
    querySelector() {
      return element;
    },
    getContext() {
      return new Proxy({}, {
        get() {
          return () => {};
        }
      });
    },
    setAttribute() {},
    getAttribute() {
      return null;
    },
    add() {},
    focus() {}
  };

  return element;
}

export function createContext() {
  const elements = new Map();
  const storage = new Map();

  function getElement(id) {
    if (!elements.has(id)) {
      elements.set(id, createElement(id));
    }

    return elements.get(id);
  }

  const document = {
    getElementById: getElement,
    querySelector() {
      return createElement();
    },
    querySelectorAll() {
      return [];
    },
    createElement(tag) {
      return createElement(tag);
    },
    createTextNode() {
      return createElement();
    },
    body: createElement("body"),
    head: createElement("head"),
    documentElement: createElement("html"),
    addEventListener() {},
    open() {},
    write() {},
    close() {}
  };

  const context = {
    console: {
      log() {},
      warn() {},
      error() {}
    },
    document,
    window: null,
    localStorage: {
      getItem(key) {
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem(key, value) {
        storage.set(key, String(value));
      },
      removeItem(key) {
        storage.delete(key);
      }
    },
    URL,
    URLSearchParams,
    Blob,
    Option: function Option(value, label) {
      this.value = value;
      this.text = label;
    },
    setTimeout() {
      return 1;
    },
    clearTimeout() {},
    setInterval() {
      return 1;
    },
    clearInterval() {},
    requestAnimationFrame() {
      return 1;
    },
    cancelAnimationFrame() {},
    fetch: async () => ({
      ok: true,
      json: async () => []
    }),
    alert() {},
    confirm() {
      return true;
    },
    prompt() {
      return null;
    },
    speechSynthesis: {
      cancel() {},
      speak() {},
      getVoices() {
        return [];
      }
    },
    SpeechSynthesisUtterance: function SpeechSynthesisUtterance() {},
    navigator: {},
    location: {
      search: "",
      href: "",
      protocol: "https:"
    },
    matchMedia() {
      return { matches: false };
    },
    performance: {
      now() {
        return 0;
      }
    },
    Intl,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Error
  };

  context.window = context;
  return { context, storage };
}

export function instrumentBeforeIifeEnd(source, expression, name) {
  const marker = "})();";
  const position = source.lastIndexOf(marker);

  if (position === -1) {
    throw new Error(`Could not instrument ${name}.`);
  }

  return source.slice(0, position) +
    `globalThis.${expression}\n` +
    source.slice(position);
}

function generalEntries(languageDatabases) {
  return Object.entries(languageDatabases).flatMap(([language, database]) => {
    const normalizedLanguage = language.toLowerCase();

    return database.split(/\r?\n/).filter(Boolean).map((line, index) => {
      const [word, translation, level] = line.split("|");

      return {
        id: `general-${normalizedLanguage}-${index}`,
        key: normalizeKey(word),
        word,
        translation,
        level,
        language: normalizedLanguage,
        source: "historical-core"
      };
    });
  });
}

function unitInventory(unitVocabulary, language = "en") {
  return Object.entries(unitVocabulary).map(([unitKey, unit]) => ({
    key: unitKey,
    title: unit.title,
    sections: unit.sections.map((section, sectionIndex) => ({
      index: sectionIndex,
      title: section.title,
      words: section.words.map(([word, translation], wordIndex) => ({
        id: `school-${language}-${unitKey}-${sectionIndex}-${wordIndex}`,
        key: normalizeKey(word),
        word,
        translation,
        language
      }))
    }))
  }));
}

function mapEntries(map) {
  return Object.entries(map).map(([key, alternatives]) => ({
    key,
    normalizedKey: normalizeKey(key),
    alternatives: [...alternatives]
  })).sort((left, right) => left.normalizedKey.localeCompare(right.normalizedKey));
}

function exampleEntries(map) {
  return Object.entries(map).map(([key, sentences]) => ({
    key,
    normalizedKey: normalizeKey(key),
    sentences: [...sentences]
  })).sort((left, right) => left.normalizedKey.localeCompare(right.normalizedKey));
}

function germanExampleEntries(map) {
  return Object.entries(map).map(([key, examples]) => ({
    key,
    normalizedKey: normalizeKey(key),
    examples: examples.map(example => ({
      text: example.text,
      highlight: example.highlight
    }))
  })).sort((left, right) => left.normalizedKey.localeCompare(right.normalizedKey));
}

function findDuplicates(entries, label) {
  const grouped = new Map();

  entries.forEach(entry => {
    const key = entry.normalizedKey ?? normalizeKey(entry.key);
    const group = grouped.get(key) || [];
    group.push(entry);
    grouped.set(key, group);
  });

  return [...grouped.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([key, group]) => ({
      key,
      label,
      count: group.length,
      ids: group.map(entry => entry.id ?? null),
      values: group.map(entry => ({
        word: entry.word ?? null,
        translation: entry.translation ?? null,
        source: entry.source ?? null
      }))
    }));
}

export function inventoryAssets(
  readFile = relativePath => fs.readFileSync(path.join(ROOT, relativePath))
) {
  return ASSET_FILES.map(relativePath => {
    const content = readFile(relativePath);

    return {
      path: relativePath,
      bytes: content.length,
      sha256: sha256(content)
    };
  });
}

async function fetchBytes(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function fetchText(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }

  return response.text();
}

/* Builds the inventories from the runtime data objects. Shared with
   snapshot-static-app.mjs, which feeds it the data of the unpacked app. */
export function buildDataInventories({
  coreSnapshot,
  coreExamples,
  patchSnapshot,
  examplesSnapshot,
  aiSnapshot,
  assets = inventoryAssets(),
  frenchUnits = {}
}) {
  const general = generalEntries(coreSnapshot.languageDatabases);
  const additionalEnglish = patchSnapshot.zunoNonaVocabulary.map(entry => ({
    id: null,
    key: normalizeKey(entry[0]),
    word: entry[0],
    translation: entry[1] || "",
    level: null,
    language: "en",
    source: "historical-patch-zunoNonaVocabulary"
  }));

  const vocabulary = {
    english: [...general.filter(entry => entry.language === "en"), ...additionalEnglish],
    french: general.filter(entry => entry.language === "fr")
  };

  /* Französische Unités gibt es erst seit dem Auspacken; die Baseline
     hat keine, daher bleibt sie unverändert reproduzierbar. */
  const units = [
    ...unitInventory(coreSnapshot.unitVocabulary),
    ...unitInventory(frenchUnits, "fr")
  ];
  const acceptedAnswers = {
    legacy: mapEntries(patchSnapshot.zunoAnswerAlternatives),
    englishSynonyms: mapEntries(aiSnapshot.synonymData),
    germanTranslations: mapEntries(aiSnapshot.translationData),
    frenchSynonyms: mapEntries(aiSnapshot.frenchSynonymData),
    frenchTranslations: mapEntries(aiSnapshot.frenchTranslationData)
  };

  const inventories = {
    vocabulary,
    units,
    examples: {
      coreSource: coreExamples,
      patchedSource: exampleEntries(
        Object.assign({}, coreSnapshot.exampleSentences, patchSnapshot.zunoCuratedExamples)
      ),
      runtime: {
        english: exampleEntries(examplesSnapshot.exampleSentences),
        french: exampleEntries(examplesSnapshot.frenchExampleSentences),
        german: germanExampleEntries(examplesSnapshot.germanExamples)
      }
    },
    acceptedAnswers,
    localStorage: [
      {
        key: "zuno_xp",
        expectedType: "string",
        parsedType: "number",
        source: "historical-core",
        default: 0
      },
      {
        key: "zuno_streak",
        expectedType: "string",
        parsedType: "number",
        source: "historical-core",
        default: 0
      },
      {
        key: "zuno_learned",
        expectedType: "string",
        parsedType: "array<string>",
        source: "historical-core",
        default: []
      },
      {
        key: "zuno_stats",
        expectedType: "string",
        parsedType: "object<string,{correct:number,wrong:number}>",
        source: "historical-core",
        default: {}
      },
      {
        key: "zuno_sessions",
        expectedType: "string",
        parsedType: "number",
        source: "historical-core",
        default: 0
      },
      {
        key: "zuno_last_lesson_day",
        expectedType: "string",
        parsedType: "YYYY-MM-DD",
        source: "progress.js",
        default: null
      },
      {
        key: "zuno_ai_pending_synonyms_v1",
        expectedType: "string",
        parsedType: "array<suggestion>",
        source: "zuno-ai.js",
        default: []
      },
      {
        key: "zunoArcadeHighscores",
        expectedType: "string",
        parsedType: "object<game,string|number>",
        source: "games.js",
        default: {}
      },
      {
        key: "zuno_admin_streak_snapshot_v1",
        expectedType: "string",
        parsedType: "number",
        source: "index.html",
        default: null
      }
    ],
    assets
  };

  const unitEntries = units.flatMap(unit =>
    unit.sections.flatMap(section => section.words)
  );

  const duplicateReport = {
    vocabulary: findDuplicates(
      [...vocabulary.english, ...vocabulary.french],
      "vocabulary"
    ),
    units: findDuplicates(unitEntries, "textbook-units"),
    examples: {
      coreSource: findDuplicates(coreExamples, "core-examples"),
      runtimeEnglish: findDuplicates(
        inventories.examples.runtime.english,
        "runtime-english-examples"
      ),
      runtimeFrench: findDuplicates(
        inventories.examples.runtime.french,
        "runtime-french-examples"
      ),
      runtimeGerman: findDuplicates(
        inventories.examples.runtime.german,
        "runtime-german-examples"
      )
    },
    acceptedAnswers: Object.fromEntries(
      Object.entries(acceptedAnswers).map(([name, entries]) => [
        name,
        findDuplicates(entries, name)
      ])
    )
  };

  const hashes = {
    vocabulary: hashData(inventories.vocabulary),
    units: hashData(inventories.units),
    examples: hashData(inventories.examples),
    acceptedAnswers: hashData(inventories.acceptedAnswers),
    localStorage: hashData(inventories.localStorage),
    assets: hashData(inventories.assets),
    duplicates: hashData(duplicateReport)
  };

  hashes.complete = hashData({
    inventories,
    duplicates: duplicateReport,
    hashes
  });

  return { inventories, duplicateReport, hashes };
}

async function main() {
  const [coreHtml, patchHtml] = await Promise.all([
    fetchText(SOURCES.core),
    fetchText(SOURCES.patch)
  ]);

  const coreScript = extractScript(coreHtml);
  const patchScript = extractPatch(patchHtml);
  const baselineFiles = new Map(await Promise.all(
    [...new Set([...ASSET_FILES, ...LOCAL_MODULES])].map(async relativePath =>
      [relativePath, await fetchBytes(BASELINE_FILES + relativePath)]
    )
  ));
  const readBaselineFile = relativePath => baselineFiles.get(relativePath);

  const examplesScript = readBaselineFile("zuno-examples.js").toString("utf8");
  const aiScript = readBaselineFile("zuno-ai.js").toString("utf8");
  const { context } = createContext();
  const sandbox = vm.createContext(context);

  const coreWithSnapshot =
    coreScript +
    "\nglobalThis.__coreSnapshot={languageDatabases,unitVocabulary,exampleSentences,state};";

  const patchWithSnapshot =
    patchScript +
    "\nglobalThis.__patchSnapshot={zunoCuratedExamples,zunoAnswerAlternatives,zunoNonaVocabulary};";

  const examplesWithSnapshot = instrumentBeforeIifeEnd(
    examplesScript,
    "__examplesSnapshot={exampleSentences,frenchExampleSentences,germanExamples,vocabulary};",
    "zuno-examples.js"
  );

  const aiWithSnapshot = instrumentBeforeIifeEnd(
    aiScript,
    "__aiSnapshot={synonymData,translationData,frenchSynonymData,frenchTranslationData};",
    "zuno-ai.js"
  );

  new vm.Script(coreWithSnapshot, { filename: "historical-core.js" }).runInContext(sandbox);
  const coreSnapshot = context.__coreSnapshot;
  const coreExamples = exampleEntries(coreSnapshot.exampleSentences);

  new vm.Script(patchWithSnapshot, { filename: "historical-patch.js" }).runInContext(sandbox);
  const patchSnapshot = context.__patchSnapshot;

  new vm.Script(examplesWithSnapshot, { filename: "zuno-examples.js" }).runInContext(sandbox);
  const examplesSnapshot = context.__examplesSnapshot;

  new vm.Script(aiWithSnapshot, { filename: "zuno-ai.js" }).runInContext(sandbox);
  const aiSnapshot = context.__aiSnapshot;

  const { inventories, duplicateReport, hashes } = buildDataInventories({
    coreSnapshot,
    coreExamples,
    patchSnapshot,
    examplesSnapshot,
    aiSnapshot,
    assets: inventoryAssets(readBaselineFile)
  });

  const baseline = {
    schemaVersion: 1,
    sources: {
      core: {
        url: SOURCES.core,
        sha256: sha256(coreHtml)
      },
      patch: {
        url: SOURCES.patch,
        sha256: sha256(patchHtml)
      },
      localModules: Object.fromEntries(LOCAL_MODULES.map(relativePath => {
        const content = readBaselineFile(relativePath);
        return [relativePath, {
          sha256: sha256(content),
          bytes: content.length
        }];
      }))
    },
    inventories,
    duplicates: duplicateReport,
    hashes
  };

  fs.writeFileSync(OUTPUT, JSON.stringify(baseline, null, 2) + "\n");

  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}.`);
  console.log(`Complete baseline hash: ${hashes.complete}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
