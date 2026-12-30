// Runs visits.js against a stand-in for the browser, to check when visits are counted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (/** @type {string} */ name) => readFileSync(new URL(name, import.meta.url), 'utf8');

/**
 * Load the page at `hostname` and return what visits.js did to it.
 * @param {{ hostname?: string, saved?: Record<string, string>, storageBlocked?: boolean }} options
 */
function visit({ hostname = 'richardlodder.com', saved = {}, storageBlocked = false } = {}) {
  /** @type {any[]} */
  const added = [];
  /** @type {() => void} */
  let click = () => {};
  const status = { textContent: '' };
  const button = {
    textContent: '',
    hidden: true,
    addEventListener: (/** @type {string} */ _type, /** @type {() => void} */ action) => (click = action),
  };
  const refuse = () => {
    throw new Error('blocked');
  };
  runInNewContext(read('visits.js'), {
    location: { hostname },
    localStorage: storageBlocked
      ? { getItem: refuse, setItem: refuse, removeItem: refuse }
      : {
          getItem: (/** @type {string} */ key) => saved[key] ?? null,
          setItem: (/** @type {string} */ key, /** @type {string} */ value) => (saved[key] = value),
          removeItem: (/** @type {string} */ key) => delete saved[key],
        },
    document: {
      createElement: () => ({ dataset: {} }),
      body: { append: (/** @type {any} */ element) => added.push(element) },
      getElementById: (/** @type {string} */ id) => (id === 'counting-button' ? button : status),
    },
  });
  return { added, saved, status, button, click: () => click() };
}

test('a visit to the live site is counted, using the copy kept on this site', () => {
  const { added } = visit();
  assert.equal(added.length, 1);
  assert.equal(added[0].src, '/vendor/goatcounter.js');
  assert.ok(existsSync(new URL(`.${added[0].src}`, import.meta.url)));
  assert.equal(added[0].dataset.goatcounter, 'https://richardlodderai.goatcounter.com/count');
});

test('previews and local copies are never counted', () => {
  for (const hostname of ['localhost', 'lodd193.github.io', 'www.example.com']) {
    assert.equal(visit({ hostname }).added.length, 0, hostname);
  }
});

test('nothing loads once counting is off, or when a choice cannot be saved', () => {
  assert.equal(visit({ saved: { skipgc: 't' } }).added.length, 0);
  assert.equal(visit({ storageBlocked: true }).added.length, 0);
});

test('the button turns counting off and on again, and says which', () => {
  const page = visit();
  assert.equal(page.button.hidden, false);
  assert.equal(page.status.textContent, 'Visits from this browser are counted.');
  page.click();
  assert.equal(page.saved.skipgc, 't');
  assert.equal(page.status.textContent, "Visits from this browser aren't counted.");
  page.click();
  assert.equal(page.saved.skipgc, undefined);
  assert.equal(page.status.textContent, 'Visits from this browser are counted.');
});

test('the button goes away if the browser blocks saved settings', () => {
  const page = visit({ storageBlocked: true });
  page.click();
  assert.equal(page.button.hidden, true);
  assert.match(page.status.textContent, /blocks saved settings/);
});

test("the copy of GoatCounter's script has not been changed", () => {
  const fingerprint = createHash('sha256').update(read('vendor/goatcounter.js')).digest('hex');
  assert.equal(fingerprint, '030ad75a7c80a04107a9b91f79e4b1572da0a583a80a9b67e111b310da11cbe9');
});
