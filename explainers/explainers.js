// Plays the pictures on the "AI in plain English" pages.
//
// Every moving part has data-from="2" (or another number), meaning "appear on beat 2".
// playBeats counts the beats and adds the class "on" to each part when its beat arrives.
// explainers.css does the movement.
//
// Without this file, the finished pictures show. They also show if the visitor's device is
// set to reduce motion, and each picture then has a Play button for anyone who wants it.

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The moving parts of a picture. @type {(picture: HTMLElement) => HTMLElement[]} */
const partsOf = (picture) => /** @type {HTMLElement[]} */ ([...picture.querySelectorAll('[data-from]')]);

/** The timer for the next beat of each picture that is playing. @type {WeakMap<HTMLElement, ReturnType<typeof setTimeout>>} */
const timers = new WeakMap();

/**
 * Show every part whose beat has arrived.
 * @param {HTMLElement} picture
 * @param {number} beat
 */
function showBeat(picture, beat) {
  picture.dataset.beat = String(beat);
  partsOf(picture).forEach((part) => {
    part.classList.toggle('on', Number(part.dataset.from) <= beat);
  });
}

/**
 * On a phone, a tall picture doesn't fit on the screen. This checks that the visitor
 * has scrolled far enough to see the parts that are about to appear.
 * @param {HTMLElement} picture
 * @param {number} beat
 */
function isInView(picture, beat) {
  const part = picture.querySelector(`[data-from="${beat}"]`);
  const wholePictureShows = picture.getBoundingClientRect().bottom <= window.innerHeight + 1;
  // A beat with no parts of its own has nothing to wait for
  return wholePictureShows || !part || part.getBoundingClientRect().top < window.innerHeight * 0.85;
}

/** Show the whole picture if it fits on the screen, or the top of it if it doesn't. @param {HTMLElement} picture */
function bringIntoView(picture) {
  const isTall = picture.offsetHeight > window.innerHeight;
  picture.scrollIntoView({ block: isTall ? 'start' : 'nearest', behavior: lessMotion ? 'instant' : 'smooth' });
}

/**
 * Play a picture from the start.
 * @param {HTMLElement} picture
 * @param {number} milliseconds the time between beats
 * @param {(beat: number | null) => void} [onBeat] told each beat as it arrives, then `null` at the end
 */
function playBeats(picture, milliseconds, onBeat = () => {}) {
  const lastBeat = Math.max(...partsOf(picture).map((part) => Number(part.dataset.from)));
  let beat = 0;
  const next = () => {
    if (!isInView(picture, beat + 1)) {
      timers.set(picture, setTimeout(next, 200));
      return;
    }
    beat += 1;
    showBeat(picture, beat);
    onBeat(beat);
    timers.set(
      picture,
      beat < lastBeat ? setTimeout(next, milliseconds) : setTimeout(() => onBeat(null), milliseconds * 1.5),
    );
  };
  clearTimeout(timers.get(picture)); // Stop an earlier run, so pressing Replay twice doesn't play two at once
  showBeat(picture, 0);
  timers.set(picture, setTimeout(next, 400));
}

/** The small pictures play once each, as they scroll into view. Each takes under five seconds. @param {HTMLElement} picture */
function playWhenSeen(picture) {
  showBeat(picture, 0);
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      playBeats(picture, 950);
    },
    { threshold: 0.2 },
  );
  watcher.observe(picture);
}

/** Put a button under a picture, to play it again (or for the first time, with reduced motion). @param {HTMLElement} picture */
function addReplayButton(picture) {
  const step = picture.dataset.name || picture.closest('.step')?.querySelector('h4')?.lastChild?.textContent;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'replay';
  /** @param {string} words */
  const name = (words) => {
    button.textContent = words;
    button.setAttribute('aria-label', `${words}: ${step}`);
  };
  name(lessMotion ? 'Play the animation' : 'Replay');
  button.addEventListener('click', () => {
    picture.classList.add('is-chosen'); // Movement is allowed once someone asks for it
    bringIntoView(picture);
    playBeats(picture, 950, (beat) => {
      if (beat === null) name('Replay');
    });
  });

  const frame = document.createElement('div');
  picture.replaceWith(frame);
  frame.append(picture, button);
}

/** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-scene]')).forEach((picture) => {
  addReplayButton(picture);
  if (!lessMotion) playWhenSeen(picture);
});

// The whole process plays when the visitor presses the button, then rests on the finished picture.
// Posts use the small pictures only, so they have no film.
/** @type {HTMLElement | null} */
const film = document.querySelector('.film');
if (film) {
  const button = /** @type {HTMLButtonElement} */ (document.querySelector('[data-play]'));
  const parts = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.parts > li')]);

  button.addEventListener('click', () => {
    film.classList.add('is-chosen');
    bringIntoView(film);
    playBeats(film, 1700, (beat) => {
      parts.forEach((part) => {
        part.classList.toggle('is-now', part.dataset.beats?.split(' ').includes(String(beat)) ?? false);
      });
      if (beat !== null) return;
      film.removeAttribute('data-beat');
      button.textContent = 'Play it again';
    });
  });
  button.hidden = false;
}
