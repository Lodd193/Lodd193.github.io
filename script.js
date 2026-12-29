// The example message on the shared-inbox agent page: buttons to confirm each route, a switch
// between what two people would see, and lines from each phrase to its note.
// Without this script the message and all four notes still show.
{
  const NS = 'http://www.w3.org/2000/svg';
  const cases = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.case')]);

  /**
   * Find a part that the example message must have.
   * @param {Element} box
   * @param {string} selector
   * @returns {HTMLElement}
   */
  const part = (box, selector) => {
    const found = box.querySelector(selector);
    if (!(found instanceof HTMLElement)) throw new Error(`The example message has no ${selector}`);
    return found;
  };

  /** Show which one of a set of buttons is chosen. @type {(buttons: Element[], chosen: number) => void} */
  const press = (buttons, chosen) =>
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === chosen)));

  /** Draw the lines from each phrase to its note. @param {HTMLElement} box */
  const draw = (box) => {
    const grid = part(box, '.case__grid');
    grid.querySelector('svg')?.remove();
    if (box.hidden || box.classList.contains('is-hidden') || matchMedia('(max-width: 960px)').matches) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const g = grid.getBoundingClientRect();
    const x1 = part(box, '.paper').getBoundingClientRect().right - g.left;
    grid.querySelectorAll('mark').forEach((mark) => {
      const note = part(grid, `.find[data-n="${mark.dataset.n}"]`).getBoundingClientRect();
      const line = [...part(mark, 'sup').getClientRects()].pop();
      if (!line) return; // The number isn't showing, so there is nowhere to draw from
      const y1 = line.top + line.height / 2 - g.top;
      const x2 = note.left - g.left;
      const y2 = note.top + 28 - g.top;
      const mid = (x1 + x2) / 2;
      const urgent = mark.dataset.n === '4';
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`);
      path.setAttribute('pathLength', '1');
      path.setAttribute('stroke', urgent ? '#94bee5' : '#ffffff');
      path.setAttribute('stroke-width', urgent ? '7' : '3');
      svg.append(path);
    });
    grid.prepend(svg);
  };

  cases.forEach((box) => {
    const finds = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('.find')]);
    const foot = part(box, '.paper__foot');
    const text = part(box, '.paper__text');
    const alert = part(box, '.alert');
    const urgent = part(box, '.find--urgent');
    const views = [...box.querySelectorAll('.switch--view button')];

    // Wrap each paragraph so the hidden view can black out the words line by line.
    text.querySelectorAll('p').forEach((p) => {
      const span = document.createElement('span');
      span.append(...p.childNodes);
      p.append(span);
    });

    const update = () => {
      const done = finds.filter((f) => f.classList.contains('is-done')).length;
      const hidden = box.classList.contains('is-hidden');
      foot.textContent = hidden
        ? 'This person cannot open the message.'
        : done === finds.length
          ? 'A person has checked all four.'
          : `A person has checked ${done} of ${finds.length}.`;
      part(alert, '.alert__state span').textContent = part(urgent, '.find__state span').textContent;
      part(alert, 'button').hidden = urgent.classList.contains('is-done');
    };

    /** Mark one note as checked by a person. @param {HTMLElement} find */
    const finish = (find) => {
      const state = part(find, '.find__state');
      find.classList.add('is-done');
      part(state, 'span').textContent = state.dataset.done ?? '';
      part(state, 'button').hidden = true;
      update();
      draw(box);
    };

    finds.forEach((find) => {
      const button = part(find, 'button');
      button.hidden = false;
      button.setAttribute('aria-label', `${button.textContent}: ${part(find, 'strong').textContent}`);
      button.addEventListener('click', () => {
        finish(find);
        finds
          .find((f) => !f.classList.contains('is-done'))
          ?.querySelector('button')
          ?.focus({ preventScroll: true });
      });
    });
    part(alert, 'button').addEventListener('click', () => finish(urgent));

    views.forEach((view, i) =>
      view.addEventListener('click', () => {
        press(views, i);
        box.classList.toggle('is-hidden', i === 1);
        text.setAttribute('aria-hidden', String(i === 1));
        part(box, '.finds').hidden = i === 1;
        alert.hidden = i === 0;
        update();
        draw(box);
      }),
    );
    part(box, '.switch--view').hidden = false;
    update();
  });

  if (cases.length) {
    const picker = part(document.body, '.switch--case');
    const buttons = [...picker.querySelectorAll('button')];
    picker.hidden = false;
    buttons.forEach((button, i) =>
      button.addEventListener('click', () => {
        press(buttons, i);
        cases.forEach((c, j) => {
          c.hidden = i !== j;
        });
        draw(cases[i]);
      }),
    );
    let lastWidth = 0;
    const redraw = () => {
      if (innerWidth === lastWidth) return;
      lastWidth = innerWidth;
      cases.forEach(draw);
    };
    document.fonts.ready.then(redraw);
    addEventListener('resize', redraw);
  }
}

const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());
