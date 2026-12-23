# Working on Utah Cancer Specialists

## Content lives in `content/`

- Since the Phase 0 migration (November 2026), site content is stored in this repository under `content/` as JSON files, one per record. Read `docs/content.md` before changing content.
- Edit content by changing the relevant file in `content/`. Change only the requested fields; keep file names, `order` values, page text keys, and unrelated fields. Use `npm run verify` before a release.
- Git owns templates, styles, scripts, Studio schemas, repository image files, and now content. The site editor (Sveltia CMS in `cms/`, see `docs/cms.md`) commits to `content/` and the `uploads` folders in `public/`.
- Sanity project `spba0u9p`, dataset `production`, is kept read-only as a fallback copy from the migration. Do not write to, import into, publish, or delete from Sanity. Sanity edits do not reach the site unless the build is switched with `CONTENT_SOURCE=sanity`.
- Do not run `npm run cms:import`, dataset imports, or `scripts/export-sanity-to-repo.ts` into `content/`. Re-exporting would replace newer content with Sanity's older copy.
- `src/data/` is an older development snapshot (`CONTENT_SOURCE=local`), not current content.
- Templates read content through `src/lib/content.ts`. Do not hardcode content into templates, and keep the `data-sa` attributes on records so page elements can be mapped to content files.
- When you add, rename or remove a content field, update the editor's configuration in `cms/public/config/` too.

## Page editing

- Main-page text and images live in each page file's `sections` (`content/pages/*.json`), under stable keys that match `edit.text("key", …)` and `edit.image("key", …)` in `src/views/`. Inline template defaults are fallbacks. Preserve existing keys when editing templates.
- Job openings live in `content/jobs/` and events in `content/events/`. Leadership groups and media highlights live in `content/settings.json`.

## Images and schemas

- Check the current image reference in the content file before replacing an image. The site supports repository paths and Sanity CDN URLs (kept working because the Sanity project is kept); preserve the intended source and update alt text where needed.
- Use `src/lib/images.ts` for image variants. Original repository files have named variants; editor uploads (`/images/uploads/`) are used as they are; Sanity uploads use CDN transformation parameters. Preserve Studio crop and focal-point settings.
- Schema changes must preserve existing content. Do not rename/remove fields or rewrite records as an incidental part of a visual change; plan a migration when needed.

## Verification and publishing

- Use Node.js >=22.12.0. Run checks appropriate to the change; `npm run verify:production` validates the production build from `content/` before a release. Documentation-only changes do not need a site build.
- Code pushes do not deploy this site; run `.github/workflows/pages.yml` by hand. Pushes to `main` that change `content/` or uploads do publish, along with any unreleased code, when the repository variable `CMS_AUTO_PUBLISH` is `true`.
- Publish/deploy within the user's authorized scope. After a requested release, confirm the workflow succeeded and verify the relevant page and assets on `https://utahcancer.com`.
- Keep credentials and dataset backups out of Git and tool output. Preserve unrelated working-tree changes.
