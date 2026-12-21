export function homeEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('home/') ? clean : `home/${clean}`;
  return domain ? `/api/${encodeURIComponent(domain)}/${sub}` : `/api/${sub}`;
}

export async function homeFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('home/') ? clean : `home/${clean}`;
  return fetch(getApiEndpoint(sub), init);
}
