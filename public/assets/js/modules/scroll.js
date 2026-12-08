// Everything driven by scroll position: the pinned intro stages, the horizontal "dimensions" track,
// the process spine and the page progress rail.
import { $, $$, clamp, pad } from './dom.js';

const STAGES = ['00 — Traffic · arriving', '01 — Leaks · detected', '02 — Fixes · shipping', '03 — Stream · recovered'];

export function initScroll(flow) {
  const intro = $('#intro'), hls = $$('.hl'), stageLbl = $('#stageLbl'), leakN = $('#leakN'), recN = $('#recN');
  const hz = $('#dims'), track = $('#hzTrack'), hzBar = $('#hzBar');
  const proc = $('#proc'), spine = $('#spine'), steps = $$('.step');
  const railN = $('#railN'), railDot = $('#railDot');
  let stage = -1, queued = false;

  function sizeHz() {
    if (window.innerWidth <= 760) { hz.style.height = ''; return; }
    const dist = Math.max(0, track.scrollWidth - hz.clientWidth);
    const leadIn = window.innerHeight * 0.5;
    const endHold = window.innerHeight * 0.5;
    hz.style.height = `${window.innerHeight + leadIn + dist + endHold}px`;
  }

  function update() {
    queued = false;
    const vh = window.innerHeight;

    const r = intro.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - vh), 0, 1);
    flow.setProgress(p);
    const st = Math.min(3, Math.floor(p * 4.001));
    if (st !== stage) {
      stage = st;
      hls.forEach((h, i) => h.classList.toggle('on', i === st));
      stageLbl.textContent = STAGES[st];
    }
    leakN.textContent = `${flow.leakRate()}%`;
    recN.textContent = pad(Math.round(p * 100), 3);

    if (window.innerWidth > 760) {
      const hr = hz.getBoundingClientRect(), dist = Math.max(0, track.scrollWidth - hz.clientWidth);
      const leadIn = vh * 0.5;
      const endHold = vh * 0.5;
      const hp = clamp((-hr.top - leadIn) / Math.max(1, hr.height - vh - leadIn - endHold), 0, 1);
      track.style.transform = `translate3d(${-hp * dist}px,0,0)`;
      hzBar.style.width = `${hp * 100}%`;
    }

    const pr = proc.getBoundingClientRect();
    spine.style.height = `${clamp((vh * 0.6 - pr.top) / pr.height, 0, 1) * 100}%`;
    steps.forEach((s) => s.classList.toggle('lit', s.getBoundingClientRect().top < vh * 0.6));

    const doc = document.documentElement;
    const gp = clamp(window.scrollY / Math.max(1, doc.scrollHeight - vh), 0, 1);
    railN.textContent = pad(Math.round(gp * 100), 3);
    railDot.style.top = `calc(${gp * 100}% - ${gp * 7}px)`;
  }

  const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', () => { sizeHz(); request(); });
  sizeHz(); update();
  document.fonts?.ready.then(() => { sizeHz(); update(); });
}
