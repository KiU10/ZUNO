/* =========================================
   ZUNO CORE
   Grundgerüst der App: Zustand, Fortschritt (localStorage),
   Lektionen, Abfrage, Statistiken.
   Früher Inline-Script aus Commit 3ade709, das beim Start von
   raw.githubusercontent.com geladen wurde.
   Die Lerninhalte kommen aus data/*.js.
========================================= */

const languageDatabases = {
  en: window.ZUNO_DATA.en.general,
  fr: window.ZUNO_DATA.fr.general
};

const unitVocabulary = window.ZUNO_DATA.en.units;

const exampleSentences = window.ZUNO_DATA.en.examples;

const exampleRotations = {};
function getExample(word) {
  const key = String(word).toLowerCase();
  const examples = exampleSentences[key] || [
    `We learned how to use "${word}" in class.`,
    `She used the word "${word}" in her sentence.`,
    `Can you think of an example with "${word}"?`
  ];
  const index = exampleRotations[key] || 0;
  exampleRotations[key] = (index + 1) % examples.length;
  return examples[index];
}

function highlightWord(sentence, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    const regex = new RegExp(`(${escaped})`, 'i');
    return escapeHTML(sentence).replace(regex, '<mark>$1</mark>');
  } catch (error) {
    return escapeHTML(sentence);
  }
}

const state = {
  xp: Number(localStorage.getItem('zuno_xp') || 0),
  streak: Number(localStorage.getItem('zuno_streak') || 0),
  learned: safeJsonParse(localStorage.getItem('zuno_learned'), []),
  stats: safeJsonParse(localStorage.getItem('zuno_stats'), {}),
  session: [],
  index: 0,
  correct: 0,
  wrong: 0,
  isSchool: false,
  sessionLanguage: 'en',
  currentMode: 'input',
  answered: false,
  sessionFinished: false
};

function safeJsonParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem('zuno_xp', String(state.xp));
  localStorage.setItem('zuno_streak', String(state.streak));
  localStorage.setItem('zuno_learned', JSON.stringify(state.learned));
  localStorage.setItem('zuno_stats', JSON.stringify(state.stats));
}

