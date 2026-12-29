# Adding a post

Use these steps to publish a post straight away. To publish one later, see `SCHEDULED_POSTS.md`.

Pushing to `main` puts a change on the live site, and this repository is public. Get the final words approved first.

1. Copy `post-template.html` to the folder for the month, such as `posts/2027/01-january/2027-01-07-my-new-post.html`.
2. Replace every placeholder:

   | Placeholder | What to write |
   |---|---|
   | `POST_TITLE` | The title |
   | `POST_DATE` | The date, such as 7 Jan 2027 |
   | `POST_READ_TIME` | The reading time in minutes |
   | `POST_CATEGORY` | One of Shipping, Learning, Building, Milestone |
   | `POST_DESCRIPTION` | One sentence, shown in search results and link previews |
   | `POST_LEAD_PARAGRAPH` | The opening paragraph |

3. Write the post. Use `<h2>` for section headings, because the contents list is made from them. Keep the security policy at the top of the template: it stops the browser running code written inside a page, so any script or `<style>` block needs its own file.
4. Add a card to `posts.html`, just below the comment "Add new posts here in reverse chronological order":

   ```html
        <article class="post-card">
          <h3>
            <a href="posts/2027/01-january/2027-01-07-my-new-post.html">The title</a>
          </h3>
          <p class="post-card__meta">
            <span class="meta-item">7 Jan 2027</span>
            <span class="meta-item">5 min read</span>
          </p>
          <p class="post-card__desc">
            The description.
          </p>
        </article>
   ```

5. Update `sitemap.xml` and the search and sharing tags:

   ```bash
   node scripts/update-seo.js
   ```

   If you forget, the daily job does it for you.

6. Look at the post on your computer (see `README.md`), then commit it and push to `main`.
