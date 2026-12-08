// Country detection from CDN / proxy headers. Returns null when nothing trustworthy is present,
// in which case the browser falls back to its time zone.
const HEADERS = ['cf-ipcountry', 'x-vercel-ip-country', 'cloudfront-viewer-country', 'fastly-geo-country', 'x-country-code'];

export function countryFromRequest(req) {
  for (const h of HEADERS) {
    const v = String(req.headers[h] || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(v) && v !== 'XX' && v !== 'T1') return v;
  }
  return null;
}

export const marketForCountry = (country) => (country ? (country === 'IN' ? 'IN' : 'INTL') : null);
