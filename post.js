// Runs on every post: the contents list, the bar that shows how far through the post someone is, and the year.
{
  /** Fill in the contents list from the headings, and mark the section being read. @param {HTMLElement} contents */
  const listContents = (contents) => {
    const headings = document.querySelectorAll('.article__content h2');
    if (headings.length === 0) {
      if (contents.parentElement) contents.parentElement.style.display = 'none';
      return;
    }

    /** @type {Map<Element, HTMLAnchorElement>} */
    const links = new Map();
    headings.forEach((heading, i) => {
      heading.id ||= `section-${i}`;
      const link = document.createElement('a');
      link.className = 'toc__link';
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent;
      const item = document.createElement('li');
      item.className = 'toc__item';
      item.append(link);
      contents.append(item);
      links.set(heading, link);
    });

    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          links.forEach((link, heading) => link.classList.toggle('is-active', heading === entry.target));
        }
      },
      { rootMargin: '-100px 0px -66%' }, // The upper part of the screen, below the top edge
    );
    headings.forEach((heading) => watcher.observe(heading));
  };

  const contents = document.getElementById('tableOfContents'); // Some posts have their list written in the page
  if (contents) listContents(contents);

  const article = /** @type {HTMLElement} */ (document.querySelector('.article__content'));
  const bar = /** @type {HTMLElement} */ (document.querySelector('.reading-progress__bar'));
  const showProgress = () => {
    // Measured from the middle of the screen, which is about where people read
    const read = (window.scrollY - article.offsetTop + window.innerHeight / 2) / article.offsetHeight;
    bar.style.width = `${Math.min(Math.max(read * 100, 0), 100)}%`;
  };
  showProgress();
  addEventListener('scroll', showProgress);

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
}
