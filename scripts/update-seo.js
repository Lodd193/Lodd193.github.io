// Keeps the search and sharing details up to date on every published page.
//
// Run it from the top folder of the repository after adding or renaming a page:
//   node scripts/update-seo.js
//
// It reads each page's own title and description, then writes:
//   - a block of tags in the page's <head>, between the two SEO comments below
//   - sitemap.xml, the list of pages for search engines
//
// Running it twice changes nothing the second time. The daily publishing
// workflow also runs it, so scheduled posts are covered.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * What the site needs to know about one page.
 * @typedef {{
 *   page: string, html: string, url: string, title: string, description: string, isPost: boolean,
 *   published?: string | null, modified?: string | null,
 * }} PageInfo
 */

const SITE_URL = 'https://richardlodder.com';
const SITE_NAME = 'Richard Lodder';
const PERSON_ID = `${SITE_URL}/#richard-lodder`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const SHARE_IMAGE = {
  url: `${SITE_URL}/images/share-card.jpg`,
  width: 1200,
  height: 630,
  alt: 'Richard Lodder, MBA, MSc, PG Dip. I lead healthcare transformation and NHS services. I also build AI agents and automation.',
};

// Only facts that are already on the site belong here.
const PERSON = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: 'Richard Lodder',
  honorificSuffix: 'MBA, MSc, PG Dip',
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/images/rich-relaxed.jpg`,
  description: 'Leads healthcare transformation and NHS services. Builds AI tools.',
  alumniOf: [
    { '@type': 'CollegeOrUniversity', name: 'University of Wolverhampton' },
    { '@type': 'CollegeOrUniversity', name: 'Manchester Metropolitan University' },
  ],
  knowsAbout: [
    'Healthcare transformation',
    'Programme management',
    'Benefits realisation',
    'AI governance',
    'AI agents',
    'Retrieval-augmented generation (RAG)',
    'Natural language processing (NLP)',
    'Machine learning',
    'Python',
  ],
  sameAs: ['https://www.linkedin.com/in/richard-l-8359041b6/', 'https://github.com/Lodd193'],
};

const START = '<!-- SEO: written by scripts/update-seo.js, do not edit by hand -->';
const END = '<!-- /SEO -->';

// Folders and pages that are not published on the site (see _config.yml), and the
// "page not found" page, which search engines should not list
const SKIP = new Set(['drafts', 'scripts', 'node_modules', 'post-template.html', '404.html']);

/**
 * Every published page, as a path from the top folder of the site.
 * @param {string} root
 * @param {string} [dir] the folder to look in, as a path from `root`
 * @returns {string[]}
 */
function findPages(root, dir = '') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name) || /^[._]/.test(entry.name)) return [];
    const page = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return findPages(root, page);
    return page.endsWith('.html') ? [page] : [];
  });
}

/**
 * The page's address on the live site.
 * @param {string} page
 */
function pageUrl(page) {
  // A folder's own page is known by the folder's address, so "explainers/index.html" is "explainers/"
  const address = page.replace(/(^|\/)index\.html$/, '$1');
  return `${SITE_URL}/${address.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * Finds the first date in some text, so "11 May 2026" becomes "2026-05-11". `null` if there isn't a real one.
 * @param {string} text
 * @returns {string | null}
 */
export function toIsoDate(text) {
  const match = text.match(/(\d{1,2}) ([A-Z][a-z]{2})[a-z]* (\d{4})/);
  if (!match) return null;
  const month = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(match[2]) / 3 + 1;
  if (!Number.isInteger(month) || month < 1) return null;
  const iso = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  // JavaScript reads 30 February as 2 March, so check that the date comes back unchanged
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

/**
 * The published date comes first in a post's details line. "Rewritten" or
 * "Updated" followed by a date gives the date it was last changed.
 * @param {string} html
 * @returns {{ published?: string | null, modified?: string | null }}
 */
function postDates(html) {
  const line = html.match(/<p class="article__meta">([\s\S]*?)<\/p>/);
  if (!line) return {};
  const text = line[1].replace(/<[^>]+>/g, ' ');
  const changed = text.match(/(?:Rewritten|Updated)\s+(\d{1,2} [A-Za-z]+ \d{4})/);
  const published = toIsoDate(text);
  return { published, modified: changed ? toIsoDate(changed[1]) : published };
}

/**
 * Reads one page. Returns `null` for a page with no title or description.
 * @param {string} root
 * @param {string} page
 * @returns {PageInfo | null}
 */
function readPage(root, page) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/);
  const description = html.match(/<meta name="description" content="([^"]*)"/);
  if (!title || !description) {
    // Skipped, not fatal, so one unfinished page can't stop the others being published
    console.warn(`Skipped ${page}: it needs a title and a description`);
    return null;
  }
  return {
    page,
    html,
    url: pageUrl(page),
    title: title[1].trim(),
    description: description[1].trim(),
    isPost: page.startsWith('posts/'),
    ...(page.startsWith('posts/') ? postDates(html) : {}),
  };
}

