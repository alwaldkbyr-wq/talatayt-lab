/* Runs in <head> before first paint: applies saved theme & language to avoid flashes. */
(function () {
  var d = document.documentElement;
  d.className = d.className.replace("no-js", "js");
  var theme, lang;
  try { theme = localStorage.getItem("tl-theme"); lang = localStorage.getItem("tl-lang"); } catch (e) {}
  if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  if (lang !== "ar" && lang !== "en") {
    lang = "ar";
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    for (var i = 0; i < langs.length; i++) {
      var l = String(langs[i] || "").toLowerCase().slice(0, 2);
      if (l === "ar") { lang = "ar"; break; }
      if (l === "en") { lang = "en"; break; }
    }
  }
  d.setAttribute("data-theme", theme);
  d.setAttribute("lang", lang);
  d.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
})();
