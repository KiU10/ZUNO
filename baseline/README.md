# ZUNO data-integrity baseline

This directory contains the read-only data-preservation baseline for the ZUNO3
architecture migration.

## Files

- `generate-data-integrity-baseline.mjs` recreates the baseline from the two
  pinned historical HTML commits and the local modules of commit `01f1e70`.
- `zuno-data-integrity.json` contains the exact inventories, source hashes,
  category hashes, complete hash, and duplicate/inconsistency report.
- `snapshot-static-app.mjs` builds a candidate snapshot from the unpacked,
  static app (`data/`, `js/`, root modules), offline.
- `validate-data-integrity.mjs` verifies the baseline and can compare a future
  candidate snapshot with:

  ```text
  node baseline/validate-data-integrity.mjs --candidate path/to/candidate.json
  ```

## Checking the static app

```text
node baseline/snapshot-static-app.mjs /tmp/zuno-candidate.json
node baseline/validate-data-integrity.mjs --candidate /tmp/zuno-candidate.json --ignore-code-assets
```

The snapshot script runs the data and logic files in the order `index.html`
loads them and builds the same inventories as the generator.
Files that moved since the baseline was taken are listed in
`asset-moves.json`; the snapshot reads them from their new place and reports
them under their baseline path, so their content is still compared.
`--ignore-code-assets` lets `.html` and `.js` files differ from the baseline
(they changed when the app was unpacked); vocabulary, units, examples,
accepted answers, localStorage keys, duplicates, images and stylesheets must
still match exactly.

`--allow-additions` is for intentional additions such as new vocabulary or
example sentences. Everything in the baseline must still be there unchanged
(entries with an id or key are matched by it, other lists must keep the
baseline as their beginning). New entries, new keys and words appended at the
end of a list are allowed and reported as a note. A removed, changed or
inserted-in-the-middle entry still fails, because word IDs depend on position.

```bash
node baseline/validate-data-integrity.mjs --candidate /tmp/zuno-candidate.json --ignore-code-assets --allow-additions
```

`--allow-reworded-examples` is for intentionally reworded example
sentences (as in the copyright rewording). Sentence texts may then differ,
but every word must keep as many sentences as before; vocabulary, units and
accepted answers are still checked as usual. It can be combined with
`--allow-additions`.

`--allow-renamed-titles` is for the neutral unit and section titles that
replaced the textbook's chapter titles. Titles may then differ; unit keys,
sections and words are still checked as usual.

Current state of the app:

```bash
node baseline/validate-data-integrity.mjs --candidate /tmp/zuno-candidate.json --ignore-code-assets --allow-additions --allow-reworded-examples --allow-renamed-titles
```

## Reproducibility

The generator uses no packages or installation. It reads the pinned historical
commits over HTTPS and executes them with a minimal DOM/storage stub so that
the actual data objects, IDs, and runtime transformations are captured.
The local modules and assets (`zuno-ai.js`, `zuno-examples.js`, images, …)
are also read from a pinned commit (`01f1e70`, where the baseline was
created), not from the working tree: they have since moved and changed.
Running it rewrites `zuno-data-integrity.json` byte-identically:

```bash
node baseline/generate-data-integrity-baseline.mjs
git diff --stat baseline/zuno-data-integrity.json   # no output = identical
```

The candidate snapshot must use the same `schemaVersion` and `inventories`
structure as `zuno-data-integrity.json`. It should contain exact migrated data,
not normalized or rewritten values.

## Scope

The baseline includes:

- General English and French vocabulary, with IDs and normalized keys.
- Additional English vocabulary from the historical patch.
- Textbook units, sections, entry IDs, and ordering. The snapshot also
  lists the French unités from `data/fr-units.js` (added after the baseline,
  so they count as additions and are protected from then on).
- Core, patched, and runtime example sentences.
- German example text/highlight pairs.
- Legacy, English, German, and French accepted-answer alternatives.
- LocalStorage key names, expected storage types, parsed types, and defaults.
- Referenced local assets with byte counts and SHA-256 hashes.
- Duplicate and inconsistency reports. Eight English textbook entries appear
  in two units on purpose (e.g. `to succeed (in)`, `the outback`, `ancestor`);
  they are kept as they are in the book.

At creation the baseline held 100 English and 76 French general words and
300 English textbook entries in 5 units; complete hash
`f6595fe2ce8d14a91a2d8d40035102670cb848720b888701920aab6ab55a7213`.

The baseline does not include user-specific LocalStorage values, because those
vary by browser and are not repository data. It also does not include remotely
approved Supabase suggestions, because those values are dynamic and not
available as a deterministic source artifact.
