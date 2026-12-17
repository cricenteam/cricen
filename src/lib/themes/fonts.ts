export interface WebsiteFontOption {
  value: string;
  label: string;
  category: 'Sans-Serif' | 'Serif' | 'Monospace' | 'Bengali / Bangla' | 'Arabic';
  googleFamily: string;
  weights?: string;
  fallback: string;
  sampleText?: string;
}

export const WEBSITE_FONT_OPTIONS: WebsiteFontOption[] = [
  {
    value: 'Inter',
    label: 'Inter (Clean Modern Sans)',
    category: 'Sans-Serif',
    googleFamily: 'Inter',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  {
    value: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans (Geometric UI)',
    category: 'Sans-Serif',
    googleFamily: 'Plus Jakarta Sans',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Poppins',
    label: 'Poppins (Friendly & Crisp)',
    category: 'Sans-Serif',
    googleFamily: 'Poppins',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Roboto',
    label: 'Roboto (Classic Android/Web)',
    category: 'Sans-Serif',
    googleFamily: 'Roboto',
    weights: '400;500;700',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Open Sans',
    label: 'Open Sans (Academic Readable)',
    category: 'Sans-Serif',
    googleFamily: 'Open Sans',
    weights: '400;500;600;700',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Montserrat',
    label: 'Montserrat (Bold Display)',
    category: 'Sans-Serif',
    googleFamily: 'Montserrat',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Outfit',
    label: 'Outfit (Contemporary Campus)',
    category: 'Sans-Serif',
    googleFamily: 'Outfit',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Lato',
    label: 'Lato (Balanced Humanist)',
    category: 'Sans-Serif',
    googleFamily: 'Lato',
    weights: '400;700;900',
    fallback: 'system-ui, -apple-system, sans-serif',
  },
  {
    value: 'Merriweather',
    label: 'Merriweather (Editorial Serif)',
    category: 'Serif',
    googleFamily: 'Merriweather',
    weights: '400;700;900',
    fallback: 'Georgia, Cambria, "Times New Roman", Times, serif',
  },
  {
    value: 'Playfair Display',
    label: 'Playfair Display (Heritage Prestige)',
    category: 'Serif',
    googleFamily: 'Playfair Display',
    weights: '400;600;700;800',
    fallback: 'Georgia, Cambria, "Times New Roman", Times, serif',
  },
  {
    value: 'Lora',
    label: 'Lora (Warm Academic Serif)',
    category: 'Serif',
    googleFamily: 'Lora',
    weights: '400;500;600;700',
    fallback: 'Georgia, Cambria, serif',
  },
  {
    value: 'Source Serif 4',
    label: 'Source Serif 4 (University Journal)',
    category: 'Serif',
    googleFamily: 'Source Serif 4',
    weights: '400;600;700',
    fallback: 'Georgia, Cambria, serif',
  },
  {
    value: 'JetBrains Mono',
    label: 'JetBrains Mono (Technical / STEM)',
    category: 'Monospace',
    googleFamily: 'JetBrains Mono',
    weights: '400;500;600;700',
    fallback: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  {
    value: 'Hind Siliguri',
    label: 'Hind Siliguri (বাংলা + English)',
    category: 'Bengali / Bangla',
    googleFamily: 'Hind Siliguri',
    weights: '400;500;600;700',
    fallback: 'system-ui, -apple-system, sans-serif',
    sampleText: 'শিক্ষা নিয়ে গড়বো দেশ · Academic Excellence',
  },
  {
    value: 'Noto Sans Bengali',
    label: 'Noto Sans Bengali (বাংলা + English)',
    category: 'Bengali / Bangla',
    googleFamily: 'Noto Sans Bengali',
    weights: '400;500;600;700',
    fallback: 'system-ui, -apple-system, sans-serif',
    sampleText: 'শিক্ষা নিয়ে গড়বো দেশ · Academic Excellence',
  },
  {
    value: 'Baloo Da 2',
    label: 'Baloo Da 2 (Display Bangla + English)',
    category: 'Bengali / Bangla',
    googleFamily: 'Baloo Da 2',
    weights: '400;500;600;700;800',
    fallback: 'system-ui, -apple-system, sans-serif',
    sampleText: 'শিক্ষা নিয়ে গড়বো দেশ · Academic Excellence',
  },
  {
    value: 'Noto Sans Arabic',
    label: 'Noto Sans Arabic (العربية + English)',
    category: 'Arabic',
    googleFamily: 'Noto Sans Arabic',
    weights: '400;500;600;700',
    fallback: 'system-ui, -apple-system, sans-serif',
    sampleText: 'التميز الأكاديمي · Academic Excellence',
  },
];

const FONT_MAP = new Map(WEBSITE_FONT_OPTIONS.map((f) => [f.value.toLowerCase(), f]));

export function normalizeWebsiteFont(input?: string | null, fallback = 'Inter'): string {
  const raw = String(input || '').trim();
  if (!raw) return fallback;
  const lower = raw.toLowerCase();
  if (lower === 'sans' || lower === 'system') return 'Inter';
  if (lower === 'serif') return 'Merriweather';
  if (lower === 'mono' || lower === 'monospace') return 'JetBrains Mono';
  const found = FONT_MAP.get(lower);
  return found ? found.value : fallback;
}

export function getWebsiteFontStack(font?: string | null, fallback = 'Inter'): string {
  const raw = String(font || '').trim();
  if (raw.toLowerCase() === 'sans') {
    return 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  }
  if (raw.toLowerCase() === 'serif') {
    return 'Georgia, Cambria, "Times New Roman", Times, serif';
  }
  if (raw.toLowerCase() === 'mono') {
    return 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  }
  const normalized = normalizeWebsiteFont(raw, fallback);
  const opt = FONT_MAP.get(normalized.toLowerCase());
  if (!opt) {
    return `"${normalized}", system-ui, -apple-system, sans-serif`;
  }
  return `"${opt.value}", ${opt.fallback}`;
}

export function buildGoogleFontsStylesheetUrl(fonts: (string | null | undefined)[]): string | null {
  const seen = new Set<string>();
  const familyParams: string[] = [];

  for (const rawFont of fonts) {
    if (!rawFont) continue;
    const normalized = normalizeWebsiteFont(rawFont, '');
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const opt = FONT_MAP.get(key);
    const familyName = (opt?.googleFamily || normalized).replace(/\s+/g, '+');
    const weights = opt?.weights || '400;500;600;700';
    familyParams.push(`family=${familyName}:wght@${weights}`);
  }

  if (familyParams.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${familyParams.join('&')}&display=swap`;
}
