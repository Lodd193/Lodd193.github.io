// The "Share this page" button at the end of each guide and post.
// It opens the device's own share menu. Where there isn't one, it copies the link instead.
// The button is hidden in the HTML and shown from here, so nobody sees it without JavaScript.

const shareBox = /** @type {HTMLElement} */ (document.querySelector('.share'));
const shareButton = /** @type {HTMLButtonElement} */ (shareBox.querySelector('button'));
// Screen readers read this out when it changes
const shareMessage = /** @type {HTMLElement} */ (shareBox.querySelector('[role="status"]'));

// The page's official address, without anything extra that was in the visitor's address bar
/** @type {HTMLLinkElement | null} */
const canonicalLink = document.querySelector('link[rel="canonical"]');
const pageLink = canonicalLink?.href ?? location.href;

async function copyLink() {
  try {
    await navigator.clipboard.writeText(pageLink);
    shareMessage.textContent = 'Link copied';
  } catch {
    shareMessage.textContent = `Couldn't copy the link. Here it is: ${pageLink}`;
  }
}

shareButton.addEventListener('click', async () => {
  shareMessage.textContent = '';
  if (!navigator.share) return copyLink();
  try {
    await navigator.share({ title: document.querySelector('h1')?.textContent.trim(), url: pageLink });
  } catch (error) {
    // AbortError means the visitor closed the share menu, so there is nothing to do
    const closedByVisitor = error instanceof Error && error.name === 'AbortError';
    if (!closedByVisitor) await copyLink();
  }
});

shareBox.hidden = false;
