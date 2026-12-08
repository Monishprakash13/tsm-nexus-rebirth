// Before / after case studies. Data comes from content.json ("cases").
import { $, $$, clamp, pad, esc, reducedMotion } from './dom.js';

const FMT = {
  pct: (v) => `${v.toFixed(1)}%`,
  pct0: (v) => `${Math.round(v)}%`,
  sec: (v) => `${v.toFixed(1)}s`,
  inr: (v) => `₹${Math.round(v).toLocaleString('en-IN')}`,
  usd: (v) => `$${Math.round(v).toLocaleString('en-US')}`,
  k: (v) => `${(v / 1000).toFixed(1)}k`,
  d2: (v) => v.toFixed(2),
};
const RING = 326.7;

export function initProof(cases) {
  const casesEl = $('#cases'), metricsEl = $('#metrics'), panel = $('#panel'), toggle = $('#toggle');
  const hRing = $('#hRing'), hNum = $('#hNum');
  if (!cases?.length || !panel) return;
  const RM = reducedMotion();
  let ci = 0, state = 'before', vals = [], hv = 0, anim = 0, autoAdvanceTimer = 0, autoAdvanceEnabled = false;

  const track = cases.map((c, i) => `
    <button class="case-btn" type="button" role="tab" id="case-${i}" aria-selected="${i === 0}" aria-controls="panel">
      <img class="case-logo${['Kestorae', 'Zorvellae'].includes(c.name) ? ' case-logo--light' : ''}" src="${esc(c.logo)}" alt="${esc(c.name)} logo">
    </button>`).join('');
  casesEl.innerHTML = `<div class="case-track">${track}</div>`;
  $$('.case-btn', casesEl).forEach((b, i) => b.addEventListener('click', () => select(i)));

  const delta = (m) => {
    const ch = ((m.after - m.before) / m.before) * 100;
    return `${ch > 0 ? '+' : '−'}${Math.abs(Math.round(ch))}%`;
  };

  function paint() {
    cases[ci].metrics.forEach((m, i) => {
      $(`#mv${i}`).textContent = (FMT[m.format] || String)(vals[i]);
      $(`#mb${i}`).style.width = `${clamp(vals[i] / m.max, 0, 1) * 100}%`;
    });
    hNum.textContent = Math.round(hv);
    hRing.style.strokeDashoffset = RING * (1 - hv / 100);
  }

  function animateTo(to) {
    const c = cases[ci];
    const from = vals.slice(), h0 = hv;
    const target = c.metrics.map((m) => (to === 'after' ? m.after : m.before));
    const h1 = to === 'after' ? c.health[1] : c.health[0];
    const st = performance.now(), dur = RM ? 1 : 1100, id = ++anim;
    const step = (now) => {
      if (id !== anim) return;
      const k = clamp((now - st) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      vals = from.map((v, i) => v + (target[i] - v) * e);
      hv = h0 + (h1 - h0) * e;
      paint();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function setState(s) {
    clearTimeout(autoAdvanceTimer);
    state = s;
    toggle.dataset.s = s;
    panel.classList.toggle('after', s === 'after');
    $$('button', toggle).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === s)));
    animateTo(s);
    if (s === 'before') scheduleAfter();
  }

  function scheduleAfter() {
    clearTimeout(autoAdvanceTimer);
    if (autoAdvanceEnabled && state === 'before') {
      autoAdvanceTimer = setTimeout(() => setState('after'), 3000);
    }
  }

  function select(i) {
    ci = i;
    const c = cases[i];
    $$('.case-btn', casesEl).forEach((b, j) => b.setAttribute('aria-selected', String(j === i)));
    panel.setAttribute('aria-labelledby', `case-${i}`);
    $('#caseTag').textContent = c.name;
    $('#caseWindow').textContent = c.window;
    metricsEl.innerHTML = c.metrics.map((m, j) => `
      <div class="met"><span>${esc(m.label)}</span><span class="d">${delta(m)}</span><span class="v" id="mv${j}"></span><span class="bar"><i id="mb${j}"></i></span></div>`).join('');
    vals = c.metrics.map((m) => m.before);
    hv = c.health[0];
    paint();
    setState('before');
  }

  $$('button', toggle).forEach((b) => b.addEventListener('click', () => setState(b.dataset.v)));
  select(0);

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      if (es[0].isIntersecting) { autoAdvanceEnabled = true; scheduleAfter(); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(panel);
  }
}
