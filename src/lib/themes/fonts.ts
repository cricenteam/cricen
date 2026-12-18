export interface WebsiteFontOption {
  value: string;
  label: string;
  category: 'Sans-Serif' | 'Monospace';
  googleFamily: string;
  weights?: string;
  fallback: string;
  sampleText?: string;
}

export const NORMAL_SYSTEM_SANS_STACK =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const NORMAL_SYSTEM_MONO_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export const WEBSITE_FONT_OPTIONS: WebsiteFontOption[] = [
  {
    value: 'sans',
    label: 'Normal System Sans (Standard)',
    category: 'Sans-Serif',
    googleFamily: '',
    weights: '400;500;600;700',
    fallback: NORMAL_SYSTEM_SANS_STACK,
  },
  {
    value: 'mono',
    label: 'Monospace (Code & Tabular Numbers)',
    category: 'Monospace',
    googleFamily: '',
    weights: '400;500;600;700',
    fallback: NORMAL_SYSTEM_MONO_STACK,
  },
];

export function normalizeWebsiteFont(input?: string | null, fallback = 'sans'): string {
  const raw = String(input || '').trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === 'mono' || raw === 'monospace' || raw === 'jetbrains mono') return 'mono';
  return 'sans';
}

export function getWebsiteFontStack(font?: string | null, fallback = 'sans'): string {
  const normalized = normalizeWebsiteFont(font, fallback);
  if (normalized === 'mono') {
    return NORMAL_SYSTEM_MONO_STACK;
  }
  return NORMAL_SYSTEM_SANS_STACK;
}

export function buildGoogleFontsStylesheetUrl(_fonts: (string | null | undefined)[]): string | null {
  // Always use the normal OS/system sans-serif stack for tenant websites without fancy external Google fonts.
  return null;
}
