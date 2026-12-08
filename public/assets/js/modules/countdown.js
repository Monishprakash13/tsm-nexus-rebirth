import { $$, pad } from './dom.js';

export function initCountdown(deadlineISO) {
  const deadline = new Date(deadlineISO).getTime();
  const set = (sel, v) => $$(sel).forEach((e) => { e.textContent = v; });
  const tick = () => {
    const t = Math.max(0, deadline - Date.now());
    const d = Math.floor(t / 864e5), h = Math.floor(t / 36e5) % 24, m = Math.floor(t / 6e4) % 60, s = Math.floor(t / 1e3) % 60;
    set('[data-cd=d]', pad(d)); set('[data-cd=h]', pad(h)); set('[data-cd=m]', pad(m)); set('[data-cd=s]', pad(s));
    set('[data-cd=short]', t ? `${pad(d)}D ${pad(h)}H ${pad(m)}M` : 'Closed');
    return t;
  };
  tick();
  const id = setInterval(() => { if (!tick()) clearInterval(id); }, 1000);
  return () => deadline - Date.now() <= 0;
}
