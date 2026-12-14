import enCommon from '../../../locales/en/common.json';
import bnCommon from '../../../locales/bn/common.json';
import arCommon from '../../../locales/ar/common.json';
import hiCommon from '../../../locales/hi/common.json';
import urCommon from '../../../locales/ur/common.json';
import esCommon from '../../../locales/es/common.json';
import frCommon from '../../../locales/fr/common.json';
import trCommon from '../../../locales/tr/common.json';
import idCommon from '../../../locales/id/common.json';
import msCommon from '../../../locales/ms/common.json';

export type SupportedLocale =
  | 'en'
  | 'bn'
  | 'ar'
  | 'hi'
  | 'ur'
  | 'es'
  | 'fr'
  | 'tr'
  | 'id'
  | 'ms';

export interface LanguageOption {
  code: SupportedLocale;
  name: string;
  nativeLabel: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeLabel: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeLabel: 'বাংলা', shortLabel: 'BN', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeLabel: 'العربية', shortLabel: 'AR', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'HI', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeLabel: 'اردو', shortLabel: 'UR', dir: 'rtl' },
  { code: 'es', name: 'Spanish', nativeLabel: 'Español', shortLabel: 'ES', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeLabel: 'Français', shortLabel: 'FR', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeLabel: 'Türkçe', shortLabel: 'TR', dir: 'ltr' },
  { code: 'id', name: 'Indonesian', nativeLabel: 'Bahasa Indonesia', shortLabel: 'ID', dir: 'ltr' },
  { code: 'ms', name: 'Malay', nativeLabel: 'Bahasa Melayu', shortLabel: 'MS', dir: 'ltr' },
];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export const LOCALE_DICTIONARIES: Record<SupportedLocale, Record<string, any>> = {
  en: enCommon,
  bn: bnCommon,
  ar: arCommon,
  hi: hiCommon,
  ur: urCommon,
  es: esCommon,
  fr: frCommon,
  tr: trCommon,
  id: idCommon,
  ms: msCommon,
};

export function normalizeLocale(input?: string | null): SupportedLocale {
  const clean = String(input || '').trim().toLowerCase();
  if (!clean) return 'en';
  for (const item of SUPPORTED_LANGUAGES) {
    if (clean === item.code || clean.startsWith(`${item.code}-`) || clean.startsWith(`${item.code}_`)) {
      return item.code;
    }
  }
  return 'en';
}

export function getLanguageMeta(locale?: string | null): LanguageOption {
  const norm = normalizeLocale(locale);
  return SUPPORTED_LANGUAGES.find((l) => l.code === norm) || SUPPORTED_LANGUAGES[0];
}

