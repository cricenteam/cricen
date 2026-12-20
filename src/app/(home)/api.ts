// Isolated client API helpers strictly for the Home / Marketing panel (/api/home/*)

export async function homeFetchBlogs(slug?: string) {
  const url = slug ? `/api/home/blogs?slug=${encodeURIComponent(slug)}` : '/api/home/blogs';
  const res = await fetch(url);
  return res.json();
}

export async function homeSubmitContact(payload: {
  name: string;
  email: string;
  phone?: string;
  institution?: string;
  subject?: string;
  message: string;
}) {
  const res = await fetch('/api/home/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return { ok: res.ok, data: await res.json() };
}

export async function homeFetchFaqs() {
  const res = await fetch('/api/home/faqs');
  return res.json();
}

export async function homeFetchPackages() {
  const res = await fetch('/api/home/packages');
  return res.json();
}

export async function homeFetchSession() {
  const res = await fetch('/api/home/session');
  return res.json();
}

export async function homeFetchWishlist() {
  const res = await fetch('/api/home/wishlist');
  return res.json();
}

export async function homeToggleWishlist(packageId: number, creatorId: number) {
  const res = await fetch('/api/home/wishlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ packageId, creatorId, action: 'toggle' }),
  });
  return res.json();
}

export async function homeFetchPolicies() {
  const res = await fetch('/api/home/policies');
  return res.json();
}

export async function homeFetchPromos() {
  const res = await fetch('/api/home/promos');
  return res.json();
}

export async function homeFetchReviews(params?: URLSearchParams) {
  const qs = params ? `?${params.toString()}` : '';
  const res = await fetch(`/api/home/reviews${qs}`);
  return res.json();
}

export async function homeFetchHomeReviews(limit = 12) {
  const res = await fetch(`/api/home/reviews/home?limit=${limit}`);
  return res.json();
}

export async function homeSubscribeNewsletter(email: string, source = 'HOME_FOOTER', name?: string) {
  const res = await fetch('/api/home/subscribers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, source, name }),
  });
  return { ok: res.ok, data: await res.json() };
}

export async function homeFetchTutorials() {
  const res = await fetch('/api/home/tutorials');
  return res.json();
}

export async function homeFetchUpdates(slug?: string) {
  const url = slug ? `/api/home/updates/${encodeURIComponent(slug)}` : '/api/home/updates';
  const res = await fetch(url);
  return res.json();
}

export async function homeFetchLiveChat() {
  const res = await fetch('/api/home/live_chats');
  return res.json();
}

export async function homePostLiveChat(payload: Record<string, any>) {
  const res = await fetch('/api/home/live_chats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function homeFetchCurrencies() {
  const res = await fetch('/api/home/currencies');
  return res.json();
}
