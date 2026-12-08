// Central configuration, read once from environment variables (see .env.example).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(env = process.env) {
  return {
    root,
    port: Number(env.PORT || 3000),
    env: env.NODE_ENV || 'development',
    publicDir: path.join(root, 'public'),
    contentFile: path.join(root, 'public', 'assets', 'data', 'content.json'),
    dbPath: env.DATABASE_PATH || path.join(root, 'data', 'tsm-nexus.db'),
    adminToken: env.ADMIN_TOKEN || '',
    notifyWebhookUrl: env.NOTIFY_WEBHOOK_URL || '',
    trustProxy: env.TRUST_PROXY === 'true' || env.TRUST_PROXY === '1',
    deadline: env.CAMPAIGN_DEADLINE || '',          // overrides content.json when set
    acceptAfterDeadline: env.ACCEPT_AFTER_DEADLINE === 'true',
    ipSalt: env.IP_HASH_SALT || 'tsm-nexus',
  };
}
