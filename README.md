# lodd193.github.io

Source for [richardlodder.com](https://richardlodder.com), Richard Lodder's portfolio and writing.

## Try it on your computer

The site is plain HTML, CSS and JavaScript, so there is nothing to build. From this folder, run `python -m http.server`, then open <http://localhost:8000>.

## Check a change

You need [Node.js](https://nodejs.org) 22 or newer. Set up once, then run both checks before you push:

```bash
npm ci
npm run check
npm test
```

`npm run check` looks at formatting (Prettier), likely mistakes (ESLint) and types (TypeScript, reading the comments above each function). `npm run format` fixes the formatting.

The one Python script has its own checks, for Python 3.13:

```bash
python -m venv .venv
source .venv/bin/activate   # on Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
ruff format --check
ruff check
mypy
pytest
```

GitHub runs all of these on every push (`.github/workflows/checks.yml`). Pushing to `main` publishes the site.

## Security policy

Every page starts with a content security policy, a tag that tells the browser to load code, styles, fonts and pictures from this site only. The one outside address is GoatCounter, which counts visits. To use anything else, change the policy in `pages.test.js` and on every page. `npm test` checks that they all match and that no page has code the policy would block. The daily publishing job runs the same check on drafts.

The policy can't do two things here: stop other sites from showing these pages in a frame, or report what it blocks. Both need a header from the server, and GitHub Pages doesn't let us set one.

## What is here

- `index.html`, `projects.html`, `about.html`: the main pages
- `posts.html` and `posts/`: archived posts. They keep their addresses, but no other page links to them
- `styles.css`, `script.js`, `fonts/`: the design: navy, light blue and white, with one main colour for each portfolio project page
- `projects/`: a page for each portfolio project that has one
- `pert-monte-carlo.html`: the PERT and Monte Carlo pictures, linked from About and the calculator guide. `scripts/monte_carlo_example.py` works out the dots
- `ai-governance.html`: how AI governance is handled in the projects
- `calculator.html`, `calculator-guide.html`, `calculator/`: the benefits calculator and its guide (see `calculator/README.md`)
- `explainers/`: the "AI in plain English" pages
- `posts/`: published posts (see `BLOG-WORKFLOW.md` to add one). `post.js` runs on each: the contents list and the reading bar
- `drafts/`: approved posts waiting for their date. They are public as soon as they are pushed (see `SCHEDULED_POSTS.md`)
- `visits.js`, `privacy.html`, `vendor/`: the visit counter, the page that explains it, and the copy of its script (see `vendor/README.md`)
- `scripts/check-scheduled-posts.js`: moves due drafts into `posts/` and adds them to the Writing page
- `scripts/update-seo.js`: writes `sitemap.xml` and each page's search and sharing tags (run daily, or by hand after adding a page)
- `robots.txt`: tells search engines where the sitemap is

Notes, templates, tests and settings are kept off the published site by `_config.yml`.