function lookupNestedKey(obj: any, keyPath: string): any {
  if (!obj || typeof obj !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(obj, keyPath)) {
    return obj[keyPath];
  }
  const parts = keyPath.split('.');
  let cur: any = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, part)) {
      cur = cur[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

// Build case-insensitive normalized phrase maps per locale once at startup
const PHRASE_MAPS: Partial<Record<SupportedLocale, Map<string, string>>> = {};

function collectEntries(src: any, dest: any, map: Map<string, string>) {
  if (!src || !dest || typeof src !== 'object' || typeof dest !== 'object') return;
  for (const [k, enVal] of Object.entries(src)) {
    const trVal = dest[k];
    if (typeof enVal === 'string' && typeof trVal === 'string') {
      const normKey = enVal.replace(/\s+/g, ' ').trim().toLowerCase();
      if (normKey) {
        map.set(normKey, trVal);
      }
    } else if (enVal && typeof enVal === 'object' && trVal && typeof trVal === 'object') {
      collectEntries(enVal, trVal, map);
    }
  }
}

export function getPhraseMap(locale: SupportedLocale): Map<string, string> {
  if (PHRASE_MAPS[locale]) return PHRASE_MAPS[locale]!;
  const map = new Map<string, string>();
  const targetDict = LOCALE_DICTIONARIES[locale] || LOCALE_DICTIONARIES.en;

  // Include explicit phrases object first
  if (targetDict?.phrases && typeof targetDict.phrases === 'object') {
    for (const [enKey, trVal] of Object.entries(targetDict.phrases)) {
      if (typeof trVal === 'string') {
        const normKey = enKey.replace(/\s+/g, ' ').trim().toLowerCase();
        if (normKey) map.set(normKey, trVal);
      }
    }
  }

  // Also include every structured EN value -> target value mapping
  collectEntries(LOCALE_DICTIONARIES.en, targetDict, map);
  PHRASE_MAPS[locale] = map;
  return map;
}

/**
 * Translates an arbitrary English UI string into the target locale if present in dictionaries.
 * Preserves outer whitespace and common trailing punctuation (:, *, ..., →, ->).
 */
export function translateUiPhrase(rawText: string, locale: SupportedLocale): string | null {
  if (!rawText || locale === 'en') return null;
  const trimmed = rawText.replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 260) return null;

  const map = getPhraseMap(locale);
  const direct = map.get(trimmed.toLowerCase());
  if (direct) {
    const leading = rawText.match(/^\s*/)?.[0] || '';
    const trailing = rawText.match(/\s*$/)?.[0] || '';
    return `${leading}${direct}${trailing}`;
  }

  // Check trailing punctuation split (e.g. "Status:" or "Email *")
  const m = trimmed.match(/^(.+?)(\s*(?::|\*|…|\.\.\.|→|->))$/);
  if (m) {
    const core = m[1].trim().toLowerCase();
    const suffix = m[2];
    const hit = map.get(core);
    if (hit) {
      const leading = rawText.match(/^\s*/)?.[0] || '';
      const trailing = rawText.match(/\s*$/)?.[0] || '';
      return `${leading}${hit}${suffix}${trailing}`;
    }
  }

  // Pattern: "All <Noun>" e.g. "All Students" if <Noun> is in phrase map
  const allMatch = trimmed.match(/^All\s+([A-Za-z][A-Za-z\s&-]{1,40})$/i);
  if (allMatch) {
    const allWord = map.get('all');
    const nounTr = map.get(allMatch[1].trim().toLowerCase());
    if (allWord && nounTr) {
      const leading = rawText.match(/^\s*/)?.[0] || '';
      const trailing = rawText.match(/\s*$/)?.[0] || '';
      return `${leading}${allWord} ${nounTr}${trailing}`;
    }
  }

  // Pattern: "<Action> <Entity>" like "Edit Student", "Add Department", "Delete Notice", "View Profile", "Manage Teachers"
  const verbMatch = trimmed.match(/^(Add|Create|Edit|Update|Delete|Remove|View|Manage|Select|Search|Download|Print|Issue)\s+([A-Za-z][A-Za-z\s&-]{1,40})$/i);
  if (verbMatch) {
    const verbTr = map.get(verbMatch[1].trim().toLowerCase());
    const entityTr = map.get(verbMatch[2].trim().toLowerCase());
    if (verbTr && entityTr) {
      const leading = rawText.match(/^\s*/)?.[0] || '';
      const trailing = rawText.match(/\s*$/)?.[0] || '';
      return `${leading}${entityTr} · ${verbTr}${trailing}`;
    }
  }

  return null;
}

export function createNextTranslateFn(locale: SupportedLocale, defaultNamespace = 'common') {
  const activeDict = LOCALE_DICTIONARIES[locale] || LOCALE_DICTIONARIES.en;
  const fallbackDict = LOCALE_DICTIONARIES.en;
  const phraseMap = getPhraseMap(locale);
  let pluralRules: Intl.PluralRules;
  try {
    pluralRules = new Intl.PluralRules(locale);
  } catch {
    pluralRules = new Intl.PluralRules('en');
  }

  return function t(key: string | TemplateStringsArray, query?: Record<string, any>, options?: any): string {
    const rawKey = Array.isArray(key) ? String(key[0] || '') : String(key || '');
    const sepIdx = rawKey.indexOf(':');
    const i18nKey = sepIdx >= 0 ? rawKey.slice(sepIdx + 1) : rawKey;
    const ns = sepIdx >= 0 ? rawKey.slice(0, sepIdx) : (options?.ns || defaultNamespace);

    // Try pluralized form first when query.count is provided
    let resolved: any;
    if (query && typeof query.count === 'number') {
      const rule = pluralRules.select(query.count);
      const pluralKey = query.count === 0 ? `${i18nKey}_zero` : `${i18nKey}_${rule}`;
      resolved = lookupNestedKey(activeDict, pluralKey) ?? lookupNestedKey(fallbackDict, pluralKey);
    }

    if (resolved === undefined && ns) {
      resolved = lookupNestedKey(activeDict, i18nKey) ?? lookupNestedKey(fallbackDict, i18nKey);
    }

    // Direct phrase lookup fallback so t('Dashboard') or t(navItem.label) works everywhere seamlessly
    if (typeof resolved !== 'string' && !i18nKey.includes('.')) {
      const phraseHit = phraseMap.get(i18nKey.trim().toLowerCase());
      if (phraseHit) {
        resolved = phraseHit;
      }
    }

    if (typeof resolved !== 'string') {
      resolved = options?.default ?? options?.fallback ?? i18nKey;
    }

    let text = String(resolved);
    if (query && typeof query === 'object') {
      for (const [k, v] of Object.entries(query)) {
        text = text.replace(new RegExp(`{{\\s*${k}\\s*}}`, 'g'), String(v ?? ''));
      }
    }
    return text;
  };
}
