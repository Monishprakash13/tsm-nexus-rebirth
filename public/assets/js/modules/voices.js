// Featured testimonial + the scrolling marquee. Data comes from content.json ("testimonials").
import { $, esc } from './dom.js';

export function initVoices(testimonials, exampleData) {
  if (!testimonials) return;
  const tag = exampleData ? ' · Example' : '';
  const f = testimonials.featured;
  if (f) {
    $('#featQuote').innerHTML = f.quote; // trusted content from content.json (may contain <em>)
    $('#featAv').textContent = f.initials;
    $('#featName').textContent = f.name;
    $('#featMeta').textContent = `${f.role} · ${f.company}${tag}`;
  }
  const card = (q) => `
    <article class="tq">${q.stat ? `<span class="stat">${esc(q.stat)}</span>` : ''}<p>“${esc(q.quote)}”</p>
      <div class="who"><span class="av">${esc(q.initials)}</span><div><div>${esc(q.name)}</div><div class="mono">${esc(q.role)} · ${esc(q.company)}${tag}</div></div></div>
    </article>`;
  const html = (testimonials.items || []).map(card).join('');
  // Duplicate the list so the CSS marquee loops seamlessly; the copy is hidden from screen readers.
  $('#marq').innerHTML = html + html.replace(/<article class="tq"/g, '<article class="tq" aria-hidden="true"');
}
