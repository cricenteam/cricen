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

import enLexicon from '../../../locales/en/lexicon.json';
import bnLexicon from '../../../locales/bn/lexicon.json';
import arLexicon from '../../../locales/ar/lexicon.json';
import hiLexicon from '../../../locales/hi/lexicon.json';
import urLexicon from '../../../locales/ur/lexicon.json';
import esLexicon from '../../../locales/es/lexicon.json';
import frLexicon from '../../../locales/fr/lexicon.json';
import trLexicon from '../../../locales/tr/lexicon.json';
import idLexicon from '../../../locales/id/lexicon.json';
import msLexicon from '../../../locales/ms/lexicon.json';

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

const LEXICON_DICTIONARIES: Record<SupportedLocale, Record<string, string>> = {
  en: enLexicon,
  bn: bnLexicon,
  ar: arLexicon,
  hi: hiLexicon,
  ur: urLexicon,
  es: esLexicon,
  fr: frLexicon,
  tr: trLexicon,
  id: idLexicon,
  ms: msLexicon,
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

const PHRASE_MAPS: Partial<Record<SupportedLocale, Map<string, string>>> = {};
const LEXICON_MAPS: Partial<Record<SupportedLocale, Map<string, string>>> = {};
const MAX_CHUNK_WORDS = 5;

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

  if (targetDict?.phrases && typeof targetDict.phrases === 'object') {
    for (const [enKey, trVal] of Object.entries(targetDict.phrases)) {
      if (typeof trVal === 'string') {
        const normKey = enKey.replace(/\s+/g, ' ').trim().toLowerCase();
        if (normKey) map.set(normKey, trVal);
      }
    }
  }

  collectEntries(LOCALE_DICTIONARIES.en, targetDict, map);
  PHRASE_MAPS[locale] = map;
  return map;
}

function getLexiconMap(locale: SupportedLocale): Map<string, string> {
  if (LEXICON_MAPS[locale]) return LEXICON_MAPS[locale]!;
  const map = new Map<string, string>();
  // Merge all short phrases from common.json (<= 5 words) + curated lexicon.json
  const phraseMap = getPhraseMap(locale);
  for (const [k, v] of phraseMap.entries()) {
    if (k.split(' ').length <= MAX_CHUNK_WORDS) {
      map.set(k, v);
    }
  }
  const lex = LEXICON_DICTIONARIES[locale] || {};
  for (const [k, v] of Object.entries(lex)) {
    const clean = k.replace(/\s+/g, ' ').trim().toLowerCase();
    if (clean && typeof v === 'string' && v && !map.has(clean)) {
      map.set(clean, v);
    }
  }
  LEXICON_MAPS[locale] = map;
  return map;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'as', 'into',
  'that', 'this', 'these', 'those', 'it', 'its', 'your', 'our', 'my',
  'up', 'out', 'via', 'per', 'id', 'url', 'sms', 'api', 'db', 'px', 'mb', 'mo',
  'com', 'png', 'jpg', 'webp', 'pdf', 'csv', 'qr', 'bdt', 'usd', 'eur', 'gbp',
]);

function lookupWordWithStemming(wordLower: string, lex: Map<string, string>): string | undefined {
  if (lex.has(wordLower)) return lex.get(wordLower);
  if (wordLower.endsWith("'s")) {
    const base = wordLower.slice(0, -2);
    if (lex.has(base)) return lex.get(base);
  }
  if (wordLower.endsWith('ies') && wordLower.length > 4) {
    const base = wordLower.slice(0, -3) + 'y';
    if (lex.has(base)) return lex.get(base);
  }
  if (wordLower.endsWith('es') && wordLower.length > 3) {
    const base = wordLower.slice(0, -2);
    if (lex.has(base)) return lex.get(base);
  }
  if (wordLower.endsWith('s') && wordLower.length > 3) {
    const base = wordLower.slice(0, -1);
    if (lex.has(base)) return lex.get(base);
  }
  if (wordLower.endsWith('ed') && wordLower.length > 4) {
    const b1 = wordLower.slice(0, -2);
    const b2 = wordLower.slice(0, -1);
    if (lex.has(b1)) return lex.get(b1);
    if (lex.has(b2)) return lex.get(b2);
  }
  if (wordLower.endsWith('ing') && wordLower.length > 5) {
    const b1 = wordLower.slice(0, -3);
    const b2 = b1 + 'e';
    if (lex.has(b1)) return lex.get(b1);
    if (lex.has(b2)) return lex.get(b2);
  }
  return undefined;
}

