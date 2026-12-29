const fs = require('fs');
const path = require('path');

// Parse date from filename: YYYY-MM-DD-HH-MM-title.html
function parseScheduledDate(filename) {
  const match = filename.match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})-/);
  if (!match) return null;

  const [, year, month, day, hour, minute] = match;
  return new Date(year, month - 1, day, hour, minute);
}

// Extract post metadata from HTML file
function extractPostMeta(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const strip = (t) =>
    t
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const title = titleMatch ? strip(titleMatch[1]) : 'Untitled Post';

  // Date: <time> element, else the first "DD Mon YYYY" in the article meta line
  const timeMatch = html.match(/<time datetime="[^"]+">([^<]+)<\/time>/);
  const metaLine = html.match(/<p class="article__meta">([\s\S]*?)<\/p>/);
  const metaDate = metaLine ? metaLine[1].match(/\d{1,2} [A-Z][a-z]{2,8} \d{4}/) : null;
  const dateStr = timeMatch ? timeMatch[1].trim() : metaDate ? metaDate[0] : '';

  const readTimeMatch = html.match(/(\d+)\s*min read/);
  const readTime = readTimeMatch ? readTimeMatch[1] : '5';

  // Summary: meta description, then the article lead. Never fall back to any <p> (that picked up the footer).
  const metaDesc = html.match(/<meta name="description" content="([^"]*)"/);
  const leadMatch = html.match(/<p class="article__lead"[^>]*>([\s\S]*?)<\/p>/);
  const description = metaDesc ? metaDesc[1].trim() : leadMatch ? strip(leadMatch[1]) : '';

  return { title, dateStr, readTime, description };
}

function postCard(postPath, meta, indent) {
  return [
    `${indent}<article class="post-card">`,
    `${indent}  <h3>`,
    `${indent}    <a href="${postPath}">${meta.title}</a>`,
    `${indent}  </h3>`,
    `${indent}  <p class="post-card__meta">`,
    `${indent}    <span class="meta-item">${meta.dateStr}</span>`,
    `${indent}    <span class="meta-item">${meta.readTime} min read</span>`,
    `${indent}  </p>`,
    `${indent}  <p class="post-card__desc">`,
    `${indent}    ${meta.description}`,
    `${indent}  </p>`,
    `${indent}</article>`,
  ].join('\n');
}

// Update posts.html with new post (newest first, after the marker)
function updatePostsPage(postPath, meta) {
  const postsHtml = fs.readFileSync('posts.html', 'utf8');
  const insertMarker = '<!-- Add new posts here in reverse chronological order -->';
  const updated = postsHtml.replace(insertMarker, insertMarker + '\n' + postCard(postPath, meta, '        '));
  fs.writeFileSync('posts.html', updated, 'utf8');
}

// Main function
function checkAndPublishPosts() {
  const now = new Date();
  console.log(`Checking for scheduled posts at ${now.toISOString()}`);

  const draftsDir = 'drafts';
  if (!fs.existsSync(draftsDir)) {
    console.log('No drafts directory found');
    return;
  }

  let publishedCount = 0;

  // Recursively search for HTML files in drafts
  function searchDrafts(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        searchDrafts(fullPath);
      } else if (entry.name.endsWith('.html')) {
        const scheduledDate = parseScheduledDate(entry.name);

        if (scheduledDate && scheduledDate <= now) {
          console.log(`✅ Publishing: ${entry.name} (scheduled for ${scheduledDate.toISOString()})`);

          // Determine destination path
          const relativePath = path.relative(draftsDir, fullPath);
          const destPath = path.join('posts', relativePath);
          const destDir = path.dirname(destPath);

          // Create destination directory if needed
          if (!fs.existsSync(destDir)) {
            fs.mkdirSync(destDir, { recursive: true });
          }

          // Move file
          fs.renameSync(fullPath, destPath);

          // Extract metadata
          const meta = extractPostMeta(destPath);

          // Add it to the Writing page
          const webPath = destPath.replace(/\\/g, '/');
          updatePostsPage(webPath, meta);

          publishedCount++;
          console.log(`  📝 Updated posts.html`);
        } else if (scheduledDate) {
          console.log(`⏳ Not yet: ${entry.name} (scheduled for ${scheduledDate.toISOString()})`);
        }
      }
    }
  }

  searchDrafts(draftsDir);

  if (publishedCount === 0) {
    console.log('No posts ready to publish');
  } else {
    console.log(`\n🎉 Published ${publishedCount} post(s)`);
  }
}

checkAndPublishPosts();
