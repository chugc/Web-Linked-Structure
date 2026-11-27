// The public site stays indexable, but it must not funnel search-engine
// authority into the GitHub repository. Every outbound GitHub link therefore
// carries rel="nofollow", which keeps navigation and APK downloads working
// (rel is a crawler hint, not a navigation blocker).
// Re-check with: site:github.com/chugc  — the site itself must stay indexable.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const site = path.join(__dirname, '..', 'site');
const GITHUB_LINK = /<a\b[^>]*href="https:\/\/github\.com\/[^"]*"[^>]*>/g;  // eslint-disable-line

test('every outbound GitHub link in public pages is nofollow so the repo does not inherit site authority', () => {
  const pages = fs.readdirSync(site).filter(name => name.endsWith('.html') && !name.startsWith('google'));
  let total = 0;
  for (const page of pages) {
    const html = fs.readFileSync(path.join(site, page), 'utf8');
    for (const tag of html.match(GITHUB_LINK) || []) {
      total++;
      assert.match(tag, /rel="[^"]*\bnofollow\b[^"]*"/, `${page}: GitHub link without nofollow -> ${tag.slice(0, 100)}`);
      // Download links must keep working, so noclick/target tricks are forbidden.
      assert.doesNotMatch(tag, /onclick|javascript:/, `${page}: GitHub link must stay a plain href`);
    }
  }
  assert.ok(total >= 20, `expected the known GitHub links to still exist, found ${total}`);
});

test('the homepage and sitemap never point at the repository', () => {
  assert.ok(!fs.readFileSync(path.join(site, 'index.html'), 'utf8').includes('github.com/chugc/'), 'homepage stays repo-free');
  const sitemap = fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8');
  const sitemapHosts = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).host);
  assert.ok(sitemapHosts.length > 0, 'sitemap still lists the public pages');
  assert.deepEqual([...new Set(sitemapHosts)], ['web.chugc.workers.dev'], 'sitemap lists only site URLs');
});