function showOnly(id) {
  ['dashboard', 'settings', 'unitSettings', 'exercise', 'result', 'statsPage', 'xpPage', 'arcadePage', 'learningPage', 'englishLearningPage', 'frenchLearningPage', 'frenchUnitSettings', 'adminPage'].forEach((key) => {
    document.getElementById(key).classList.toggle('hidden', key !== id);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showDashboard() { showOnly('dashboard'); updateDashboard(); }
function showGeneralSettings() { showOnly('settings'); }
function showUnitSettings() { showOnly('unitSettings'); }
function showStats() { renderStats(); showOnly('statsPage'); }

function parseGeneralDatabase(lang) {
  return (languageDatabases[lang] || '').trim().split('\n').filter(Boolean).map((line, index) => {
    const [word, translation, level] = line.split('|');
    return {
      id: `general-${lang}-${index}`,
      word,
      translation,
      level,
      language: lang,
      school: false
    };
  });
}

function getAllSchoolWords() {
  const words = [];
  Object.entries(unitVocabulary).forEach(([unitKey, unit]) => {
    unit.sections.forEach((section, sectionIndex) => {
      section.words.forEach(([word, translation], wordIndex) => {
        words.push({
          id: `school-en-${unitKey}-${sectionIndex}-${wordIndex}`,
          word,
          translation,
          language: 'en',
          school: true,
          unitKey,
          sectionIndex
        });
      });
    });
  });
  return words;
}

function getUnitWords(unitKey, choice) {
  const unit = unitVocabulary[unitKey];
  const result = [];
  unit.sections.forEach((section, sectionIndex) => {
    if (choice === 'all' || Number(choice) === sectionIndex) {
      section.words.forEach(([word, translation], wordIndex) => {
        result.push({
          id: `school-en-${unitKey}-${sectionIndex}-${wordIndex}`,
          word,
          translation,
          language: 'en',
          school: true,
          section: section.title
        });
      });
    }
  });
  return result;
}

function updateDashboard() {
  document.getElementById('headerXP').textContent = state.xp;
  document.getElementById('headerStreak').textContent = state.streak;
  const all = getAllSchoolWords();
  const learned = all.filter((word) => state.learned.includes(word.id)).length;
  document.getElementById('learnedCount').textContent = `${learned} / ${all.length} Wörter`;
  document.getElementById('dashboardProgress').style.width = `${all.length ? (learned / all.length * 100) : 0}%`;
  const hour = new Date().getHours();
  const greeting = document.getElementById('greeting');
  if (hour < 12) greeting.textContent = 'Guten Morgen!';
  else if (hour < 18) greeting.textContent = 'Schön, dass du da bist!';
  else greeting.textContent = 'Guten Abend!';
  if (hour >= 22 || hour < 6) document.getElementById('dashboardMascot').src = 'assets/mascot/sleep.png';
  else document.getElementById('dashboardMascot').src = 'assets/mascot/welcome.png';
}

function refreshUnitSections() {
  const key = document.getElementById('unitSelect').value;
  const select = document.getElementById('unitSection');
  select.innerHTML = '<option value="all">Alle Abschnitte</option>';
  unitVocabulary[key].sections.forEach((section, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = section.title;
    select.appendChild(option);
  });
}

document.getElementById('unitSelect').addEventListener('change', refreshUnitSections);
refreshUnitSections();

function startGeneral() {
  const lang = document.getElementById('generalLanguage').value;
  const level = document.getElementById('generalLevel').value;
  const words = parseGeneralDatabase(lang).filter((word) => word.level === level);
  if (!words.length) {
    alert('Für dieses Niveau sind gerade keine Wörter vorhanden.');
    return;
  }
  startSession(shuffle(words), false, lang);
}

function startUnit() {
  const key = document.getElementById('unitSelect').value;
  const section = document.getElementById('unitSection').value;
  const words = getUnitWords(key, section);
  if (!words.length) {
    alert('In diesem Abschnitt gibt es noch keine Vokabeln.');
    return;
  }
  startSession(shuffle(words), true, 'en');
}

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startSession(words, isSchool, lang) {
  state.session = words;
  state.index = 0;
  state.correct = 0;
  state.wrong = 0;
  state.isSchool = isSchool;
  state.sessionLanguage = lang;
  state.answered = false;
  state.sessionFinished = false;
  showOnly('exercise');
  renderQuestion();
}

function getModes() {
  return ['input', 'choice', 'reverse'];
}

function renderQuestion() {
  const word = state.session[state.index];
  if (!word) return finishSession();
  state.answered = false;
  document.getElementById('questionCounter').textContent = `${state.index + 1} / ${state.session.length}`;
  document.getElementById('lessonProgress').style.width = `${(state.index / state.session.length) * 100}%`;
  document.getElementById('feedbackArea').innerHTML = '';
  document.getElementById('nextButton').classList.add('hidden');
  const mode = getModes()[state.index % 3];
  state.currentMode = mode;

  const target = document.getElementById('targetWord');
  const example = document.getElementById('exampleSentence');
  const mascot = document.getElementById('exerciseMascot');
  mascot.src = 'assets/mascot/study.png';

  if (mode === 'reverse') {
    document.getElementById('modeLabel').textContent = 'Wie heißt das auf Englisch?';
    target.textContent = word.translation;
    example.classList.add('hidden');
    example.textContent = '';
    mascot.src = 'assets/mascot/think.png';
  } else {
    document.getElementById('modeLabel').textContent = mode === 'choice' ? 'Wähle die richtige Übersetzung' : 'Übersetze das Wort';
    target.textContent = word.word;
    const sentence = getExample(word.word);
    example.innerHTML = highlightWord(sentence, word.word);
    example.classList.remove('hidden');
    if (mode === 'choice') mascot.src = 'assets/mascot/think.png';
  }

  renderAnswerArea(word);
}

function renderAnswerArea(word) {
  const area = document.getElementById('answerArea');
  area.innerHTML = '';
  if (state.currentMode === 'choice') {
    const options = makeOptions(word);
    const wrapper = document.createElement('div');
    wrapper.className = 'answer-options';
    options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      const letter = document.createElement('span');
      letter.className = 'option-letter';
      letter.textContent = ['A', 'B', 'C', 'D'][index];
      const label = document.createElement('span');
      label.textContent = option;
      button.appendChild(letter);
      button.appendChild(label);
      button.onclick = () => checkAnswer(option, word);
      wrapper.appendChild(button);
    });
    area.appendChild(wrapper);
  } else {
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'answerInput';
    input.placeholder = state.currentMode === 'reverse' ? 'Englisches Wort eingeben …' : 'Deutsche Übersetzung eingeben …';
    input.autocomplete = 'off';
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') submitTypedAnswer();
    });
    area.appendChild(input);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'primary-btn';
    button.style.marginTop = '12px';
    button.textContent = 'Antwort prüfen';
    button.onclick = submitTypedAnswer;
    area.appendChild(button);
    input.focus();
  }
}

