# Scheduled posts

A post in `drafts/` is published by a daily job once its date and time have passed.

## Drafts are public

This repository is public. Anyone can read a file in `drafts/` on GitHub as soon as it is pushed, on any branch. `_config.yml` only keeps drafts off richardlodder.com.

So a post goes into `drafts/` only after Rich has approved its final words. Keep anything unapproved out of the repository.

## Schedule a post

1. Copy `post-template.html` and write the post. Get the final words approved before you add the file here.
2. Save it with its date and time in the name, in the folder for that month:

   ```
   drafts/2027/01-january/2027-01-07-19-00-my-new-post.html
   ```

   The name is `YYYY-MM-DD-HH-MM-title.html`. The title uses small letters, numbers and hyphens.

3. Put any pictures in `images/`, not in `drafts/`. Anything in `drafts/` that isn't a post stops the job until it is moved.
4. Check it, then commit and push it:

   ```bash
   node scripts/check-scheduled-posts.js --check
   npm test
   ```

## When it is published

- The job runs once a day at 07:05 UTC. GitHub can start it several hours late. The time in the file name is the earliest the post can appear, not the exact time.
- Times are in UTC. In summer, UK time is one hour ahead: for 9am in July, write `08-00`.
- To publish a post that is due without waiting, open the **Actions** tab on GitHub, choose **Publish Scheduled Posts**, then **Run workflow** on `main`.
- GitHub turns off scheduled jobs in a public repository after 60 days with no activity. If that happens, turn the job back on in the **Actions** tab.

## What the job does

1. Runs every test, and stops if one fails. The tests also check that each page and draft has the security policy.
2. Checks every draft, including those that aren't due yet. If one has a problem, it publishes nothing.
3. Moves each due post from `drafts/` to `posts/` and adds it to the top of the list on the Writing page.
4. Updates `sitemap.xml` and each page's search and sharing tags.
5. Commits the changed pages and pushes them, which puts them on the live site.

## What a draft needs

The job refuses a draft if:

- its name or folder doesn't match the form above, or its date is impossible
- a live post already has the same name
- it still has words from the template, such as `POST_TITLE`
- it has no title, heading, description or reading time
- the date it shows isn't the date in its file name
- it doesn't have the security policy from `post-template.html`, or it has code or styles that the policy would block.

## If a post doesn't appear

Look at the latest run in the **Actions** tab. If it failed, the log lists every problem to fix. If it passed, the post wasn't due yet.
