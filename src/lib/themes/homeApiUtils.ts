import { z } from 'zod';
import { sanitizeSafeUrl } from './validation';

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export const HomeFilterQuerySchema = z.object({
  limit: z.preprocess((v) => {
    if (v === undefined || v === null || v === '') return undefined;
    const raw = String(v).trim().toLowerCase();
    if (raw === 'all') return 100;
    const n = Number(raw);
    return Number.isFinite(n) ? n : v;
  }, z.number().int().min(1).max(100).optional()),
  offset: z.preprocess((v) => {
    if (v === undefined || v === null || v === '') return 0;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }, z.number().int().min(0).max(50000).default(0)),
  sort: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : 'desc'),
    z.enum(['asc', 'desc']).catch('desc')
  ),
  orderBy: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''),
    z.string().max(60).catch('')
  ),
  search: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().slice(0, 150) : ''),
    z.string().max(150).catch('')
  ),
  id: z.preprocess((v) => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : v;
  }, z.number().int().positive().optional()),
  slug: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 150) : ''),
    z.string().max(150).catch('')
  ),
  category: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : ''),
    z.string().max(80).catch('')
  ),
  is_featured: z.preprocess((v) => {
    if (v === undefined || v === null || v === '') return undefined;
    const s = String(v).trim().toLowerCase();
    if (s === 'true' || s === '1') return true;
    if (s === 'false' || s === '0') return false;
    return undefined;
  }, z.boolean().optional()),
  from_date: z.preprocess((v) => {
    if (typeof v !== 'string') return undefined;
    const s = v.trim();
    return s && DATE_PARAM_RE.test(s) ? s : undefined;
  }, z.string().optional()),
  to_date: z.preprocess((v) => {
    if (typeof v !== 'string') return undefined;
    const s = v.trim();
    return s && DATE_PARAM_RE.test(s) ? s : undefined;
  }, z.string().optional()),
  status: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 50) : ''),
    z.string().max(50).catch('')
  ),
  fields: z.preprocess((v) => {
    if (typeof v !== 'string' || !v.trim()) return [];
    return v
      .split(',')
      .map((f) => f.trim())
      .filter((f) => /^[a-z0-9_]{1,60}$/i.test(f));
  }, z.array(z.string()).max(40).default([])),
});

export interface ParsedHomeFilters {
  limit: number;
  offset: number;
  sort: 'asc' | 'desc';
  orderDir: 'ASC' | 'DESC';
  orderBy: string;
  orderColSql: string;
  search: string;
  id?: number;
  slug: string;
  category: string;
  isFeatured?: boolean;
  fromDate?: string;
  toDate?: string;
  status: string;
  fields: string[];
  cacheKeySuffix: string;
}

export function parseHomeFilters(
  request: Request,
  options: {
    defaultLimit?: number;
    defaultSort?: 'asc' | 'desc';
    allowedOrderBy?: Record<string, string>;
    defaultOrderByKey?: string;
  } = {}
): { ok: true; data: ParsedHomeFilters } | { ok: false; error: string } {
  const { searchParams } = new URL(request.url);
  const raw = {
    limit: searchParams.get('limit') ?? options.defaultLimit ?? 12,
    offset: searchParams.get('offset') ?? 0,
    sort: searchParams.get('sort') ?? options.defaultSort ?? 'desc',
    orderBy: searchParams.get('orderBy') ?? searchParams.get('order_by') ?? '',
    search: searchParams.get('search') ?? searchParams.get('q') ?? '',
    id: searchParams.get('id'),
    slug: searchParams.get('slug') ?? searchParams.get('username') ?? '',
    category: searchParams.get('category') ?? '',
    is_featured: searchParams.get('is_featured') ?? searchParams.get('featured'),
    from_date: searchParams.get('from_date') ?? searchParams.get('from'),
    to_date: searchParams.get('to_date') ?? searchParams.get('to'),
    status: searchParams.get('status') ?? '',
    fields: searchParams.get('fields') ?? '',
  };

  const parsed = HomeFilterQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid query parameters.' };
  }

  const d = parsed.data;
  const limit = d.limit ?? options.defaultLimit ?? 12;
  const sort = d.sort;
  const orderDir: 'ASC' | 'DESC' = sort === 'asc' ? 'ASC' : 'DESC';

  const orderMap = options.allowedOrderBy || { id: 'id' };
  const fallbackKey = options.defaultOrderByKey || Object.keys(orderMap)[0] || 'id';
  const orderBy = orderMap[d.orderBy] ? d.orderBy : fallbackKey;
  const orderColSql = orderMap[orderBy] || 'id';

  const cacheKeySuffix = [
    `l=${limit}`,
    `o=${d.offset}`,
    `s=${sort}`,
    `ob=${orderBy}`,
    `q=${d.search.toLowerCase()}`,
    d.id ? `id=${d.id}` : '',
    d.slug ? `sl=${d.slug}` : '',
    d.category ? `cat=${d.category.toLowerCase()}` : '',
    d.is_featured !== undefined ? `feat=${d.is_featured ? 1 : 0}` : '',
    d.from_date ? `from=${d.from_date}` : '',
    d.to_date ? `to=${d.to_date}` : '',
    d.status ? `st=${d.status}` : '',
  ]
    .filter(Boolean)
    .join(':');

  return {
    ok: true,
    data: {
      limit,
      offset: d.offset,
      sort,
      orderDir,
      orderBy,
      orderColSql,
      search: d.search,
      id: d.id,
      slug: d.slug,
      category: d.category,
      isFeatured: d.is_featured,
      fromDate: d.from_date,
      toDate: d.to_date,
      status: d.status,
      fields: d.fields,
      cacheKeySuffix,
    },
  };
}

export function projectRowFields<T extends Record<string, any>>(rows: T[], fields: string[]): T[] {
  if (!Array.isArray(rows) || !fields || fields.length === 0) return rows;
  const allow = new Set<string>(['id', ...fields]);
  return rows.map((row) => {
    const out: Record<string, any> = {};
    for (const k of Object.keys(row)) {
      if (allow.has(k)) out[k] = row[k];
    }
    return out as T;
  });
}

export function sanitizeRowMediaUrls<T extends Record<string, any>>(
  row: T,
  urlKeys: string[] = ['image', 'photo_url', 'cover_image', 'logo', 'thumbnail_url', 'pdf_url', 'file_url', 'banner_image']
): T {
  if (!row || typeof row !== 'object') return row;
  const copy: Record<string, any> = { ...row };
  for (const key of urlKeys) {
    if (copy[key]) {
      copy[key] = sanitizeSafeUrl(String(copy[key]), '', { allowDataImage: true }) || null;
    }
  }
  return copy as T;
}

export function buildHomeListResponse<T extends Record<string, any>>(
  rawRows: T[],
  total: number,
  filters: ParsedHomeFilters,
  extra: Record<string, any> = {}
) {
  const projected = projectRowFields(rawRows, filters.fields);
  return {
    success: true,
    data: projected,
    meta: {
      total,
      limit: filters.limit,
      offset: filters.offset,
      hasMore: filters.offset + projected.length < total,
    },
    ...extra,
  };
}
