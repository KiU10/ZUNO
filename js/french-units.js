/* =========================================
   ZUNO – Französische Unités
   Training nach Unité und Abschnitt mit den Wörtern aus
   data/fr-units.js. Fortschritt wie bei den englischen Units:
   Wort-ID school-fr-<unit>-<abschnitt>-<wort>.

   Damit Schreibweisen aus dem Buch die Antwort nicht unnötig
   streng machen, gelten zusätzlich Varianten als richtig:
   - Klammern: „der Schul(jahres)beginn“ → Schulbeginn, Schuljahresbeginn
   - Schrägstrich: „un Allemand/une Allemande“ → jede Form einzeln
   - Platzhalter: „illuminer qc“ → illuminer, „etw. beleuchten“ → beleuchten
   - Deutsch ohne Artikel: „eine Reise“ → Reise
   Beim Französischen bleibt der Artikel Pflicht (Genus lernen).
========================================= */

(function() {
  "use strict";

  const units = (window.ZUNO_DATA && window.ZUNO_DATA.fr && window.ZUNO_DATA.fr.units) || {};

  const GERMAN_ARTICLE = /^([Dd]er|[Dd]ie|[Dd]as|[Dd]en|[Dd]em|[Dd]es|[Ee]in|[Ee]ine|[Ee]inen|[Ee]inem|[Ee]iner)\s+(\p{Lu}.*)$/u;
  const GERMAN_OBJECT = /^((etw|jdn|jdm|jds)\.(\/(etw|jdn|jdm|jds)\.)?\s+)+/i;
  const FRENCH_OBJECT = /(\s+(qc|qn)(\/(qc|qn))?)+$/i;

  function collapse(value) {
    return String(value)
      .replace(/\s+/g, " ")
      .replace(/\s*(…|\.\.\.)\s*$/, "")
      .trim();
  }

  /* „X(Y)Z“ → „XZ“ und „XYZ“; „(Stadt-)Viertel“ → „Viertel“, „Stadtviertel“ */
  function expandParentheses(value) {
    let results = [String(value)];

    for (let round = 0; round < 4; round++) {
      const next = [];
      let changed = false;

      results.forEach(text => {
        const match = text.match(/\(([^()]*)\)/);

        if (!match) {
          next.push(text);
          return;
        }

        changed = true;

        const before = text.slice(0, match.index);
        const after = text.slice(match.index + match[0].length);
        const inner = match[1].endsWith("-")
          ? match[1].slice(0, -1) + after.trimStart().charAt(0).toLowerCase() + after.trimStart().slice(1)
          : null;

        next.push(before + after);

        /* Erklärungen wie „(Teil der Region Grand Est)“ nur weglassen */
        if (inner !== null) next.push(before + inner);
        else if (!/\s/.test(match[1].trim())) next.push(before + match[1] + after);
      });

      results = next;
      if (!changed) break;
    }

    return results.map(collapse);
  }

  /* Schrägstrich: Die Wortgruppen links und rechts davon sind gleich lang
     („un Allemand/une Allemande“, „dank einer Person/einer Sache“,
     „tous/toutes les …“, „jdn./etw. ernst nehmen“). Ein einzelner
     Buchstabe rechts ist eine Endung: „eine/r“ → eine, einer. */
  function expandSlashes(value) {
    const text = collapse(value);
    const slash = text.indexOf("/");

    if (slash < 0) return [text];

    const left = text.slice(0, slash).trim().split(" ");
    const right = text.slice(slash + 1).trim().split(" ");
    const size = Math.min(left.length, right.length);

    const prefix = left.slice(0, left.length - size);
    const leftPhrase = left.slice(left.length - size);
    const rightPhrase = right.slice(0, size);
    const suffix = right.slice(size);

    if (size === 1 && /^[a-zäöü]$/.test(rightPhrase[0])) {
      rightPhrase[0] = leftPhrase[0] + rightPhrase[0];
    }

    return [leftPhrase, rightPhrase]
      .map(phrase => collapse([...prefix, ...phrase, ...suffix].join(" ")))
      .flatMap(expandSlashes);
  }

  function baseVariants(value) {
    return expandParentheses(value)
      .flatMap(expandSlashes)
      .filter(item => item && !item.endsWith("-"));
  }

  function frenchVariants(word) {
    const variants = baseVariants(word);

    variants.slice().forEach(item => {
      const stripped = item.replace(FRENCH_OBJECT, "").trim();
      if (stripped && stripped !== item) variants.push(stripped);
    });

    return [...new Set(variants)];
  }

  function germanVariants(translation) {
    const variants = String(translation)
      .split(";")
      .flatMap(baseVariants);

    variants.slice().forEach(item => {
      const withoutObject = item.replace(GERMAN_OBJECT, "").trim();
      if (withoutObject && withoutObject !== item) variants.push(withoutObject);
    });

    variants.slice().forEach(item => {
      const match = item.match(GERMAN_ARTICLE);
      if (match) variants.push(match[2]);
    });

    return [...new Set(variants)];
  }

  /* Die Stelle im Satz, an der das Wort vorkommt (für die Markierung).
     Erst wörtlich, dann über den Wortstamm („beleuchten“ → „beleuchtet“). */
  function findHighlight(sentence, variants) {
    const text = String(sentence || "");
    const lower = text.toLowerCase();
    const sorted = [...variants].sort((a, b) => b.length - a.length);

    for (const variant of sorted) {
      const index = lower.indexOf(variant.toLowerCase());
      if (variant.length >= 3 && index >= 0) {
        return text.slice(index, index + variant.length);
      }
    }

    for (const variant of sorted) {
      const last = variant.split(" ").pop();
      const stem = last.toLowerCase().slice(0, Math.max(4, last.length - 2));

      if (stem.length < 4) continue;

      const match = text.match(new RegExp("[\\p{L}'-]*" + stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\p{L}-]*", "iu"));
      if (match) return match[0];
    }

    return "";
  }

  function makeWord(unitKey, section, sectionIndex, entry, wordIndex) {
    const [word, translation] = entry;

    return {
      id: `school-fr-${unitKey}-${sectionIndex}-${wordIndex}`,
      word,
      translation,
      language: "fr",
      school: true,
      unitKey,
      sectionIndex,
      section: section.title,
      acceptedAnswers: frenchVariants(word),
      acceptedTranslations: germanVariants(translation)
    };
  }

  function getUnitWords(unitKey, sectionKey) {
    const unit = units[unitKey];
    if (!unit) return [];

    const words = [];

    unit.sections.forEach((section, sectionIndex) => {
      if (sectionKey !== "all" && section.key !== sectionKey) return;

      section.words.forEach((entry, wordIndex) => {
        words.push(makeWord(unitKey, section, sectionIndex, entry, wordIndex));
      });
    });

    return words;
  }

  function getAllWords() {
    return Object.keys(units).flatMap(key => getUnitWords(key, "all"));
  }

  function startUnit(unitKey, sectionKey) {
    const words = getUnitWords(unitKey, sectionKey || "all");

    if (!words.length) {
      alert("In diesem Bereich gibt es noch keine Vokabeln.");
      return;
    }

    startSession(shuffle(words), true, "fr");
  }

  /* Auswahlfelder aus den Daten füllen */
  function fillSections() {
    const unitSelect = document.getElementById("zunoFrenchUnit");
    const sectionSelect = document.getElementById("zunoFrenchAtelier");
    if (!unitSelect || !sectionSelect) return;

    const unit = units[unitSelect.value];
    sectionSelect.innerHTML = "";
    sectionSelect.appendChild(new Option("Alle Bereiche", "all"));

    (unit ? unit.sections : []).forEach(section => {
      sectionSelect.appendChild(
        new Option(`${section.title} (${section.words.length})`, section.key)
      );
    });
  }

  function fillUnits() {
    const unitSelect = document.getElementById("zunoFrenchUnit");
    if (!unitSelect || !Object.keys(units).length) return;

    unitSelect.innerHTML = "";

    Object.entries(units).forEach(([key, unit]) => {
      unitSelect.appendChild(new Option(unit.title, key));
    });

    unitSelect.addEventListener("change", fillSections);
    fillSections();
  }

  window.ZUNOFrench = {
    units,
    startUnit,
    getUnitWords,
    getAllWords,
    frenchVariants,
    germanVariants,
    findHighlight
  };

  if (typeof document !== "undefined" && document.getElementById) {
    fillUnits();

    /* Das Dashboard wurde schon vor diesem Skript gezeichnet */
    if (typeof updateDashboard === "function") updateDashboard();
  }
})();
