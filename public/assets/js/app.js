// Entry point for the 2027 Website Rebirth landing page.
import { $ } from './modules/dom.js';
import { getContent } from './modules/api.js';
import { initMarket } from './modules/market.js';
import { initCountdown } from './modules/countdown.js';
import { initFlow } from './modules/flow.js';
import { initScroll } from './modules/scroll.js';
import { initProof } from './modules/proof.js';
import { initVoices } from './modules/voices.js';
import { initCohorts } from './modules/cohorts.js';
import { initReveals, initPointer, initAnchors } from './modules/motion.js';
import { initForm } from './modules/form.js';
import { initLeaks } from './modules/leaks.js';

document.documentElement.classList.add('js');

// Motion starts immediately; content-driven sections fill in once content arrives.
const flow = initFlow($('#flow'));
initScroll(flow);
initReveals();
initPointer();
initAnchors();
initLeaks();

getContent().then((content) => {
  initMarket(content);
  const isClosed = initCountdown(content.deadline);
  initProof(content.cases);
  initVoices(content.testimonials, content.exampleData);
  initCohorts(content.cohorts, content.availability);
  initForm(isClosed);
  window.dispatchEvent(new Event('resize')); // re-measure the horizontal track after content renders
}).catch((err) => console.error('Could not load page content', err));
