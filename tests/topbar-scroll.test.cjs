// The location strip is information, not navigation. Only the menu bar should stay
// pinned while the page scrolls, otherwise the strip eats a row of every screen.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..', 'site');
const read = p => fs.readFileSync(path.join(site, p), 'utf8');

test('the location strip scrolls away instead of riding along with the pinned menu', () => {
  const css = read('assets/style.css');
  assert.match(css, /nav\{position:fixed;[^}]*transform:translateY\(var\(--topbar-h,0px\)\)/, 'the bar is offset by exactly the strip height');
  assert.match(css, /nav>\.site-topbar\{position:absolute;bottom:100%/, 'the strip hangs above the bar, in the scrolling flow');
  assert.match(css, /\.site-topbar\{height:var\(--topbar-h\)/, 'the strip height is a single variable');
  assert.match(css, /--header-height:calc\(76px \+ var\(--topbar-h\)\);--topbar-h:32px/, 'pinned heights follow the strip');
  // Nothing may hardcode the old 108px offset again.
  assert.doesNotMatch(css, /inset:108px(?![\s\S]{0,0})/);
});

test('mobile keeps the strip hidden and the pinned bar at zero offset', () => {
  const css = read('assets/style.css');
  assert.match(css, /@media\(max-width:760px\)\{\s*:root\{--header-height:76px;--topbar-h:0px\}/);
  assert.match(css, /\.site-topbar\{display:none\}/);
  assert.match(css, /html:not\(\[data-js="true"\]\) nav\{position:static;transform:none\}/, 'without scripts the bar is in the flow, so no offset');
});

test('the strip markup carries the college name, the batch note and the college link', () => {
  const html = read('index.html');
  assert.match(html, /<div class="site-topbar">[\s\S]*?চুনারুঘাট, হবিগঞ্জ/);
  assert.match(html, /class="topbar-note">শিক্ষার্থীদের উদ্যোগে · HSC ব্যাচ ২০২৭/);
  assert.match(html, /class="site-topbar">[\s\S]*?কলেজ পরিচিতি/);
});

test('the mobile menu measures its offset inside the transformed bar, not from the viewport', () => {
  const css = read('assets/style.css');
  // nav carries translateY(--topbar-h), so descendants are positioned against nav's
  // own box; using --header-height here would add the strip a second time.
  assert.match(css, /\.links\{position:absolute;inset:calc\(76px \+ var\(--topbar-h\)\) 0 auto/);
  assert.doesNotMatch(css, /\.links\{position:absolute;inset:var\(--header-height\)/);
});
