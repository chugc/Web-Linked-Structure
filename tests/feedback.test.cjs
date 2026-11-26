const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const site = path.join(__dirname, '../site');
const read = p => fs.readFileSync(path.join(site,p), 'utf8');
test('feedback stays out of navigation, with a prominent in-flow home invitation and footer links', () => {
  const files = fs.readdirSync(site).filter(n => n.endsWith('.html') && n !== 'googleb7da7b15e33059e0.html');
  for (const file of files) {
    const html = read(file), nav = html.match(/<nav>[\s\S]*?<\/nav>/)[0], footer = html.match(/<footer>[\s\S]*?<\/footer>/)[0];
    assert.doesNotMatch(nav, /feedback\.html|feedback-cta/, file);
    assert.match(footer, /href="feedback\.html"/, file);
    assert.match(nav, /href="tracker\.html"/, file);
  }
  const home = read('index.html');
  assert.match(home, /<section class="feedback-invite"/);
  assert.match(home, /class="btn btn-p feedback-banner-link" href="feedback\.html"/);
  assert.ok(home.indexOf('feedback-invite') > home.indexOf('</header>'));
  assert.doesNotMatch(read('assets/feedback.css'), /position\s*:\s*(fixed|sticky|absolute)/);
});
test('feedback allows direct submission with a clear public notice and no-JavaScript fallback', () => {
  const html = read('feedback.html');
  assert.match(html, /<form[^>]*id="feedback-form"/);
  assert.match(html, /name="title"[^>]*required[^>]*maxlength="120"/);
  assert.match(html, /name="body"[^>]*required[^>]*maxlength="500"/);
  assert.match(html, /type="submit" disabled/);
  for (const text of ['Issue হিসেবে সবাই দেখতে পারবে','GitHub অ্যাকাউন্ট লাগে না','security/advisories/new','পাবলিক Issue-তে লিখো না']) assert.ok(html.includes(text),text);
  const manifest = require('../scripts/offline-manifest.cjs').makeManifest(site).files;
  for (const asset of ['feedback.html','assets/feedback.css','assets/feedback.js']) assert.ok(manifest.some(x => x.path === asset), asset);
});
test('security policy routes sensitive reports privately and ordinary reports publicly', () => {
  const policy = fs.readFileSync(path.join(__dirname,'../SECURITY.md'),'utf8');
  assert.match(policy, /security\/advisories\/new/);
  assert.match(policy, /feedback\.html/);
  assert.match(policy, /Windows Full\/Lite এখনো unsigned/);
  assert.match(policy, /Android release-signed beta/);
  assert.match(policy, /non-debuggable/);
  assert.match(policy, /archive-এর Android beta\.1\/beta\.2 debug APK-গুলো debug-signed\/debuggable/);
  assert.match(policy, /সবার জন্য দৃশ্যমান/);
});


test('ordinary feedback is this repo only, while the enabled private-security fallback stays explicit', () => {
  const html = read('feedback.html'), js = read('assets/feedback.js');
  for (const suffix of ['issues', 'issues/new']) assert.ok(html.includes('https://github.com/chugc/Web-Linked-Structure/' + suffix));
  assert.doesNotMatch(html, /numb-netizen\/(?:Temp|Web-Linked-Structure)\/issues/);
  assert.ok(html.includes('https://github.com/numb-netizen/Temp/security/advisories/new'));
  assert.ok(html.includes('সক্রিয় Temp'));
  assert.ok(js.includes('/functions/v1/study-feedback/submit'));
  assert.doesNotMatch(js, /functions\/v1\/feedback\/submit|GITHUB_TOKEN|SERVICE_ROLE_KEY/);
  for (const token of ["credentials:'omit'", "redirect:'error'", '15000', 'button.disabled', 'form.reset()']) assert.ok(js.includes(token), token);
  assert.match(html, /assets\/feedback\.js\?v=3/);
});
