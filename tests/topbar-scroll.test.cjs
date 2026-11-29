// The location strip lives inside the fixed <nav>, so it can only leave the screen if
// nav itself slides up by the strip's height. A first attempt pulled the strip "above"
// nav while nav stayed put, which kept it pinned and is why the strip still followed
// the page down the screen.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..', 'site');
const read = p => fs.readFileSync(path.join(site, p), 'utf8');

test('nav slides up by the strip height so the strip leaves the screen while the menu stays', () => {
  const css = read('assets/style.css');
  assert.match(css, /nav\{position:fixed;[^}]*transform:translateY\(var\(--nav-shift,0px\)\)/, 'nav moves as a whole');
  assert.match(css, /--nav-shift:0px/, 'a default keeps the strip visible before any scroll');
  // The strip must be a normal child of nav, never an absolutely positioned overlay
  // that hangs outside it: that pattern pins with nav and looks broken.
  assert.match(css, /nav>\.site-topbar\{flex:none\}/);
  assert.doesNotMatch(css, /nav>\.site-topbar\{position:absolute/);
  assert.match(css, /nav\{[^}]*display:flex;flex-direction:column/, 'strip and bar stack in the flow');
});

test('interface.js sets the shift from the real strip height, only above the mobile breakpoint', () => {
  const js = read('assets/interface.js');
  assert.match(js, /querySelector\('nav > \.site-topbar'\)/);
  assert.match(js, /window\.innerWidth > 1200 \? strip\.offsetHeight : 0/, 'the strip is hidden on phones');
  // Direction matters: a positive shift pushed the bar DOWN and left the strip on
  // screen, which is exactly the bug that shipped twice.
  assert.match(js, /window\.scrollY > 1 \? -height : 0/, 'the bar must move UP, so the value is negative');
  assert.doesNotMatch(js, /scrollY > 1 \? height : 0/, 'a positive shift pushes the bar down');
  assert.match(js, /setProperty\('--nav-shift'/, 'the CSS variable is the only lever');
  assert.match(js, /addEventListener\('scroll', apply, \{passive: true\}\)/);
  // Never a scroll listener that hides and shows a bar on every frame.
  assert.doesNotMatch(js, /style\.display\s*=\s*'none'/);
});

test('the sheet is re-fetched after a style change, not served from cache', () => {
  const html = read('index.html');
  assert.match(html, /assets\/style\.css\?v=4/, 'a changed sheet needs a new URL');
  assert.match(html, /assets\/interface\.js\?v=4/, 'a changed script needs a new URL');
  const shell = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'site-shell.cjs'), 'utf8');
  assert.match(shell, /style\\\.css\)\\\?v=\[\^"<>\]\+\/g, '\$1\?v=4'/);
  assert.match(shell, /interface\.js\?v=4/);
});

test('the strip markup carries the college name, the batch note and the college link', () => {
  const html = read('index.html');
  assert.match(html, /<div class="site-topbar">[\s\S]*?চুনারুঘাট, হবিগঞ্জ/);
  assert.match(html, /class="topbar-note">শিক্ষার্থীদের উদ্যোগে · HSC ব্যাচ ২০২৭/);
  assert.match(html, /class="site-topbar">[\s\S]*?কলেজ পরিচিতি/);
});
