// Publishes the posts in drafts/ whose time has come. The daily workflow runs it.
//
//   node scripts/check-scheduled-posts.js           moves due posts to posts/ and lists them on posts.html
//   node scripts/check-scheduled-posts.js --check   only checks the drafts and posts.html, and changes nothing
//
// Every draft is checked before anything is moved. If one has a problem, nothing is
// published and the script fails, so the workflow stops before it changes the live site.
// The rules for a draft are in SCHEDULED_POSTS.md.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toIsoDate } from './update-seo.js';

/** @typedef {{ title: string, dateStr: string, readTime: string, description: string }} PostMeta */
/** @typedef {{ file: string, date: Date, html: string, meta: PostMeta }} Draft */

const MARKER = '<!-- Add new posts here in reverse chronological order -->';

// Words that post-template.html holds until someone writes the post
export const PLACEHOLDERS = [
  'POST_TITLE',
  'POST_DATE',
  'POST_READ_TIME',
  'POST_CATEGORY',
  'POST_DESCRIPTION',
  'POST_LEAD_PARAGRAPH',
  '<h2>Section heading</h2>',
  'Your content here...',
];

/**
 * Reads the publishing time (UTC) from a name such as 2026-01-07-19-00-my-post.html.
 * @param {string} filename
 * @returns {Date | null} `null` if the name is in another form, or the time is impossible
 */
