// Admin API, protected by a bearer token (ADMIN_TOKEN). Used by /admin.
import { Router } from 'express';
import crypto from 'node:crypto';
import { STATUSES, COHORTS } from '../db.js';
import { toCsv } from '../lib/csv.js';
import { rateLimit } from '../lib/rateLimit.js';

const CSV_COLUMNS = ['id', 'created_at', 'status', 'cohort', 'cohort_pref', 'name', 'email', 'phone', 'company', 'website',
  'platform', 'traffic', 'market', 'country', 'amount', 'currency', 'goal', 'notes', 'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'referral'];

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function adminRoutes({ repo, config, content }) {
  const r = Router();

  r.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));
  r.use((req, res, next) => {
    if (!config.adminToken) return res.status(503).json({ error: 'Admin is disabled. Set ADMIN_TOKEN to enable it.' });
    const header = String(req.headers.authorization || '');
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token || !safeEqual(token, config.adminToken)) return res.status(401).json({ error: 'Invalid admin token.' });
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  r.get('/stats', (_req, res) => {
    const c = content();
    res.json({ ...repo.stats(), availability: repo.cohortAvailability(c.cohorts), statuses: STATUSES, cohorts: COHORTS });
  });

  r.get('/applications', (req, res) => {
    const { status, market, cohort, q, limit } = req.query;
    res.json({ applications: repo.listApplications({ status, market, cohort, q, limit }) });
  });

  r.get('/applications.csv', (req, res) => {
    const rows = repo.listApplications({ ...req.query, limit: 5000 });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rebirth-applications-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('﻿' + toCsv(rows, CSV_COLUMNS));
  });

  r.patch('/applications/:id', (req, res) => {
    const id = Number(req.params.id);
    const current = repo.getApplication(id);
    if (!current) return res.status(404).json({ error: 'Application not found.' });

    const patch = {};
    const { status, cohort, notes } = req.body || {};
    if (status !== undefined) {
      if (!STATUSES.includes(status)) return res.status(422).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
      patch.status = status;
    }
    if (cohort !== undefined) {
      if (cohort !== null && cohort !== '' && !COHORTS.includes(cohort)) return res.status(422).json({ error: 'Cohort must be A, B or C.' });
      patch.cohort = cohort || null;
    }
    if (notes !== undefined) patch.notes = String(notes).slice(0, 4000);

    // Capacity guard: a cohort can't hold more paid clients than its capacity.
    const nextStatus = patch.status ?? current.status;
    const nextCohort = 'cohort' in patch ? patch.cohort : current.cohort;
    const occupying = ['paid', 'onboarded'];
    if (occupying.includes(nextStatus)) {
      if (!nextCohort) return res.status(422).json({ error: 'Assign a cohort before marking an application as paid.' });
      const wasCounted = occupying.includes(current.status) && current.cohort === nextCohort;
      const cap = content().cohorts.find((c) => c.id === nextCohort)?.capacity ?? 10;
      const taken = repo.cohortAvailability(content().cohorts)[nextCohort]?.taken ?? 0;
      if (!wasCounted && taken >= cap) return res.status(409).json({ error: `Cohort ${nextCohort} is full (${cap}/${cap}).` });
    }

    res.json({ application: repo.updateApplication(id, patch) });
  });

  return r;
}