const trickyGroups = [
  ['immigrant', 'emigrant', 'migration', 'immigration'],
  ['to immigrate', 'to emigrate', 'to migrate', 'to settle'],
  ['to achieve', 'to succeed', 'to manage', 'to improve'],
  ['to prevent', 'to protect', 'to avoid', 'to beware'],
  ['to communicate', 'to pronounce', 'to translate', 'to understand'],
  ['responsibility', 'responsible', 'to be responsible for', 'to take responsibility'],
  ['ancestor', 'generation', 'community', 'background'],
  ['to overhear', 'to hear', 'to listen', 'to notice'],
  ['to apply for', 'to apply (to)', 'application', 'to settle'],
  ['to glow', 'to shine', 'to sting', 'to sweep'],
  ['chart', 'graph', 'overview', 'handout'],
  ['tradition', 'traditional', 'culture', 'custom'],
  ['to resent sb/sth', 'to respect', 'to assist', 'to distract']
];

function makeOptions(correctWord) {
  const correct = correctWord.translation;
  const word = correctWord.word.toLowerCase();
  const candidates = [];
  trickyGroups.forEach((group) => {
    if (group.includes(word)) {
      group.forEach((name) => {
        const match = state.session.find((item) => item.word.toLowerCase() === name.toLowerCase() && item.id !== correctWord.id);
        if (match) candidates.push(match.translation);
      });
    }
  });
  const pool = state.session.filter((item) => item.id !== correctWord.id).map((item) => item.translation);
  const unique = [...new Set([...candidates, ...shuffle(pool)])].filter((item) => normalize(item) !== normalize(correct));
  const distractors = unique.slice(0, 3);
  return shuffle([...distractors, correct]);
}

function submitTypedAnswer() {
  const input = document.getElementById('answerInput');
  if (!input) return;
  const value = input.value.trim();
  if (!value) return;
  checkAnswer(value, state.session[state.index]);
}

function normalize(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/\bsth\b\.?/g, 'something')
    .replace(/\bsb\b\.?/g, 'somebody')
    .replace(/\betw\b\.?/g, 'etwas')
    .replace(/\bjmdm\b\.?/g, 'jemandem')
    .replace(/\bjmdn\b\.?/g, 'jemanden')
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

function answerMatches(answer, word) {
  const expected = state.currentMode === 'reverse' ? word.word : word.translation;
  const normalizedAnswer = normalize(answer);
  const alternatives = expected.split(';').map((item) => item.trim());
  if (alternatives.some((item) => normalize(item) === normalizedAnswer)) return true;

  const extra = {
    'to be short of sth': ['to be short of something', 'to lack something'],
    'to manage (to do sth)': ['to manage to do something', 'to succeed'],
    'to apply for': ['to apply', 'to make an application'],
    'to bump into sb': ['to bump into somebody', 'to meet by chance'],
    'to learn by heart': ['to memorize', 'to memorise'],
    'to make progress': ['to improve'],
    'to be stuck': ['to get stuck'],
    'to communicate': ['to talk', 'to exchange information'],
    'to immigrate': ['to move to another country'],
    'to emigrate': ['to leave one\'s country'],
    'to succeed (in)': ['to be successful', 'to manage'],
    vocabulary: ['words', 'lexis'],
    'to prevent': ['to stop'],
    'to assist': ['to help']
  };
  const key = word.word.toLowerCase();
  if (state.currentMode === 'reverse' && extra[key]) {
    if (extra[key].some((item) => normalize(item) === normalizedAnswer)) return true;
  }
  return false;
}