/**
 * The titles and descriptions are already escaped for HTML; structured data needs plain text.
 * @param {string} text
 */
function plain(text) {
  /** @type {Record<string, string>} */
  const entities = { '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&amp;': '&' };
  return text.replace(/&(?:quot|#39|lt|gt|nbsp|amp);/g, (entity) => entities[entity]);
}

/** The title without the site's name. @param {PageInfo} info */
const shortTitle = (info) => info.title.split(' | ')[0];

/**
 * The facts search engines read, for the pages that have some.
 * @param {PageInfo} info
 * @returns {object[]}
 */
function structuredData(info) {
  const website = {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    inLanguage: 'en-GB',
    publisher: { '@id': PERSON_ID },
  };
  if (info.page === 'index.html') return [website, PERSON];
  if (info.page === 'about.html') {
    return [
      {
        '@type': 'ProfilePage',
        '@id': info.url,
        url: info.url,
        name: plain(info.title),
        inLanguage: 'en-GB',
        mainEntity: PERSON,
      },
    ];
  }
  if (info.isPost) {
    return [
      {
        '@type': 'BlogPosting',
        headline: plain(shortTitle(info)),
        description: plain(info.description),
        url: info.url,
        mainEntityOfPage: info.url,
        image: SHARE_IMAGE.url,
        ...(info.published && { datePublished: info.published, dateModified: info.modified }),
        inLanguage: 'en-GB',
        author: { '@type': 'Person', '@id': PERSON_ID, name: PERSON.name, url: `${SITE_URL}/about.html` },
      },
    ];
  }
  return [];
}

/**
 * The tags for one page, with the comments around them.
 * @param {PageInfo} info
 */
function seoBlock(info) {
  // Posts are shared under their own title. Other inner pages add the name, because "About" alone says little.
  let shareTitle = info.title;
  if (info.isPost) shareTitle = shortTitle(info);
  else if (info.page !== 'index.html') shareTitle = `${shortTitle(info)} | ${SITE_NAME}`;
  const lines = [
    START,
    `<link rel="canonical" href="${info.url}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    '<meta property="og:locale" content="en_GB" />',
    `<meta property="og:type" content="${info.isPost ? 'article' : 'website'}" />`,
    `<meta property="og:title" content="${shareTitle.replace(/"/g, '&quot;')}" />`,
    `<meta property="og:description" content="${info.description}" />`,
    `<meta property="og:url" content="${info.url}" />`,
    `<meta property="og:image" content="${SHARE_IMAGE.url}" />`,
    `<meta property="og:image:width" content="${SHARE_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${SHARE_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${SHARE_IMAGE.alt}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ];
  const data = structuredData(info);
  if (data.length) {
    // "<" is escaped so that text in a title can never close the script tag early
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': data }, null, 2).replace(/</g, '\\u003c');
    lines.push('<script type="application/ld+json">', ...json.split('\n'), '</script>');
  }
  lines.push(END);
  return lines.map((line) => `  ${line}`).join('\n');
}

/**
 * Writes a page's tags. Returns true if that changed the file.
 * @param {string} root
 * @param {PageInfo} info
 */
function updatePage(root, info) {
  const from = info.html.indexOf(START);
  const to = info.html.indexOf(END);
  if ((from === -1) !== (to === -1)) throw new Error(`${info.page} has only one of the two SEO comments`);
  const eol = info.html.includes('\r\n') ? '\r\n' : '\n';
  const block = seoBlock(info).replace(/\n/g, eol);

  let updated;
  if (from !== -1) {
    updated = info.html.slice(0, from) + block.trimStart() + info.html.slice(to + END.length);
  } else {
    if (!info.html.includes('</head>')) throw new Error(`${info.page} has no </head>`);
    updated = info.html.replace('</head>', () => `${block}${eol}</head>`);
  }
  if (updated === info.html) return false;
  fs.writeFileSync(path.join(root, info.page), updated, 'utf8');
  return true;
}

/** @param {PageInfo[]} pages */
function sitemap(pages) {
  const entries = pages.map(({ url, modified }) => {
    const date = modified ? `\n    <lastmod>${modified}</lastmod>` : '';
    return `  <url>\n    <loc>${url}</loc>${date}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

/**
 * Updates every page and sitemap.xml.
 * @param {string} root the top folder of the site
 * @returns {{ checked: number, changed: string[] }}
 */
export function updateSite(root) {
  const pages = findPages(root)
    .sort()
    .map((page) => readPage(root, page))
    .filter((info) => info !== null);
  // Home first, then the rest in alphabetical order
  pages.sort((a, b) => Number(b.page === 'index.html') - Number(a.page === 'index.html'));
  const changed = pages.filter((info) => updatePage(root, info)).map((info) => info.page);
  fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap(pages), 'utf8');
  return { checked: pages.length, changed };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { checked, changed } = updateSite('.');
  console.log(`Checked ${checked} pages, updated ${changed.length}, wrote sitemap.xml`);
}
