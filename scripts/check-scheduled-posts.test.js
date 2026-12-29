// Each test builds a small copy of the site in a temporary folder, so the real one is never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PLACEHOLDERS,
  escapeHtml,
  extractPostMeta,
  parseScheduledDate,
  publishDuePosts,
} from './check-scheduled-posts.js';
import { updateSite } from './update-seo.js';

/** @typedef {import('node:test').TestContext} TestContext */

const repo = fileURLToPath(new URL('../', import.meta.url));
const script = path.join(repo, 'scripts/check-scheduled-posts.js');
const MARKER = '<!-- Add new posts here in reverse chronological order -->';
const NAME = '2026-03-04-09-30-my-post.html';
const PLACE = `2026/03-march/${NAME}`;
const AFTER = new Date('2026-03-05T00:00:00Z');

const goodPost = `<!DOCTYPE html>
<html>
<head>
  <title>My post | Richard Lodder</title>
  <meta name="description" content="What I learned." />
</head>
<body>
  <h1>My <em>post</em></h1>
  <p class="article__meta"><span>4 Mar 2026</span> <span>7 min read</span></p>
</body>
</html>
`;

/**
 * Make a small site. `drafts` holds the text of each file, by its path inside drafts/.
 * @param {TestContext} t
 * @param {Record<string, string>} drafts
 */
function makeSite(t, drafts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const page = '<html><head><title>Writing</title><meta name="description" content="Posts" /></head>';
  fs.writeFileSync(path.join(root, 'posts.html'), `${page}\n        ${MARKER}\n        <p>Older posts</p>\n</html>`);
  for (const [file, text] of Object.entries(drafts)) write(root, `drafts/${file}`, text);
  return root;
}

/** @type {(root: string, file: string, text: string) => void} */
function write(root, file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}

/** @type {(root: string, file: string) => string} */
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

/** The same folder listing, back to front. @type {(list: any) => any} */
const reversed =
  (list) =>
  (/** @type {any[]} */ ...args) =>
    list(...args).reverse();

/** Everything in a site, by path, to show that nothing changed. @param {string} root */
const contents = (root) =>
  fs
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort()
    .map((file) => [file, fs.readFileSync(file, 'utf8')]);

/**
 * Check that a site is refused with this message, and that nothing in it changes.
 * @type {(root: string, message: RegExp) => void}
 */
function assertRefused(root, message) {
  const before = contents(root);
  assert.throws(() => publishDuePosts(root, AFTER), message);
  assert.deepEqual(contents(root), before, 'nothing may change when there is a problem');
}

test('the time in a file name is read as UTC', () => {
  assert.equal(parseScheduledDate(NAME)?.toISOString(), '2026-03-04T09:30:00.000Z');
  assert.equal(parseScheduledDate('2028-02-29-23-59-leap-day.html')?.toISOString(), '2028-02-29T23:59:00.000Z');
});

test('impossible times and badly formed names are refused', () => {
  for (const name of [
    '2026-13-45-99-99-x.html',
    '2026-02-30-09-00-x.html',
    '2026-02-29-09-00-not-a-leap-year.html',
    '2026-03-04-24-00-x.html',
    '2026-03-04-09-60-x.html',
    '2026-03-04-title.html',
    '2026-03-04-09-30-.html',
    '2026-03-04-09-30-Two Words.html',
    '2026-03-04-09-30-title.htm',
    'title.html',
    'x2026-03-04-09-30-title.html',
    '2026-03-04-09-30-title.html.html',
  ]) {
    assert.equal(parseScheduledDate(name), null, name);
  }
});

