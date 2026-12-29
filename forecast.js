// Plays the PERT and Monte Carlo pictures on pert-monte-carlo.html once each, when they scroll into view.
// forecast.css does the movement. If the visitor's device is set to reduce motion,
// the finished pictures show and the buttons play them for anyone who asks.
{
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** @type {NodeListOf<SVGCircleElement>} */ (document.querySelectorAll('.forecast .dots circle')).forEach(
    (dot, i) => {
      dot.style.setProperty('--at', `${i * 0.035}s`);
    },
  );

  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.forecast__pair > div')).forEach((part) => {
    const picture = /** @type {SVGSVGElement} */ (part.querySelector('svg'));

    const play = () => {
      picture.classList.remove('is-waiting', 'is-playing');
      void picture.getBoundingClientRect(); // Makes the browser notice the change, so the animation starts again
      picture.classList.add('is-playing');
    };

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'forecast__replay';
    /** @param {string} words */
    const name = (words) => {
      button.textContent = words;
      button.setAttribute('aria-label', `${words}: ${part.dataset.name}`);
    };
    name(lessMotion ? 'Play the animation' : 'Replay');
    button.addEventListener('click', () => {
      name('Replay');
      play();
    });
    part.append(button);

    if (!lessMotion) {
      picture.classList.add('is-playing', 'is-waiting');
      const watcher = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          watcher.disconnect();
          play();
        },
        { threshold: 0.8 },
      );
      watcher.observe(picture);
    }
  });
}
