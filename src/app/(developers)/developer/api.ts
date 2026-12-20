// Isolated client API helpers strictly for the Developer panel (/api/developer/*)

export async function developerFetch<T = any>(
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T }> {
  const clean = path.startsWith('/api/developer')
    ? path
    : `/api/developer/${path.replace(/^\/+/, '')}`;
  const res = await fetch(clean, init);
  const data = await res.json().catch(() => ({} as T));
  return { ok: res.ok, status: res.status, data };
}

export function developerEndpoint(path: string): string {
  return path.startsWith('/api/developer')
    ? path
    : `/api/developer/${path.replace(/^\/+/, '')}`;
}
