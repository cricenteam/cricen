export interface CreatorApiResult<T = any> {
  ok: boolean;
  status: number;
  data: T;
}

export function creatorEndpoint(path: string): string {
  const clean = String(path || '').replace(/^\/+/, '');
  if (clean.startsWith('api/creator/')) {
    return `/${clean}`;
  }
  return `/api/creator/${clean}`;
}

export async function creatorFetch<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<CreatorApiResult<T>> {
  const res = await fetch(creatorEndpoint(path), init);
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return {
    ok: res.ok,
    status: res.status,
    data,
  };
}
