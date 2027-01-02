// Builds the deployable site into _site/ (run by .github/workflows/pages.yml).
//
// - Arabic pages at the root, English pages under en/ (each with its own URL, so search
//   engines index both languages), linked with hreflang.
// - One static page per app: apps/<id>/ and en/apps/<id>/, with SoftwareApplication data.
// - App lists, releases and contacts are written into the HTML, so the content and the
//   links are readable without JavaScript. The browser script then takes over as usual.
// - sitemap.xml and robots.txt are generated from data/apps.json and data/site.json.
//
// Local preview:  node scripts/build-site.mjs && python3 -m http.server -d _site 8000
// No dependencies. Optional env GITHUB_TOKEN: read releases mirrored on GitHub at build time.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";

const OUT = "_site";
const read = (f) => readFileSync(f, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(read("assets/js/i18n.js"), sandbox);
const DICT = sandbox.window.TL_I18N;
const APPS_RAW = (JSON.parse(read("data/apps.json")).apps || []).filter((a) => !a.hidden); // "hidden": true keeps data but leaves the app off the site
const SITE_DATA = JSON.parse(read("data/site.json"));
const SITE = String(process.env.SITE_URL || SITE_DATA.siteUrl || "").replace(/\/?$/, "/");
if (!/^https:\/\//.test(SITE) && !process.env.SITE_URL) throw new Error("data/site.json: siteUrl must be the https address of the site");
const LANGS = ["ar", "en"];
// Brand names used for search (structured data). Edit here if the spelling changes.
const BRAND = { name: "TALATAYT LAB", alternateName: ["تلاتيت لاب", "تلاتايت لاب", "TALATAYT Lab"] };
const PAGES = [
  { file: "index.html", path: "" },
  { file: "apps.html", path: "apps.html" },
  { file: "releases.html", path: "releases.html" },
  { file: "about.html", path: "about.html" },
  { file: "contact.html", path: "contact.html" },
];

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const t = (lang, key, vars) => {
  let s = DICT[lang]?.[key] ?? DICT.en[key] ?? key;
  for (const k in vars || {}) s = s.split("{" + k + "}").join(vars[k]);
  return s;
};
const L = (lang, v) => (v == null ? "" : typeof v === "object" && !Array.isArray(v) ? v[lang] ?? v.ar ?? v.en ?? "" : v);
const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u);
const isApk = (u) => isHttps(u) && /\.apk(\?.*)?$/i.test(u);
const cleanVersion = (v) => (v == null ? "" : String(v).replace(/^v(?=\d)/i, ""));
const clip = (s, n = 158) => {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), n * 0.6)).replace(/[\s,.،؛:;—-]+$/, "") + "…";
};
const prefix = (lang) => (lang === "en" ? "en/" : "");
const abs = (lang, path) => SITE + prefix(lang) + path;
const appPath = (a) => "apps/" + encodeURIComponent(a.id) + "/";
const fmtDate = (lang, iso) => {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso);
  if (isNaN(d)) return esc(iso);
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(d);
};
const fmtSize = (s) => (typeof s === "number" ? (s < 1048576 ? (s / 1024).toFixed(0) + " KB" : (s / 1048576).toFixed(1) + " MB") : s ? String(s) : "");
const bigSize = (rel) => { const s = fmtSize(rel?.fileSize); return /GB$/.test(s) || (/MB$/.test(s) && parseFloat(s) >= 100) ? s : ""; };
const cmpVersion = (a, b) => {
  const pa = cleanVersion(a).split(/[.\-+]/), pb = cleanVersion(b).split(/[.\-+]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
    if (x !== y) return x - y;
  }
  return 0;
};
const changelogLines = (lang, cl) => {
  const v = L(lang, cl);
  return (Array.isArray(v) ? v : String(v || "").split(/\r?\n/))
    .map((s) => String(s).trim()).filter(Boolean)
    .map((s) => ({ h: /^#{1,6}\s+/.test(s), text: s.replace(/^#{1,6}\s+/, "").replace(/^[-*+]\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") }))
    .filter((l) => l.text);
};

/* ---------- data (same rules as assets/js/main.js) ---------- */
async function githubReleases(repo, tagPrefix) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || "")) return [];
  try {
    const headers = { Accept: "application/vnd.github+json" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return [];
    const list = await r.json();
    for (const x of list) for (const as of x.assets || []) {
      if (/\.apk$/i.test(as.name) && typeof as.download_count === "number") DL_COUNTS[as.browser_download_url] = as.download_count;
    }
    return list
      .filter((x) => !x.draft && (!tagPrefix || (x.tag_name || "").startsWith(tagPrefix)))
      .map((x) => {
        const apk = (x.assets || []).find((a) => /\.apk$/i.test(a.name));
        if (!apk) return null;
        const tag = tagPrefix ? x.tag_name.slice(tagPrefix.length) : x.tag_name;
        return {
          version: cleanVersion(tag).replace(/[-_.]build[-_.]?\d+$/i, ""),
          date: (x.published_at || "").slice(0, 10), changelog: x.body || "",
          apkUrl: apk.browser_download_url, fileSize: apk.size, sha256: (/^sha256:([0-9a-f]{64})$/.exec(apk.digest || "") || [])[1] || null, releaseUrl: x.html_url, prerelease: !!x.prerelease,
        };
      }).filter(Boolean);
  } catch { return []; }
}
const cache = {};
// Real download counts of APKs that are GitHub Release assets ({ apkUrl: count }), written to
// _site/data/dl-counts.json; the browser script starts from it and refreshes it live.
const DL_COUNTS = {};
const releaseRepo = (u) => (/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases\/download\//.exec(u || "") || [])[1] || "";
async function loadApps() {
  const apps = [];
  for (const raw of APPS_RAW) {
    const a = structuredClone(raw);
    a.releases = (a.releases || []).map((r) => ({ ...r, version: cleanVersion(r.version) }));
    if (a.githubRepo && a.status !== "placeholder") {
      const key = a.githubRepo + "|" + (a.githubTagPrefix || "");
      cache[key] ??= await githubReleases(a.githubRepo, a.githubTagPrefix);
      for (const g of cache[key]) {
        const l = a.releases.find((r) => r.version === g.version);
        if (l) {
          for (const f of ["apkUrl", "fileSize", "releaseUrl", "date", "changelog"]) { if (!l[f] && g[f]) l[f] = g[f]; }
          if (!l.sha256 && g.sha256 && l.apkUrl === g.apkUrl) l.sha256 = g.sha256;
        }
        else a.releases.push({ ...g });
      }
    }
    // APKs linked directly to a GitHub Release (e.g. variants uploaded by hand): read their counts too
    for (const r of a.releases) for (const u of [r.apkUrl, ...(r.downloads || []).map((d) => d.apkUrl)]) {
      const repo = releaseRepo(u);
      if (repo) cache[repo + "|"] ??= await githubReleases(repo, "");
    }
    a.status = a.status || (a.releases.length ? "published" : "placeholder");
    a.releases.sort((x, y) => (x.date && y.date && x.date !== y.date ? (x.date < y.date ? 1 : -1) : cmpVersion(y.version, x.version)));
    a.latest = a.releases[0] || null;
    a.currentVersion = cleanVersion(a.currentVersion || a.latest?.version || "");
    a.isPublished = a.status === "published";
    apps.push(a);
  }
  return apps;
}
const sortApps = (list) => list.slice().sort((a, b) => {
  if (a.isPublished !== b.isPublished) return a.isPublished ? -1 : 1;
  const da = a.latest?.date || "", db = b.latest?.date || "";
  return da < db ? 1 : da > db ? -1 : 0;
});

/* ---------- static fragments (the browser script re-renders the same content) ---------- */
const icon = (lang, a, size) => {
  const cls = "app-icon" + (size ? " " + size : "") + (a.icon ? "" : " is-empty");
  if (a.icon) return `<span class="${cls}"><img src="${esc(a.icon)}" alt="" width="88" height="88" loading="lazy" decoding="async"></span>`;
  return `<span class="${cls}" aria-hidden="true">${esc(a.isPublished ? L(lang, a.name).trim().charAt(0).toUpperCase() : "+")}</span>`;
};
const statusBadge = (lang, a) => (a.isPublished ? "" : `<span class="badge badge-warn"><span class="dot"></span>${esc(t(lang, a.status === "coming-soon" ? "app.comingSoon" : "app.placeholder"))}</span>`);
const dlData = (a, rel, variant) => `data-dl data-app="${esc(a.id)}" data-ver="${esc(rel.version || "")}"${variant ? ` data-variant="${esc(variant)}"` : ""}`;
const dlBtn = (lang, a, rel, cls) => (a.isPublished && rel && isApk(rel.apkUrl)
  ? `<a class="${cls}" href="${esc(rel.apkUrl)}" ${dlData(a, rel)} data-release="${esc(isHttps(rel.releaseUrl) ? rel.releaseUrl : "")}" rel="noopener">${esc(t(lang, "app.download"))}</a>`
  : `<span class="${cls}" aria-disabled="true">${esc(t(lang, "app.download"))}</span>`);
const dlBtns = (lang, a, rel, cls) => {
  const list = Array.isArray(rel?.downloads) ? rel.downloads.filter((d) => isApk(d.apkUrl)) : [];
  if (!a.isPublished || list.length < 2) return dlBtn(lang, a, rel, cls);
  return list.map((d, i) => `<a class="${i ? cls.replace("btn-primary", "btn-ghost") : cls}" href="${esc(d.apkUrl)}" ${dlData(a, rel, d.variant || String(i + 1))} data-release="${esc(isHttps(rel.releaseUrl) ? rel.releaseUrl : "")}" rel="noopener">${esc(t(lang, "app.download"))} — ${esc(L(lang, d.label))}</a>`).join("");
};
const card = (lang, a) => {
  const href = prefix(lang) + appPath(a);
  return `<article class="app-card${a.isPublished ? "" : " is-placeholder"}"><div class="app-card-top">${icon(lang, a)}<div><h3><a href="${href}">${esc(L(lang, a.name))}</a></h3><div class="cat">${esc(L(lang, a.category))}</div></div></div>` +
    `<p class="desc">${esc(L(lang, a.tagline) || L(lang, a.description))}</p><div class="app-meta">${a.currentVersion ? `<span class="badge"><span class="ver">v${esc(a.currentVersion)}</span></span>` : ""}${a.platform ? `<span class="badge">${esc(L(lang, a.platform))}</span>` : ""}${bigSize(a.latest) ? `<span class="badge"><span class="ver">${esc(bigSize(a.latest))}</span></span>` : ""}${statusBadge(lang, a)}</div>` +
    `<div class="app-actions">${dlBtn(lang, a, a.latest, "btn btn-primary btn-sm")}<a class="btn btn-ghost btn-sm" href="${href}">${esc(t(lang, "app.details"))}</a></div></article>`;
};
// Source archive of a release (GPL apps must offer it next to the download)
const sourceBtn = (lang, r, cls) => (isHttps(r?.sourceUrl) ? `<a class="${cls}" href="${esc(r.sourceUrl)}" rel="noopener">${esc(t(lang, "app.source"))}</a>` : "");
const timeline = (lang, a) => `<ol class="timeline">${a.releases.map((r, i) => {
  const lines = changelogLines(lang, r.changelog);
  return `<li class="tl-item${i === 0 ? " is-latest" : ""}" id="v${esc(r.version)}"><div class="tl-card"><div class="tl-head"><span class="v">v${esc(r.version)}</span>${r.date ? `<time datetime="${esc(r.date)}">${fmtDate(lang, r.date)}</time>` : ""}${r.fileSize ? `<span class="size">${esc(fmtSize(r.fileSize))}</span>` : ""}</div>` +
    (lines.length ? `<ul class="tl-changes">${lines.map((l) => `<li${l.h ? ' class="h"' : ""}>${esc(l.text)}</li>`).join("")}</ul>` : "") +
    (r.sha256 ? `<p class="tl-hash"><span>${esc(t(lang, "app.sha256"))}</span><code>${esc(r.sha256)}</code></p>` : "") +
    `<div class="tl-actions">${dlBtn(lang, a, r, "btn btn-sm btn-ghost")}${isHttps(r.releaseUrl) ? `<a class="btn btn-ghost btn-sm" href="${esc(r.releaseUrl)}" rel="noopener">${esc(t(lang, "app.viewRelease"))}</a>` : ""}${sourceBtn(lang, r, "btn btn-ghost btn-sm")}</div></div></li>`;
}).join("")}</ol>`;
const releaseRow = (lang, a, r) => `<li class="release"><div class="release-app">${icon(lang, a, "sm")}<div><strong><a href="${prefix(lang) + appPath(a)}">${esc(L(lang, a.name))}</a></strong><small><span class="ver">v${esc(r.version)}</span>${r.date ? ` · <time datetime="${esc(r.date)}">${fmtDate(lang, r.date)}</time>` : ""}${bigSize(r) ? ` · <span class="ver">${esc(bigSize(r))}</span>` : ""}</small></div></div>` +
  `<div class="release-info"><p class="summary">${esc(changelogLines(lang, r.changelog).filter((l) => !l.h).slice(0, 2).map((l) => l.text).join(" · "))}</p></div><div>${dlBtn(lang, a, r, "btn btn-dark btn-sm")}</div></li>`;
const empty = (lang, k1, k2) => `<div class="empty"><h3>${esc(t(lang, k1))}</h3><p>${esc(t(lang, k2))}</p></div>`;

const NAV = [["nav.home", ""], ["nav.apps", "apps.html"], ["nav.releases", "releases.html"], ["nav.about", "about.html"], ["nav.contact", "contact.html"]];
const header = (lang) => `<div class="container header-inner"><a class="brand" href="${prefix(lang) || "./"}"><span class="brand-name"><b>TALATAYT</b> <span>LAB</span></span></a>` +
  `<nav class="nav" aria-label="${esc(t(lang, "nav.menu"))}"><ul>${NAV.map(([k, p]) => `<li><a href="${prefix(lang) + p || "./"}">${esc(t(lang, k))}</a></li>`).join("")}</ul></nav></div>`;
const footer = (lang, apps) => `<div class="container"><p>${esc(t(lang, "footer.brand"))}</p><p>${esc(t(lang, "brand.desc"))} — ${esc(t(lang, "brand.tagline"))}</p><ul>` +
  NAV.map(([k, p]) => `<li><a href="${prefix(lang) + p || "./"}">${esc(t(lang, k))}</a></li>`).join("") +
  apps.filter((a) => a.status !== "placeholder").map((a) => `<li><a href="${prefix(lang) + appPath(a)}">${esc(L(lang, a.name))}</a></li>`).join("") +
  `</ul><p><a href="${LANGS.map((l) => l).filter((l) => l !== lang).map((l) => prefix(l) || "./")[0]}" hreflang="${lang === "ar" ? "en" : "ar"}">${lang === "ar" ? "English" : "العربية"}</a></p></div>`;

/* ---------- brand structured data (home page) ---------- */
function homeLd(lang) {
  const sameAs = (SITE_DATA.contacts || []).map((c) => c.url).filter((u) => isHttps(u));
  const org = {
    "@context": "https://schema.org", "@type": "Organization", "@id": SITE + "#organization",
    name: BRAND.name, alternateName: BRAND.alternateName, url: SITE,
    logo: SITE + "assets/img/icon-512.png", image: SITE + "assets/img/og-image.png",
    description: t(lang, "home.desc"), sameAs: sameAs.length ? sameAs : undefined,
  };
  const site = {
    "@context": "https://schema.org", "@type": "WebSite", "@id": SITE + "#website",
    name: BRAND.name, alternateName: BRAND.alternateName, url: SITE, inLanguage: ["ar", "en"],
    description: t(lang, "home.desc"), publisher: { "@id": SITE + "#organization" },
  };
  return [site, org].map((o) => `\n<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("") + "\n";
}

/* ---------- page transformation ---------- */
function setContainer(html, id, inner) {
  // For containers that hold nested placeholder elements (skeletons): cut to the marker comment
  const start = html.indexOf(`id="${id}"`);
  if (start < 0) throw new Error("missing #" + id);
  const openEnd = html.indexOf(">", start) + 1;
  const tagStart = html.lastIndexOf("<", start);
  const tag = /^<(\w+)/.exec(html.slice(tagStart))[1];
  // walk to matching close tag
  let depth = 1, i = openEnd;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g");
  re.lastIndex = openEnd;
  let m;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) { i = m.index; break; }
  }
  return html.slice(0, openEnd) + inner + html.slice(i);
}
const metaSet = (html, sel, attr, value) => {
  const re = new RegExp(`(<${sel}[^>]*\\s${attr}=")[^"]*(")`);
  if (!re.test(html)) throw new Error("missing " + sel);
  return html.replace(re, (m, a, b) => a + esc(value) + b);
};

// Visit counting (GoatCounter, no cookies): "goatcounter" in data/site.json is the count URL.
const GC = /^https:\/\/[\w-]+\.goatcounter\.com\/count$/.test(SITE_DATA.goatcounter || "") ? SITE_DATA.goatcounter : "";
const withAnalytics = (h) => (GC && !h.includes("data-goatcounter=")
  ? h.replace("</head>", `<script data-goatcounter="${GC}" async src="https://gc.zgo.at/count.js"></script>\n</head>`) : h);

// Google AdSense: "adsenseClient" in data/site.json is the publisher id (ca-pub-...). Written into the
// <head> of every content page; not on 404, because AdSense policy forbids ads on error pages.
const ADS = SITE_DATA.adsenseClient || "";
if (ADS && !/^ca-pub-\d{16}$/.test(ADS)) throw new Error("data/site.json: adsenseClient must look like ca-pub-0000000000000000");
const withAds = (h) => (ADS
  ? h.replace("</head>", `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS}"\n     crossorigin="anonymous"></script>\n</head>`) : h);

// Ad spaces: "adsenseSlots" in data/site.json holds the ad unit ids. "side" fills the two rails beside
// the content (wide screens only), "end" fills one box after the content (phones and small screens).
// An empty id leaves no trace on the page. assets/js/main.js requests only the boxes that are visible.
const SLOTS = SITE_DATA.adsenseSlots || {};
for (const [k, v] of Object.entries(SLOTS)) if (v && !/^\d{6,}$/.test(v)) throw new Error(`data/site.json: adsenseSlots.${k} must be the numeric ad unit id`);
const adBox = (lang, kind, slot, attrs) => (ADS && slot
  ? `<aside class="ad ${kind}" aria-label="${esc(t(lang, "ads.label"))}"><small>${esc(t(lang, "ads.label"))}</small><ins class="adsbygoogle" data-ad-client="${ADS}" data-ad-slot="${slot}"${attrs}></ins></aside>\n` : "");
const withAdSpaces = (h, lang) => h.replace("</main>", () =>
  adBox(lang, "ad-side ad-side-start", SLOTS.side, "") + adBox(lang, "ad-side ad-side-end", SLOTS.side, "") +
  adBox(lang, "ad-end", SLOTS.end, ' data-ad-format="horizontal" data-full-width-responsive="false"') + "</main>");

function transform(src, { lang, depth, path, title, desc, image, extraHead = "", bodyAttrs = "" }) {
  let h = src;
  const other = lang === "ar" ? "en" : "ar";
  h = h.replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}" class="no-js" data-theme="light" data-built data-lang-lock="${lang}">`);
  h = h.replace(/<base [^>]*>\n?/, "").replace(/<!-- GitHub Pages serves[^>]*-->\n?/, "");
  h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">${depth ? `\n<base href="${"../".repeat(depth)}">` : ""}\n<meta name="application-name" content="${BRAND.name}">\n<meta name="apple-mobile-web-app-title" content="${BRAND.name}">`);
  h = h.replace(/(<title>)[^<]*(<\/title>)/, `$1${esc(title)}$2`);
  h = metaSet(h, 'meta name="description"', "content", desc);
  h = metaSet(h, 'meta property="og:title"', "content", title);
  h = metaSet(h, 'meta property="og:description"', "content", desc);
  h = metaSet(h, 'meta property="og:url"', "content", abs(lang, path));
  h = metaSet(h, 'link rel="canonical"', "href", abs(lang, path));
  h = metaSet(h, 'meta property="og:locale"', "content", lang === "ar" ? "ar_AR" : "en_US");
  h = metaSet(h, 'meta property="og:locale:alternate"', "content", lang === "ar" ? "en_US" : "ar_AR");
  if (image) h = metaSet(h, 'meta property="og:image"', "content", image);
  const verify = SITE_DATA.googleSiteVerification && path === "" && lang === "ar"
    ? `\n<meta name="google-site-verification" content="${esc(SITE_DATA.googleSiteVerification)}">` : "";
  const alternates = `\n<link rel="alternate" hreflang="ar" href="${abs("ar", path)}">\n<link rel="alternate" hreflang="en" href="${abs("en", path)}">\n<link rel="alternate" hreflang="x-default" href="${abs("ar", path)}">\n<meta name="twitter:title" content="${esc(title)}">\n<meta name="twitter:description" content="${esc(desc)}">${verify}`;
  // hreflang links must come before boot.js, which reads them
  h = h.replace('<link rel="icon"', alternates.trim() + "\n<link rel=\"icon\"");
  h = h.replace("</head>", extraHead + "</head>");
  h = withAdSpaces(withAds(withAnalytics(h)), lang);
  // static text
  h = h.replace(/(<(\w+)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>)([^<]*)(<\/\2>)/g, (m, open, tag, key, _t, close) => open + esc(t(lang, key)) + close);
  h = h.replace(/(data-i18n-attr="placeholder:([^"]+)"[^>]*\splaceholder=")[^"]*"/g, (m, a, key) => a + esc(t(lang, key)) + '"');
  if (bodyAttrs) h = h.replace(/<body /, `<body ${bodyAttrs} `);
  // <base> changes what "#id" points to: keep in-page links on this page
  if (depth) h = h.replace(/href="#([\w-]+)"/g, (m, id) => `href="${prefix(lang) + path}#${id}"`);
  // static page links (written relative to the site root; <base> makes them resolve there)
  if (lang === "en") {
    h = h.replace(/href="(\.\/|index\.html|apps\.html|releases\.html|about\.html|contact\.html)"/g, (m, p) => `href="en/${p === "./" || p === "index.html" ? "" : p}"`);
  }
  h = h.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><p style="text-align:center;padding:16px">${lang === "ar" ? "بعض ميزات الموقع (البحث، المظهر، اللغة) تتطلب تفعيل JavaScript." : "Some features (search, theme, language) require JavaScript."}</p></noscript>`);
  return h;
}

function write(file, html) {
  const p = join(OUT, file);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, html);
}

/* ---------- build ---------- */
const apps = await loadApps();
const listed = sortApps(apps);
const sitemap = [];
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of ["assets", "data"]) cpSync(f, join(OUT, f), { recursive: true });
cpSync("site.webmanifest", join(OUT, "site.webmanifest"));

for (const lang of LANGS) {
  const depth = lang === "en" ? 1 : 0;
  const allRel = listed.filter((a) => a.isPublished).flatMap((a) => a.releases.map((r) => [a, r])).sort((x, y) => ((x[1].date || "") < (y[1].date || "") ? 1 : -1));

  for (const pg of PAGES) {
    const src = read(pg.file);
    const tk = /data-title="([^"]+)"/.exec(src)[1], dk = /data-desc="([^"]+)"/.exec(src)[1];
    const extra = pg.file === "index.html" ? homeLd(lang) : `\n<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: t(lang, "nav.home"), item: abs(lang, "") },
        { "@type": "ListItem", position: 2, name: t(lang, tk).split(" — ")[0], item: abs(lang, pg.path) }] })}</script>\n`;
    let h = transform(src, { lang, depth, path: pg.path, title: t(lang, tk), desc: t(lang, dk), extraHead: extra });
    h = setContainer(h, "site-header", header(lang));
    h = setContainer(h, "site-footer", footer(lang, listed));
    if (pg.file === "index.html") {
      let feat = listed.filter((a) => a.featured);
      if (!feat.length) feat = listed;
      h = setContainer(h, "featured", feat.slice(0, 3).map((a) => card(lang, a)).join(""));
      h = setContainer(h, "latest", allRel.length ? `<ul class="release-list">${allRel.slice(0, 5).map(([a, r]) => releaseRow(lang, a, r)).join("")}</ul>` : empty(lang, "rel.none", "rel.noneHint"));
    }
    if (pg.file === "apps.html") {
      h = setContainer(h, "apps-count", esc(t(lang, "apps.count", { n: listed.length })));
      h = setContainer(h, "apps-grid", listed.map((a) => card(lang, a)).join(""));
    }
    if (pg.file === "releases.html") {
      const groups = listed.filter((a) => a.isPublished && a.releases.length);
      h = setContainer(h, "releases-root", groups.length ? groups.map((a) => `<section class="rel-group"><div class="rel-group-head">${icon(lang, a, "sm")}<div><h2><a href="${prefix(lang) + appPath(a)}">${esc(L(lang, a.name))}</a></h2><small>${esc(t(lang, "rel.versions", { n: a.releases.length }))}</small></div></div>${timeline(lang, a)}</section>`).join("") : empty(lang, "rel.none", "rel.noneHint"));
    }
    if (pg.file === "contact.html") {
      const cs = (SITE_DATA.contacts || []).filter((c) => isHttps(c.url) || /^mailto:/i.test(c.url || ""));
      h = setContainer(h, "contact-root", cs.length ? `<div class="contact-grid">${cs.map((c) => `<a class="contact-card" href="${esc(c.url)}"><span><strong>${esc(L(lang, c.label))}</strong> <small>${esc(c.value || c.url)}</small></span></a>`).join("")}</div>` : `<p class="notice info">${esc(t(lang, "contact.none"))}</p>`);
    }
    write(prefix(lang) + pg.file, h);
    sitemap.push(pg.path);
  }

  // One page per app
  const tpl = read("app.html");
  for (const a of listed) {
    const path = appPath(a);
    const name = L(lang, a.name), rel = a.latest;
    const desc = clip(L(lang, a.description) || L(lang, a.tagline) || name);
    const title = `${name} — ${t(lang, "app.titleSuffix")}`;
    const image = a.icon ? SITE + a.icon : SITE + "assets/img/og-image.png";
    const ld = [{
      "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: t(lang, "nav.home"), item: abs(lang, "") },
        { "@type": "ListItem", position: 2, name: t(lang, "nav.apps"), item: abs(lang, "apps.html") },
        { "@type": "ListItem", position: 3, name, item: abs(lang, path) }] }];
    if (a.isPublished) {
      ld.push({
        "@context": "https://schema.org", "@type": "SoftwareApplication", name, url: abs(lang, path), inLanguage: lang,
        description: L(lang, a.description) || undefined, image: a.icon ? SITE + a.icon : undefined,
        operatingSystem: "Android" + (a.minimumAndroidVersion ? " " + a.minimumAndroidVersion + "+" : ""),
        applicationCategory: a.schemaCategory || "MobileApplication", applicationSubCategory: L(lang, a.category) || undefined,
        softwareVersion: a.currentVersion || undefined, datePublished: rel?.date || undefined,
        downloadUrl: rel && isApk(rel.apkUrl) ? rel.apkUrl : undefined, fileSize: rel?.fileSize ? fmtSize(rel.fileSize) : undefined,
        releaseNotes: rel?.releaseUrl || undefined, featureList: (a.features || []).map((f) => L(lang, f)).filter(Boolean),
        screenshot: (a.screenshots || []).map((s) => (typeof s === "string" ? s : s?.src)).filter(Boolean).map((s) => (isHttps(s) ? s : SITE + s)),
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        author: { "@type": "Organization", name: "TALATAYT LAB", url: SITE },
      });
    }
    const extra = ld.map((o) => `\n<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("") + "\n";
    let h = transform(tpl, { lang, depth: depth + 2, path, title, desc, image, extraHead: extra, bodyAttrs: `data-app-id="${esc(a.id)}"` });
    h = h.replace(/data-title="[^"]*" data-desc="[^"]*"/, "");
    h = setContainer(h, "site-header", header(lang));
    h = setContainer(h, "site-footer", footer(lang, listed));
    const specs = [["app.version", a.currentVersion ? "v" + a.currentVersion : t(lang, "app.unknown")], ["app.released", rel?.date ? fmtDate(lang, rel.date) : t(lang, "app.unknown")],
      ["app.android", a.minimumAndroidVersion ? t(lang, "app.androidMin", { v: a.minimumAndroidVersion }) : t(lang, "app.unknown")], ["app.platform", L(lang, a.platform) || t(lang, "app.unknown")],
      ["app.category", L(lang, a.category) || t(lang, "app.unknown")]];
    if (rel?.fileSize) specs.push(["app.size", fmtSize(rel.fileSize)]);
    const total = [...new Set(a.releases.flatMap((r) => [r.apkUrl, ...(r.downloads || []).map((d) => d.apkUrl)]).filter((u) => u && typeof DL_COUNTS[u] === "number"))]
      .reduce((n, u) => n + DL_COUNTS[u], 0);
    if (Object.keys(DL_COUNTS).length && a.releases.some((r) => typeof DL_COUNTS[r.apkUrl] === "number" || (r.downloads || []).some((d) => typeof DL_COUNTS[d.apkUrl] === "number")))
      specs.push(["app.downloads", String(total)]);
    const shots = (a.screenshots || []).map((s) => (typeof s === "string" ? { src: s } : s)).filter((s) => s && s.src);
    const link = (u, s) => (isHttps(u) ? `<a href="${esc(u)}" rel="noopener">${esc(s)}</a>` : esc(s));
    const facts =
      ((a.privacy || []).length ? `<section id="privacy"><h2>${esc(t(lang, "app.privacy"))}</h2><ul class="facts">${a.privacy.map((p) => `<li>${esc(L(lang, p))}</li>`).join("")}</ul></section>` : "") +
      ((a.licenses || []).length ? `<section id="licenses"><h2>${esc(t(lang, "app.licenses"))}</h2><ul class="facts">${a.licenses.map((l) => `<li><strong>${link(l.url, L(lang, l.name))}</strong> <bdi>(${link(l.licenseUrl, l.license)})</bdi><br>${esc(L(lang, l.note))}</li>`).join("")}</ul></section>` : "");
    const body =
      `<section class="detail-hero"><div class="container"><nav class="breadcrumb" aria-label="breadcrumb"><a href="${prefix(lang) || "./"}">${esc(t(lang, "app.home"))}</a><span class="sep">/</span><a href="${prefix(lang)}apps.html">${esc(t(lang, "nav.apps"))}</a><span class="sep">/</span><span aria-current="page">${esc(name)}</span></nav>` +
      (a.isPublished ? "" : `<p class="notice" role="note">${esc(t(lang, a.status === "coming-soon" ? "app.comingSoonNote" : "app.placeholderNote"))}</p>`) +
      `<div class="detail-top"><div><div class="detail-id">${icon(lang, a, "lg")}<div><h1>${esc(name)}</h1>${L(lang, a.tagline) ? `<p class="tagline">${esc(L(lang, a.tagline))}</p>` : ""}</div></div><p class="detail-desc">${esc(L(lang, a.description))}</p></div>` +
      `<aside class="download-box"><ul class="spec">${specs.map(([k, v]) => `<li><span>${esc(t(lang, k))}</span><b>${esc(v)}</b></li>`).join("")}</ul>${dlBtns(lang, a, rel, "btn btn-primary btn-block")}${sourceBtn(lang, rel, "btn btn-ghost btn-block")}` +
      `${isHttps(a.repositoryUrl) ? `<a class="btn btn-ghost btn-block" href="${esc(a.repositoryUrl)}" rel="noopener">${esc(t(lang, "app.viewSource"))}</a>` : ""}</aside></div></div></section>` +
      `<div class="container detail-body"><section><h2>${esc(t(lang, "app.features"))}</h2>${(a.features || []).length ? `<ul class="features">${a.features.map((f) => `<li><span>${esc(L(lang, f))}</span></li>`).join("")}</ul>` : `<p class="notice info">${esc(t(lang, "app.noFeatures"))}</p>`}</section>` +
      `<section><h2>${esc(t(lang, "app.screenshots"))}</h2>${shots.length ? `<div class="gallery">${shots.map((s, i) => `<img src="${esc(s.src)}" alt="${esc(L(lang, s.alt) || name + " " + (i + 1))}" loading="lazy">`).join("")}</div>` : `<p class="notice info">${esc(t(lang, "app.noScreens"))}</p>`}</section>` +
      `<section id="history"><h2>${esc(t(lang, "app.history"))}</h2>${a.releases.length ? timeline(lang, a) : `<p class="notice info">${esc(t(lang, "app.noRelease"))}</p>`}</section>${facts}</div>`;
    h = setContainer(h, "app-root", body);
    write(prefix(lang) + path + "index.html", h);
    if (lang === "ar" && a.status !== "placeholder") sitemap.push(path);
  }

  // Legacy links app.html?id=… keep working (the script forwards them to apps/<id>/)
  const legacy = transform(read("app.html"), { lang, depth, path: "apps.html", title: t(lang, "apps.title"), desc: t(lang, "apps.desc") });
  write(prefix(lang) + "app.html", legacy);
}

