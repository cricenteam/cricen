export function officerEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('officer/') ? clean : `officer/${clean}`;
  return domain ? `/api/${encodeURIComponent(domain)}/${sub}` : `/api/${sub}`;
}

export async function officerFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('officer/') ? clean : `officer/${clean}`;
  return fetch(getApiEndpoint(sub), init);
}