function composeFromLexicon(trimmed: string, locale: SupportedLocale): string | null {
  const lex = getLexiconMap(locale);
  const tokens = trimmed.match(/[A-Za-z0-9'’-]+|[^A-Za-z0-9'’-\s]+|\s+/g);
  if (!tokens || tokens.length === 0) return null;

  // Collect indices of word tokens
  const wordIndices: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (/^[A-Za-z][A-Za-z0-9'’-]*$/.test(tokens[i])) {
      wordIndices.push(i);
    }
  }
  if (wordIndices.length === 0) return null;

  const outTokens = [...tokens];
  const consumed = new Set<number>();
  let matchedContentWords = 0;
  let totalContentWords = 0;

  for (const idx of wordIndices) {
    const low = tokens[idx].toLowerCase();
    if (!STOPWORDS.has(low)) totalContentWords++;
  }

  let wi = 0;
  while (wi < wordIndices.length) {
    let matchedSpan = 0;
    let spanReplacement = '';

    // Longest multi-word match up to MAX_CHUNK_WORDS consecutive word tokens separated only by single spaces
    const maxLen = Math.min(MAX_CHUNK_WORDS, wordIndices.length - wi);
    for (let len = maxLen; len >= 2; len--) {
      let contiguous = true;
      const sliceWords: string[] = [];
      for (let k = 0; k < len; k++) {
        const curTokIdx = wordIndices[wi + k];
        if (k > 0) {
          const prevTokIdx = wordIndices[wi + k - 1];
          // Must only have whitespace between them
          if (curTokIdx - prevTokIdx !== 2 || !/^\s+$/.test(tokens[prevTokIdx + 1])) {
            contiguous = false;
            break;
          }
        }
        sliceWords.push(tokens[curTokIdx].toLowerCase());
      }
      if (!contiguous) continue;
      const joined = sliceWords.join(' ');
      const hit = lex.get(joined);
      if (hit) {
        matchedSpan = len;
        spanReplacement = hit;
        break;
      }
    }

    if (matchedSpan >= 2) {
      const firstIdx = wordIndices[wi];
      outTokens[firstIdx] = spanReplacement;
      for (let k = 1; k < matchedSpan; k++) {
        const prevIdx = wordIndices[wi + k - 1];
        const curIdx = wordIndices[wi + k];
        consumed.add(prevIdx + 1); // whitespace between combined words
        consumed.add(curIdx);
      }
      for (let k = 0; k < matchedSpan; k++) {
        if (!STOPWORDS.has(tokens[wordIndices[wi + k]].toLowerCase())) {
          matchedContentWords++;
        }
      }
      wi += matchedSpan;
      continue;
    }

    const tokIdx = wordIndices[wi];
    const word = tokens[tokIdx];
    const low = word.toLowerCase();
    const hit = lookupWordWithStemming(low, lex);
    if (hit) {
      outTokens[tokIdx] = hit;
      if (!STOPWORDS.has(low)) matchedContentWords++;
    } else if (lex.has(low)) {
      outTokens[tokIdx] = lex.get(low)!;
    }
    wi++;
  }

  if (matchedContentWords === 0) return null;
  if (totalContentWords > 2 && matchedContentWords / totalContentWords < 0.5) {
    return null;
  }

  const composed = outTokens
    .filter((_, idx) => !consumed.has(idx))
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!composed || composed.toLowerCase() === trimmed.toLowerCase()) return null;
  return composed;
}

