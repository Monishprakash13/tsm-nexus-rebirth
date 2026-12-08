// Public API: page content (with live cohort availability and detected market) and the application form.
import { Router } from 'express';
import crypto from 'node:crypto';
import { validateApplication, isBot } from '../lib/validate.js';
import { countryFromRequest, marketForCountry } from '../lib/geo.js';
import { rateLimit } from '../lib/rateLimit.js';
import { notifyNewApplication } from '../lib/notify.js';

export function publicRoutes({ config, repo, content }) {
  const r = Router();

  r.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

  r.get('/content', (req, res) => {
    const c = content();
    const country = countryFromRequest(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ...c,
      deadline: config.deadline || c.deadline,
      market: marketForCountry(country),
      country,
      availability: repo.cohortAvailability(c.cohorts),
    });
  });

  r.post('/applications',
    rateLimit({ windowMs: 10 * 60 * 1000, max: 8 }),
    async (req, res) => {
      if (isBot(req.body)) return res.status(201).json({ ok: true, id: 0 }); // silently drop

      const c = content();
      const deadline = new Date(config.deadline || c.deadline).getTime();
      if (!config.acceptAfterDeadline && Date.now() > deadline) {
        return res.status(410).json({ error: 'Applications for this programme have closed.' });
      }

      const { value, errors } = validateApplication(req.body);
      if (Object.keys(errors).length) {
        return res.status(422).json({ error: Object.values(errors)[0], fields: errors });
      }

      const country = countryFromRequest(req);
      const price = c.pricing[value.market === 'India' ? 'IN' : 'INTL'];
      const row = {
        name: value.name, email: value.email, company: value.company, website: value.website,
        platform: value.platform || null, phone: value.phone || null, traffic: value.traffic || null,
        goal: value.goal || null, market: value.market, country,
        cohort_pref: value.cohortPref || null, amount: price.amount, currency: price.currency,
        utm_source: value.utmSource || null, utm_medium: value.utmMedium || null, utm_campaign: value.utmCampaign || null,
        referrer: value.referrer || null, referral: value.referral || null,
        ip_hash: crypto.createHash('sha256').update(config.ipSalt + (req.ip || '')).digest('hex').slice(0, 32),
        user_agent: String(req.headers['user-agent'] || '').slice(0, 300),
      };

      const { id, duplicate } = repo.createApplication(row);
      if (!duplicate) notifyNewApplication(config.notifyWebhookUrl, { id, ...row });
      res.status(duplicate ? 200 : 201).json({ ok: true, id, duplicate });
    });

  return r;
}
