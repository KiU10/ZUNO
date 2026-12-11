/* =========================================
   ZUNO SPEECH
   Sprachausgabe (Anhören-Button).
========================================= */

(function() {
  window.speakCurrentWord = function() {
    if (
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      const feedback = document.getElementById('feedbackArea');

      if (feedback) {
        feedback.innerHTML =
          '<div class="feedback bad" role="status">' +
          'Die Sprachausgabe wird von diesem Browser nicht unterstützt.' +
          '</div>';
      }

      return;
    }

    const word = state.session[state.index];
    if (!word) return;

    const isReverse = state.currentMode === 'reverse';
    const text = isReverse ? word.translation : word.word;

    const languageCode = isReverse
      ? 'de-DE'
      : word.language === 'fr'
        ? 'fr-FR'
        : 'en-AU';

    try {
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = languageCode;
      utterance.rate = 0.88;
      utterance.pitch = 1;

      const voices = window.speechSynthesis.getVoices();
      const prefix = languageCode.slice(0, 2).toLowerCase();

      const matching = voices.filter(voice =>
        voice.lang && voice.lang.toLowerCase().startsWith(prefix)
      );

      const preferred =
        matching.find(voice =>
          voice.lang.toLowerCase() === languageCode.toLowerCase()
        ) || matching[0];

      if (preferred) utterance.voice = preferred;
      window.speechSynthesis.speak(utterance);

    } catch (error) {
      console.error('ZUNO speech error:', error);
    }
  };
})();
