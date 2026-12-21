import { z } from 'zod';

const DANGEROUS_PROTOCOL_RE = /^(?:javascript|vbscript|file):/i;
const DANGEROUS_DATA_RE = /^data:(?:text\/html|application\/|image\/svg\+xml)/i;

const URL_KEY_RE =
  /(?:^|_|-)(?:href|url|src|link|image|logo|banner|avatar|thumbnail|icon|bg|background)$/i;

/**
 * Strip ASCII control characters and whitespace from protocol prefix checks
 * so obfuscated payloads like `j\tava\nscript:` are rejected reliably.
 */
function normalizeForProtocolCheck(raw: string): string {
  return raw.replace(/[\u0000-\u0020\u007f]+/g, '').trim();
}

export function isSafeUrl(rawUrl: unknown, options?: { allowDataImage?: boolean }): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;

  const compact = normalizeForProtocolCheck(trimmed);
  if (DANGEROUS_PROTOCOL_RE.test(compact)) return false;
  if (DANGEROUS_DATA_RE.test(compact)) return false;

  if (compact.toLowerCase().startsWith('data:')) {
    return Boolean(options?.allowDataImage && /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);/i.test(compact));
  }

  // Relative paths, anchors, query links, http(s), mailto, tel are valid
  return (
    compact.startsWith('/') ||
    compact.startsWith('#') ||
    compact.startsWith('?') ||
    /^https?:\/\//i.test(compact) ||
    /^mailto:/i.test(compact) ||
    /^tel:/i.test(compact) ||
    !compact.includes(':')
  );
}

export function sanitizeSafeUrl(
  rawUrl: unknown,
  fallback = '#',
  options?: { allowDataImage?: boolean }
): string {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return isSafeUrl(trimmed, options) ? trimmed : fallback;
}

export function sanitizeCustomCss(rawCss: unknown): string {
  if (typeof rawCss !== 'string') return '';
  return rawCss
    .replace(/<\/style/gi, '')
    .replace(/<script/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/@import/gi, '')
    .slice(0, 20000);
}

export function sanitizePuckDataUrls<T>(input: T, depth = 0): T {
  if (depth > 25 || input === null || input === undefined) return input;

  if (typeof input === 'string') {
    const compact = normalizeForProtocolCheck(input);
    if (DANGEROUS_PROTOCOL_RE.test(compact) || DANGEROUS_DATA_RE.test(compact)) {
      return '#' as unknown as T;
    }
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => sanitizePuckDataUrls(item, depth + 1)) as unknown as T;
  }

  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [key, val] of Object.entries(input as Record<string, any>)) {
      if (key === 'customCss' && typeof val === 'string') {
        out[key] = sanitizeCustomCss(val);
        continue;
      }
      if (key === 'apiEndpoint' && typeof val === 'string') {
        const trimmed = val.trim();
        out[key] = !trimmed || (trimmed.startsWith('/') && !trimmed.startsWith('//')) ? trimmed : '';
        continue;
      }
      if (URL_KEY_RE.test(key) && typeof val === 'string') {
        out[key] = sanitizeSafeUrl(val, '#', { allowDataImage: true });
        continue;
      }
      out[key] = sanitizePuckDataUrls(val, depth + 1);
    }
    return out as T;
  }

  return input;
}

export const PuckDataSchema = z
  .object({
    root: z.record(z.string(), z.any()).optional(),
    content: z.array(z.record(z.string(), z.any())).optional(),
    zones: z.record(z.string(), z.array(z.record(z.string(), z.any()))).optional(),
  })
  .passthrough();

