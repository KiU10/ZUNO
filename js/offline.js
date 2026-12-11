/* =========================================
   ZUNO OFFLINE
   Meldet den Service Worker (sw.js) an. Er legt alle App-Dateien im
   Browser ab, damit ZUNO auch ohne Internet startet.
   Beim direkten Öffnen der Datei (file://) gibt es keinen Service
   Worker – dann läuft die App trotzdem, weil alle Dateien lokal liegen.
========================================= */

(() => {
  "use strict";

  if (!("serviceWorker" in navigator)) return;
  if (!/^https?:$/.test(window.location.protocol)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(error => {
      console.warn("ZUNO: Offline-Modus nicht verfügbar:", error);
    });
  });
})();
