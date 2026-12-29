// Runs post.js against a stand-in for the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const code = readFileSync(new URL('post.js', import.meta.url), 'utf8');

/**
 * Open a post that starts 500 pixels down, on a screen 800 high.
 * @param {{ headings?: any[], hasList?: boolean, length?: number }} options
 */
function openPost({ headings = [], hasList = true, length = 2000 } = {}) {
  /** @type {any} */
  const page = {
    items: [],
    watched: [],
    bar: { style: {} },
    section: { style: {} },
    year: {},
    window: { scrollY: 0, innerHeight: 800 },
  };
  const list = { parentElement: page.section, append: (/** @type {any} */ item) => page.items.push(item.link) };
  const found = {
    '.article__content': { offsetTop: 500, offsetHeight: length },
    '.reading-progress__bar': page.bar,
  };
  runInNewContext(code, {
    window: page.window,
    addEventListener: (/** @type {string} */ _type, /** @type {() => void} */ action) => (page.scrolled = action),
    IntersectionObserver: class {
      constructor(/** @type {any} */ action) {
        page.seen = (/** @type {any} */ target, isIntersecting = true) => action([{ target, isIntersecting }]);
      }
      observe(/** @type {any} */ heading) {
        page.watched.push(heading);
      }
    },
    document: {
      getElementById: (/** @type {string} */ id) => (id === 'year' ? page.year : hasList ? list : null),
      querySelector: (/** @type {keyof typeof found} */ selector) => found[selector],
      querySelectorAll: () => headings,
      createElement: () => ({
        append(/** @type {any} */ link) {
          this.link = link;
        },
        link: null,
        active: false,
        classList: {
          toggle(/** @type {string} */ name, /** @type {boolean} */ on) {
            this.names = on ? [name] : [];
          },
          names: /** @type {string[]} */ ([]),
        },
      }),
    },
  });
  return page;
}

const active = (/** @type {any} */ page) =>
  page.items.map((/** @type {any} */ link) => link.classList.names.length === 1);

test('the contents list has a link to each heading', () => {
  const headings = [
    { id: 'why', textContent: 'Why' },
    { id: '', textContent: 'How' },
  ];
  const page = openPost({ headings });
  assert.deepEqual(
    page.items.map((/** @type {any} */ link) => [link.href, link.textContent]),
    [
      ['#why', 'Why'],
      ['#section-1', 'How'],
    ],
  );
  assert.equal(headings[1].id, 'section-1');
  assert.deepEqual(page.watched, headings);
});

test('only the section being read is marked', () => {
  const headings = [{ id: 'a' }, { id: 'b' }];
  const page = openPost({ headings });
  page.seen(headings[0]);
  assert.deepEqual(active(page), [true, false]);
  page.seen(headings[1], false);
  assert.deepEqual(active(page), [true, false], 'the mark stays until another heading arrives');
  page.seen(headings[1]);
  assert.deepEqual(active(page), [false, true]);
});

test('a post with no headings hides the list, and a post with its own list is left alone', () => {
  assert.equal(openPost().section.style.display, 'none');
  const own = openPost({ headings: [{ id: 'a' }], hasList: false });
  assert.equal(own.items.length, 0);
  assert.equal(own.section.style.display, undefined);
});

test('the bar follows the reader from 0% to 100%', () => {
  const page = openPost();
  for (const [scrollY, width] of [
    [-50, '0%'], // Some browsers let people pull the page past its top
    [0, '0%'],
    [850, '50%'],
    [1700, '100%'], // The end of the post reaches the bottom of the screen
    [2500, '100%'],
  ]) {
    page.window.scrollY = scrollY;
    page.scrolled();
    assert.equal(page.bar.style.width, width);
  }
});

test('the bar is full from the start when the end of the post is already on screen', () => {
  for (const length of [200, 300]) assert.equal(openPost({ length }).bar.style.width, '100%');
  assert.equal(openPost({ length: 301 }).bar.style.width, '0%');
});

test('the bar and the year are right before anyone scrolls', () => {
  const page = openPost();
  assert.equal(page.bar.style.width, '0%');
  assert.equal(page.year.textContent, String(new Date().getFullYear()));
});
