// SQLite storage using Node's built-in node:sqlite module (Node 22.13+), so there are no native dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const STATUSES = ['new', 'qualified', 'call_booked', 'proposal_sent', 'paid', 'onboarded', 'rejected'];
export const COHORTS = ['A', 'B', 'C'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS applications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL,
  company       TEXT    NOT NULL,
  website       TEXT    NOT NULL,
  platform      TEXT,
  phone         TEXT,
  traffic       TEXT,
  goal          TEXT,
  market        TEXT    NOT NULL,           -- 'India' | 'International'
  country       TEXT,                       -- ISO code from CDN header, when available
  cohort_pref   TEXT,
  cohort        TEXT,                       -- assigned cohort A/B/C
  status        TEXT    NOT NULL DEFAULT 'new',
  amount        INTEGER,                    -- programme fee in major units at time of application
  currency      TEXT,
  notes         TEXT,
  utm_source    TEXT,
  utm_medium    TEXT,
  utm_campaign  TEXT,
  referrer      TEXT,
  referral      TEXT,
  ip_hash       TEXT,
  user_agent    TEXT
);
CREATE INDEX IF NOT EXISTS idx_app_status  ON applications(status);
CREATE INDEX IF NOT EXISTS idx_app_email   ON applications(email);
CREATE INDEX IF NOT EXISTS idx_app_created ON applications(created_at);
`;

export function openDb(dbPath) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  try { db.exec('ALTER TABLE applications ADD COLUMN referral TEXT'); } catch { /* Column already exists. */ }
  return createRepo(db);
}

function createRepo(db) {
  const insert = db.prepare(`
    INSERT INTO applications (name, email, company, website, platform, phone, traffic, goal, market, country,
      cohort_pref, amount, currency, utm_source, utm_medium, utm_campaign, referrer, referral, ip_hash, user_agent)
    VALUES (:name, :email, :company, :website, :platform, :phone, :traffic, :goal, :market, :country,
      :cohort_pref, :amount, :currency, :utm_source, :utm_medium, :utm_campaign, :referrer, :referral, :ip_hash, :user_agent)`);
  const recentDuplicate = db.prepare(`
    SELECT id FROM applications
    WHERE lower(email) = lower(?) AND lower(website) = lower(?) AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day')
    ORDER BY id DESC LIMIT 1`);
  const byId = db.prepare('SELECT * FROM applications WHERE id = ?');
  const paidByCohort = db.prepare(`
    SELECT cohort, COUNT(*) AS taken FROM applications
    WHERE status IN ('paid','onboarded') AND cohort IS NOT NULL GROUP BY cohort`);

  return {
    db,
    createApplication(row) {
      const dup = recentDuplicate.get(row.email, row.website);
      if (dup) return { id: dup.id, duplicate: true };
      const res = insert.run(row);
      return { id: Number(res.lastInsertRowid), duplicate: false };
    },
    getApplication: (id) => byId.get(id),
    listApplications({ status, market, cohort, q, limit = 500 } = {}) {
      const where = [], params = {};
      if (status) { where.push('status = :status'); params.status = status; }
      if (market) { where.push('market = :market'); params.market = market; }
      if (cohort) { where.push('cohort = :cohort'); params.cohort = cohort; }
      if (q) { where.push('(name LIKE :q OR email LIKE :q OR company LIKE :q OR website LIKE :q)'); params.q = `%${q}%`; }
      params.limit = Math.min(Number(limit) || 500, 5000);
      const sql = `SELECT * FROM applications ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT :limit`;
      return db.prepare(sql).all(params);
    },
    updateApplication(id, fields) {
      const allowed = ['status', 'cohort', 'notes'];
      const sets = [], params = { id };
      for (const k of allowed) if (k in fields) { sets.push(`${k} = :${k}`); params[k] = fields[k]; }
      if (!sets.length) return byId.get(id);
      sets.push(`updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`);
      db.prepare(`UPDATE applications SET ${sets.join(', ')} WHERE id = :id`).run(params);
      return byId.get(id);
    },
    cohortAvailability(cohorts) {
      const taken = Object.fromEntries(paidByCohort.all().map((r) => [r.cohort, r.taken]));
      return Object.fromEntries(cohorts.map((c) => [c.id, { capacity: c.capacity, taken: taken[c.id] || 0 }]));
    },
    stats() {
      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      for (const r of db.prepare('SELECT status, COUNT(*) AS n FROM applications GROUP BY status').all()) byStatus[r.status] = r.n;
      const byMarket = db.prepare('SELECT market, COUNT(*) AS n FROM applications GROUP BY market').all();
      const byDay = db.prepare(`SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM applications GROUP BY day ORDER BY day`).all();
      const bySource = db.prepare(`SELECT COALESCE(NULLIF(utm_source,''),'direct') AS source, COUNT(*) AS n FROM applications GROUP BY source ORDER BY n DESC`).all();
      const revenue = db.prepare(`SELECT currency, SUM(amount) AS total, COUNT(*) AS n FROM applications WHERE status IN ('paid','onboarded') GROUP BY currency`).all();
      const total = db.prepare('SELECT COUNT(*) AS n FROM applications').get().n;
      return { total, byStatus, byMarket, byDay, bySource, revenue };
    },
  };
}
