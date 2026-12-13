/* Runs in <head> before first paint: applies saved theme & language to avoid flashes.
   On the deployed site each page has a fixed language (<html data-lang-lock>): Arabic at the
   root, English under en/. Visitors (not search engines) are sent to their language once. */
(function () {
  var d = document.documentElement;
  d.className = d.className.replace("no-js", "js");
  var theme, saved;
  try { theme = localStorage.getItem("tl-theme"); saved = localStorage.getItem("tl-lang"); } catch (e) {}
  if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  d.setAttribute("data-theme", theme);

  var browser = "ar";
  var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
  for (var i = 0; i < langs.length; i++) {
    var l = String(langs[i] || "").toLowerCase().slice(0, 2);
    if (l === "ar" || l === "en") { browser = l; break; }
  }
  var wanted = saved === "ar" || saved === "en" ? saved : browser;

  var lock = d.getAttribute("data-lang-lock");
  if (lock) {
    var bot = /bot|crawl|spider|slurp|google|bing|yandex|baidu|duckduck|facebookexternalhit|lighthouse|headless/i.test(navigator.userAgent);
    if (!bot && wanted !== lock) {
      var alt = document.querySelector('link[rel="alternate"][hreflang="' + wanted + '"]');
      if (alt) { location.replace(alt.getAttribute("href") + location.search + location.hash); return; }
    }
    return;
  }
  d.setAttribute("lang", wanted);
  d.setAttribute("dir", wanted === "ar" ? "rtl" : "ltr");
})();
