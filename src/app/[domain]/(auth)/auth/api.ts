export function authEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('auth/') ? clean : `auth/${clean}`;
  return domain ? `/api/${encodeURIComponent(domain)}/${sub}` : `/api/${sub}`;
}

export async function authFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('auth/') ? clean : `auth/${clean}`;
  return fetch(getApiEndpoint(sub), init);
}
