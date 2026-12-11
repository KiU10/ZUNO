# ZUNO data-integrity baseline report

## Created artifacts

- `baseline/generate-data-integrity-baseline.mjs`
- `baseline/validate-data-integrity.mjs`
- `baseline/zuno-data-integrity.json`
- `baseline/README.md`
- `baseline/REPORT.md`

No existing application file was modified.

## Source data

The baseline was extracted from:

- Core application:
  `https://raw.githubusercontent.com/KiU10/ZUNO/3ade70981b096db00dd74d30e5eaf067d50263bc/index.html`
- Historical vocabulary patch:
  `https://raw.githubusercontent.com/KiU10/ZUNO/e91adbeb9ffd118ca3eeccee2fc6db094dbb6bad/index.html`
- Current local modules:
  `zuno-ai.js`, `zuno-examples.js`, `games.js`, and `progress.js`

The exact source hashes and local-module hashes are recorded in
`zuno-data-integrity.json`.

## Inventory counts

| Inventory | Count |
|---|---:|
| General English vocabulary | 79 |
| Additional English vocabulary from the historical patch | 21 |
| Total English vocabulary | 100 |
| General French vocabulary | 76 |
| Total French vocabulary | 76 |
| Textbook units | 5 |
| Textbook sections | 12 |
| Textbook vocabulary entries | 300 |
| Core example entries | 45 |
| Patched example entries | 367 |
| Runtime English example entries | 367 |
| Runtime French example entries | 97 |
| Runtime German example entries | 19 |
| Core example sentences | 135 |
| Runtime English example sentences | 734 |
| Runtime French example sentences | 194 |
| Runtime German example objects | 38 |
| Legacy answer-alternative entries | 21 |
| Legacy answer alternatives | 37 |
| English synonym entries | 23 |
| English synonyms | 65 |
| German translation entries | 25 |
| German translations | 52 |
| French synonym entries | 0 |
| French translation entries | 0 |
| LocalStorage key schemas | 9 |
| Referenced local files/assets | 14 |

The baseline contains exact strings, punctuation, capitalization, translations,
ordering, IDs, normalized keys, section assignments, and example data.

## Deterministic hashes

| Category | SHA-256 |
|---|---|
| Vocabulary | `a8b3da0ea16f335048ef148ef697732c84cb4877f897ed0aa58a12e05a587522` |
| Textbook units | `1bcf2e9b4390fe64f0810a6c1ebb7809e3518254cf9c0db4838a707d31c13965` |
| Examples | `bd852b302364617fa87729978f177f102248d5aa99ae802e8654182a9c3d4d35` |
| Accepted answers | `cf45994453a3971ee0743dc977dd77e521355a7345e7f7db7774e65ea051cd65` |
| LocalStorage | `8be2e23ce3e80bde1da7415867722fb6320dfe9709ccf47d53ef826e36fbbe41` |
| Assets | `fddc7ea185e9604ff34924da9f8af4368db27028176d9bc422fb9d89a687d5db` |
| Duplicate report | `f32fa9ae0efab9b8ad5ae455c5650ee42b23fa61ea3f817b97acb9bb8bc42874` |
| Complete baseline | `f6595fe2ce8d14a91a2d8d40035102670cb848720b888701920aab6ab55a7213` |

Regenerating the baseline produced the same complete hash.

## Duplicate and inconsistency findings

No duplicate normalized keys were found in general vocabulary, examples, or
accepted-answer maps.

Eight textbook entries are intentionally duplicated across unit/section IDs:

| Key | IDs | Finding |
|---|---|---|
| `to succeed (in)` | `school-en-acrossCultures-0-36`, `school-en-unit1-1-17` | Exact duplicate |
| `to trample (on)` | `school-en-acrossCultures-0-37`, `school-en-unit1-1-19` | Exact duplicate |
| `to bring up` | `school-en-acrossCultures-0-40`, `school-en-acrossCultures2-0-25` | Translation differs |
| `the outback` | `school-en-acrossCultures-0-48`, `school-en-unit1-0-7` | Exact duplicate |
| `plain` | `school-en-unit1-1-25`, `school-en-textSmart1-0-13` | Translation differs |
| `to emigrate` | `school-en-unit1-2-6`, `school-en-focusAotearoa-0-0` | Translation differs |
| `ancestor` | `school-en-unit1-2-18`, `school-en-unit1-3-10` | Exact duplicate |
| `to conclude` | `school-en-unit1-4-11`, `school-en-textSmart1-0-18` | Translation differs |

These findings are preserved as source data; no entries were corrected or
removed.

## Asset inventory

The baseline records exact paths, byte counts, and SHA-256 hashes for:

- `app-icon.png`
- `IMG_2557.png`
- `IMG_2558.png`
- `IMG_2559.png`
- `IMG_2560.png`
- `IMG_2561.png`
- `IMG_2562.png`
- `games.css`
- `animations.css`
- `index.html`
- `zuno-ai.js`
- `zuno-examples.js`
- `games.js`
- `progress.js`

## Validation coverage

The validator checks:

- Missing or changed vocabulary entries.
- Changed translations and entry ordering.
- Changed IDs and normalized keys.
- Missing or changed textbook units and sections.
- Missing or changed examples and example ordering.
- Changed accepted-answer alternatives.
- Missing or changed LocalStorage keys and expected data shapes.
- Missing or changed asset paths, byte counts, and hashes.
- Added, removed, or changed duplicate/inconsistency findings.
- Internal category hashes and the complete baseline hash.

A future candidate can be checked with:

```text
node baseline/validate-data-integrity.mjs --candidate path/to/candidate.json
```

## Unresolved data sources

- Existing user-specific LocalStorage values are intentionally not embedded.
  They vary by browser and cannot be reconstructed from repository files.
- Dynamically approved Supabase suggestions are intentionally not embedded.
  They are remote, mutable, and not a deterministic repository source.
- No French textbook-unit data is present in the extracted source. The current
  French unit UI is a placeholder, so there are no French unit entries to
  baseline.
- The baseline does not include the exact contents of remote Supabase rows,
  because doing so would require an external service and could introduce
  mutable or sensitive data into the repository.
