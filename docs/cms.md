# The site editor (Sveltia CMS)

People edit the website at **https://edit.utahcancer.com**. The editor is
[Sveltia CMS](https://sveltiacms.app), an open-source CMS that saves straight to this
Git repository. Sign-in is handled by its companion,
[Sveltia CMS Additions](https://github.com/sveltia/sveltia-cms-additions). Editors need only a
username and password, not a GitHub account, and there is no limit on how many you add.
Both run on one Cloudflare Worker, sized for the Workers Free plan. There is no database or
server to look after.

```text
edit.utahcancer.com (Cloudflare Worker)
  ├─ the editor's page          cms/public + the @sveltia/cms package
  └─ sign-in, users, audit log  the @sveltia/cms-additions package
        │  saves as commits to main, through its own GitHub App
        ▼
content/*.json  ──►  .github/workflows/pages.yml  ──►  utahcancer.com
```

A guide for the people who edit is in [editor-guide.md](editor-guide.md).

## Files

| File | What it does |
| --- | --- |
| `cms/public/config/site.yml` | Repository, uploads, and general settings |
| `cms/public/config/news-and-jobs.yml` | Jobs, events, podcast episodes, news |
| `cms/public/config/people-and-places.yml` | Providers, clinics, cancer types, leaders, trials, policies, and so on |
| `cms/public/config/pages.yml` | Text and photos of each page |
| `cms/public/page-text.js` | Our one custom field, for text stored as HTML with layout and icons |
| `cms/public/admin.js` | Starts the editor. Anywhere but the live address it saves to the `cms-test` branch |
| `cms/public/_headers` | Security headers, including the Content Security Policy |
| `cms/wrangler.jsonc`, `cms/src/index.js` | The Cloudflare Worker |

## Run it on your computer

```sh
npm --prefix cms ci
npm run cms
```

Open http://localhost:8787 in Chrome or Edge, choose **Work with Local Repository**, and select
this repository's folder. Saving changes the files on your disk; nothing is committed or
published. Run `npm run dev` beside it to see the result.

## Common changes

- **A new editable text on a page:** add `edit.text("key", "Default")` to the view, the key and
  text to `sections` in `content/pages/<page>.json`, and a field with that name to `pages.yml`.
  `npm test` fails if a field in `pages.yml` has no content or isn't used by its template.
- **A new field on a record:** add it to the collection's `fields`. Properties of a record that
  aren't in the configuration are kept when it is saved.
- **Spaces around page text:** the CMS trims text, so the space next to a link or an icon comes
  from the default text in the template.
- **Updating:** change the pinned versions in `cms/package.json`, run `npm install` in `cms/`,
  try it locally, and deploy. Read the Additions release notes for changes to `wrangler.jsonc`.
- **Deploying the editor:** `npm --prefix cms run deploy`. Only changes in `cms/` need this.

## Setting it up

These steps don't touch the live website or the current editor.

1. Generate the admin secret with `openssl rand -base64 32` and store it in a password manager.
2. In `cms/`, sign in to the client's Cloudflare account and deploy:

   ```sh
   npm ci
   npx wrangler login
   npm run deploy
   npx wrangler secret put ADMIN_SECRET
   ```

3. Create the trial branch from the branch that has this editor:
   `git push origin HEAD:cms-test`
4. Open the Worker's `workers.dev` address. The title says **TEST COPY**. Choose
   **Use Admin Secret**, create the first admin, and connect to GitHub. Install the GitHub App
   on **Only select repositories → utah-cancer**.
5. Sign in, change something in each area, and check the commits on `cms-test`. They are never
   published.
6. Under **Administration → Users**, add the editors. Two-factor authentication should be on for
   the Cloudflare and GitHub accounts.

## Switching over

Page files have a new shape that the old editor can't read, so merging this branch **is** the
switch. Allow about half an hour, and do it when nobody is editing.

1. Ask everyone to stop editing in the old editor, and wait for its last publish to finish.
2. Bring in the latest content and prove that nothing changes:

   ```sh
   git fetch origin main
   git merge origin/main
   # If content/pages conflicts, main's version is right:
   #   git checkout origin/main -- content/ && git add content
   node scripts/convert-page-content.mjs   # does nothing to files already converted
   npm run verify:production
   ```

   Then build `main` and this branch with the same `SITE_URL`, `BASE_PATH`, `SITE_INDEXABLE` and
   `GITHUB_SHA`, and compare the two `dist` folders with `diff -r`. They must be identical.
3. Merge to `main` and run **Publish Astro to GitHub Pages** by hand. Check the live site.
4. In Cloudflare, take `edit.utahcancer.com` off the old editor and add it to the
   `utah-cancer-editor` Worker (**Settings → Domains & Routes → Add → Custom domain**). Write down
   where it pointed before, in case you need to go back.
5. Open https://edit.utahcancer.com. The title no longer says TEST COPY, and saving now goes to
   `main`. In **Administration → Domains**, make sure `edit.utahcancer.com` is listed.
6. In GitHub, set the repository variable `CMS_AUTO_PUBLISH` to `true`
   (**Settings → Secrets and variables → Actions → Variables**). From now on, a save publishes.
   Until then, saves are only committed.
7. Make one small real edit, wait for the workflow, and see it on the website.
8. Add a ruleset for `main` that blocks force pushes and deletion.

### Going back

Set `CMS_AUTO_PUBLISH` to `false`, revert the merge commit on `main`, publish by hand, and point
`edit.utahcancer.com` at the old editor again. Edits made in the new editor to jobs, events and
other records can be kept; page text edited since the switch has to be copied over by hand.

### After a few quiet weeks

Remove the old editor: `.github/workflows/siteadjust-publish.yml`, `docs/siteadjust.md`, the
`sitewalk-loader` script in `src/layouts/SiteLayout.astro`, its Vercel project and Cloudflare
Worker, and its GitHub access. Delete the `cms-test` branch, and
`scripts/convert-page-content.mjs`.

## Good to know

- Each save is a commit to `main` with the name of the editor's account, so Git has the full
  history. To undo an edit, revert its commit.
- A publish takes a few minutes. If two people save close together, the later publish has both.
- A save also publishes any code that was merged to `main` and not released yet.
- New photos go to `public/images/uploads/`, shrunk to 2000 px and converted to WebP.
- Older photos on `cdn.sanity.io` still work; keep the Sanity project until they are replaced.
- The editor loads its fonts and icons from `cdn.jsdelivr.net` and a few helpers from
  `unpkg.com`, so those have to be reachable.
- This repository is public, so anything saved in the editor is public right away.
