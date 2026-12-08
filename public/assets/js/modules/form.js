// Application form → POST /api/applications. Captures UTM parameters and referrer for attribution.
import { $, $$, esc } from './dom.js';
import { submitApplication } from './api.js';

function attribution() {
  const q = new URLSearchParams(location.search);
  return {
    utmSource: q.get('utm_source') || '',
    utmMedium: q.get('utm_medium') || '',
    utmCampaign: q.get('utm_campaign') || '',
    referrer: document.referrer || '',
  };
}

export function initForm(isClosed) {
  const form = $('#applyForm'), msg = $('#formMsg');
  if (!form) return;
  const submit = form.querySelector('button[type=submit]');
  const label = submit.innerHTML;

  if (isClosed()) {
    msg.textContent = 'Applications for this programme have closed';
    submit.disabled = true;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    $$('.f', form).forEach((f) => f.classList.remove('bad'));
    msg.classList.remove('err');

    const website = form.elements.website;
    website.value = website.value.trim();
    if (website.value && !/^[a-z][a-z\d+.-]*:\/\//i.test(website.value)) {
      website.value = `https://${website.value.replace(/^\/+/, '')}`;
    }

    const bad = $$('[required]', form).filter((i) => !i.checkValidity());
    if (bad.length) {
      bad.forEach((i) => i.closest('.f').classList.add('bad'));
      msg.textContent = 'Please fill in the highlighted fields';
      msg.classList.add('err');
      bad[0].focus();
      return;
    }

    const data = { ...Object.fromEntries(new FormData(form).entries()), ...attribution() };
    submit.disabled = true;
    submit.innerHTML = 'Sending…';
    try {
      await submitApplication(data);
      const first = (data.name || '').trim().split(/\s+/)[0] || 'there';
      form.innerHTML = `
        <div class="done"><span class="mono"><span class="sq live"></span>Application received</span>
          <h3>Thanks, ${esc(first)}.</h3>
          <p style="color:var(--dim)">We'll review ${esc(data.website)} and reply within one working day with next steps and payment details for your cohort slot.</p>
        </div>`;
      window.dispatchEvent(new CustomEvent('tsm:applied', { detail: { market: data.market } }));
    } catch (err) {
      Object.keys(err.fields || {}).forEach((name) => form.elements[name]?.closest('.f')?.classList.add('bad'));
      msg.textContent = err.message;
      msg.classList.add('err');
      submit.disabled = false;
      submit.innerHTML = label;
    }
  });
}