export const ThemePageSaveSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    slug: z
      .string()
      .trim()
      .max(160)
      .regex(/^[a-z0-9/_[\]-]*$/i, 'Slug may only contain letters, numbers, dashes, underscores, brackets, and slashes')
      .optional(),
    title: z.string().trim().min(1, 'title is required').max(180),
    page_type: z.string().trim().max(80).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    meta_title: z.string().trim().max(240).optional().nullable(),
    meta_description: z.string().trim().max(1000).optional().nullable(),
    is_homepage: z.boolean().optional(),
    is_home: z.boolean().optional(),
    is_published: z.boolean().optional(),
    sort_order: z.coerce.number().int().min(0).max(9999).optional(),
    display_order: z.coerce.number().int().min(0).max(9999).optional(),
    puck_data: z.union([PuckDataSchema, z.string()]).optional(),
    meta_json: z.record(z.string(), z.any()).optional(),
  })
  .passthrough();

export const ThemeCardSaveSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    title: z.string().trim().min(1, 'title is required').max(160),
    card_key: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9_-]*$/i, 'Invalid card_key')
      .optional(),
    source_table: z.string().trim().max(120).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    puck_data: z.union([PuckDataSchema, z.string()]).optional(),
    is_active: z.boolean().optional(),
    sort_order: z.coerce.number().int().min(0).max(9999).optional(),
  })
  .passthrough();

export const ThemeUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    slug: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().max(80).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    image: z.string().trim().max(2048).optional().nullable(),
    image_id: z.string().trim().max(255).optional().nullable(),
    preview_image: z.string().trim().max(2048).optional().nullable(),
    imageFile: z.string().max(12_000_000).optional().nullable(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    is_published: z.boolean().optional(),
    is_active: z.boolean().optional(),
    is_featured: z.boolean().optional(),
    is_default: z.boolean().optional(),
    website_id: z.coerce.number().int().positive().optional().nullable(),
    design_tokens: z.record(z.string(), z.any()).optional(),
    navbar_data: PuckDataSchema.optional(),
    footer_data: PuckDataSchema.optional(),
    sidebar_data: PuckDataSchema.optional(),
    card_styles: z.record(z.string(), z.any()).optional(),
  })
  .superRefine((data, ctx) => {
    for (const field of ['image', 'preview_image'] as const) {
      const val = data[field];
      if (typeof val === 'string' && val.trim() && !isSafeUrl(val, { allowDataImage: false })) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `Unsafe URL scheme in ${field}`,
        });
      }
    }
  });

export const CreatorThemeExtractSchema = z.object({
  source_theme_id: z.coerce.number().int().positive().optional(),
  theme_id: z.coerce.number().int().positive().optional(),
  website_id: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(1).max(160).optional(),
  apply_immediately: z.boolean().optional(),
  preserve_content: z.boolean().optional(),
  sync_website_colors: z.boolean().optional(),
});

export const CreatorThemePatchSchema = z.object({
  action: z.enum(['apply_to_website', 'detach_from_website']).optional().default('apply_to_website'),
  website_id: z.coerce.number().int().positive('website_id is required'),
  creator_theme_id: z.coerce.number().int().positive().optional(),
  theme_id: z.coerce.number().int().positive().optional(),
  preserve_content: z.boolean().optional(),
  sync_website_colors: z.boolean().optional(),
});

export const PaginatedQuerySchema = z.object({
  limit: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === null || v === undefined || v === '') return 10;
      const str = String(v).trim().toLowerCase();
      if (str === 'all') return 100;
      const parsed = Number.parseInt(str, 10);
      if (!Number.isFinite(parsed) || parsed < 1) return 10;
      return Math.min(100, parsed);
    }),
  offset: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === null || v === undefined || v === '') return 0;
      const parsed = Number.parseInt(String(v), 10);
      if (!Number.isFinite(parsed) || parsed < 0) return 0;
      return parsed;
    }),
  sort: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v): 'asc' | 'desc' => {
      const s = String(v || '').trim().toLowerCase();
      return s === 'asc' ? 'asc' : 'desc';
    }),
  search: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => String(v || '').trim().slice(0, 120)),
});

export type PaginatedQuery = z.infer<typeof PaginatedQuerySchema>;

export interface PublicCollectionResponse<T = any> {
  success: boolean;
  data: T[];
  meta: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}
