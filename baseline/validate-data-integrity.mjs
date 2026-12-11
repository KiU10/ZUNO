#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASELINE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "zuno-data-integrity.json"
);

function canonical(value) {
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

function hashData(value) {
  return crypto.createHash("sha256").update(canonical(value)).digest("hex");
}

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    fail(`Cannot read ${filePath}: ${error.message}`);
    return null;
  }
}

function verifyHash(candidate, category, expected) {
  const actual = hashData(candidate);

  if (actual !== expected) {
    fail(`${category} hash mismatch: expected ${expected}, got ${actual}`);
  }
}

function verifyBaseline(baseline) {
  if (!baseline || baseline.schemaVersion !== 1) {
    fail("Baseline schemaVersion must be 1.");
    return false;
  }

  const required = [
    "vocabulary",
    "units",
    "examples",
    "acceptedAnswers",
    "localStorage",
    "assets"
  ];

  for (const category of required) {
    if (!baseline.inventories?.[category]) {
      fail(`Missing inventory: ${category}`);
      continue;
    }

    verifyHash(
      baseline.inventories[category],
      category,
      baseline.hashes?.[category]
    );
  }

  verifyHash(baseline.duplicates, "duplicates", baseline.hashes?.duplicates);

  const {
    complete: _complete,
    ...categoryHashes
  } = baseline.hashes;

  const complete = hashData({
    inventories: baseline.inventories,
    duplicates: baseline.duplicates,
    hashes: categoryHashes
  });

  if (complete !== baseline.hashes?.complete) {
    fail(
      `Complete baseline hash mismatch: expected ${baseline.hashes?.complete}, got ${complete}`
    );
  }

  return process.exitCode !== 1;
}

/* With --ignore-code-assets, .html and .js files may differ from the
   baseline (they are expected to change when the app is restructured);
   images and stylesheets must still match byte for byte. */
const CODE_ASSET = /\.(html|js)$/;

function compareAssets(expected, actual, ignoreCode) {
  if (!ignoreCode) {
    return JSON.stringify(actual) === JSON.stringify(expected);
  }

  const relevant = list => (list || []).filter(asset => !CODE_ASSET.test(asset.path));
  const changedCode = expected
    .filter(asset => CODE_ASSET.test(asset.path))
    .filter(asset => {
      const current = (actual || []).find(item => item.path === asset.path);
      return !current || current.sha256 !== asset.sha256;
    })
    .map(asset => asset.path);

  if (changedCode.length) {
    console.log(`Note: code files changed (ignored): ${changedCode.join(", ")}`);
  }

  return JSON.stringify(relevant(actual)) === JSON.stringify(relevant(expected));
}

/* --allow-additions: everything in the baseline must still be there,
   unchanged; new entries may be added.
   - objects: every baseline key present, values contained recursively
   - arrays of entries with "id" or "key": matched by that field
   - other arrays (e.g. words of a section, example sentences): the
     baseline must be a prefix, because word IDs depend on position */
function entryId(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return undefined;
  if (item.id !== undefined && item.id !== null) return "id:" + item.id;
  if (item.key !== undefined) return "key:" + item.key + "|" + (item.path ?? "");
  if (item.path !== undefined) return "path:" + item.path;
  return undefined;
}

/* With --allow-reworded-examples, sentence texts may differ (the sentences
   were reworded on purpose); every word must still have as many sentences. */
let rewordedExamples = false;
let rewordedCount = 0;

function isRewordable(where) {
  return rewordedExamples &&
    where.startsWith("examples") &&
    (/\.sentences\[\d+\]$/.test(where) || /\.text$/.test(where));
}

/* With --allow-renamed-titles, unit and section titles may differ (they were
   replaced by neutral titles on purpose); keys, sections and words may not. */
let renamedTitles = false;
let renamedCount = 0;

function isRenamable(where) {
  return renamedTitles && where.startsWith("units") && /\.title$/.test(where);
}

