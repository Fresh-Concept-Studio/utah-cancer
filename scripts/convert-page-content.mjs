/**
 * One-time conversion of content/pages/*.json for Sveltia CMS.
 *
 * Before: `editorContent` and `editorImages` are flat lists of {key, label, section, value}.
 * After:  `sections` groups the same values by page section: section -> key -> text or {src, alt}.
 *         Labels move to cms/public/config/pages.yml.
 *
 * Text and image values are copied as they are; the script stops without writing anything if a
 * value would change. Files that are already converted are skipped, so it is safe to run again.
 * Can be deleted once the switch to Sveltia CMS is live (see docs/cms.md).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const slug = value => String(value || 'Page content').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || 'content';

export function convertPage(page) {
  const { editorContent, editorImages, ...rest } = page;
  if (!Array.isArray(editorContent) && !Array.isArray(editorImages)) return page;
  const sections = {};
  for (const item of editorContent ?? []) {
    const fields = sections[slug(item.section)] ??= {};
    assert(!(item.key in fields), `Repeated key ${item.key}`);
    fields[item.key] = item.value;
  }
  for (const item of editorImages ?? []) {
    const fields = sections[slug(item.section)] ??= {};
    assert(!(item.key in fields), `Repeated key ${item.key}`);
    fields[item.key] = item.image;
  }
  const converted = { ...rest, sections };

  // Every key and value must survive, once.
  const before = [...(editorContent ?? []).map(i => [i.key, i.value]), ...(editorImages ?? []).map(i => [i.key, i.image])];
  const after = Object.values(sections).flatMap(fields => Object.entries(fields));
  const sort = list => [...list].sort(([a], [b]) => (a < b ? -1 : 1));
  assert.deepEqual(sort(after), sort(before), `${page.path}: values changed during conversion`);
  return converted;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = 'content/pages';
  const changes = readdirSync(dir).filter(name => name.endsWith('.json')).map(name => {
    const page = JSON.parse(readFileSync(`${dir}/${name}`, 'utf8'));
    return [`${dir}/${name}`, page, convertPage(page)];
  }).filter(([, before, after]) => before !== after);
  for (const [file, , page] of changes) writeFileSync(file, `${JSON.stringify(page, null, 2)}\n`);
  console.log(`Converted ${changes.length} page file(s).`);
}
