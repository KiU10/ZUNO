#!/usr/bin/env node

/*
  Writes the version into the assembled site (default: _site):
  - js/version.js gets build number, date and commit
  - sw.js gets a cache name per version, so old caches are cleaned up

  Uses GITHUB_RUN_NUMBER and GITHUB_SHA from GitHub Actions.
*/

import fs from "node:fs";
import path from "node:path";

const site = path.resolve(process.argv[2] || "_site");
const number = process.env.GITHUB_RUN_NUMBER || "dev";
const commit = (process.env.GITHUB_SHA || "").slice(0, 7);
const date = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
}).format(new Date());

const version = { number, date, commit };

fs.writeFileSync(
  path.join(site, "js/version.js"),
  "/* Automatisch erzeugt beim Veröffentlichen. */\n" +
  "window.ZUNO_VERSION = " + JSON.stringify(version, null, 2) + ";\n"
);

const swPath = path.join(site, "sw.js");
const sw = fs.readFileSync(swPath, "utf8");
const cacheLine = /const CACHE = "[^"]*";/;

if (!cacheLine.test(sw)) {
  throw new Error("sw.js: CACHE constant not found");
}

fs.writeFileSync(
  swPath,
  sw.replace(cacheLine, `const CACHE = "zuno-${number}-${commit || "dev"}";`)
);

console.log("Version:", JSON.stringify(version));