test('a due post is moved and listed above the older ones', (t) => {
  const root = makeSite(t, { [PLACE]: goodPost });
  assert.deepEqual(publishDuePosts(root, AFTER), { published: [PLACE], waiting: [] });

  assert.equal(read(root, `posts/${PLACE}`), goodPost);
  assert.equal(fs.existsSync(path.join(root, 'drafts', PLACE)), false);
  const page = read(root, 'posts.html');
  assert.ok(page.includes(`<a href="posts/${PLACE}">My post</a>`));
  assert.ok(page.includes('<span class="meta-item">4 Mar 2026</span>'));
  assert.ok(page.includes('<span class="meta-item">7 min read</span>'));
  assert.match(page, /post-card__desc">\s+What I learned\.\s+<\/p>/);
  assert.ok(page.indexOf(MARKER) < page.indexOf('My post'));
  assert.ok(page.indexOf('My post') < page.indexOf('Older posts'));
});

test('details are read however the heading is laid out', () => {
  const html = `<h1 class="big">Two
      lines</h1>
    <p class="article__meta"><span><time datetime="2026-03-14">14 March 2026</time></span> <span>12  min read</span></p>
    <meta name="description" content=" Spaces. " />`;
  assert.deepEqual(extractPostMeta(html), {
    title: 'Two lines',
    dateStr: '14 March 2026',
    readTime: '12',
    description: 'Spaces.',
  });
  assert.deepEqual(extractPostMeta('<p>Nothing here</p>'), { title: '', dateStr: '', readTime: '', description: '' });
});

test('a post is published from its exact time, and not before', (t) => {
  const root = makeSite(t, { [PLACE]: goodPost });
  const before = contents(root);
  assert.deepEqual(publishDuePosts(root, new Date('2026-03-04T09:29:59Z')), { published: [], waiting: [PLACE] });
  assert.deepEqual(contents(root), before);
  assert.deepEqual(publishDuePosts(root, new Date('2026-03-04T09:30:00Z')), { published: [PLACE], waiting: [] });
});

test('several due posts are listed newest first', (t) => {
  const later = '2026/03-march/2026-03-04-10-00-later.html';
  const root = makeSite(t, { [later]: goodPost.replace('My <em>post</em>', 'Later'), [PLACE]: goodPost });
  assert.deepEqual(publishDuePosts(root, AFTER).published, [PLACE, later]);
  const page = read(root, 'posts.html');
  assert.ok(page.indexOf('>Later</a>') < page.indexOf('>My post</a>'));
});

test('the order comes from the dates, not from the order of the folders', (t) => {
  // Computers don't all list folders in the same order, so hand them over back to front
  const october = '2025/10-october/2025-10-01-09-00-first.html';
  const january = '2026/01-january/2026-01-01-09-00-second.html';
  const root = makeSite(t, {
    [january]: goodPost.replace('4 Mar 2026', '1 Jan 2026'),
    [october]: goodPost.replace('4 Mar 2026', '1 Oct 2025'),
  });
  t.mock.method(fs, 'readdirSync', reversed(fs.readdirSync));
  assert.deepEqual(publishDuePosts(root, AFTER).published, [october, january]);
});

test('no drafts folder, or an empty one, is fine', (t) => {
  const root = makeSite(t, {});
  assert.deepEqual(publishDuePosts(root, AFTER), { published: [], waiting: [] });
  write(root, 'drafts/.gitkeep', '');
  assert.deepEqual(publishDuePosts(root, AFTER), { published: [], waiting: [] });
});

test('a draft with a bad name stops everything, even if another is ready', (t) => {
  const root = makeSite(t, { [PLACE]: goodPost, '2026/03-march/2026-03-01-no-time.html': goodPost });
  assertRefused(root, /2026-03-01-no-time\.html: the name must be a real date and time/);
});

test('a file that is not a page is refused, not skipped', (t) => {
  assertRefused(makeSite(t, { '2026/03-march/notes.md': 'Notes' }), /notes\.md: the name must be/);
});

test('a draft in the wrong folder is refused, because its links would break', (t) => {
  assertRefused(makeSite(t, { [NAME]: goodPost }), /it must be at drafts\/2026\/03-march\/2026-03-04-09-30-my-post/);
  assertRefused(makeSite(t, { [`2026/04-april/${NAME}`]: goodPost }), /it must be at drafts\/2026\/03-march/);
});

test('a live post is never overwritten', (t) => {
  const root = makeSite(t, { [PLACE]: goodPost });
  write(root, `posts/${PLACE}`, 'The live post');
  assertRefused(root, /a post with this name is already live/);
});

test('words left over from the template are refused', (t) => {
  for (const words of PLACEHOLDERS) {
    const root = makeSite(t, { [PLACE]: goodPost.replace('</body>', `${words}</body>`) });
    assertRefused(root, /from the template/);
  }
  const template = read(repo, 'post-template.html');
  const inTemplate = template.match(/POST_[A-Z_]+/g) ?? [];
  assert.deepEqual(new Set(inTemplate), new Set(PLACEHOLDERS.filter((words) => words.startsWith('POST_'))));
  for (const words of PLACEHOLDERS) assert.ok(template.includes(words), `the template no longer has ${words}`);
});

test('a missing detail is refused', (t) => {
  /** @type {[string, string, RegExp][]} */
  const cases = [
    ['<title>My post | Richard Lodder</title>', '', /it has no <title>/],
    ['My post | Richard Lodder', ' ', /it has no <title>/],
    ['<h1>My <em>post</em></h1>', '<h1> </h1>', /it has no <h1> heading/],
    ['content="What I learned."', 'content=" "', /it has no description/],
    ['7 min read', '', /details line has no reading time/],
    ['4 Mar 2026', '', /must show the date in its file name \(2026-03-04\)/],
    ['4 Mar 2026', '5 Mar 2026', /must show the date in its file name/],
    ['</head>', '', /it has no <\/head>/],
  ];
  for (const [from, to, message] of cases) {
    assert.ok(goodPost.includes(from));
    assertRefused(makeSite(t, { [PLACE]: goodPost.replace(from, to) }), message);
  }
});

test('every problem is reported at once', (t) => {
  const root = makeSite(t, { 'bad.html': goodPost, [PLACE]: goodPost.replace('7 min read', 'POST_DATE') });
  assertRefused(root, /bad\.html[\s\S]*POST_DATE[\s\S]*reading time/);
});

test('posts.html must have the marker exactly once', (t) => {
  const none = makeSite(t, { [PLACE]: goodPost });
  fs.writeFileSync(path.join(none, 'posts.html'), '<html></html>');
  assertRefused(none, /posts\.html must have this line once/);
  const two = makeSite(t, { [PLACE]: goodPost });
  fs.appendFileSync(path.join(two, 'posts.html'), MARKER);
  assertRefused(two, /posts\.html must have this line once/);
});

test('text from a post cannot add code to the Writing page', (t) => {
  // "$&" and "$'" have a special meaning when JavaScript replaces text
  const description = "<script>alert(1)</script> R&D, &pound;5 &amp; $& $'";
  const risky = goodPost.replace('What I learned.', () => description).replace('My <em>post</em>', 'Fish & chips');
  const root = makeSite(t, { [PLACE]: risky });
  publishDuePosts(root, AFTER);
  const page = read(root, 'posts.html');
  assert.ok(!page.includes('<script>'));
  assert.ok(page.includes("&lt;script&gt;alert(1)&lt;/script&gt; R&amp;D, &pound;5 &amp; $&amp; $'"));
  assert.ok(page.includes('>Fish &amp; chips</a>'));
});

test('codes already in the text are not escaped twice', () => {
  assert.equal(
    escapeHtml('&amp; &#39; &#x27; &pound; & &; "<b>"'),
    '&amp; &#39; &#x27; &pound; &amp; &amp;; &quot;&lt;b&gt;&quot;',
  );
});

test('details are read from the posts already on the site', () => {
  const folder = path.join(repo, 'posts');
  const files = fs.readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.html'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const meta = extractPostMeta(read(folder, file));
    for (const [detail, value] of Object.entries(meta)) assert.ok(value, `${file} has no ${detail}`);
  }
});

