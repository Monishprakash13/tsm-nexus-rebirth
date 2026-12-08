import { reducedMotion } from './dom.js';

export function initLeaks() {
  const section = document.querySelector('#leaks');
  if (!section) return;

  const choices = [...section.querySelectorAll('[data-leak-select]')];
  const list = section.querySelector('.leak-list');
  const activeIndex = section.querySelector('#leakActiveIndex');
  const description = section.querySelector('#leakDescription');
  const ticks = [...section.querySelectorAll('.leak-ticks i')];
  let active = 0;
  let updateId = 0;
  let titleFrameQueued = false;

  const setActive = (index) => {
    if (!Number.isInteger(index) || index < 0 || index >= choices.length || index === active) return;
    active = index;
    choices.forEach((choice, i) => {
      if (i === active) choice.setAttribute('aria-current', 'step');
      else choice.removeAttribute('aria-current');
    });
    activeIndex.textContent = `LEAK / ${String(active + 1).padStart(2, '0')}`;
    ticks.forEach((tick, i) => {
      tick.classList.toggle('active', i === Math.floor(active * ticks.length / choices.length));
    });

    const currentUpdate = ++updateId;
    description.classList.add('is-changing');
    requestAnimationFrame(() => {
      if (currentUpdate !== updateId) return;
      description.textContent = choices[active].dataset.description;
      requestAnimationFrame(() => {
        if (currentUpdate === updateId) description.classList.remove('is-changing');
      });
    });
  };

  choices.forEach((choice) => {
    choice.addEventListener('click', () => {
      const index = Number(choice.dataset.leakSelect);
      setActive(index);
      const title = choices[index]?.querySelector('.leak-name');
      if (title) {
        title.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      }
    });
  });

  if (list) {
    let scrollFrame = 0;
    window.addEventListener('scroll', () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        const alignY = window.innerHeight * 0.28;
        const nearest = choices
          .map((choice) => ({ choice, rect: choice.getBoundingClientRect() }))
          .sort((a, b) => Math.abs(a.rect.top - alignY) - Math.abs(b.rect.top - alignY))[0];
        if (nearest) setActive(Number(nearest.choice.dataset.leakSelect));

        // The shifting labels look unstable on a narrow, touch-driven layout.
        if (window.innerWidth <= 520) {
          choices.forEach((choice) => choice.querySelector('.leak-name')?.style.setProperty('--title-shift', '0px'));
          return;
        }

        choices.forEach((choice) => {
          const title = choice.querySelector('.leak-name');
          const top = title.getBoundingClientRect().top;
          const distance = Math.max(0, (top - alignY) / window.innerHeight);
          const shift = Math.min(120, 270 * distance * distance * distance);
          title.style.setProperty('--title-shift', `${shift}vw`);
        });
      });
    }, { passive: true });
  }
}
