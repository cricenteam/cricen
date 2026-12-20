export function staffPanelEndpoint(domain: string | undefined | null, path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('staff-panel/') ? clean : `staff-panel/${clean}`;
  return domain ? `/api/${encodeURIComponent(domain)}/${sub}` : `/api/${sub}`;
}

export async function staffPanelFetch(
  getApiEndpoint: (ep: string) => string,
  path: string,
  init: RequestInit = {}
) {
  const clean = String(path || '').replace(/^\/+/, '');
  const sub = clean.startsWith('staff-panel/') ? clean : `staff-panel/${clean}`;
  return fetch(getApiEndpoint(sub), init);
}
