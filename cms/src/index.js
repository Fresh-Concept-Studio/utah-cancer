// The Worker’s entry point. The files in dist/ are served first; everything else, such as sign-in
// and user management, is Sveltia CMS Additions: https://github.com/sveltia/sveltia-cms-additions
export { AdditionsDurableObject, default } from '@sveltia/cms-additions/cloudflare';