export function parseScheduledDate(filename) {
  const match = filename.match(/^(\d{4}-\d{2}-\d{2})-(\d{2})-(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.html$/);
  if (!match) return null;
  const iso = `${match[1]}T${match[2]}:${match[3]}:00.000Z`;
  const date = new Date(iso);
  // JavaScript reads 30 February as 2 March, so check that the time comes back unchanged
  return !Number.isNaN(date.getTime()) && date.toISOString() === iso ? date : null;
}

/**
 * The folder a post belongs in, such as 2026/01-january. Links in a post only work from there.
 * @param {Date} date
 */
function folderFor(date) {
  const name = date.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' }).toLowerCase();
  return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}-${name}`;
}

/** @param {string} html */
const stripTags = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Finds what the Writing page shows about a post. A detail that isn't there comes back empty.
 * @param {string} html
 * @returns {PostMeta}
 */
export function extractPostMeta(html) {
  const metaLine = html.match(/<p class="article__meta">([\s\S]*?)<\/p>/)?.[1] ?? '';
  return {
    title: stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ''),
    dateStr: metaLine.match(/\d{1,2} [A-Z][a-z]{2,8} \d{4}/)?.[0] ?? '',
    readTime: metaLine.match(/(\d+)\s*min read/)?.[1] ?? '',
    description: (html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '').trim(),
  };
}

/**
 * Makes text safe to put in a page. Codes that are already there, such as &amp;, are kept.
 * @param {string} text
 */
export function escapeHtml(text) {
  return text
    .replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * The card for a post on the Writing page.
 * @param {string} postPath
 * @param {PostMeta} meta
 */
export function postCard(postPath, meta) {
  return `        <article class="post-card">
          <h3>
            <a href="${escapeHtml(postPath)}">${escapeHtml(meta.title)}</a>
          </h3>
          <p class="post-card__meta">
            <span class="meta-item">${escapeHtml(meta.dateStr)}</span>
            <span class="meta-item">${escapeHtml(meta.readTime)} min read</span>
          </p>
          <p class="post-card__desc">
            ${escapeHtml(meta.description)}
          </p>
        </article>`;
}

/**
 * Checks what a draft says. Returns the problems in plain words.
 * @param {string} html
 * @param {PostMeta} meta
 * @param {Date} date when it is due
 * @returns {string[]}
 */
function findContentProblems(html, meta, date) {
  const problems = PLACEHOLDERS.filter((words) => html.includes(words)).map(
    (words) => `it still has "${words}" from the template`,
  );
  if (!stripTags(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')) problems.push('it has no <title>');
  if (!meta.title) problems.push('it has no <h1> heading');
  if (!meta.description) problems.push('it has no description');
  if (!meta.readTime) problems.push('its details line has no reading time, such as "5 min read"');
  if (!html.includes('</head>')) problems.push('it has no </head>');

  const due = date.toISOString().slice(0, 10);
  if (toIsoDate(meta.dateStr) !== due) {
    problems.push(`its details line must show the date in its file name (${due}), written like 7 Jan 2026`);
  }
  return problems;
}

/**
 * Reads and checks every draft. Throws one error that lists every problem found.
 * @param {string} root the top folder of the site
 * @returns {Draft[]} the drafts, oldest first
 */
export function readDrafts(root) {
  const draftsDir = path.join(root, 'drafts');
  if (!fs.existsSync(draftsDir)) return [];

  /** @type {string[]} */
  const problems = [];
  /** @type {Draft[]} */
  const drafts = [];

  for (const entry of fs.readdirSync(draftsDir, { recursive: true, withFileTypes: true })) {
    // Computers add hidden files of their own, such as .DS_Store
    if (entry.isDirectory() || entry.name.startsWith('.')) continue;
    const fullPath = path.join(entry.parentPath, entry.name);
    const file = path.relative(draftsDir, fullPath).replaceAll('\\', '/');

    const date = parseScheduledDate(entry.name);
    if (!date) {
      problems.push(`${file}: the name must be a real date and time, then a title: YYYY-MM-DD-HH-MM-my-title.html`);
      continue;
    }
    const expected = `${folderFor(date)}/${entry.name}`;
    if (file !== expected) problems.push(`${file}: it must be at drafts/${expected}`);
    if (fs.existsSync(path.join(root, 'posts', file))) problems.push(`${file}: a post with this name is already live`);

    const html = fs.readFileSync(fullPath, 'utf8');
    const meta = extractPostMeta(html);
    problems.push(...findContentProblems(html, meta, date).map((problem) => `${file}: ${problem}`));
    drafts.push({ file, date, html, meta });
  }

  if (problems.length > 0) throw new Error(`Nothing was published. Fix these first:\n- ${problems.join('\n- ')}`);
  return drafts.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Splits the Writing page at the place where new posts go.
 * @param {string} root the top folder of the site
 * @returns {string[]} the text before and after the marker
 */
function splitWritingPage(root) {
  const parts = fs.readFileSync(path.join(root, 'posts.html'), 'utf8').split(MARKER);
  if (parts.length !== 2) {
    throw new Error(`Nothing was published. posts.html must have this line once: ${MARKER}`);
  }
  return parts;
}

/**
 * Moves the due drafts to posts/ and lists them on the Writing page, newest first.
 * @param {string} root the top folder of the site
 * @param {Date} now
 * @returns {{ published: string[], waiting: string[] }} paths inside drafts/
 */
export function publishDuePosts(root, now) {
  const drafts = readDrafts(root);
  const due = drafts.filter(({ date }) => date <= now);
  const waiting = drafts.filter(({ date }) => date > now);
  const result = { published: due.map(({ file }) => file), waiting: waiting.map(({ file }) => file) };
  if (due.length === 0) return result;

  const [before, after] = splitWritingPage(root);
  const cards = due.map(({ file, meta }) => postCard(`posts/${file}`, meta)).reverse();
  for (const { file } of due) {
    const target = path.join(root, 'posts', file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(path.join(root, 'drafts', file), target);
  }
  fs.writeFileSync(path.join(root, 'posts.html'), `${before}${MARKER}\n${cards.join('\n')}${after}`, 'utf8');
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    if (process.argv.includes('--check')) {
      splitWritingPage('.');
      console.log(`${readDrafts('.').length} draft(s) checked, no problems found`);
    } else {
      const { published, waiting } = publishDuePosts('.', new Date());
      for (const file of published) console.log(`Published: ${file}`);
      for (const file of waiting) console.log(`Not due yet: ${file}`);
      if (published.length === 0) console.log('No posts are due');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