function checkAnswer(answer, word) {
  if (state.answered) return;
  state.answered = true;
  const isCorrect = answerMatches(answer, word);

  if (isCorrect) {
    state.correct += 1;
    state.xp += 10;
    if (word.school) {
      state.learned = [...new Set([...state.learned, word.id])];
    }
  } else {
    state.wrong += 1;
  }

  if (word.school) recordSchoolAnswer(word, isCorrect);
  saveState();

  document.querySelectorAll('.option').forEach((button) => {
    button.disabled = true;
    const optionText = button.querySelector('span:last-child')?.textContent || button.textContent;
    if (answerMatches(optionText, word)) button.classList.add('correct');
    else if (normalize(optionText) === normalize(answer)) button.classList.add('wrong');
  });
  document.querySelectorAll('#answerArea input, #answerArea button').forEach((element) => {
    element.disabled = true;
  });

  const feedback = document.getElementById('feedbackArea');
  const correctAnswer = state.currentMode === 'reverse' ? word.word : word.translation;
  feedback.innerHTML = `<div class="feedback ${isCorrect ? 'good' : 'bad'}">${isCorrect ? '✓ Richtig! +10 XP' : `✕ Nicht ganz. Richtig wäre: ${escapeHTML(correctAnswer)}`}</div>`;
  document.getElementById('exerciseMascot').src = isCorrect ? 'assets/mascot/thumbs-up.png' : 'assets/mascot/think.png';
  updateDashboard();

  const isLastQuestion =
    state.index === state.session.length - 1;

  if (isLastQuestion) {
    document.getElementById('nextButton').classList.add('hidden');

    window.setTimeout(() => {
      if (
        state.answered &&
        !state.sessionFinished &&
        state.index === state.session.length - 1
      ) {
        finishSession();
      }
    }, 1500);

  } else if (isCorrect) {
    document.getElementById('nextButton').classList.add('hidden');

    window.setTimeout(() => {
      if (state.answered && state.index < state.session.length - 1) {
        nextQuestion();
      }
    }, 1500);

  } else {
    document.getElementById('nextButton').classList.remove('hidden');
    document.getElementById('nextButton').focus();
  }
}

function recordSchoolAnswer(word, isCorrect) {
  const key = word.language;
  if (!state.stats[key]) state.stats[key] = { correct: 0, wrong: 0 };
  if (isCorrect) state.stats[key].correct += 1;
  else state.stats[key].wrong += 1;
}

function nextQuestion() {
  state.index += 1;
  renderQuestion();
}

function finishSession() {
  if (state.sessionFinished) return;
  state.sessionFinished = true;
  const total = state.correct + state.wrong;
  document.getElementById('resultTitle').textContent = state.correct === total ? 'Perfekt gemacht!' : 'Lesson geschafft!';
  document.getElementById('resultEmoji').textContent = state.correct === total ? '🏆' : (state.correct / Math.max(total, 1) >= 0.7 ? '🎉' : '💪');
  document.getElementById('resultScore').textContent = `${state.correct} / ${total} richtig`;
  document.getElementById('resultPercent').textContent = `${Math.round((state.correct / Math.max(total, 1)) * 100)} % Trefferquote`;
  document.getElementById('resultCorrect').textContent = state.correct;
  document.getElementById('resultWrong').textContent = state.wrong;
  document.getElementById('resultXP').textContent = state.correct * 10;
  document.getElementById('resultMascot').src = state.correct === total ? 'assets/mascot/celebrate.png' : 'assets/mascot/celebrate.png';
  const sessions = Number(localStorage.getItem('zuno_sessions') || 0) + 1;
  localStorage.setItem('zuno_sessions', String(sessions));
  showOnly('result');
  saveState();
}

