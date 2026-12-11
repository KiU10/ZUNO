/* =========================================
   ZUNO NAVIGATION
   Seitenleiste, Sprachauswahl, XP-Seite, Arcade-Einstieg, Admin.
========================================= */

(() => {
  "use strict";

  const ADMIN_PASSWORD = "iLoveKiU";
  const STREAK_SNAPSHOT_KEY = "zuno_admin_streak_snapshot_v1";

  let adminUnlocked = false;
  let selectedLanguage = "en";

  function refreshXPDisplays() {
    const xp = Number(state.xp) || 0;

    const balance = document.getElementById("zunoXPBalance");
    if (balance) balance.textContent = xp;

    const streak = Number(state.streak) || 0;
    const streakElement = document.getElementById("zunoXPStreak");

    if (streakElement) streakElement.textContent = streak;
  }

  function updateStreakStatus() {
    const status = document.getElementById("zunoStreakTestStatus");
    if (!status) return;

    status.textContent = "Aktueller Streak: " + state.streak + " Tage";
  }

  window.zunoTestStreak = function() {
    let snapshot = localStorage.getItem(STREAK_SNAPSHOT_KEY);

    if (snapshot === null) {
      snapshot = String(Number(state.streak) || 0);
      localStorage.setItem(STREAK_SNAPSHOT_KEY, snapshot);
    }

    state.streak = (Number(state.streak) || 0) + 1;
    saveState();
    refreshXPDisplays();
    updateStreakStatus();
  };

  window.zunoResetTestStreak = function() {
    const snapshot = localStorage.getItem(STREAK_SNAPSHOT_KEY);

    if (snapshot === null) {
      alert("Es gibt keinen gespeicherten Test-Streak.");
      return;
    }

    state.streak = Math.max(0, Number(snapshot) || 0);
    saveState();
    localStorage.removeItem(STREAK_SNAPSHOT_KEY);

    refreshXPDisplays();
    updateStreakStatus();

    alert("Dein ursprünglicher Streak wurde wiederhergestellt.");
  };

  function setActiveNavigation(destination) {
    document.querySelectorAll("[data-zuno-nav]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.zunoNav === destination
      );
    });
  }

  window.zunoNavigate = function(destination) {
    setActiveNavigation(destination);

    switch (destination) {
      case "menu":
        showDashboard();
        break;

      case "learning":
        showOnly("learningPage");
        break;

      case "stats":
        showStats();
        break;

      case "arcade":
        showArcadePage();
        break;

      case "admin":
        showAdminPage();
        break;

      case "french":
        showOnly("frenchLearningPage");
        break;
    }
  };

  window.zunoChooseLanguage = function(language) {
    selectedLanguage = language;

    if (language === "fr") {
      showOnly("frenchLearningPage");
    } else {
      showOnly("englishLearningPage");
    }
  };

  window.zunoStartGeneral = function(language) {
    selectedLanguage = language;

    const languageSelect = document.getElementById("generalLanguage");

    if (languageSelect) {
      languageSelect.value = language;
    }

    state.sessionLanguage = language;
    showGeneralSettings();
  };

  window.zunoStartUnits = function(language) {
    selectedLanguage = language;

    if (language === "fr") {
      showOnly("frenchUnitSettings");
      return;
    }

    showUnitSettings();
  };

  window.startFrenchUnit = function() {
    const unit = document.getElementById("zunoFrenchUnit").value;
    const atelier = document.getElementById("zunoFrenchAtelier").value;

    if (window.ZUNOFrench && typeof window.ZUNOFrench.startUnit === "function") {
      window.ZUNOFrench.startUnit(unit, atelier);
      return;
    }

    alert("Die französischen Vokabeln werden im nächsten Schritt eingebunden.");
  };

  window.showXPPage = function() {
    showOnly("xpPage");
    refreshXPDisplays();
  };

  window.showArcadePage = function() {
    showOnly("arcadePage");
    refreshXPDisplays();

    if (typeof renderArcade === "function") {
      renderArcade();
    }
  };

  window.showAdminPage = function() {
    if (!adminUnlocked) {
      const entered = prompt("Admin-Passwort:");

      if (entered !== ADMIN_PASSWORD) {
        if (entered !== null) alert("Falsches Passwort.");
        return;
      }

      adminUnlocked = true;
    }

    showOnly("adminPage");
    updateStreakStatus();

    if (
      window.ZUNOAI &&
      typeof window.ZUNOAI.updateSuggestionPanel === "function"
    ) {
      window.ZUNOAI.updateSuggestionPanel();
    }
  };

  /* ENGLISCH UND FRANZÖSISCH AUSWAHL IN DEN EINSTELLUNGEN */
  const originalShowGeneralSettings = window.showGeneralSettings;

  window.showGeneralSettings = function() {
    const languageSelect = document.getElementById("generalLanguage");

    if (languageSelect) {
      languageSelect.value = selectedLanguage;
    }

    if (typeof originalShowGeneralSettings === "function") {
      originalShowGeneralSettings();
    }
  };

  const originalShowUnitSettings = window.showUnitSettings;

  window.showUnitSettings = function() {
    if (selectedLanguage === "fr") {
      showOnly("frenchUnitSettings");
      return;
    }

    if (typeof originalShowUnitSettings === "function") {
      originalShowUnitSettings();
    }
  };

  document.addEventListener("DOMContentLoaded", refreshXPDisplays);
  window.addEventListener("load", refreshXPDisplays);
})();
