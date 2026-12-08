// Section reveals, count-up numbers, custom cursor, magnetic buttons and smooth anchor scrolling.
import { $, $$, clamp, pad, reducedMotion, finePointer } from './dom.js';

function countUp(el) {
  const to = Number(el.dataset.count), pl = Number(el.dataset.pad || 0), st = performance.now(), dur = 1400;
  const step = (now) => {
    const k = clamp((now - st) / dur, 0, 1), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
    el.textContent = pl ? pad(v, pl) : v;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initReveals() {
  const rvs = $$('.rv');
  if (!('IntersectionObserver' in window) || reducedMotion()) { rvs.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  rvs.forEach((e) => io.observe(e));
  const io2 = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { countUp(e.target); io2.unobserve(e.target); }
  }), { threshold: 0.5 });
  $$('[data-count]').forEach((e) => io2.observe(e));
  // Safety net: anything already on screen is shown even if the observer is slow.
  setTimeout(() => rvs.forEach((e) => { if (e.getBoundingClientRect().top < window.innerHeight) e.classList.add('in'); }), 1200);
}

export function initPointer() {
  if (!finePointer() || reducedMotion()) return;
  const cur = $('#cursor');
  cur.classList.add('on');
  window.addEventListener('pointermove', (e) => {
    cur.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
  }, { passive: true });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('hov', !!e.target.closest('a,button,summary,.leak,.dim')));
  $$('.mag').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const b = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - b.left - b.width / 2) * 0.2}px,${(e.clientY - b.top - b.height / 2) * 0.3}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

export function initAnchors() {
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id.length > 1 ? document.querySelector(id) : document.body;
    if (!target) return;
    e.preventDefault();
    const top = id === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY - 60;
    window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
    history.replaceState(null, '', id);
  }));
}
