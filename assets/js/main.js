/* ==========================================================================
   TALATAYT LAB — site script
   - Shared header/footer, language (AR/EN, RTL/LTR) and theme switching
   - Loads data/apps.json (+ optional live sync from public GitHub Releases)
   - Renders each page based on <body data-page="…">
   Plain ES2017, no dependencies.
   ========================================================================== */
(function () {
  "use strict";

  var DICT = window.TL_I18N;
  var root = document.documentElement;
  var body = document.body;
  var PAGE = body.getAttribute("data-page") || "";
  // Set by scripts/build-site.mjs on the deployed site: every page has a fixed language and
  // its own URL (Arabic at the root, English under en/), and apps have pages at apps/<id>/.
  var BUILT = root.hasAttribute("data-built");
  var LOCK = root.getAttribute("data-lang-lock") || "";
  var state = { lang: root.getAttribute("lang") === "en" ? "en" : "ar", apps: null, site: null, error: false, dlCounts: {} };

  /* ---------------- Icons ---------------- */
  var I = {
    telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 3.5 2.5 11l6.5 2.4L11.4 20l3.4-4.2 5.2 4.2 1.5-16.5z"/><path d="m9 13.4 8.5-6.4"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4.5"/><path d="M10 9.2v5.6l5-2.8z" fill="currentColor"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M14 21v-7.5h3l.5-3.5H14V8.2c0-1 .4-1.7 1.8-1.7H17.6V3.3A20 20 0 0 0 15 3.1c-2.6 0-4.4 1.6-4.4 4.5V10H7.6v3.5h3V21z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.3 2.6 2.2 4.6 5 4.8"/></svg>',
    logo: '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="8" stroke="currentColor" stroke-width="2"/><rect x="8" y="8.5" width="16" height="3" rx="1.5" fill="currentColor"/><rect x="8" y="14.5" width="11" height="3" rx="1.5" fill="currentColor"/><rect x="8" y="20.5" width="6" height="3" rx="1.5" fill="currentColor"/></svg>',
    sun: '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
    moon: '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    arrow: '<svg class="flip-rtl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    chevL: '<svg class="flip-rtl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chevR: '<svg class="flip-rtl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .8a11.2 11.2 0 0 0-3.54 21.83c.56.1.76-.24.76-.54v-1.9c-3.11.68-3.77-1.5-3.77-1.5-.51-1.3-1.25-1.64-1.25-1.64-1.02-.7.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 1.71 2.62 1.22 3.26.93.1-.72.39-1.22.71-1.5-2.48-.28-5.1-1.24-5.1-5.54 0-1.22.44-2.22 1.15-3-.11-.28-.5-1.42.11-2.96 0 0 .94-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.14-1.45 3.08-1.15 3.08-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.31-2.62 5.26-5.11 5.53.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 .8z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>'
  };

  /* ---------------- Helpers ---------------- */
  function t(key, vars) {
    var s = (DICT[state.lang] && DICT[state.lang][key]);
    if (s == null) s = (DICT.en[key] != null ? DICT.en[key] : key);
    if (vars) for (var k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }
  // Localized value: accepts "text" or { ar: "...", en: "..." }
  function L(v) {
    if (v == null) return "";
    if (typeof v === "string" || typeof v === "number") return String(v);
    if (Array.isArray(v)) return v;
    return v[state.lang] != null ? v[state.lang] : (v.ar != null ? v.ar : (v.en != null ? v.en : ""));
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function qs(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  }
  function isSafeUrl(u) { return typeof u === "string" && /^https:\/\//i.test(u); }
  function isLocalPath(u) { return typeof u === "string" && u && !/^[a-z]+:/i.test(u) && u.indexOf("//") !== 0; }
  function assetUrl(u) { return isSafeUrl(u) || isLocalPath(u) ? u : ""; }
  function isApkUrl(u) { return isSafeUrl(u) && /\.apk(\?.*)?$/i.test(u); }
  function cleanVersion(v) { return v == null ? "" : String(v).replace(/^v(?=\d)/i, ""); }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
    if (isNaN(d.getTime())) return esc(iso);
    try {
      return new Intl.DateTimeFormat(state.lang === "ar" ? "ar-u-nu-latn" : "en-GB", { year: "numeric", month: "long", day: "numeric" }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  }
  function fmtSize(s) {
    if (s == null || s === "") return "";
    if (typeof s === "number") {
      if (s < 1024 * 1024) return (s / 1024).toFixed(0) + " KB";
      return (s / 1024 / 1024).toFixed(1) + " MB";
    }
    return String(s);
  }
  // Cards download in one tap, so files of 100 MB or more show their size there too
  function bigSize(rel) {
    var s = rel ? fmtSize(rel.fileSize) : "";
    return /GB$/.test(s) || (/MB$/.test(s) && parseFloat(s) >= 100) ? s : "";
  }
  function cmpVersion(a, b) {
    var pa = cleanVersion(a).split(/[.\-+]/), pb = cleanVersion(b).split(/[.\-+]/);
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
      if (x !== y) return x - y;
    }
    return 0;
  }

  /* ---------------- Data ---------------- */
  function getJSON(url, opts) {
    return fetch(url, opts || { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }

  // Optional: merge releases published on a PUBLIC GitHub repo ("githubRepo": "owner/repo").
  // "prefix" (optional) keeps only tags starting with it, e.g. "al-tallah-v" for APKs
  // mirrored into the site repository from a private app repository.
  function fetchGithubReleases(repo, prefix) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo || "")) return Promise.resolve([]);
    prefix = prefix || "";
    var pick = function (list) {
      return list.filter(function (r) { return !prefix || (r.tag || "").indexOf(prefix) === 0; }).map(function (r) {
        var x = Object.assign({}, r);
        if (prefix) x.version = cleanVersion(x.tag.slice(prefix.length)).replace(/[-_.]build[-_.]?\d+$/i, "");
        return x;
      });
    };
    return fetchRepoReleases(repo).then(pick);
  }

  // GitHub publishes each asset's digest as "sha256:<hex>"
  function apkSha256(asset) {
    var m = /^sha256:([0-9a-f]{64})$/.exec((asset && asset.digest) || "");
    return m ? m[1] : null;
  }

  // One request per repository (several apps share the site repository), cached 10 minutes.
  // Also records the real download count of every APK asset in state.dlCounts.
  var repoReq = {};
  function fetchRepoReleases(repo) {
    if (repoReq[repo]) return repoReq[repo];
    var key = "tl-gh4-" + repo;
    try {
      var c = JSON.parse(sessionStorage.getItem(key) || "null");
      if (c && Date.now() - c.t < 10 * 60 * 1000) { Object.assign(state.dlCounts, c.n || {}); return (repoReq[repo] = Promise.resolve(c.d)); }
    } catch (e) {}
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    var req = fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100", {
      headers: { Accept: "application/vnd.github+json" }, signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (list) {
      clearTimeout(timer);
      var counts = {};
      (list || []).forEach(function (r) {
        (r.assets || []).forEach(function (a) {
          if (/\.apk$/i.test(a.name) && typeof a.download_count === "number") counts[a.browser_download_url] = a.download_count;
        });
      });
      Object.assign(state.dlCounts, counts);
      var out = (list || []).filter(function (r) { return !r.draft; }).map(function (r) {
        var apk = (r.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0];
        if (!apk) return null; // data-only releases (no APK) are not app versions
        return {
          // "v2.10.0-build-71" -> "2.10.0" so it merges with the version written in apps.json
          tag: r.tag_name,
          version: cleanVersion(r.tag_name).replace(/[-_.]build[-_.]?\d+$/i, ""),
          date: (r.published_at || "").slice(0, 10),
          changelog: r.body || "",
          apkUrl: apk ? apk.browser_download_url : null,
          fileSize: apk ? apk.size : null,
          sha256: apkSha256(apk),
          releaseUrl: r.html_url,
          prerelease: !!r.prerelease
        };
      }).filter(Boolean);
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: out, n: counts })); } catch (e) {}
      return out;
    }).catch(function () { clearTimeout(timer); return []; });
    return (repoReq[repo] = req);
  }

  // Download counts: GitHub only counts APKs that are Release assets ("…/releases/download/…").
  function releaseRepo(u) {
    var m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases\/download\//.exec(u || "");
    return m ? m[1] : "";
  }
  function relUrls(rel) {
    var out = [];
    if (!rel) return out;
    [rel.apkUrl].concat((rel.downloads || []).map(function (d) { return d.apkUrl; })).forEach(function (u) {
      if (isApkUrl(u) && out.indexOf(u) < 0) out.push(u);
    });
    return out;
  }
  function dlCount(url) { var n = state.dlCounts[url]; return typeof n === "number" ? n : null; }
  function appDownloads(app) {
    var seen = {}, total = 0, known = false;
    (app.releases || []).forEach(function (r) {
      relUrls(r).forEach(function (u) {
        if (seen[u]) return;
        seen[u] = 1;
        var n = dlCount(u);
        if (n !== null) { total += n; known = true; }
      });
    });
    return known ? total : null;
  }
  function fmtNum(n) {
    try { return new Intl.NumberFormat(state.lang === "ar" ? "ar-u-nu-latn" : "en").format(n); } catch (e) { return String(n); }
  }
  function countPill(url) {
    var n = dlCount(url);
    if (n === null) return "";
    var label = t("app.downloadsCount", { n: fmtNum(n) });
    return '<span class="dl-n" title="' + esc(label) + '" aria-label="' + esc(label) + '">' + esc(fmtNum(n)) + "</span>";
  }

  function normalizeApp(a) {
    var app = Object.assign({}, a);
    app.status = app.status || ((app.releases && app.releases.length) ? "published" : "placeholder");
    app.releases = (app.releases || []).map(function (r) {
      var x = Object.assign({}, r);
      x.version = cleanVersion(x.version);
      return x;
    });
    app.releases.sort(function (x, y) {
      if (x.date && y.date && x.date !== y.date) return x.date < y.date ? 1 : -1;
      return cmpVersion(y.version, x.version);
    });
    app.latest = app.releases[0] || null;
    app.currentVersion = cleanVersion(app.currentVersion || (app.latest && app.latest.version) || "");
    app.isPublished = app.status === "published";
    return app;
  }

  function mergeReleases(local, remote) {
    var byV = {};
    local.forEach(function (r) { byV[cleanVersion(r.version)] = r; });
    remote.forEach(function (g) {
      var l = byV[g.version];
      if (l) {
        if (!l.apkUrl && g.apkUrl) l.apkUrl = g.apkUrl;
        if (!l.fileSize && g.fileSize) l.fileSize = g.fileSize;
        if (!l.sha256 && g.sha256 && l.apkUrl === g.apkUrl) l.sha256 = g.sha256;
        if (!l.releaseUrl && g.releaseUrl) l.releaseUrl = g.releaseUrl;
        if (!l.date && g.date) l.date = g.date;
        if (!l.changelog && g.changelog) l.changelog = g.changelog;
      } else {
        local.push(g);
      }
    });
    return local;
  }

  function loadData() {
    return Promise.all([
      getJSON("data/apps.json"),
      getJSON("data/site.json").catch(function () { return {}; }),
      getJSON("data/dl-counts.json").catch(function () { return {}; })
    ]).then(function (res) {
      state.site = res[1] || {};
      // counts saved at the last deploy; replaced below by live numbers from GitHub when it answers
      var base = (res[2] && res[2].counts) || {};
      Object.keys(base).forEach(function (u) { if (typeof base[u] === "number" && !(u in state.dlCounts)) state.dlCounts[u] = base[u]; });
      // "hidden": true keeps an app's data in apps.json but leaves it off the site.
      var raw = ((res[0] && res[0].apps) || []).filter(function (a) { return !a.hidden; });
      return Promise.all(raw.map(function (a) {
        var direct = [];
        (a.releases || []).forEach(function (r) {
          relUrls(r).forEach(function (u) { var rp = releaseRepo(u); if (rp && direct.indexOf(rp) < 0) direct.push(rp); });
        });
        // APKs linked directly to a Release: read that repository too, for their download counts
        var counts = Promise.all(direct.map(fetchRepoReleases));
        if (!a.githubRepo || a.status === "placeholder") return counts.then(function () { return a; });
        return Promise.all([fetchGithubReleases(a.githubRepo, a.githubTagPrefix), counts]).then(function (res) {
          var gh = res[0];
          var copy = Object.assign({}, a);
          copy.releases = mergeReleases((a.releases || []).map(function (r) { return Object.assign({}, r); }), gh);
          return copy;
        });
      }));
    }).then(function (apps) {
      state.apps = apps.map(normalizeApp);
      return state.apps;
    });
  }

  function findApp(id) {
    return (state.apps || []).filter(function (a) { return a.id === id; })[0] || null;
  }
  function sortApps(list) {
    return list.slice().sort(function (a, b) {
      if (a.isPublished !== b.isPublished) return a.isPublished ? -1 : 1;
      var da = a.latest && a.latest.date || "", db = b.latest && b.latest.date || "";
      return da < db ? 1 : da > db ? -1 : 0;
    });
  }
  function allReleases() {
    var out = [];
    (state.apps || []).forEach(function (a) {
      if (!a.isPublished) return;
      a.releases.forEach(function (r) { out.push({ app: a, rel: r }); });
    });
    out.sort(function (x, y) { return (x.rel.date || "") < (y.rel.date || "") ? 1 : -1; });
    return out;
  }

  // Changelog: array of strings, { ar: [...], en: [...] } or markdown text → [{ text, h }]
  function changelogLines(cl) {
    var v = L(cl);
    var lines = Array.isArray(v) ? v : String(v || "").split(/\r?\n/);
    var out = [];
    lines.forEach(function (line) {
      var s = String(line).trim();
      if (!s) return;
      var h = /^#{1,6}\s+/.test(s);
      s = s.replace(/^#{1,6}\s+/, "").replace(/^[-*+]\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
      s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
      if (s) out.push({ text: s, h: h });
    });
    return out;
  }

  // Each download click is a GoatCounter event "download-<app id>[-<variant>]" (one line per app
  // in the dashboard). Does nothing when the counter script is blocked or not loaded.
  function trackDownload(el) {
    try {
      var gc = window.goatcounter;
      if (!gc || typeof gc.count !== "function") return;
      var id = el.getAttribute("data-app") || "", variant = el.getAttribute("data-variant") || "", ver = el.getAttribute("data-ver") || "";
      if (!/^[\w-]+$/.test(id)) return;
      var app = findApp(id);
      gc.count({
        path: "download-" + id + (/^[\w-]+$/.test(variant) ? "-" + variant : ""),
        title: (app ? L(app.name) : id) + (ver ? " " + ver : "") + (variant ? " (" + variant + ")" : ""),
        event: true
      });
    } catch (e) {}
  }

  /* ---------------- Fragments ---------------- */
  function iconHTML(app, size) {
    var cls = "app-icon" + (size ? " " + size : "") + (app.icon ? "" : " is-empty");
    var name = L(app.name) || "?";
    if (app.icon && assetUrl(app.icon)) {
      return '<span class="' + cls + '"><img src="' + esc(assetUrl(app.icon)) + '" alt="" width="88" height="88" loading="lazy" decoding="async"></span>';
    }
    var initial = name.trim().charAt(0).toUpperCase();
    return '<span class="' + cls + '" aria-hidden="true">' + esc(app.isPublished ? initial : "+") + "</span>";
  }

  function statusBadge(app) {
    if (app.isPublished) return "";
    var key = app.status === "coming-soon" ? "app.comingSoon" : "app.placeholder";
    return '<span class="badge badge-warn"><span class="dot"></span>' + esc(t(key)) + "</span>";
  }

  // A release may offer several APK variants: "downloads": [{ "label": {ar,en}, "apkUrl": "…", "fileSize": … }]
  function downloadBtns(app, rel, cls) {
    var list = rel && Array.isArray(rel.downloads) ? rel.downloads.filter(function (d) { return isApkUrl(d.apkUrl); }) : [];
    if (!app.isPublished || list.length < 2) return downloadBtn(app, rel, cls);
    return list.map(function (d, i) {
      var r = Object.assign({}, rel, { apkUrl: d.apkUrl, variant: d.variant || String(i + 1) });
      var c = i === 0 ? cls : cls.replace("btn-primary", "btn-ghost");
      return downloadBtn(app, r, c).replace("<span>" + esc(t("app.download")) + "</span>",
        "<span>" + esc(t("app.download")) + " — " + esc(L(d.label)) + (d.fileSize ? " (" + esc(fmtSize(d.fileSize)) + ")" : "") + "</span>");
    }).join("");
  }

  function downloadBtn(app, rel, cls) {
    cls = cls || "btn btn-primary";
    if (app.isPublished && rel && isApkUrl(rel.apkUrl)) {
      var label = t("app.download") + " — " + L(app.name) + " " + rel.version;
      return '<a class="' + cls + '" href="' + esc(rel.apkUrl) + '" data-dl data-app="' + esc(app.id) + '" data-ver="' + esc(rel.version || "") + '"' +
        (rel.variant ? ' data-variant="' + esc(rel.variant) + '"' : "") + ' data-release="' + esc(isSafeUrl(rel.releaseUrl) ? rel.releaseUrl : "") +
        '" rel="noopener" aria-label="' + esc(label) + '">' + I.download + "<span>" + esc(t("app.download")) + "</span>" + countPill(rel.apkUrl) + "</a>";
    }
    return '<span class="' + cls + '" aria-disabled="true" title="' + esc(t("app.noRelease")) + '">' + I.download + "<span>" + esc(t("app.download")) + "</span></span>";
  }

  function appCard(app) {
    var href = "app.html?id=" + encodeURIComponent(app.id);
    var meta = [];
    if (app.currentVersion) meta.push('<span class="badge"><span class="ver">v' + esc(app.currentVersion) + "</span></span>");
    if (app.platform) meta.push('<span class="badge">' + esc(L(app.platform)) + "</span>");
    if (bigSize(app.latest)) meta.push('<span class="badge"><span class="ver">' + esc(bigSize(app.latest)) + "</span></span>");
    var sb = statusBadge(app);
    if (sb) meta.push(sb);
    return '<article class="app-card reveal' + (app.isPublished ? "" : " is-placeholder") + '">' +
      '<div class="app-card-top">' + iconHTML(app) +
        "<div><h3><a href=\"" + href + "\">" + esc(L(app.name)) + "</a></h3>" +
        '<div class="cat">' + esc(L(app.category)) + "</div></div></div>" +
      '<p class="desc">' + esc(L(app.tagline) || L(app.description)) + "</p>" +
      '<div class="app-meta">' + meta.join("") + "</div>" +
      '<div class="app-actions">' + downloadBtn(app, app.latest, "btn btn-primary btn-sm") +
        '<a class="btn btn-ghost btn-sm" href="' + href + '">' + esc(t("app.details")) + "</a></div>" +
      "</article>";
  }

  function releaseRow(item) {
    var app = item.app, rel = item.rel;
    var first = changelogLines(rel.changelog).filter(function (l) { return !l.h; }).map(function (l) { return l.text; }).slice(0, 2).join(" · ");
    return '<li class="release reveal">' +
      '<div class="release-app">' + iconHTML(app, "sm") + '<div><strong><a href="app.html?id=' + encodeURIComponent(app.id) + '">' + esc(L(app.name)) +
      '</a></strong><small><span class="ver">v' + esc(rel.version) + "</span>" + (rel.date ? " · <time datetime=\"" + esc(rel.date) + "\">" + fmtDate(rel.date) + "</time>" : "") + (bigSize(rel) ? ' · <span class="ver">' + esc(bigSize(rel)) + "</span>" : "") + "</small></div></div>" +
      '<div class="release-info"><p class="summary">' + esc(first) + "</p></div>" +
      "<div>" + downloadBtn(app, rel, "btn btn-dark btn-sm") + "</div></li>";
  }

  // Source archive of a release (GPL apps must offer it next to the download)
  function sourceBtn(rel, cls) {
    return rel && isSafeUrl(rel.sourceUrl) ? '<a class="' + cls + '" href="' + esc(rel.sourceUrl) + '" rel="noopener"><span>' + esc(t("app.source")) + "</span></a>" : "";
  }

  function timelineItem(app, rel, isLatest) {
    var lines = changelogLines(rel.changelog);
    var meta = [];
    if (rel.date) meta.push('<time datetime="' + esc(rel.date) + '">' + fmtDate(rel.date) + "</time>");
    if (rel.fileSize) meta.push('<span class="size"><span class="ver">' + esc(fmtSize(rel.fileSize)) + "</span></span>");
    var actions = downloadBtn(app, rel, "btn btn-sm " + (isLatest ? "btn-primary" : "btn-ghost"));
    if (isSafeUrl(rel.releaseUrl)) {
      actions += '<a class="btn btn-ghost btn-sm" href="' + esc(rel.releaseUrl) + '" target="_blank" rel="noopener">' + I.github + "<span>" + esc(t("app.viewRelease")) + "</span></a>";
    }
    actions += sourceBtn(rel, "btn btn-ghost btn-sm");
    return '<li class="tl-item' + (isLatest ? " is-latest" : "") + '" id="v' + esc(rel.version) + '"><div class="tl-card">' +
      '<div class="tl-head"><span class="v">v' + esc(rel.version) + "</span>" +
      (isLatest ? '<span class="badge badge-accent">' + esc(t("app.latest")) + "</span>" : "") +
      (rel.prerelease ? '<span class="badge badge-warn">pre-release</span>' : "") +
      meta.join('<span aria-hidden="true" style="color:var(--line-strong)">•</span>') + "</div>" +
      (lines.length ? '<ul class="tl-changes">' + lines.map(function (l) { return '<li class="' + (l.h ? "h" : "") + '">' + esc(l.text) + "</li>"; }).join("") + "</ul>" : "") +
      (rel.sha256 ? '<p class="tl-hash"><span>' + esc(t("app.sha256")) + "</span><code>" + esc(rel.sha256) + "</code></p>" : "") +
      '<div class="tl-actions">' + actions + "</div></div></li>";
  }

  function emptyState(titleKey, hintKey, action) {
    return '<div class="empty"><h3>' + esc(t(titleKey)) + "</h3><p>" + esc(t(hintKey)) + "</p>" + (action || "") + "</div>";
  }
  function errorState() {
    return '<div class="empty" role="alert"><h3>' + esc(t("err.load")) + "</h3><p>" + esc(t("err.loadHint")) +
      '</p><button class="btn btn-dark" type="button" data-retry>' + esc(t("err.retry")) + "</button></div>";
  }
  function skeletons(n) {
    var s = ""; for (var i = 0; i < n; i++) s += '<div class="skeleton" aria-hidden="true"></div>'; return s;
  }

  /* ---------------- Layout (header/footer) ---------------- */
  var NAV = [
    { key: "nav.home", href: "./", page: "home" },
    { key: "nav.apps", href: "apps.html", page: "apps" },
    { key: "nav.releases", href: "releases.html", page: "releases" },
    { key: "nav.about", href: "about.html", page: "about" },
    { key: "nav.contact", href: "contact.html", page: "contact" }
  ];
  function navCurrent(n) { return n.page === PAGE || (PAGE === "app" && n.page === "apps") ? ' aria-current="page"' : ""; }

  function renderHeader() {
    var el = $("#site-header");
    if (!el) return;
    var links = NAV.map(function (n) { return '<li><a href="' + n.href + '"' + navCurrent(n) + ">" + esc(t(n.key)) + "</a></li>"; }).join("");
    var mlinks = NAV.map(function (n) { return '<li><a href="' + n.href + '"' + navCurrent(n) + ">" + esc(t(n.key)) + I.chevR.replace("<svg", '<svg width="18" height="18"') + "</a></li>"; }).join("");
    el.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="./" aria-label="TALATAYT LAB — ' + esc(t("nav.home")) + '"><span class="brand-mark">' + I.logo + '</span><span class="brand-name"><b>TALATAYT</b> <span>LAB</span></span></a>' +
        '<nav class="nav" aria-label="' + esc(t("nav.menu")) + '"><ul>' + links + "</ul></nav>" +
        '<div class="header-tools">' +
          '<button class="icon-btn lang-btn" type="button" data-lang-toggle aria-label="' + esc(t("ui.lang")) + '" title="' + esc(t("ui.lang")) + '"><span class="' + (state.lang === "ar" ? "lang-en" : "lang-ar") + '">' + esc(t("ui.langShort")) + "</span></button>" +
          '<button class="icon-btn theme-btn" type="button" data-theme-toggle aria-label="' + esc(t("ui.theme")) + '" title="' + esc(t("ui.theme")) + '">' + I.moon + I.sun + "</button>" +
          '<button class="icon-btn menu-btn" type="button" data-menu-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="' + esc(t("nav.menu")) + '">' + I.menu + "</button>" +
        "</div></div>" +
      '<nav class="mobile-nav" id="mobile-nav" aria-label="' + esc(t("nav.menu")) + '"><ul>' + mlinks + "</ul></nav>";
  }

  function renderFooter() {
    var el = $("#site-footer");
    if (!el) return;
    var y = new Date().getFullYear();
    var gh = "";
    var contacts = (state.site && state.site.contacts) || [];
    contacts.forEach(function (c) { if (isSafeUrl(c.url)) gh += '<li><a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(L(c.label)) + "</a></li>"; });
    el.innerHTML =
      '<div class="container"><div class="footer-grid">' +
        '<div class="footer-about"><a class="brand" href="./"><span class="brand-mark">' + I.logo + '</span><span class="brand-name"><b>TALATAYT</b> <span>LAB</span></span></a>' +
        '<p class="footer-brand">' + esc(t("footer.brand")) + "</p>" +
        "<p>" + esc(t("brand.desc")) + " — " + esc(t("brand.tagline")) + "</p></div>" +
        '<div class="footer-col"><h3>' + esc(t("footer.explore")) + "</h3><ul>" +
          '<li><a href="apps.html">' + esc(t("nav.apps")) + "</a></li>" +
          '<li><a href="releases.html">' + esc(t("nav.releases")) + "</a></li></ul></div>" +
        '<div class="footer-col"><h3>' + esc(t("footer.studio")) + "</h3><ul>" +
          '<li><a href="about.html">' + esc(t("nav.about")) + "</a></li>" +
          '<li><a href="contact.html">' + esc(t("nav.contact")) + "</a></li>" + gh + "</ul></div>" +
      "</div>" +
      '<div class="footer-bottom"><span>' + esc(t("footer.rights", { y: y })) + "</span><span>" + esc(t("footer.hosted")) + "</span></div></div>";
  }

  /* ---------------- Static text ---------------- */
  function applyStatic() {
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    $$("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var p = pair.split(":"); if (p.length === 2) el.setAttribute(p[0].trim(), t(p[1].trim()));
      });
    });
    var tk = body.getAttribute("data-title"), dk = body.getAttribute("data-desc");
    if (tk) setMeta(t(tk), dk ? t(dk) : null);
  }
  function setMeta(title, desc) {
    document.title = title;
    var og = $('meta[property="og:title"]'); if (og) og.setAttribute("content", title);
    if (desc) {
      var m = $('meta[name="description"]'); if (m) m.setAttribute("content", desc);
      var od = $('meta[property="og:description"]'); if (od) od.setAttribute("content", desc);
    }
    var ol = $('meta[property="og:locale"]'); if (ol) ol.setAttribute("content", state.lang === "ar" ? "ar_AR" : "en_US");
  }

  /* ---------------- Pages ---------------- */
  var pages = {};

  pages.home = function () {
    var f = $("#featured"), r = $("#latest");
    if (!state.apps) { if (state.error) { f.innerHTML = errorState(); r.innerHTML = ""; } return; }
    var featured = sortApps(state.apps.filter(function (a) { return a.featured; }));
    if (!featured.length) featured = sortApps(state.apps);
    featured = featured.slice(0, 3);
    f.innerHTML = featured.length ? featured.map(appCard).join("") : emptyState("apps.noResults", "rel.noneHint");
    var rels = allReleases().slice(0, 5);
    r.innerHTML = rels.length ? '<ul class="release-list">' + rels.map(releaseRow).join("") + "</ul>" : emptyState("rel.none", "rel.noneHint");
  };

  var appsUI = { q: "", cat: "" };
  pages.apps = function (initial) {
    var grid = $("#apps-grid"), chips = $("#cat-chips"), count = $("#apps-count"), input = $("#app-search");
    if (!state.apps) { if (state.error) grid.innerHTML = errorState(); return; }
    if (initial) { appsUI.q = qs("q"); appsUI.cat = qs("cat"); input.value = appsUI.q; }
    var cats = [];
    state.apps.forEach(function (a) {
      var c = L(a.category); if (c && cats.indexOf(c) < 0) cats.push(c);
    });
    if (appsUI.cat && cats.indexOf(appsUI.cat) < 0) appsUI.cat = "";
    chips.innerHTML = ['<button type="button" class="chip" data-cat="" aria-pressed="' + (!appsUI.cat) + '">' + esc(t("apps.all")) + "</button>"]
      .concat(cats.map(function (c) { return '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="' + (appsUI.cat === c) + '">' + esc(c) + "</button>"; })).join("");
    chips.hidden = cats.length < 2;

    var q = appsUI.q.trim().toLowerCase();
    var list = sortApps(state.apps).filter(function (a) {
      if (appsUI.cat && L(a.category) !== appsUI.cat) return false;
      if (!q) return true;
      var hay = [a.id, a.name && a.name.ar, a.name && a.name.en, L(a.name), a.tagline && a.tagline.ar, a.tagline && a.tagline.en,
        a.description && a.description.ar, a.description && a.description.en, L(a.category)].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    count.textContent = t("apps.count", { n: list.length });
    grid.innerHTML = list.length ? list.map(appCard).join("")
      : emptyState("apps.noResults", "apps.noResultsHint", '<button type="button" class="btn btn-ghost" data-clear>' + esc(t("apps.clear")) + "</button>");
    revealAll();
  };
  function syncAppsURL() {
    var p = [];
    if (appsUI.q) p.push("q=" + encodeURIComponent(appsUI.q));
    if (appsUI.cat) p.push("cat=" + encodeURIComponent(appsUI.cat));
    if (history.replaceState) history.replaceState(null, "", location.pathname + (p.length ? "?" + p.join("&") : ""));
  }

  pages.app = function () {
    var main = $("#app-root");
    if (!state.apps) { if (state.error) main.innerHTML = '<div class="container section">' + errorState() + "</div>"; return; }
    var fixedId = body.getAttribute("data-app-id");
    var app = findApp(fixedId || qs("id"));
    if (app && BUILT && !fixedId) { location.replace(pageHref("apps/" + encodeURIComponent(app.id) + "/")); return; }
    if (!app) {
      setMeta(t("app.notFound") + " — TALATAYT LAB");
      setRobots("noindex");
      main.innerHTML = '<div class="container section">' + emptyState("app.notFound", "app.notFoundHint", '<a class="btn btn-dark" href="apps.html">' + esc(t("app.backToApps")) + "</a>") + "</div>";
      return;
    }
    var name = L(app.name), rel = app.latest;
    setMeta(name + " — " + t("app.titleSuffix"), L(app.description) || L(app.tagline));
    setRobots("index,follow");

    var specs = [
      ["app.version", app.currentVersion ? '<span class="ver">v' + esc(app.currentVersion) + "</span>" : esc(t("app.unknown"))],
      ["app.released", rel && rel.date ? fmtDate(rel.date) : esc(t("app.unknown"))],
      ["app.android", app.minimumAndroidVersion ? esc(t("app.androidMin", { v: app.minimumAndroidVersion })) : esc(t("app.unknown"))],
      ["app.platform", esc(L(app.platform) || t("app.unknown"))],
      ["app.category", esc(L(app.category) || t("app.unknown"))]
    ];
    if (rel && rel.fileSize) specs.push(["app.size", '<span class="ver">' + esc(fmtSize(rel.fileSize)) + "</span>"]);
    var total = appDownloads(app); // all versions, from GitHub's own counter
    if (total !== null) specs.push(["app.downloads", '<span class="ver">' + esc(fmtNum(total)) + "</span>"]);

    var box = '<aside class="download-box" aria-label="' + esc(t("app.download")) + '"><ul class="spec">' +
      specs.map(function (s) { return "<li><span>" + esc(t(s[0])) + "</span><b>" + s[1] + "</b></li>"; }).join("") + "</ul>" +
      downloadBtns(app, rel, "btn btn-primary btn-block") +
      sourceBtn(rel, "btn btn-ghost btn-block") +
      (isSafeUrl(app.repositoryUrl) ? '<a class="btn btn-ghost btn-block" href="' + esc(app.repositoryUrl) + '" target="_blank" rel="noopener">' + I.github + "<span>" + esc(t("app.viewSource")) + "</span></a>" : "") +
      '<p class="download-hint">' + esc(app.isPublished && rel && isApkUrl(rel.apkUrl) ? t("app.downloadHint") : t("app.noRelease")) + "</p></aside>";

    var featsHTML = app.features && app.features.length
      ? '<ul class="features">' + app.features.map(function (f) { return "<li>" + I.check + "<span>" + esc(L(f)) + "</span></li>"; }).join("") + "</ul>"
      : '<p class="notice info">' + I.info + "<span>" + esc(t("app.noFeatures")) + "</span></p>";

    var shots = (app.screenshots || []).map(function (s) { return typeof s === "string" ? { src: s } : s; }).filter(function (s) { return assetUrl(s.src); });
    var shotsHTML = shots.length
      ? '<div class="gallery" role="list">' + shots.map(function (s, i) {
          return '<button type="button" role="listitem" data-shot="' + i + '" aria-label="' + esc(t("lb.shot", { n: i + 1, t: shots.length })) + '"><img src="' + esc(assetUrl(s.src)) + '" alt="' + esc(L(s.alt) || name) + '" loading="lazy" decoding="async"></button>';
        }).join("") + "</div>"
      : '<p class="notice info">' + I.info + "<span>" + esc(t("app.noScreens")) + "</span></p>";

    var historyHTML = app.releases.length
      ? '<ol class="timeline">' + app.releases.map(function (r, i) { return timelineItem(app, r, i === 0); }).join("") + "</ol>" +
        '<p style="margin-top:20px"><a class="link-arrow" href="releases.html?app=' + encodeURIComponent(app.id) + '">' + esc(t("app.allReleases")) + I.arrow + "</a></p>"
      : '<p class="notice info">' + I.info + "<span>" + esc(t("app.noRelease")) + "</span></p>";

    var privacyHTML = (app.privacy || []).length
      ? '<section aria-labelledby="h-priv" id="privacy"><h2 id="h-priv">' + esc(t("app.privacy")) + '</h2><ul class="facts">' +
        app.privacy.map(function (p) { return "<li>" + esc(L(p)) + "</li>"; }).join("") + "</ul></section>"
      : "";
    var licensesHTML = (app.licenses || []).length
      ? '<section aria-labelledby="h-lic" id="licenses"><h2 id="h-lic">' + esc(t("app.licenses")) + '</h2><ul class="facts">' +
        app.licenses.map(function (l) {
          var link = function (u, s) { return isSafeUrl(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(s) + "</a>" : esc(s); };
          return "<li><strong>" + link(l.url, L(l.name)) + "</strong> <bdi>(" + link(l.licenseUrl, l.license) + ")</bdi><br>" + esc(L(l.note)) + "</li>";
        }).join("") + "</ul></section>"
      : "";

    main.innerHTML =
      '<section class="detail-hero"><div class="container">' +
        '<nav class="breadcrumb" aria-label="breadcrumb"><a href="./">' + esc(t("app.home")) + '</a><span class="sep">/</span><a href="apps.html">' + esc(t("nav.apps")) + '</a><span class="sep">/</span><span aria-current="page">' + esc(name) + "</span></nav>" +
        (app.isPublished ? "" : '<p class="notice" role="note" style="margin-bottom:24px">' + I.info + "<span>" + esc(t(app.status === "coming-soon" ? "app.comingSoonNote" : "app.placeholderNote")) + "</span></p>") +
        '<div class="detail-top"><div>' +
          '<div class="detail-id">' + iconHTML(app, "lg") + "<div><h1>" + esc(name) + "</h1>" +
          (L(app.tagline) ? '<p class="tagline">' + esc(L(app.tagline)) + "</p>" : "") +
          '<div class="app-meta" style="margin-top:10px">' + statusBadge(app) + "</div></div></div>" +
          '<p class="detail-desc">' + esc(L(app.description)) + "</p>" +
        "</div>" + box + "</div>" +
      "</div></section>" +
      '<div class="container detail-body">' +
        '<section aria-labelledby="h-feat"><h2 id="h-feat">' + esc(t("app.features")) + "</h2>" + featsHTML + "</section>" +
        '<section aria-labelledby="h-shots"><h2 id="h-shots">' + esc(t("app.screenshots")) + "</h2>" + shotsHTML + "</section>" +
        '<section aria-labelledby="h-hist" id="history"><h2 id="h-hist">' + esc(t("app.history")) + "</h2>" + historyHTML + "</section>" +
        privacyHTML + licensesHTML +
      "</div>";

    setupLightbox(shots, name);
    setJsonLd(app.isPublished ? {
      "@context": "https://schema.org", "@type": "SoftwareApplication", name: name,
      description: L(app.description), operatingSystem: "Android" + (app.minimumAndroidVersion ? " " + app.minimumAndroidVersion + "+" : ""),
      applicationCategory: "MobileApplication", softwareVersion: app.currentVersion || undefined,
      datePublished: rel && rel.date || undefined, downloadUrl: rel && isApkUrl(rel.apkUrl) ? rel.apkUrl : undefined,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@type": "Organization", name: "TALATAYT LAB" }
    } : null);
  };

  pages.releases = function (initial) {
    var wrap = $("#releases-root"), sel = $("#rel-filter");
    if (!state.apps) { if (state.error) wrap.innerHTML = errorState(); return; }
    var apps = sortApps(state.apps.filter(function (a) { return a.isPublished && a.releases.length; }));
    var cur = initial ? qs("app") : sel.value;
    sel.innerHTML = '<option value="">' + esc(t("rel.allApps")) + "</option>" + apps.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(L(a.name)) + "</option>";
    }).join("");
    if (cur && findApp(cur) && apps.indexOf(findApp(cur)) >= 0) sel.value = cur; else sel.value = "";
    var shown = sel.value ? apps.filter(function (a) { return a.id === sel.value; }) : apps;
    if (!shown.length) { wrap.innerHTML = emptyState("rel.none", "rel.noneHint"); return; }
    wrap.innerHTML = shown.map(function (a) {
      return '<section class="rel-group" aria-labelledby="g-' + esc(a.id) + '"><div class="rel-group-head">' + iconHTML(a, "sm") +
        '<div><h2 id="g-' + esc(a.id) + '">' + esc(L(a.name)) + '</h2><small style="color:var(--muted)">' + esc(t("rel.versions", { n: a.releases.length })) + "</small></div>" +
        '<a class="link-arrow" href="app.html?id=' + encodeURIComponent(a.id) + '">' + esc(t("rel.openApp")) + I.arrow + "</a></div>" +
        '<ol class="timeline">' + a.releases.map(function (r, i) { return timelineItem(a, r, i === 0); }).join("") + "</ol></section>";
    }).join("");
  };

  pages.contact = function () {
    var el = $("#contact-root");
    var site = state.site || {};
    var list = (site.contacts || []).filter(function (c) { return isSafeUrl(c.url) || /^mailto:/i.test(c.url || ""); });
    var icon = function (c) { return I[c.type] || (c.type === "email" ? I.mail : I.link); };
    var html = "";
    var o = site.owner;
    if (o && (o.name || o.bio)) {
      html += '<div class="owner-card reveal"><h2>' + esc(L(o.name)) + "</h2><p>" + esc(L(o.bio)) + "</p></div>";
    }
    var follow = list.filter(function (c) { return c.follow && isSafeUrl(c.url); });
    if (follow.length) {
      html += '<h2 class="contact-sub">' + esc(t("contact.follow")) + '</h2><div class="follow-row">' + follow.map(function (c) {
        return '<a class="btn btn-ghost follow-btn follow-' + esc(c.type) + '" href="' + esc(c.url) + '" target="_blank" rel="noopener">' + icon(c) + "<span>" + esc(L(c.label)) + "</span></a>";
      }).join("") + "</div>";
    }
    var direct = list.filter(function (c) { return !c.follow; });
    if (direct.length) {
      html += '<h2 class="contact-sub">' + esc(t("contact.reach")) + '</h2><div class="contact-grid">' + direct.map(function (c) {
        var ext = /^https:/i.test(c.url) ? ' target="_blank" rel="noopener"' : "";
        return '<a class="contact-card reveal" href="' + esc(c.url) + '"' + ext + '><span class="ci">' + icon(c) + "</span><span><strong>" + esc(L(c.label)) + "</strong><small>" + esc(c.value || c.url) + "</small></span></a>";
      }).join("") + "</div>";
    }
    el.innerHTML = html || '<p class="notice info">' + I.info + "<span>" + esc(t("contact.none")) + "</span></p>";
  };

  /* ---------------- SEO helpers ---------------- */
  function setRobots(v) {
    var m = $('meta[name="robots"]');
    if (!m) { m = document.createElement("meta"); m.name = "robots"; document.head.appendChild(m); }
    m.setAttribute("content", v);
  }
  function setJsonLd(obj) {
    var s = $("#ld-app");
    if (!obj) { if (s) s.parentNode.removeChild(s); return; }
    if (!s) { s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ld-app"; document.head.appendChild(s); }
    s.textContent = JSON.stringify(obj);
  }

  /* ---------------- Lightbox ---------------- */
  var lb = { shots: [], i: 0, el: null, last: null };
  function setupLightbox(shots, name) {
    lb.shots = shots; lb.name = name;
    if (!shots.length) return;
    if (!lb.el) {
      lb.el = document.createElement("div");
      lb.el.className = "lightbox";
      lb.el.setAttribute("role", "dialog");
      lb.el.setAttribute("aria-modal", "true");
      document.body.appendChild(lb.el);
      lb.el.addEventListener("click", function (e) {
        if (e.target === lb.el || e.target.closest("[data-lb-close]")) closeLb();
        else if (e.target.closest("[data-lb-prev]")) stepLb(-1);
        else if (e.target.closest("[data-lb-next]")) stepLb(1);
      });
      var sx = null;
      lb.el.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      lb.el.addEventListener("touchend", function (e) {
        if (sx == null) return;
        var dx = e.changedTouches[0].clientX - sx; sx = null;
        if (Math.abs(dx) > 50) stepLb((dx < 0 ? 1 : -1) * (state.lang === "ar" ? -1 : 1));
      });
    }
  }
  function drawLb() {
    var s = lb.shots[lb.i];
    lb.el.setAttribute("aria-label", t("lb.shot", { n: lb.i + 1, t: lb.shots.length }));
    lb.el.innerHTML = '<img src="' + esc(assetUrl(s.src)) + '" alt="' + esc(L(s.alt) || lb.name) + '">' +
      '<button class="lb-btn lb-close" type="button" data-lb-close aria-label="' + esc(t("lb.close")) + '">' + I.close + "</button>" +
      (lb.shots.length > 1 ? '<button class="lb-btn lb-prev" type="button" data-lb-prev aria-label="' + esc(t("lb.prev")) + '">' + I.chevL + "</button>" +
        '<button class="lb-btn lb-next" type="button" data-lb-next aria-label="' + esc(t("lb.next")) + '">' + I.chevR + "</button>" : "") +
      '<span class="lb-count">' + (lb.i + 1) + " / " + lb.shots.length + "</span>";
  }
  function openLb(i) { lb.last = document.activeElement; lb.i = i; drawLb(); lb.el.classList.add("is-open"); body.style.overflow = "hidden"; $(".lb-close", lb.el).focus(); }
  function closeLb() { lb.el.classList.remove("is-open"); body.style.overflow = ""; if (lb.last) lb.last.focus(); }
  function stepLb(d) { lb.i = (lb.i + d + lb.shots.length) % lb.shots.length; drawLb(); var b = $(d > 0 ? "[data-lb-next]" : "[data-lb-prev]", lb.el); if (b) b.focus(); }

  /* ---------------- Toast ---------------- */
  var toastEl, toastTimer;
  function toast(html) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); toastEl.setAttribute("aria-live", "polite"); body.appendChild(toastEl); }
    toastEl.innerHTML = html;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-show"); }, 7000);
  }

  /* ---------------- Reveal on scroll ---------------- */
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -40px 0px" }) : null;
  function revealAll() {
    $$(".reveal:not(.is-in)").forEach(function (el, i) {
      if (!io) { el.classList.add("is-in"); return; }
      el.style.transitionDelay = Math.min(i % 6, 5) * 50 + "ms";
      io.observe(el);
    });
  }

  /* ---------------- Render cycle ---------------- */
  function renderAll(initial) {
    renderHeader();
    renderFooter();
    applyStatic();
    if (pages[PAGE]) pages[PAGE](initial);
    revealAll();
  }

  /* ---------------- Language-specific URLs (built site only) ---------------- */
  function pageHref(path) { return (LOCK === "en" ? "en/" : "") + (path === "./" ? "" : path) || "./"; }
  var PAGE_LINK = /^(\.\/|index\.html|apps\.html|releases\.html|about\.html|contact\.html|app\.html\?id=[^&#]+)((?:[?#].*)?)$/;
  function fixLinks(scope) {
    if (!BUILT || !scope.querySelectorAll) return;
    var list = scope.tagName === "A" ? [scope] : $$("a[href]", scope);
    list.forEach(function (a) {
      if (a.hasAttribute("data-fixed")) return;
      var m = PAGE_LINK.exec(a.getAttribute("href"));
      if (!m) return;
      var path = m[1], rest = m[2];
      if (path.indexOf("app.html?id=") === 0) { path = "apps/" + path.slice(12) + "/"; rest = ""; }
      a.setAttribute("href", pageHref(path) + rest);
      a.setAttribute("data-fixed", "");
    });
  }
  if (BUILT && window.MutationObserver) {
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fixLinks(n); }); });
    }).observe(body, { childList: true, subtree: true });
  }
  function alternateHref(lang) {
    var l = $('link[rel="alternate"][hreflang="' + lang + '"]');
    return l ? l.getAttribute("href") : "";
  }

  function setLang(lang) {
    if (LOCK) {
      try { localStorage.setItem("tl-lang", lang); } catch (e) {}
      var alt = alternateHref(lang);
      if (alt) { location.href = alt + location.search + location.hash; return; }
    }
    state.lang = lang;
    try { localStorage.setItem("tl-lang", lang); } catch (e) {}
    root.setAttribute("lang", lang);
    root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    renderAll(false);
    $$(".reveal").forEach(function (el) { el.classList.add("is-in"); });
  }
  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    try { localStorage.setItem("tl-theme", theme); } catch (e) {}
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute("content", theme === "dark" ? "#0f0f0d" : "#f5f3ee");
  }

  /* ---------------- Events ---------------- */
  document.addEventListener("click", function (e) {
    var el;
    if ((el = e.target.closest("[data-lang-toggle]"))) { setLang(state.lang === "ar" ? "en" : "ar"); $("[data-lang-toggle]").focus(); return; }
    if ((el = e.target.closest("[data-theme-toggle]"))) { setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark"); return; }
    if ((el = e.target.closest("[data-menu-toggle]"))) {
      var nav = $("#mobile-nav"), open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      el.setAttribute("aria-expanded", String(open));
      el.innerHTML = open ? I.close : I.menu;
      return;
    }
    if ((el = e.target.closest("[data-retry]"))) { state.error = false; boot(); return; }
    if ((el = e.target.closest("[data-cat]"))) { appsUI.cat = el.getAttribute("data-cat"); syncAppsURL(); pages.apps(false); return; }
    if ((el = e.target.closest("[data-clear]"))) { appsUI.q = ""; appsUI.cat = ""; $("#app-search").value = ""; syncAppsURL(); pages.apps(false); return; }
    if ((el = e.target.closest("[data-shot]"))) { openLb(parseInt(el.getAttribute("data-shot"), 10) || 0); return; }
    if ((el = e.target.closest("a[data-dl]"))) {
      var href = el.getAttribute("href"), relUrl = el.getAttribute("data-release");
      if (!isApkUrl(href)) { e.preventDefault(); toast(esc(t("dl.invalid"))); return; }
      if (navigator.onLine === false) { e.preventDefault(); toast(esc(t("dl.offline"))); return; }
      trackDownload(el);
      toast(esc(t("dl.starting")) + " " + (relUrl ? '<a href="' + esc(relUrl) + '" target="_blank" rel="noopener">' + esc(t("dl.releasePage")) + "</a>" : esc(t("dl.releasePage"))) + ".");
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "app-search") { appsUI.q = e.target.value; syncAppsURL(); pages.apps(false); }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "rel-filter") {
      var v = e.target.value;
      if (history.replaceState) history.replaceState(null, "", location.pathname + (v ? "?app=" + encodeURIComponent(v) : ""));
      pages.releases(false); revealAll();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (lb.el && lb.el.classList.contains("is-open")) {
      if (e.key === "Escape") closeLb();
      else if (e.key === "ArrowRight") stepLb(state.lang === "ar" ? -1 : 1);
      else if (e.key === "ArrowLeft") stepLb(state.lang === "ar" ? 1 : -1);
      else if (e.key === "Tab") {
        var f = $$("button", lb.el); if (!f.length) return;
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
      return;
    }
    if (e.key === "Escape") { var nav = $("#mobile-nav"); if (nav && nav.classList.contains("is-open")) $("[data-menu-toggle]").click(); }
  });
  var hdr = null;
  window.addEventListener("scroll", function () {
    hdr = hdr || $("#site-header");
    if (hdr) hdr.classList.toggle("is-scrolled", window.scrollY > 4);
  }, { passive: true });
  window.addEventListener("storage", function (e) {
    if (!LOCK && e.key === "tl-lang" && (e.newValue === "ar" || e.newValue === "en") && e.newValue !== state.lang) setLang(e.newValue);
    if (e.key === "tl-theme" && (e.newValue === "light" || e.newValue === "dark")) setTheme(e.newValue);
  });

  /* ---------------- Boot ---------------- */
  var NEEDS_DATA = { home: 1, apps: 1, app: 1, releases: 1, contact: 1 };
  function boot() {
    renderAll(true);
    fixLinks(body);
    if (!NEEDS_DATA[PAGE]) {
      getJSON("data/site.json").then(function (s) { state.site = s; renderFooter(); }).catch(function () {});
      return;
    }
    if (PAGE === "apps") $("#apps-grid").innerHTML = skeletons(3);
    loadData().then(function () {
      renderAll(true);
      if (location.hash) { var target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView(); }
    }).catch(function (err) {
      if (window.console) console.error(err);
      state.error = true;
      renderAll(true);
    });
  }
  boot();

  /* ---------------- Ads ---------------- */
  // push() fills the first unfilled <ins>, so boxes hidden at this screen size are removed first.
  $$(".ad").forEach(function (box) { if (getComputedStyle(box).display === "none") box.remove(); });
  $$(".ad ins.adsbygoogle").forEach(function () {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  });
})();
