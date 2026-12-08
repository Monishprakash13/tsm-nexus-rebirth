// Posts a short message to a webhook (Slack incoming webhook, Discord, Make/Zapier, Google Chat…).
// Failures are logged and never block the applicant.
export async function notifyNewApplication(url, app) {
  if (!url) return;
  const text = [
    `New 2027 Rebirth application #${app.id}`,
    `${app.name} · ${app.company} (${app.market})`,
    `${app.website}`,
    `${app.email}${app.phone ? ' · ' + app.phone : ''}`,
    app.goal ? `Goal: ${app.goal.slice(0, 280)}` : '',
  ].filter(Boolean).join('\n');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, content: text, application: app }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.warn(`[notify] webhook responded ${res.status}`);
  } catch (err) {
    console.warn('[notify] webhook failed:', err.message);
  }
}
