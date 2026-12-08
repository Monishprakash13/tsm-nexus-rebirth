// The opening "revenue stream" canvas: traffic flows into a website frame, leaks drop out in red,
// and scroll progress (0 → 1) repairs the leaks and raises the health bar.
import { clamp, reducedMotion } from './dom.js';

export function initFlow(canvas) {
  const ctx = canvas?.getContext?.('2d');
  const RM = reducedMotion();
  let W = 0, H = 0, lines = [], grad = null, progress = 0, mouseY = 0, smY = 0;
  const t0 = performance.now();
  if (!ctx) return { setProgress() {}, leakRate: () => 0 };

  const leakFrac = () => 0.42 * (1 - clamp((progress - 0.08) / 0.75, 0, 1));

  function build() {
    const n = W < 700 ? 30 : 56;
    lines = Array.from({ length: n }, () => ({
      y0: Math.random() * H, off: Math.random() - 0.5, y1: Math.random() * H,
      leak: Math.random(), sp: 0.035 + Math.random() * 0.06, ph: Math.random(), lx: Math.random() - 0.5,
    }));
  }

  function resize() {
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#12D2FF'); grad.addColorStop(0.45, '#4E9BF0');
    grad.addColorStop(0.75, '#8A6BE8'); grad.addColorStop(1, '#B93BE0');
    build();
  }

  const bz = (p0, p1, p2, p3, t) => { const u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };

  function geom() {
    const cx = W < 760 ? W * 0.5 : W * 0.64;
    const cy = (W < 760 ? H * 0.36 : H * 0.38) + smY * 14;
    const FW = Math.min(W * 0.24, 270);
    return { cx, cy, FW, FH: FW * 0.62 };
  }

  function pt(L, t, g, m) {
    const ax = g.cx - g.FW / 2, ay = g.cy + L.off * g.FH * 0.7;
    if (t <= 0.4) {
      const k = t / 0.4;
      return [bz(-20, g.cx - g.FW * 1.3, g.cx - g.FW * 0.95, ax, k), bz(L.y0, L.y0, g.cy + L.off * g.FH * 0.8, ay, k)];
    }
    let nx, ny;
    if (t <= 0.6) { nx = ax + g.FW * ((t - 0.4) / 0.2); ny = ay; }
    else {
      const k = (t - 0.6) / 0.4;
      nx = bz(g.cx + g.FW / 2, g.cx + g.FW * 0.95, g.cx + g.FW * 1.3, W + 20, k);
      ny = bz(ay, g.cy + L.off * g.FH * 0.8, L.y1, L.y1, k);
    }
    if (m <= 0) return [nx, ny];
    const k = (t - 0.4) / 0.6;
    const lx = bz(ax, ax + g.FW * 0.18, ax + g.FW * (0.3 + L.lx * 0.3), g.cx + L.lx * g.FW * 1.2, k);
    const ly = bz(ay, ay + 30, H * 0.8, H + 40, k);
    return [nx + (lx - nx) * m, ny + (ly - ny) * m];
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  function draw(now) {
    if (!W) return;
    const time = (now - t0) / 1000;
    smY += (mouseY - smY) * 0.05;
    ctx.clearRect(0, 0, W, H);
    const g = geom(), lf = leakFrac();

    ctx.lineWidth = 1;
    for (const L of lines) {
      const m = clamp((lf - L.leak) / 0.06, 0, 1);
      ctx.beginPath();
      for (let s = 0; s <= 44; s++) { const p = pt(L, s / 44, g, m); s ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      ctx.strokeStyle = m > 0.5 ? 'rgba(255,92,122,.32)' : grad;
      ctx.globalAlpha = m > 0.5 ? 1 : 0.22 + progress * 0.18;
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (let k = 0; k < 2; k++) {
        const tt = ((RM ? 0 : time) * L.sp + L.ph + k * 0.5) % 1;
        const q = pt(L, tt, g, m);
        const leaking = m > 0.5 && tt > 0.4;
        const a = leaking ? clamp(1 - (tt - 0.4) / 0.5, 0, 1) : 1;
        ctx.fillStyle = leaking ? `rgba(255,92,122,${a})` : `rgba(255,255,255,${0.85 * a})`;
        ctx.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3);
      }
    }

    // website frame
    const x = g.cx - g.FW / 2, y = g.cy - g.FH / 2;
    ctx.save();
    ctx.shadowColor = `rgba(85,51,255,${0.15 + progress * 0.6})`;
    ctx.shadowBlur = 20 + progress * 40;
    ctx.fillStyle = 'rgba(6,7,15,.92)';
    roundRect(x, y, g.FW, g.FH, 10); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = grad; ctx.lineWidth = 1.2;
    roundRect(x, y, g.FW, g.FH, 10); ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let d = 0; d < 3; d++) { ctx.beginPath(); ctx.arc(x + 14 + d * 10, y + 13, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.fillRect(x + 14, y + 28, g.FW * 0.5, 8);
    ctx.fillRect(x + 14, y + 44, g.FW * 0.32, 6);
    const bw = (g.FW - 44) / 3;
    for (let b = 0; b < 3; b++) ctx.fillRect(x + 14 + b * (bw + 8), y + g.FH * 0.48, bw, g.FH * 0.3);

    const hp = 0.48 + progress * 0.4;
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x + 14, y + g.FH - 14, g.FW - 28, 3);
    ctx.fillStyle = grad; ctx.fillRect(x + 14, y + g.FH - 14, (g.FW - 28) * hp, 3);
    // On phones, keep this as a clean interface card rather than displaying a health score.
    if (W >= 760) {
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.textAlign = 'right'; ctx.fillText(`HEALTH ${Math.round(hp * 100)}`, x + g.FW - 14, y + 16); ctx.textAlign = 'left';
    }

    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
    const e = 12, o = 10;
    [[x - o, y - o, 1, 1], [x + g.FW + o, y - o, -1, 1], [x - o, y + g.FH + o, 1, -1], [x + g.FW + o, y + g.FH + o, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(cx, cy + e * sy); ctx.lineTo(cx, cy); ctx.lineTo(cx + e * sx, cy); ctx.stroke();
    });
  }

  const loop = (now) => { draw(now); if (!RM) requestAnimationFrame(loop); };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => { mouseY = e.clientY / window.innerHeight - 0.5; }, { passive: true });
  requestAnimationFrame(loop);

  return {
    setProgress(p) { progress = p; if (RM) draw(performance.now()); },
    leakRate: () => Math.round(leakFrac() * 100),
  };
}
