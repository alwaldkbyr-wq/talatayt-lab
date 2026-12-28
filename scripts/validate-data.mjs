// Checks data/apps.json before deployment. Run locally with: node scripts/validate-data.mjs
// Fails the GitHub Action (and blocks deployment) if the data is broken.
import { readFileSync, existsSync } from "node:fs";

const errors = [];
const warn = [];
function load(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (e) { errors.push(`${path}: invalid JSON — ${e.message}`); return null; }
}
const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u);
const isLocal = (u) => typeof u === "string" && u && !/^[a-z]+:/i.test(u) && !u.startsWith("//");
const bi = (v) => typeof v === "string" || (v && typeof v === "object" && ("ar" in v || "en" in v));

const data = load("data/apps.json");
load("data/site.json");

if (data) {
  if (!Array.isArray(data.apps)) errors.push('data/apps.json: "apps" must be an array');
  const ids = new Set();
  for (const [i, a] of (data.apps || []).entries()) {
    const where = `apps[${i}] (${a.id || "no id"})`;
    if (!a.id || !/^[a-z0-9][a-z0-9-]*$/.test(a.id)) errors.push(`${where}: "id" is required (lowercase letters, numbers, dashes)`);
    if (ids.has(a.id)) errors.push(`${where}: duplicate id`);
    ids.add(a.id);
    if (!["published", "placeholder", "coming-soon", undefined].includes(a.status)) errors.push(`${where}: status must be published, coming-soon or placeholder`);
    if (!bi(a.name)) errors.push(`${where}: "name" is required ({ "ar": "...", "en": "..." })`);
    for (const f of ["name", "tagline", "description", "category"]) {
      if (a[f] && typeof a[f] === "object" && !(a[f].ar && a[f].en)) warn.push(`${where}: "${f}" is missing ar or en text`);
    }
    if (a.icon && !(isHttps(a.icon) || isLocal(a.icon))) errors.push(`${where}: icon must be a relative path or https URL`);
    if (a.icon && isLocal(a.icon) && !existsSync(a.icon)) errors.push(`${where}: icon file not found: ${a.icon}`);
    for (const s of a.screenshots || []) {
      const src = typeof s === "string" ? s : s && s.src;
      if (isLocal(src) && !existsSync(src)) errors.push(`${where}: screenshot not found: ${src}`);
      else if (!isLocal(src) && !isHttps(src)) errors.push(`${where}: screenshot must be a relative path or https URL`);
    }
    if (a.repositoryUrl && !isHttps(a.repositoryUrl)) errors.push(`${where}: repositoryUrl must be https`);
    if (a.githubRepo && !/^[\w.-]+\/[\w.-]+$/.test(a.githubRepo)) errors.push(`${where}: githubRepo must look like "owner/repo"`);
    if (a.githubTagPrefix && !/^[a-z0-9][a-z0-9-]*-v$/.test(a.githubTagPrefix)) errors.push(`${where}: githubTagPrefix must look like "my-app-v"`);
    for (const p of a.privacy || []) if (!bi(p)) errors.push(`${where}: each "privacy" item must be { "ar": "...", "en": "..." }`);
    for (const l of a.licenses || []) {
      if (!bi(l.name) || !l.license) errors.push(`${where}: each license needs "name" and "license"`);
      for (const u of [l.url, l.licenseUrl]) if (u && !isHttps(u)) errors.push(`${where}: license links must be https`);
    }
    const versions = new Set();
    for (const [j, r] of (a.releases || []).entries()) {
      const rw = `${where} release[${j}]`;
      if (!r.version) errors.push(`${rw}: "version" is required`);
      if (versions.has(r.version)) errors.push(`${rw}: duplicate version ${r.version}`);
      versions.add(r.version);
      if (r.date && !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) errors.push(`${rw}: date must be YYYY-MM-DD`);
      if (r.apkUrl && !(isHttps(r.apkUrl) && /\.apk(\?.*)?$/i.test(r.apkUrl))) errors.push(`${rw}: apkUrl must be an https link ending in .apk`);
      if (r.apkUrl && !/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//.test(r.apkUrl)) warn.push(`${rw}: apkUrl is not a GitHub Releases link`);
      if (r.releaseUrl && !isHttps(r.releaseUrl)) errors.push(`${rw}: releaseUrl must be https`);
      if (r.sourceUrl && !isHttps(r.sourceUrl)) errors.push(`${rw}: sourceUrl must be https`);
      if (r.sha256 && !/^[0-9a-f]{64}$/.test(r.sha256)) errors.push(`${rw}: sha256 must be 64 lowercase hex characters`);
    }
    if ((a.status || "published") === "published" && !(a.releases || []).length && !a.githubRepo)
      warn.push(`${where}: published app has no releases`);
  }
}

warn.forEach((w) => console.log("⚠️  " + w));
if (errors.length) {
  errors.forEach((e) => console.error("❌ " + e));
  process.exit(1);
}
console.log(`✅ Data OK (${data ? data.apps.length : 0} apps)`);
