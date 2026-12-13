// A wrong URL must land on our own Bangla page inside the site, not the
// browser's blank "page can't be found" screen. Cloudflare Workers serves a
// static 404.html only when not_found_handling says so, so both halves matter.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..', 'site');
const read = p => fs.readFileSync(path.join(site, p), 'utf8');

test('a static 404 page exists and speaks Bangla to the visitor', () => {
  const html = read('404.html');
  for (const words of ['ত্রুটি ৪০৪', 'পাতাটি পাওয়া যাচ্ছে না', 'সরানো হয়েছে, নাম বদলেছে বা কখনো ছিল না']) {
    assert.ok(html.includes(words), words);
  }
  // Three ways back, matching what the page offers: home, the sitemap file, and the notice.
  for (const back of ['href="index.html"', 'href="sitemap.xml"', 'href="index.html#college-notice"']) {
    assert.ok(html.includes(back), back);
  }
});

test('the 404 page wears the site shell and never asks to be indexed', () => {
  const html = read('404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<nav>[\s\S]*class="brand"[\s\S]*<\/nav>/, 'same header as every other page');
  assert.match(html, /<footer>[\s\S]*© <span id="year">২০২৬<\/span> HSC 2027[\s\S]*<\/footer>/, 'same footer');
  assert.equal((html.match(/<main\b/g) || []).length, 1, 'exactly one main landmark');
  assert.match(html, /<main[^>]*id="main-content"[^>]*tabindex="-1"/);
  assert.match(html, /<a class="skip-link" href="#main-content">/);
  // Bengali numerals and the shared stylesheet must load, like everywhere else.
  assert.ok(html.includes('assets/numerals.css'), 'Bengali numeral font');
  assert.ok(html.includes('assets/style.css'), 'shared stylesheet');
  assert.ok(html.includes('assets/app-context.js?v=20261113'), 'theme runs before paint');
});

test('no second fixed header: the in-page link groups are not <nav> elements', () => {
  const html = read('404.html');
  // `nav` is styled as the fixed 100px header site-wide. A second <nav> inside
  // main inherits that and lands on top of the theme/menu buttons, which is
  // exactly what broke the browser suite once. Link groups must be sections.
  assert.equal((html.match(/<nav\b/g) || []).length, 1, 'only the site header is nav');
  assert.equal((html.match(/<\/nav>/g) || []).length, 1);
  assert.match(html, /<section class="not-found-links" aria-labelledby="not-found-links-title">/);
  assert.match(html, /<h2 class="sr-only" id="not-found-links-title">/);
});

test('Workers is told to serve that page with a real 404 status', () => {
  const toml = fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8');
  const assets = toml.match(/\[assets\]([\s\S]*?)(?:\n\[|$)/);
  assert.ok(assets, 'the assets block drives the public site');
  assert.match(assets[1], /directory\s*=\s*"\.\/site"/);
  assert.match(assets[1], /not_found_handling\s*=\s*"404-page"/, 'without this Cloudflare returns a bare 404');
});

test('the error page stays out of the sitemap and the searchable page graph', () => {
  const sitemap = read('sitemap.xml');
  assert.ok(!sitemap.includes('404.html'), 'a 404 page is not a destination');
  const nav = read('404.html');
  // It links back into the site, but nothing links *to* it as a normal page.
  const pages = fs.readdirSync(site).filter(n => n.endsWith('.html') && n !== '404.html');
  for (const page of pages) {
    assert.ok(!read(page).includes('href="404.html"'), `${page} links to the error page`);
  }
});
