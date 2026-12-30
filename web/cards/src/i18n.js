// Magic Etheria — Lightweight Multi-Language Engine (i18n) with Fallback & DOM Binding
export const SUPPORTED_LOCALES = ["pt-BR", "en-US"];

let currentLocale = "pt-BR";
let baseUrlRef = "./";
let versionRef = "5.1.1";
const dictionaries = new Map();

function normalizeLocale(code) {
  if (!code) return null;
  const s = String(code).trim().toLowerCase();
  if (s.startsWith("pt")) return "pt-BR";
  if (s.startsWith("en")) return "en-US";
  return null;
}

function detectLocale() {
  if (typeof navigator !== "undefined") {
    const langs = Array.isArray(navigator.languages) ? navigator.languages : [navigator.language];
    for (const l of langs) {
      const n = normalizeLocale(l);
      if (n) return n;
    }
  }
  return "pt-BR";
}

function lookupPath(dict, key) {
  if (!dict || !key) return undefined;
  const parts = String(key).split(".");
  let cur = dict;
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
      cur = cur[p];
    } else {
      return undefined;
    }
  }
  return cur;
}

function interpolate(str, params) {
  if (typeof str !== "string" || !params) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

async function fetchLocale(code) {
  if (dictionaries.has(code)) return dictionaries.get(code);
  try {
    const res = await fetch(`${baseUrlRef}data/locales/${code}.json?v=${versionRef}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    dictionaries.set(code, data);
    return data;
  } catch (_) {
    return null;
  }
}

export async function initI18n(preferredLocale = "", baseUrl = "./", version = "5.1.1") {
  baseUrlRef = baseUrl || "./";
  versionRef = version || "5.1.1";
  const target = normalizeLocale(preferredLocale) || detectLocale();
  await fetchLocale("pt-BR");
  if (target !== "pt-BR") {
    await fetchLocale(target);
  }
  currentLocale = dictionaries.has(target) ? target : "pt-BR";
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = currentLocale;
  }
  return currentLocale;
}

export async function setLocale(code) {
  const target = normalizeLocale(code) || "pt-BR";
  await fetchLocale(target);
  currentLocale = dictionaries.has(target) ? target : "pt-BR";
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = currentLocale;
  }
  return currentLocale;
}

export function getLocale() {
  return currentLocale;
}

export function registerLocaleData(code, data) {
  if (code && data && typeof data === "object") {
    dictionaries.set(code, data);
  }
}

export function t(key, params = null) {
  const primary = dictionaries.get(currentLocale);
  const fallback = dictionaries.get("pt-BR");
  const val = lookupPath(primary, key) ?? lookupPath(fallback, key);
  if (typeof val === "string") return interpolate(val, params);
  return key;
}

export function tRole(id) {
  const v = t(`roles.${id}`);
  return v === `roles.${id}` ? id : v;
}

export function tKeyword(id) {
  const v = t(`keywords.${id}`);
  return v === `keywords.${id}` ? id : v;
}

export function tFaction(id) {
  const v = t(`factions.${id}`);
  return v === `factions.${id}` ? id : v;
}

export function tCardName(card) {
  if (!card) return "";
  const entry = lookupPath(dictionaries.get(currentLocale), `cards.${card.id}.name`);
  return typeof entry === "string" && entry ? entry : (card.name || card.id || "");
}

export function tCardDesc(card) {
  if (!card) return "";
  const entry = lookupPath(dictionaries.get(currentLocale), `cards.${card.id}.desc`);
  return typeof entry === "string" && entry ? entry : (card.desc || "");
}

export function tArenaName(arena) {
  if (!arena) return "";
  const entry = lookupPath(dictionaries.get(currentLocale), `arenas.${arena.id}.name`);
  return typeof entry === "string" && entry ? entry : (arena.name || arena.id || "");
}

export function tArenaDesc(arena) {
  if (!arena) return "";
  const entry = lookupPath(dictionaries.get(currentLocale), `arenas.${arena.id}.desc`);
  return typeof entry === "string" && entry ? entry : (arena.description || "");
}

export function applyDomI18n(root = typeof document !== "undefined" ? document : null) {
  if (!root) return;
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (!key) return;
    const translated = t(key);
    if (translated && translated !== key) {
      el.textContent = translated;
    }
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (!key) return;
    const translated = t(key);
    if (translated && translated !== key) {
      el.setAttribute("placeholder", translated);
    }
  });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (!key) return;
    const translated = t(key);
    if (translated && translated !== key) {
      el.setAttribute("title", translated);
    }
  });
}
