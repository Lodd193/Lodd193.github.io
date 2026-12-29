// The example message on the shared-inbox agent page: buttons to confirm each route, a switch
// between what two people would see, and lines from each phrase to its note.
// Without this script the message and all four notes still show.
{
  const NS = 'http://www.w3.org/2000/svg';
  const cases = [...document.querySelectorAll('.case')];

  const press = (buttons, i) => buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j));

  const draw = (box) => {
    const grid = box.querySelector('.case__grid');
    grid.querySelector('svg')?.remove();
    if (box.hidden || box.classList.contains('is-hidden') || matchMedia('(max-width: 960px)').matches) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const g = grid.getBoundingClientRect();
    const x1 = box.querySelector('.paper').getBoundingClientRect().right - g.left;
    grid.querySelectorAll('mark').forEach((mark) => {
      const note = grid.querySelector(`.find[data-n="${mark.dataset.n}"]`).getBoundingClientRect();
      const line = [...mark.querySelector('sup').getClientRects()].pop();
      const y1 = line.top + line.height / 2 - g.top;
      const x2 = note.left - g.left;
      const y2 = note.top + 28 - g.top;
      const mid = (x1 + x2) / 2;
      const urgent = mark.dataset.n === '4';
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`);
      path.setAttribute('pathLength', 1);
      path.setAttribute('stroke', urgent ? '#94bee5' : '#ffffff');
      path.setAttribute('stroke-width', urgent ? 7 : 3);
      svg.append(path);
    });
    grid.prepend(svg);
  };

  cases.forEach((box) => {
    const finds = [...box.querySelectorAll('.find')];
    const foot = box.querySelector('.paper__foot');
    const text = box.querySelector('.paper__text');
    const alert = box.querySelector('.alert');
    const urgent = box.querySelector('.find--urgent');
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
      alert.querySelector('.alert__state span').textContent = urgent.querySelector('.find__state span').textContent;
      alert.querySelector('button').hidden = urgent.classList.contains('is-done');
    };

    const finish = (find) => {
      const state = find.querySelector('.find__state');
      find.classList.add('is-done');
      state.querySelector('span').textContent = state.dataset.done;
      state.querySelector('button').hidden = true;
      update();
      draw(box);
    };

    finds.forEach((find) => {
      const button = find.querySelector('button');
      button.hidden = false;
      button.setAttribute('aria-label', `${button.textContent}: ${find.querySelector('strong').textContent}`);
      button.addEventListener('click', () => {
        finish(find);
        finds
          .find((f) => !f.classList.contains('is-done'))
          ?.querySelector('button')
          .focus({ preventScroll: true });
      });
    });
    alert.querySelector('button').addEventListener('click', () => finish(urgent));

    views.forEach((view, i) =>
      view.addEventListener('click', () => {
        press(views, i);
        box.classList.toggle('is-hidden', i === 1);
        text.setAttribute('aria-hidden', i === 1);
        box.querySelector('.finds').hidden = i === 1;
        alert.hidden = i === 0;
        update();
        draw(box);
      }),
    );
    box.querySelector('.switch--view').hidden = false;
    update();
  });

  if (cases.length) {
    const picker = document.querySelector('.switch--case');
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

document.getElementById('year').textContent = new Date().getFullYear();