function missingParts(expected, actual, where, out) {
  if (out.length >= 20) return out;

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      out.push(where + ": expected a list");
      return out;
    }

    const keyed = expected.length > 0 && expected.every(item => entryId(item) !== undefined);

    if (keyed) {
      const byId = new Map(actual.map(item => [entryId(item), item]));

      expected.forEach(item => {
        const id = entryId(item);
        if (!byId.has(id)) out.push(where + ": missing " + id);
        else missingParts(item, byId.get(id), where + "[" + id + "]", out);
      });
    } else {
      expected.forEach((item, index) => {
        if (index >= actual.length) out.push(where + "[" + index + "]: missing");
        else missingParts(item, actual[index], where + "[" + index + "]", out);
      });
    }

    return out;
  }

  if (expected && typeof expected === "object") {
    if (!actual || typeof actual !== "object") {
      out.push(where + ": expected an object");
      return out;
    }

    Object.keys(expected).forEach(key => {
      if (!(key in actual)) out.push(where + "." + key + ": missing");
      else missingParts(expected[key], actual[key], where + "." + key, out);
    });

    return out;
  }

  if (expected !== actual) {
    if (isRewordable(where) && typeof expected === "string" && typeof actual === "string" && actual.trim()) {
      rewordedCount += 1;
      return out;
    }

    if (isRenamable(where) && typeof expected === "string" && typeof actual === "string" && actual.trim()) {
      renamedCount += 1;
      return out;
    }

    out.push(where + ": changed " + JSON.stringify(expected) + " -> " + JSON.stringify(actual));
  }

  return out;
}

function compareInventory(baseline, candidate, ignoreCodeAssets, allowAdditions) {
  const categories = [
    "vocabulary",
    "units",
    "examples",
    "acceptedAnswers",
    "localStorage",
    "assets"
  ];

  for (const category of categories) {
    const expected = baseline.inventories[category];
    const actual = candidate.inventories?.[category];

    if (category === "assets") {
      if (!compareAssets(expected, actual, ignoreCodeAssets)) {
        fail(`${category} differs from the baseline.`);
      }
      continue;
    }

    if (allowAdditions ||
        (rewordedExamples && category === "examples") ||
        (renamedTitles && category === "units")) {
      const before = rewordedCount;
      const renamedBefore = renamedCount;
      const missing = missingParts(expected, actual, category, []);

      missing.forEach(item => fail(item));

      if (rewordedCount > before) {
        console.log(`Note: ${category}: ${rewordedCount - before} sentences reworded (allowed).`);
      }

      if (renamedCount > renamedBefore) {
        console.log(`Note: ${category}: ${renamedCount - renamedBefore} titles renamed (allowed).`);
      }

      if (!missing.length && allowAdditions && JSON.stringify(actual) !== JSON.stringify(expected)) {
        console.log(`Note: ${category} has additions (allowed).`);
      }

      continue;
    }

    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      fail(`${category} differs from the baseline.`);
    }
  }

  /* With additions or reworded sentences, the duplicate report changes legitimately. */
  if (!allowAdditions && !rewordedExamples &&
      JSON.stringify(candidate.duplicates) !== JSON.stringify(baseline.duplicates)) {
    fail("Duplicate/inconsistency report differs from the baseline.");
  }
}

const args = process.argv.slice(2);
const candidateFlag = args.indexOf("--candidate");
const candidatePath = candidateFlag === -1
  ? null
  : args[candidateFlag + 1];

const baseline = readJson(BASELINE);

if (!baseline || !verifyBaseline(baseline)) {
  process.exit(1);
}

if (!candidatePath) {
  console.log("PASS: baseline structure and hashes are valid.");
  process.exit(0);
}

const candidate = readJson(path.resolve(candidatePath));

if (!candidate) {
  process.exit(1);
}

rewordedExamples = args.includes("--allow-reworded-examples");
renamedTitles = args.includes("--allow-renamed-titles");

compareInventory(
  baseline,
  candidate,
  args.includes("--ignore-code-assets"),
  args.includes("--allow-additions")
);

if (process.exitCode === 1) {
  process.exit(1);
}

console.log(`PASS: ${candidatePath} matches the ZUNO data baseline.`);
