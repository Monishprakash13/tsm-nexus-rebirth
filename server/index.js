import { loadConfig } from './config.js';
import { createApp } from './app.js';

const config = loadConfig();
const { app } = createApp(config);

if (!config.adminToken) console.warn('[tsm] ADMIN_TOKEN is not set: the /admin dashboard is disabled.');

const server = app.listen(config.port, () => {
  console.log(`[tsm] 2027 Website Rebirth running on http://localhost:${config.port} (${config.env})`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
