// Admin dashboard: pipeline KPIs, cohort seats, and an editable applications table.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { new: 'New', qualified: 'Qualified', call_booked: 'Call booked', proposal_sent: 'Proposal sent', paid: 'Paid', onboarded: 'Onboarded', rejected: 'Rejected' };
const COLOR = { new: '#8E93AA', qualified: '#12D2FF', call_booked: '#4E9BF0', proposal_sent: '#8A6BE8', paid: '#3BE0A4', onboarded: '#B93BE0', rejected: '#FF5C7A' };
const KEY = 'tsm-admin-token';

let token = '';
try { token = sessionStorage.getItem(KEY) || ''; } catch { /* storage blocked */ }
let statuses = Object.keys(LABEL);

function toast(text, bad = false) {
  const t = $('#toast');
  t.textContent = text; t.classList.toggle('bad', bad); t.classList.add('on');
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('on'), 2400);
}

async function api(path, opts = {}) {
  const res = await fetch(`/api/admin${path}`, { ...opts, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (res.status === 401) { signOut(); throw new Error('Your token was rejected. Sign in again.'); }
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.error || `Request failed (${res.status})`); }
  return res;
}

function signOut() {
  token = '';
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  $('#dash').hidden = true; $('#login').hidden = false; $('#logout').hidden = true; $('#who').textContent = 'Signed out';
}

const money = (cur, n) => cur === 'INR' ? `₹${Number(n).toLocaleString('en-IN')}` : `$${Number(n).toLocaleString('en-US')}`;

async function loadStats() {
  const s = await (await api('/stats')).json();
  statuses = s.statuses;
  const paid = (s.byStatus.paid || 0) + (s.byStatus.onboarded || 0);
  const open = s.total - paid - (s.byStatus.rejected || 0);
  const revenue = s.revenue.map((r) => money(r.currency, r.total)).join(' + ') || '—';
  $('#kpis').innerHTML = [
    ['Applications', s.total, 'all time'],
    ['In pipeline', open, 'not paid or rejected'],
    ['Paid clients', `${paid}<span style="font-size:1rem;color:var(--dim)"> / 30</span>`, 'target 30'],
    ['Collected', revenue, 'paid + onboarded, before tax'],
    ['Today', (s.byDay.at(-1)?.day === new Date().toISOString().slice(0, 10) ? s.byDay.at(-1).n : 0), 'new applications'],
  ].map(([k, v, sub], i) => `<div class="kpi ${i === 2 ? 'hl' : ''}"><span class="mono">${k}</span><b>${v}</b><span class="sub">${sub}</span></div>`).join('');

  const max = Math.max(1, ...Object.values(s.byStatus));
  $('#funnel').innerHTML = statuses.map((st) => `
    <div class="fr ${st === 'rejected' ? 'rej' : ''}"><span>${LABEL[st]}</span><span class="t"><i style="width:${(s.byStatus[st] / max) * 100}%"></i></span><b>${s.byStatus[st]}</b></div>`).join('');

  $('#cohorts').innerHTML = Object.entries(s.availability).map(([id, a]) => `
    <div class="ch"><span class="L">${id}</span><span class="seats">${Array.from({ length: a.capacity }, (_, i) => `<i class="${i < a.taken ? 'on' : ''}"></i>`).join('')}</span><span>${a.taken}/${a.capacity}</span></div>`).join('');

  $('#sources').innerHTML = s.bySource.map((r) => `<span>${esc(r.source)}<b>${r.n}</b></span>`).join('') || '<span>No data yet</span>';

  const fs = $('#fStatus');
  if (fs.options.length === 1) statuses.forEach((st) => fs.add(new Option(LABEL[st], st)));
}

function filters() {
  const p = new URLSearchParams();
  if ($('#q').value.trim()) p.set('q', $('#q').value.trim());
  if ($('#fStatus').value) p.set('status', $('#fStatus').value);
  if ($('#fMarket').value) p.set('market', $('#fMarket').value);
  if ($('#fCohort').value) p.set('cohort', $('#fCohort').value);
  return p;
}

async function loadRows() {
  const { applications } = await (await api(`/applications?${filters()}`)).json();
  $('#empty').hidden = applications.length > 0;
  $('#rows').innerHTML = applications.map((a) => `
    <tr data-id="${a.id}">
      <td>${a.id}</td>
      <td>${new Date(a.created_at).toLocaleString()}<small>${esc(a.utm_source || 'direct')}</small></td>
      <td><b>${esc(a.company)}</b><small><a href="${esc(a.website)}" target="_blank" rel="noopener noreferrer">${esc(a.website.replace(/^https?:\/\//, ''))}</a></small><small>${esc(a.platform || '')}${a.traffic ? ' · ' + esc(a.traffic) : ''}</small>${a.goal ? `<div class="goal">${esc(a.goal)}</div>` : ''}</td>
      <td>${esc(a.referral || '—')}</td>
      <td>${esc(a.name)}<small><a href="mailto:${esc(a.email)}">${esc(a.email)}</a></small><small>${esc(a.phone || '')}</small></td>
      <td>${esc(a.market)}<small>${esc(a.country || '')} ${a.amount ? money(a.currency, a.amount) : ''}</small></td>
      <td><span class="st" style="background:${COLOR[a.status]}"></span><select data-f="status">${statuses.map((s) => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${LABEL[s]}</option>`).join('')}</select></td>
      <td><select data-f="cohort"><option value="">—</option>${['A', 'B', 'C'].map((c) => `<option ${c === a.cohort ? 'selected' : ''}>${c}</option>`).join('')}</select><small>pref: ${esc(a.cohort_pref || 'any')}</small></td>
      <td><textarea data-f="notes" placeholder="Add a note">${esc(a.notes || '')}</textarea></td>
    </tr>`).join('');
}

async function refresh() {
  try { await Promise.all([loadStats(), loadRows()]); } catch (e) { toast(e.message, true); }
}

$('#rows').addEventListener('change', async (e) => {
  const el = e.target.closest('[data-f]');
  if (!el) return;
  const id = el.closest('tr').dataset.id;
  try {
    await api(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ [el.dataset.f]: el.value }) });
    toast(`Application #${id} updated`);
    refresh();
  } catch (err) { toast(err.message, true); refresh(); }
});

let qTimer;
$('#q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(loadRows, 250); });
['#fStatus', '#fMarket', '#fCohort'].forEach((s) => $(s).addEventListener('change', loadRows));

$('#exportCsv').addEventListener('click', async () => {
  try {
    const blob = await (await api(`/applications.csv?${filters()}`)).blob();
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `rebirth-applications-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  } catch (err) { toast(err.message, true); }
});

async function signIn(t) {
  token = t;
  try {
    await api('/stats');
    try { sessionStorage.setItem(KEY, t); } catch { /* ignore */ }
    $('#login').hidden = true; $('#dash').hidden = false; $('#logout').hidden = false; $('#who').textContent = 'Signed in';
    refresh();
    clearInterval(signIn.timer); signIn.timer = setInterval(loadStats, 30000);
  } catch (err) { $('#loginErr').textContent = err.message; token = ''; }
}

$('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); $('#loginErr').textContent = ''; signIn($('#token').value.trim()); });
$('#logout').addEventListener('click', signOut);
if (token) signIn(token);
