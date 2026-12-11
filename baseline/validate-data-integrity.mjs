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

function compareInventory(baseline, candidate) {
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

    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      fail(`${category} differs from the baseline.`);
    }
  }

  if (JSON.stringify(candidate.duplicates) !== JSON.stringify(baseline.duplicates)) {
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

compareInventory(baseline, candidate);

if (process.exitCode === 1) {
  process.exit(1);
}

console.log(`PASS: ${candidatePath} matches the ZUNO data baseline.`);
