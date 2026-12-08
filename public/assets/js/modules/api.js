// Talks to the Express API. Falls back to the static content file when the API is unreachable
// (for example when the /public folder is opened from a plain static host).

export async function getContent() {
  try {
    const res = await fetch('/api/content', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`content ${res.status}`);
    return await res.json();
  } catch {
    const res = await fetch('/assets/data/content.json');
    const data = await res.json();
    return { ...data, market: null, availability: null };
  }
}

export async function submitApplication(payload) {
  const res = await fetch('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  let body = {};
  try { body = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(body.error || 'Something went wrong. Please try again.');
    err.fields = body.fields || {};
    err.status = res.status;
    throw err;
  }
  return body;
}
