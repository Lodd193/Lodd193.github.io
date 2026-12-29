// Plays the castles picture on ai-governance.html once, when it scrolls into view.
// castles.css does the movement. If the visitor's device is set to reduce motion,
// the finished picture shows and the button plays it for anyone who asks.
{
  const castles = /** @type {HTMLElement} */ (document.querySelector('.castles'));
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const play = () => {
    castles.classList.remove('is-waiting', 'is-playing');
    void castles.offsetWidth; // Makes the browser notice the change, so the animation starts again
    castles.classList.add('is-playing');
  };

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'castles__replay';
  /** @param {string} words */
  const name = (words) => {
    button.textContent = words;
    button.setAttribute('aria-label', `${words}: two castles`);
  };
  name(lessMotion ? 'Play the animation' : 'Replay');
  button.addEventListener('click', () => {
    name('Replay');
    castles.scrollIntoView({ block: 'nearest', behavior: lessMotion ? 'instant' : 'smooth' });
    play();
  });
  castles.append(button);

  if (!lessMotion) {
    castles.classList.add('is-playing', 'is-waiting'); // Both castles stand until the visitor gets here
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher.disconnect();
        play();
      },
      { threshold: 0.6 },
    );
    watcher.observe(/** @type {Element} */ (castles.querySelector('.castles__frame')));
  }
}