function leaveExercise() {
  if (confirm('Lesson wirklich beenden? Dein bisheriges Ergebnis wird gespeichert.')) {
    finishSession();
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function gradeFromPercent(percent) {
  if (percent >= 90) return 1;
  if (percent >= 75) return 2;
  if (percent >= 60) return 3;
  if (percent >= 50) return 4;
  if (percent >= 25) return 5;
  return 6;
}

function gradeLabel(percent, total) {
  return total === 0 ? '–' : String(gradeFromPercent(percent));
}

function statCard(label, value, sub = '') {
  return `<div class="stat"><span>${label}</span><strong>${value}</strong>${sub ? `<div class="small">${sub}</div>` : ''}</div>`;
}

function renderStats() {
  const en = state.stats.en || { correct: 0, wrong: 0 };
  const fr = state.stats.fr || { correct: 0, wrong: 0 };
  const totalCorrect = en.correct + fr.correct;
  const totalWrong = en.wrong + fr.wrong;
  const total = totalCorrect + totalWrong;
  const percent = total ? Math.round(totalCorrect / total * 100) : 0;
  document.getElementById('overallGrade').textContent = gradeLabel(percent, total);
  document.getElementById('overallAccuracy').textContent = total ? `${percent}%` : '–';
  document.getElementById('overallAccuracyBar').style.width = `${percent}%`;
  document.getElementById('overallTotals').textContent = `${totalCorrect} richtige von ${total} beantworteten Schulvokabel-Fragen`;
  document.getElementById('allSchoolStats').innerHTML =
    statCard('Richtig', totalCorrect) +
    statCard('Falsch', totalWrong) +
    statCard('Beantwortet', total) +
    statCard('Trefferquote', total ? `${percent}%` : '–');
  renderLanguageStats('englishSchoolStats', en);
  renderLanguageStats('frenchSchoolStats', fr);
  const sessions = Number(localStorage.getItem('zuno_sessions') || 0);
  document.getElementById('extraStats').innerHTML =
    statCard('Gesamt-XP', state.xp) +
    statCard('Gelernte Wörter', getAllSchoolWords().filter((word) => state.learned.includes(word.id)).length) +
    statCard('Abgeschlossene Lessons', sessions);
}

function renderLanguageStats(id, data) {
  const total = data.correct + data.wrong;
  const percent = total ? Math.round(data.correct / total * 100) : 0;
  document.getElementById(id).innerHTML =
    statCard('Richtig', data.correct) +
    statCard('Falsch', data.wrong) +
    statCard('Beantwortet', total) +
    statCard('Trefferquote', total ? `${percent}%` : '–');
}

function speakCurrentWord() {
  if (!('speechSynthesis' in window)) {
    alert('Die Audiofunktion wird in diesem Browser nicht unterstützt.');
    return;
  }
  const word = state.session[state.index];
  if (!word) return;
  const text = state.currentMode === 'reverse' ? word.word : word.translation;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = state.currentMode === 'reverse' ? 'en-US' : (word.language === 'fr' ? 'fr-FR' : 'en-AU');
  utterance.rate = 0.88;
  utterance.pitch = 1.0;
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find((voice) => voice.lang.toLowerCase().startsWith(word.language === 'fr' ? 'fr' : 'en')) || voices[0];
  if (preferred) utterance.voice = preferred;
  window.speechSynthesis.speak(utterance);
}

function updateGreeting() {
  const hour = new Date().getHours();
  const greeting = document.getElementById('greeting');
  if (hour < 12) greeting.textContent = 'Guten Morgen!';
  else if (hour < 18) greeting.textContent = 'Schön, dass du da bist!';
  else greeting.textContent = 'Guten Abend!';
  if (hour >= 22 || hour < 6) document.getElementById('dashboardMascot').src = 'assets/mascot/sleep.png';
}

updateGreeting();
updateDashboard();
renderStats();
