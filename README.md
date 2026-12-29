# lodd193.github.io

Source for [richardlodder.com](https://richardlodder.com), Richard Lodder's portfolio and writing.

- `index.html`, `projects.html`, `posts.html`, `about.html`: the main pages
- `styles.css`, `script.js`, `fonts/`: the design: navy, light blue and white, with one main colour for each portfolio project page
- `projects/`: one page for each of the five portfolio projects
- `pert-monte-carlo.html`: the PERT and Monte Carlo pictures, linked from Home and the calculator guide
- `ai-governance.html`: how AI governance is handled in the projects, linked from Home and About
- `calculator.html`, `calculator-guide.html`, `calculator/`: the benefits calculator and its guide (see `calculator/README.md`)
- `explainers/`: the "AI in plain English" pages, linked from the Writing page
- `posts/`: published posts
- `drafts/`: scheduled posts, published daily by `.github/workflows/publish-scheduled-posts.yml`
- `scripts/check-scheduled-posts.js`: moves due drafts into `posts/` and adds them to the Writing page
- `scripts/update-seo.js`: writes `sitemap.xml` and each page's search and sharing tags (run daily, or by hand after adding a page)
- `robots.txt`: tells search engines where the sitemap is

Planning notes and templates in the repo root are excluded from the published site by `_config.yml`.
