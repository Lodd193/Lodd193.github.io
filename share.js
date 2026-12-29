// The "Share this page" button at the end of each guide and post.
// It opens the device's own share menu. Where there isn't one, it copies the link instead.
// The button is hidden in the HTML and shown from here, so nobody sees it without JavaScript.

const shareBox = document.querySelector('.share');
const shareButton = shareBox.querySelector('button');
const shareMessage = shareBox.querySelector('[role="status"]'); // screen readers read this out when it changes

// The page's official address, without anything extra that was in the visitor's address bar
const pageLink = document.querySelector('link[rel="canonical"]')?.href ?? location.href;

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
    await navigator.share({ title: document.querySelector('h1').textContent.trim(), url: pageLink });
  } catch (error) {
    // AbortError means the visitor closed the share menu, so there is nothing to do
    if (error.name !== 'AbortError') await copyLink();
  }
});

shareBox.hidden = false;
