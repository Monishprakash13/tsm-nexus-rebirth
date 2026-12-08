// Validation for the public application form. Returns { value, errors }.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PLATFORMS = ['Shopify', 'WordPress / WooCommerce', 'Custom build', 'Other / not sure'];
const TRAFFIC = ['', 'Under 10k', '10k – 50k', '50k – 250k', '250k+'];
const MARKETS = ['India', 'International'];

const str = (v, max) => String(v ?? '').trim().slice(0, max);

function normaliseUrl(raw) {
  let s = str(raw, 300);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (!u.hostname.includes('.')) return null;
    return u.toString().replace(/\/$/, '');
  } catch { return null; }
}

export function validateApplication(body = {}) {
  const errors = {};
  const value = {
    name: str(body.name, 120),
    email: str(body.email, 200).toLowerCase(),
    company: str(body.company, 160),
    website: normaliseUrl(body.website),
    platform: str(body.platform, 40),
    phone: str(body.phone, 40),
    traffic: str(body.traffic, 20),
    goal: str(body.goal, 2000),
    market: str(body.market, 20),
    cohortPref: str(body.cohortPref, 1).toUpperCase(),
    utmSource: str(body.utmSource, 100),
    utmMedium: str(body.utmMedium, 100),
    utmCampaign: str(body.utmCampaign, 100),
    referrer: str(body.referrer, 500),
    referral: str(body.referral, 200),
  };
  if (value.name.length < 2) errors.name = 'Please enter your name';
  if (!EMAIL.test(value.email)) errors.email = 'Please enter a valid email';
  if (value.company.length < 2) errors.company = 'Please enter your company';
  if (!value.website) errors.website = 'Please enter a valid website URL';
  if (value.platform && !PLATFORMS.includes(value.platform)) value.platform = 'Other / not sure';
  if (!TRAFFIC.includes(value.traffic)) value.traffic = '';
  if (!MARKETS.includes(value.market)) value.market = 'International';
  if (!['A', 'B', 'C'].includes(value.cohortPref)) value.cohortPref = '';
  if (value.phone && !/^[+()\d\s.-]{6,40}$/.test(value.phone)) errors.phone = 'Please enter a valid phone number';
  return { value, errors };
}

// Hidden field humans never fill in.
export const isBot = (body = {}) => Boolean(String(body.company_website || '').trim());
