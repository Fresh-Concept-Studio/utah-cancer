// Puts the editor together in cms/dist: our files in public/ plus the installed version of Sveltia CMS.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = file => fileURLToPath(new URL(`../${file}`, import.meta.url));
rmSync(path('dist'), { recursive: true, force: true });
cpSync(path('public'), path('dist'), { recursive: true });
cpSync(path('node_modules/@sveltia/cms/dist'), path('dist/vendor'), { recursive: true, filter: file => !file.endsWith('.map') && !file.endsWith('.mjs') });
console.log('Editor built in cms/dist');
