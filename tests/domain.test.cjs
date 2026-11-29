const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {SITE_ORIGIN} = require('../scripts/site-config.cjs');
const root = path.resolve(__dirname, '..');

// chugc.bond is the public address Google is asked to rank. The Worker still answers
// on web.chugc.workers.dev, but that host never appears as a canonical, a share URL, a
// sitemap entry or a feedback payload: two self-canonicalising hosts split one site.

const LEGACY = /web\.chugc\.workers\.dev/;  // dots escaped: this must not match look-alike hosts

test('the canonical origin is https://chugc.bond and nothing else', () => {
  assert.equal(SITE_ORIGIN, 'https://chugc.bond');
});

test('no public page, share tag or generator falls back to the old host', () => {
  const site = path.join(root, 'site');
  for (const name of fs.readdirSync(site).filter(n => /\.(html|txt|xml)$/.test(n) && !n.startsWith('google'))) {
    const text = fs.readFileSync(path.join(site, name), 'utf8');
    assert.doesNotMatch(text, LEGACY, `${name} still points at the old host`);
    if (name.endsWith('.html'))
      assert.ok(text.includes(`<link rel="canonical" href="${SITE_ORIGIN}/`), `${name} canonical`);
  }
  for (const script of ['breadcrumbs', 'generate-sitemap', 'indexnow'])
    assert.match(fs.readFileSync(path.join(root, `scripts/${script}.cjs`), 'utf8'), /require\('\.\/site-config\.cjs'\)/);
});

test('the feedback delivery names the new site address', () => {
  const js = fs.readFileSync(path.join(root, 'site/assets/feedback.js'), 'utf8');
  assert.ok(js.includes(`'HSC 2027 স্টাডি পোর্টাল · ${SITE_ORIGIN}'`), 'the owner mail states the public site');
  assert.doesNotMatch(js, LEGACY);
});

test('every shipped app trusts the canonical origin first and the old one only as a fallback', () => {
  const apps = {
    'desktop/updater.cjs': [/'https:\/\/chugc\.bond\/'/, /https:\/\/web\.chugc\.workers\.dev\//],
    'desktop-lite/linux/updater.py': [/'https:\/\/chugc\.bond\/'/, /https:\/\/web\.chugc\.workers\.dev\//],
    'desktop-lite/windows/Program.cs': [/"https:\/\/chugc\.bond\/"/, /"https:\/\/web\.chugc\.workers\.dev\/"/],
    'android/app/src/main/java/bd/edu/hsc2027/NavigationPolicy.java': [/"https:\/\/chugc\.bond\/"/, /"https:\/\/web\.chugc\.workers\.dev\/"/],
  };
  for (const [file, [canonical, fallback]] of Object.entries(apps)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    // A build made before the move must still sync, so the previous host is kept —
    // but only as a second origin, never as the one written to.
    const canonicalAt = text.search(canonical);
    const fallbackAt = text.search(fallback);
    assert.ok(canonicalAt >= 0, `${file} uses the canonical origin`);
    assert.ok(fallbackAt < 0 || fallbackAt > canonicalAt, `${file} lists the canonical origin first`);
  }
});
