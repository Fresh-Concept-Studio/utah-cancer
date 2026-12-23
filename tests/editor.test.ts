// The site editor (cms/) and the website have to agree on names and defaults.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {parse} from 'yaml';
import {readRepoRecords, unfoldPageSections} from '../src/lib/content-sources.ts';
import {imageVariant} from '../src/lib/images.ts';
import {pageEditor} from '../src/lib/page-content.ts';

const config = (name: string) => parse(readFileSync(`cms/public/config/${name}.yml`, 'utf8'), {merge: true});
const collections = ['news-and-jobs', 'people-and-places', 'pages'].flatMap((name) => config(name).collections).filter((c: any) => !c.divider);
const pageFiles = collections.find((c: any) => c.name === 'pages').files;
const sectionsOf = (file: any) => file.field_groups[0].fields.find((field: any) => field.name === 'sections').fields;

test('every file the editor opens exists, and it covers every page with text', () => {
  for (const {folder, name} of collections) if (folder) assert.ok(existsSync(folder), `${name}: ${folder}`);
  for (const {file} of pageFiles) assert.ok(existsSync(file), file);
  const withText = readdirSync('content/pages').filter((name) => JSON.parse(readFileSync(`content/pages/${name}`, 'utf8')).sections);
  assert.deepEqual(pageFiles.map(({file}: any) => file.split('/').pop()).sort(), withText.sort());
});

test('every page field in the editor has content and is used by the page’s template', () => {
  const problems: string[] = [];
  for (const file of pageFiles) {
    const page = JSON.parse(readFileSync(file.file, 'utf8'));
    const view = `src/views/${page.settings.component}.astro`;
    // Two pages also read their fields in a shared file.
    const shared = ({'events-index': 'src/lib/events.ts', index: 'src/components/MediaHighlights.astro'} as Record<string, string>)[page.settings.component];
    const template = readFileSync(view, 'utf8') + (shared ? readFileSync(shared, 'utf8') : '');
    for (const section of sectionsOf(file)) {
      for (const {name} of section.fields) {
        if (page.sections[section.name]?.[name] === undefined) problems.push(`${file.file}: no ${section.name}.${name}`);
        if (!template.includes(name)) problems.push(`${view}: ${name} is not used`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('page sections unfold into the text and image lists that templates read', () => {
  const page = unfoldPageSections({path: 'a', sections: {top: {'text-1': 'Hi', 'image-1': {src: '/a.jpg', alt: ''}}, end: {'text-2': ''}}});
  assert.deepEqual(page, {path: 'a', editorContent: [{key: 'text-1', value: 'Hi'}, {key: 'text-2', value: ''}], editorImages: [{key: 'image-1', image: {src: '/a.jpg', alt: ''}}]});
  const old = {editorContent: [{key: 'text-1', value: 'Hi'}]};
  assert.equal(unfoldPageSections(old), old);
});

test('text the editor trimmed keeps the spacing of the template', () => {
  const edit = pageEditor({editorContent: [{key: 'a', value: 'Hosted by the'}, {key: 'b', value: ''}]} as any);
  assert.equal(edit.text('a', 'By the '), 'Hosted by the ');
  assert.equal(edit.text('b', ' Old '), '');
});

test('a provider and an article added with only the required fields are complete', () => {
  const root = mkdtempSync(join(tmpdir(), 'content-'));
  const write = (file: string, data: unknown) => { mkdirSync(dirname(join(root, file)), {recursive: true}); writeFileSync(join(root, file), JSON.stringify(data)); };
  write('providers/jane-doe.json', {name: 'Jane Doe, MD', photo: {src: '/images/uploads/jane.webp', alt: ''}, directory: {category: 'medical-oncology'}, sections: [
    {id: 'about', title: 'About', html: '<p>Bio</p>'},
    {id: 'education', title: 'Education', html: '<div><span class="material-symbols-rounded">school</span><p></p></div>'},
  ]});
  write('news/a-story.json', {title: 'A story', publishedDate: '2026-12-20', dateLabel: '', seoTitle: ''});
  const {provider: [provider], newsArticle: [article]} = readRepoRecords(root);
  assert.equal(provider.slug, 'jane-doe');
  assert.equal(provider.photo.alt, 'Jane Doe, MD');
  assert.equal(provider.directory.photo, '/images/uploads/jane.webp');
  assert.deepEqual(provider.sections.map((s: any) => s.id), ['about'], 'sections nobody filled in are left out');
  assert.deepEqual(provider.tabs.map((t: any) => t.href), ['#about', '#locations', '#media']);
  assert.equal(article.dateLabel, 'December 20, 2026');
  assert.equal(article.seoTitle, 'A story | Utah Cancer Specialists');
});

test('uploads, and originals without a resized copy, are used as they are', () => {
  assert.equal(imageVariant('/images/uploads/photo.webp', 640), '/images/uploads/photo.webp');
  assert.equal(imageVariant('/images/location-tooele.jpg', 640), '/images/location-tooele-640.webp');
  assert.equal(imageVariant('/images/location-tooele.jpg', 123), '/images/location-tooele.jpg');
});
