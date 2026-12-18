#!/usr/bin/env node
/*
 * Checks the local translations in libs/<lib>/_locales/<lang>/ against the
 * English files in libs/<lib>/_locales/.
 *
 * For every English *-strings.json / *-jsdoc-strings.json and every language
 * it reports:
 *   - missing translation files and missing keys
 *   - extra keys that no longer exist in English
 *   - empty values
 *   - block strings whose %param / $param placeholders, "|" separators or
 *     "||" (optional parameters) differ from English
 *   - pin labels (e.g. "C16 (A1 RX)") that differ from English
 *   - values left in English (unless language neutral, e.g. pin labels, or
 *     listed in scripts/locale-identical.json)
 *   - translation files that pxt cannot load because they are missing from
 *     the "files" list of the package's pxt.json
 *
 * Usage: node scripts/check-locales.js [lang ...]   (default: de fr es)
 * Exits with code 1 if anything is reported.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ["de", "fr", "es"];
const identicalFile = path.join(__dirname, "locale-identical.json");
const identical = fs.existsSync(identicalFile) ? JSON.parse(fs.readFileSync(identicalFile, "utf8")) : {};

const readJson = p => JSON.parse(fs.readFileSync(p, "utf8"));

function isBlockKey(key) {
    return /\|block$/.test(key) || /^\{id:/.test(key);
}

// placeholders (%name, %name=shadow, %name(default), $name), "||" and "|" counts
function blockSignature(value) {
    const tokens = (value.match(/[%$][A-Za-z_]\w*(=[\w.]+)?(\([^)]*\))?/g) || []).sort();
    const optional = (value.match(/\|\|/g) || []).length;
    const bars = (value.replace(/\|\|/g, "").match(/\|/g) || []).length;
    return `${tokens.join(" ")} ||x${optional} |x${bars}`;
}

function pinTokens(key, value) {
    if (!/Pin\.[^|]+\|block$/.test(key)) return "";
    return (value.match(/\b(?:[A-Z]+\d+|SCL|SDA|RX|TX)\b/g) || []).sort().join(" ");
}

// true if the value has nothing to translate (pin labels, numbers, placeholders, symbols)
function isNeutral(value) {
    const rest = value
        .replace(/[%$][A-Za-z_]\w*(=[\w.]+)?(\([^)]*\))?/g, " ")
        .replace(/\b[A-Z][A-Z0-9_]*\b/g, " ")      // pin names, LED, RGB, ...
        .replace(/\b\d+(\.\d+)?\s*(ms|g|Hz|dB|mg|°)?\b/g, " ")
        .replace(/[^A-Za-zÀ-ÿ]/g, " ")
        .trim();
    return rest.length === 0;
}

let problems = 0;
function report(file, msg) {
    problems++;
    console.log(`${file}: ${msg}`);
}

const libsDir = path.join(root, "libs");
for (const lib of fs.readdirSync(libsDir).sort()) {
    const locDir = path.join(libsDir, lib, "_locales");
    if (!fs.existsSync(locDir)) continue;
    const pxtJsonPath = path.join(libsDir, lib, "pxt.json");
    const pxtJson = fs.existsSync(pxtJsonPath) ? readJson(pxtJsonPath) : {};
    const pkgFiles = pxtJson.files || [];
    // packages that take their pxt.json from pxt-common-packages
    let pkgName = pxtJson.name;
    if (!pkgName && pxtJson.additionalFilePath) {
        const addPath = path.join(libsDir, lib, pxtJson.additionalFilePath, "pxt.json");
        if (fs.existsSync(addPath)) pkgName = readJson(addPath).name;
    }
    if (!pkgName) pkgName = lib;

    for (const enName of fs.readdirSync(locDir).filter(f => /-strings\.json$/.test(f)).sort()) {
        const en = readJson(path.join(locDir, enName));
        const loadable = enName === `${pkgName}-strings.json` || enName === `${pkgName}-jsdoc-strings.json`;
        for (const lang of langs) {
            const rel = `libs/${lib}/_locales/${lang}/${enName}`;
            const trPath = path.join(root, rel);
            if (!fs.existsSync(trPath)) {
                report(rel, `missing file (${Object.keys(en).length} keys)`);
                continue;
            }
            if (loadable && pkgFiles.indexOf(`_locales/${lang}/${enName}`) < 0)
                report(rel, `not listed in libs/${lib}/pxt.json "files", pxt will not load it`);
            const tr = readJson(trPath);
            const allowed = new Set(identical[lang] || []);
            for (const key of Object.keys(en)) {
                const e = en[key], t = tr[key];
                if (t === undefined) { report(rel, `missing key ${key}`); continue; }
                if (typeof t !== "string" || (!t.trim() && e.trim())) { report(rel, `empty value for ${key}`); continue; }
                if (isBlockKey(key) && blockSignature(e) !== blockSignature(t))
                    report(rel, `placeholder mismatch in ${key}\n    en: ${e}\n    ${lang}: ${t}`);
                if (pinTokens(key, e) !== pinTokens(key, t))
                    report(rel, `pin label mismatch in ${key}\n    en: ${e}\n    ${lang}: ${t}`);
                if (t === e && !isNeutral(e) && !allowed.has(`${lib}/${enName}:${key}`))
                    report(rel, `not translated: ${key} = ${JSON.stringify(e)}`);
            }
            for (const key of Object.keys(tr))
                if (!(key in en)) report(rel, `extra key ${key}`);
        }
    }
}

if (problems) {
    console.log(`\n${problems} problem(s) found.`);
    process.exit(1);
}
console.log(`All locale files complete for: ${langs.join(", ")}`);
