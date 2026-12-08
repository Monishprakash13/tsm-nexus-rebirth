// Shows one price per visitor. The server decides from the visitor's country (CDN header) when it can;
// otherwise the browser's time zone is used. A small link lets travellers switch.
import { $, $$ } from './dom.js';

let market = 'INTL';
let pricing = null;

function fromTimeZone() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* ignore */ }
  return /Asia\/(Kolkata|Calcutta)/.test(tz) ? 'IN' : 'INTL';
}

function apply() {
  const m = pricing[market];
  $$('[data-price]').forEach((e) => { e.textContent = m.price; });
  $$('[data-price-was]').forEach((e) => { e.textContent = m.was || ''; });
  $$('[data-price-offer]').forEach((e) => { e.textContent = m.offer || ''; });
  $$('[data-tax]').forEach((e) => { e.textContent = m.tax; });
  $$('[data-market-label]').forEach((e) => { e.textContent = m.label; });
  const swap = $('#swap');
  if (swap) swap.textContent = m.swap;
  const field = $('#f-market');
  if (field) field.value = m.name;
}

export function initMarket(content) {
  pricing = content.pricing;
  market = content.market || fromTimeZone();
  apply();
  $('#swap')?.addEventListener('click', () => {
    market = market === 'IN' ? 'INTL' : 'IN';
    apply();
  });
}

export const currentMarket = () => market;
