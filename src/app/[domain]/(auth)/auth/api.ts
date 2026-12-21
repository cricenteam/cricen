export function authEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  return domain ? `/api/${encodeURIComponent(domain)}/${clean}` : `/api/${clean}`;
}

export async function authFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  return fetch(getApiEndpoint(clean), init);
}
