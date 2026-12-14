import { SupportedLocale, translateUiPhrase } from './dictionaries';

const ORIGINAL_TEXT = new WeakMap<Text, string>();
const LAST_WRITTEN_TEXT = new WeakMap<Text, string>();

const ORIGINAL_ATTRS = new WeakMap<Element, Map<string, string>>();
const LAST_WRITTEN_ATTRS = new WeakMap<Element, Map<string, string>>();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'OPTION']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'];

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (
      cur.hasAttribute('data-no-translate') ||
      cur.hasAttribute('data-language-switcher') ||
      cur.hasAttribute('data-template-canvas') ||
      cur.classList?.contains('no-translate') ||
      cur.classList?.contains('layered-canvas-artwork') ||
      (cur as HTMLElement).isContentEditable
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function processTextNode(node: Text, locale: SupportedLocale) {
  const parent = node.parentElement;
  if (!parent || shouldSkipElement(parent)) return;

  const currentVal = node.nodeValue ?? '';
  if (!currentVal || !/[a-zA-Z\u0980-\u09FF\u0600-\u06FF\u0900-\u097F]/.test(currentVal)) return;

  // If React updated the node text to something different from what we last wrote, capture the fresh canonical source
  const lastWritten = LAST_WRITTEN_TEXT.get(node);
  if (lastWritten === undefined || currentVal !== lastWritten) {
    ORIGINAL_TEXT.set(node, currentVal);
  }

  const canonical = ORIGINAL_TEXT.get(node) ?? currentVal;

  if (locale === 'en') {
    if (currentVal !== canonical) {
      LAST_WRITTEN_TEXT.set(node, canonical);
      node.nodeValue = canonical;
    } else {
      LAST_WRITTEN_TEXT.set(node, canonical);
    }
    return;
  }

  const translated = translateUiPhrase(canonical, locale);
  if (translated && translated !== currentVal) {
    LAST_WRITTEN_TEXT.set(node, translated);
    node.nodeValue = translated;
  } else if (!translated && lastWritten !== undefined && currentVal === lastWritten && currentVal !== canonical) {
    LAST_WRITTEN_TEXT.set(node, canonical);
    node.nodeValue = canonical;
  }
}

function processElementAttrs(el: Element, locale: SupportedLocale) {
  if (shouldSkipElement(el)) return;

  let origMap = ORIGINAL_ATTRS.get(el);
  let lastMap = LAST_WRITTEN_ATTRS.get(el);

  const attrsToCheck = [...TRANSLATABLE_ATTRS];
  if (el.tagName === 'INPUT') {
    const inputType = String((el as HTMLInputElement).type || '').toLowerCase();
    if (inputType === 'submit' || inputType === 'button' || inputType === 'reset') {
      attrsToCheck.push('value');
    }
  }

  for (const attr of attrsToCheck) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    if (!origMap) {
      origMap = new Map<string, string>();
      ORIGINAL_ATTRS.set(el, origMap);
    }
    if (!lastMap) {
      lastMap = new Map<string, string>();
      LAST_WRITTEN_ATTRS.set(el, lastMap);
    }

    const lastAttr = lastMap.get(attr);
    if (lastAttr === undefined || val !== lastAttr) {
      origMap.set(attr, val);
    }

    const canonical = origMap.get(attr) ?? val;

    if (locale === 'en') {
      if (val !== canonical) {
        lastMap.set(attr, canonical);
        el.setAttribute(attr, canonical);
      } else {
        lastMap.set(attr, canonical);
      }
      continue;
    }

    const translated = translateUiPhrase(canonical, locale);
    if (translated && translated !== val) {
      lastMap.set(attr, translated);
      el.setAttribute(attr, translated);
    }
  }
}

export function applyDomTranslations(root: ParentNode | null, locale: SupportedLocale) {
  if (typeof document === 'undefined' || !root) return;

  if (root instanceof Element) {
    processElementAttrs(root, locale);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      processTextNode(cur as Text, locale);
    } else if (cur.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(cur as Element, locale);
    }
    cur = walker.nextNode();
  }
}
