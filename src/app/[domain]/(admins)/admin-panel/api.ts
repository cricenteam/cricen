export function adminPanelEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('admin-panel/') ? clean : `admin-panel/${clean}`;
  return domain ? `/api/${encodeURIComponent(domain)}/${sub}` : `/api/${sub}`;
}

export async function adminPanelFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('admin-panel/') ? clean : `admin-panel/${clean}`;
  return fetch(getApiEndpoint(sub), init);
}