const COMPOSED_CACHE = new Map<string, string | null>();

function translateCore(trimmed: string, locale: SupportedLocale, depth = 0): string | null {
  if (!trimmed || locale === 'en' || depth > 2) return null;

  const map = getPhraseMap(locale);
  const direct = map.get(trimmed.toLowerCase());
  if (direct) return direct;

  // Check trailing punctuation split (e.g. "Status:", "Email *", "Loading...", "Next ->")
  const m = trimmed.match(/^(.+?)(\s*(?::|\*|…|\.\.\.|→|->|\?|!))$/);
  if (m) {
    const coreHit = map.get(m[1].trim().toLowerCase());
    if (coreHit) return `${coreHit}${m[2]}`;
  }

  // Delimiter splitting (` • `, ` · `, ` | `, ` / `, ` — `, ` - `)
  if (depth < 2) {
    for (const sep of [' • ', ' · ', ' | ', ' / ', ' — ', ' - ']) {
      if (trimmed.includes(sep)) {
        const parts = trimmed.split(sep);
        if (parts.length >= 2 && parts.length <= 5) {
          let anyHit = false;
          const mappedParts = parts.map((p) => {
            const sub = translateCore(p.trim(), locale, depth + 1);
            if (sub) {
              anyHit = true;
              return sub;
            }
            return p.trim();
          });
          if (anyHit) return mappedParts.join(sep);
        }
      }
    }
  }

  // Compositional multi-word & lexicon fallback (memoized)
  const cacheKey = `${locale}\x00${trimmed}`;
  if (COMPOSED_CACHE.has(cacheKey)) {
    return COMPOSED_CACHE.get(cacheKey)!;
  }
  const composed = composeFromLexicon(trimmed, locale);
  if (COMPOSED_CACHE.size < 15000) {
    COMPOSED_CACHE.set(cacheKey, composed);
  }
  return composed;
}

/**
 * Translates any English UI string into the target locale using exact phrase dictionaries
 * first, followed by delimiter-preserving & lexicon-based phrase composition.
 */
export function translateUiPhrase(rawText: string, locale: SupportedLocale): string | null {
  if (!rawText || locale === 'en') return null;
  const trimmed = rawText.replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 260) return null;
  if (!/[a-zA-Z]{2,}/.test(trimmed)) return null;

  const translated = translateCore(trimmed, locale);
  if (!translated) return null;

  const leading = rawText.match(/^\s*/)?.[0] || '';
  const trailing = rawText.match(/\s*$/)?.[0] || '';
  return `${leading}${translated}${trailing}`;
}

export function createNextTranslateFn(locale: SupportedLocale, defaultNamespace = 'common') {
  const activeDict = LOCALE_DICTIONARIES[locale] || LOCALE_DICTIONARIES.en;
  const fallbackDict = LOCALE_DICTIONARIES.en;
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

    let resolved: any;
    if (query && typeof query.count === 'number') {
      const rule = pluralRules.select(query.count);
      const pluralKey = query.count === 0 ? `${i18nKey}_zero` : `${i18nKey}_${rule}`;
      resolved = lookupNestedKey(activeDict, pluralKey) ?? lookupNestedKey(fallbackDict, pluralKey);
    }

    if (resolved === undefined && ns) {
      resolved = lookupNestedKey(activeDict, i18nKey) ?? lookupNestedKey(fallbackDict, i18nKey);
    }

    // If not a structured dot-key (or missing key), translate via phrase + lexicon engine
    if (typeof resolved !== 'string' && locale !== 'en') {
      const dynamicHit = translateUiPhrase(i18nKey, locale);
      if (dynamicHit) {
        resolved = dynamicHit;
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