// 404 page (served at any missing URL, so it uses an absolute <base>)
const basePath = new URL(SITE).pathname;
let nf = read("404.html").replace(/<base href="[^"]*">/, `<base href="${basePath}">`);
write("404.html", withAnalytics(nf));

// sitemap.xml with language alternates
const urls = [...new Set(sitemap)].map((p) => LANGS.map((lang) => `  <url>\n    <loc>${abs(lang, p)}</loc>\n` +
  LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(l, p)}"/>\n`).join("") +
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${abs("ar", p)}"/>\n  </url>`).join("\n")).join("\n");
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
write("data/dl-counts.json", JSON.stringify({ updated: new Date().toISOString(), counts: DL_COUNTS }));
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
if (SITE_DATA.googleSiteVerificationFile && /^google[\w]+\.html$/.test(SITE_DATA.googleSiteVerificationFile)) {
  write(SITE_DATA.googleSiteVerificationFile, `google-site-verification: ${SITE_DATA.googleSiteVerificationFile}`);
}
console.log(`Built ${OUT}/: ${PAGES.length * 2} pages, ${listed.length * 2} app pages, ${[...new Set(sitemap)].length * 2} sitemap URLs` +
  `, ${Object.values(cache).reduce((n, l) => n + l.length, 0)} releases read from GitHub`);
if (!existsSync(join(OUT, "index.html"))) process.exit(1);
