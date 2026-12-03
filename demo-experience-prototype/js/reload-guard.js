(function () {
  "use strict";
  var nav = performance.getEntriesByType("navigation");
  if (!nav || !nav.length || nav[0].type !== "reload") return;

  try { localStorage.clear(); } catch (e) {}
  try { sessionStorage.clear(); } catch (e) {}

  var path = window.location.pathname;
  var onLoginPage = /(^|\/)index\.html$/.test(path) || /\/$/.test(path);
  if (onLoginPage) return;

  var target = path.indexOf("/pages/") !== -1 ? "../index.html" : "index.html";
  window.location.replace(target);
})();
