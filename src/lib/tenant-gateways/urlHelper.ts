export function appendQueryParams(baseUrl: string, params: Record<string, string | number | undefined | null>): string {
  try {
    const isAbsolute = /^https?:\/\//i.test(baseUrl);
    const url = new URL(baseUrl, isAbsolute ? undefined : 'http://localhost');
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
    return isAbsolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    const sep = baseUrl.includes('?') ? '&' : '?';
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    return qs ? `${baseUrl}${sep}${qs}` : baseUrl;
  }
}

export function assertSafeGatewayBaseUrl(rawUrl: string, allowHttpSandbox = false): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Gateway URL cannot be empty.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid custom gateway base URL.');
  }

  const allowedProtocols = allowHttpSandbox ? ['https:', 'http:'] : ['https:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new Error(`Unsafe gateway URL protocol: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^fc00:|^fe80:/i.test(host)
  ) {
    throw new Error('Blocked private or loopback gateway URL.');
  }

  return trimmed.replace(/\/+$/, '');
}

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
  'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);

export function isZeroDecimalCurrency(currency?: string | null): boolean {
  return ZERO_DECIMAL_CURRENCIES.has(String(currency || '').toUpperCase().trim());
}