test('the command fails loudly on a problem, and --check changes nothing', (t) => {
  const run = (/** @type {string} */ cwd, /** @type {string[]} */ ...options) =>
    spawnSync(process.execPath, [script, ...options], { cwd, encoding: 'utf8' });

  const bad = run(makeSite(t, { 'bad.html': goodPost }));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was published[\s\S]*bad\.html/);

  const root = makeSite(t, { [PLACE]: goodPost });
  const before = contents(root);
  const check = run(root, '--check');
  assert.equal(check.status, 0);
  assert.match(check.stdout, /1 draft\(s\) checked/);
  assert.deepEqual(contents(root), before);

  const noMarker = makeSite(t, { [PLACE]: goodPost });
  fs.writeFileSync(path.join(noMarker, 'posts.html'), '<html></html>');
  const refused = run(noMarker, '--check');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /posts\.html must have this line once/);

  const publish = run(root);
  assert.equal(publish.status, 0);
  assert.match(publish.stdout, /Published: 2026\/03-march/);
  assert.match(run(root).stdout, /No posts are due/);
});

test('a published post gets its search details and a place in the sitemap', (t) => {
  const root = makeSite(t, { [PLACE]: goodPost });
  publishDuePosts(root, AFTER);
  updateSite(root);
  assert.match(read(root, `posts/${PLACE}`), /"datePublished": "2026-03-04"/);
  assert.match(read(root, 'sitemap.xml'), new RegExp(`posts/${PLACE}</loc>\\s*<lastmod>2026-03-04<`));
});
