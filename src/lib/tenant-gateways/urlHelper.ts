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
