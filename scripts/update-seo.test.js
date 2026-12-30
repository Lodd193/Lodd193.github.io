// Each test builds a small site in a temporary folder, so the real one is never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toIsoDate, updateSite } from './update-seo.js';

/** @typedef {import('node:test').TestContext} TestContext */

/** @type {(title: string, description: string, body?: string) => string} */
const page = (title, description, body = '') =>
  `<html>\n<head>\n  <title>${title}</title>\n  <meta name="description" content="${description}" />\n</head>\n<body>${body}</body>\n</html>\n`;

/** @type {(t: TestContext, files: Record<string, string>) => string} */
function makeSite(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

/** @type {(root: string, file: string) => string} */
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

/** The structured data in a page, as search engines read it. @type {(html: string) => any} */
const structuredData = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? 'null')?.['@graph'][0];

test('dates are read, and impossible ones are not', () => {
  assert.equal(toIsoDate('11 May 2026'), '2026-05-11');
  assert.equal(toIsoDate('Posted 3 January 2026, updated 4 Mar 2026'), '2026-01-03');
  for (const bad of ['30 Feb 2026', '45 Jan 2026', '3 Foo 2026', '3 Anf 2026', 'soon', '']) {
    assert.equal(toIsoDate(bad), null, bad);
  }
});

test('a second run changes nothing', (t) => {
  const root = makeSite(t, { 'index.html': page('Home', 'Welcome'), 'about.html': page('About', 'Me') });
  assert.deepEqual(updateSite(root), { checked: 2, changed: ['index.html', 'about.html'] });
  const [home, map] = [read(root, 'index.html'), read(root, 'sitemap.xml')];
  assert.deepEqual(updateSite(root), { checked: 2, changed: [] });
  assert.equal(read(root, 'index.html'), home);
  assert.equal(read(root, 'sitemap.xml'), map);
});

test('the sitemap lists published pages only, with home first', (t) => {
  const text = page('A page', 'Words');
  const root = makeSite(t, {
    'about.html': text,
    'index.html': text,
    'explainers/index.html': text,
    'drafts/hidden.html': text,
    'node_modules/thing/readme.html': text,
    '404.html': text,
    'post-template.html': text,
    'no-title.html': '<html><head></head></html>',
    'no-description.html': '<html><head><title>Words</title></head></html>',
  });
  updateSite(root);
  const addresses = [...read(root, 'sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(addresses, [
    'https://richardlodder.com/',
    'https://richardlodder.com/about.html',
    'https://richardlodder.com/explainers/',
  ]);
  assert.equal(read(root, 'drafts/hidden.html'), text);
});

test('Home and About say who the site is by, and other pages do not', (t) => {
  const text = page(' A page | Healthcare ', ' Words ');
  const root = makeSite(t, { 'index.html': text, 'about.html': text, 'projects.html': text });
  updateSite(root);
  const about = structuredData(read(root, 'about.html'));
  assert.equal(about['@type'], 'ProfilePage');
  assert.equal(about.mainEntity.name, 'Richard Lodder');
  assert.equal(structuredData(read(root, 'index.html'))['@type'], 'WebSite');
  assert.match(read(root, 'index.html'), /"sameAs"/);
  assert.ok(read(root, 'index.html').includes('<meta property="og:title" content="A page | Healthcare" />'));

  const projects = read(root, 'projects.html');
  assert.equal(structuredData(projects), undefined);
  assert.ok(projects.includes('<link rel="canonical" href="https://richardlodder.com/projects.html" />'));
  assert.ok(projects.includes('<meta property="og:title" content="A page | Richard Lodder" />'));
  assert.ok(projects.includes('<meta property="og:description" content="Words" />'));
  assert.ok(
    projects.includes('<meta property="og:image" content="https://richardlodder.com/images/share-card.jpg" />'),
  );
});

test('a post is described by its own title and both its dates', (t) => {
  const details = '<p class="article__meta"><span>3 Jan 2026</span> <span>Updated 5 Feb 2026</span></p>';
  const file = 'posts/2026/01-january/first.html';
  const root = makeSite(t, { [file]: page('Fish &amp; chips | Richard Lodder', 'Say &quot;hello&quot;', details) });
  updateSite(root);
  const html = read(root, file);
  assert.ok(html.includes('<meta property="og:type" content="article" />'));
  assert.ok(html.includes('<meta property="og:title" content="Fish &amp; chips" />'));
  const post = structuredData(html);
  assert.equal(post.headline, 'Fish & chips');
  assert.equal(post.description, 'Say "hello"');
  assert.equal(post.datePublished, '2026-01-03');
  assert.equal(post.dateModified, '2026-02-05');
  assert.match(read(root, 'sitemap.xml'), /<lastmod>2026-02-05<\/lastmod>/);
});

test('a title cannot close the script tag early', (t) => {
  const root = makeSite(t, { 'posts/a.html': page('Using &lt;/script&gt; | Richard Lodder', 'Words') });
  updateSite(root);
  assert.equal(structuredData(read(root, 'posts/a.html')).headline, 'Using </script>');
});

test('a page with half of the tags block stops the run', (t) => {
  const half = page('Home', 'Welcome').replace('</head>', '  <!-- /SEO -->\n</head>');
  assert.throws(() => updateSite(makeSite(t, { 'index.html': half })), /only one of the two SEO comments/);
});

test('a page with nowhere to put the tags stops the run', (t) => {
  const root = makeSite(t, { 'index.html': page('Home', 'Welcome').replace('</head>', '') });
  assert.throws(() => updateSite(root), /index\.html has no <\/head>/);
});

test('the command updates the folder it is run from', (t) => {
  const root = makeSite(t, { 'index.html': page('Home', 'Welcome') });
  const script = fileURLToPath(new URL('update-seo.js', import.meta.url));
  const run = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /Checked 1 pages, updated 1/);
  assert.match(read(root, 'sitemap.xml'), /<loc>https:\/\/richardlodder\.com\/<\/loc>/);
});
