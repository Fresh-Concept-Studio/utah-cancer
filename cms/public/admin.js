// Starts Sveltia CMS with the settings in /config/*.yml.
(() => {
  const isLive = location.hostname === 'edit.utahcancer.com';
  window.registerPageText(window.CMS);
  window.CMS.init({
    config: {
      backend: {
        // The sign-in service runs on the same address as this page (see wrangler.jsonc).
        base_url: location.origin,
        // Only the live address may change the website. A trial copy saves to the cms-test branch.
        ...(isLive ? {} : { branch: 'cms-test' }),
      },
      ...(isLive ? {} : { app_title: 'TEST COPY: Utah Cancer Specialists website editor' }),
    },
  });
})();
