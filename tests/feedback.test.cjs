const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const site = path.join(__dirname, '../site');
const root = path.join(__dirname, '..');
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
test('feedback allows direct submission with a clear private-inbox notice and no-JavaScript fallback', () => {
  const html = read('feedback.html');
  assert.match(html, /<form[^>]*id="feedback-form"/);
  assert.match(html, /name="title"[^>]*required[^>]*maxlength="120"/);
  assert.match(html, /name="body"[^>]*required[^>]*maxlength="500"/);
  assert.match(html, /type="submit" disabled/);
  for (const text of ['সরাসরি সাইট পরিচালকের ইমেইলে যায়','প্রকাশ্যে কোথাও দেখানো হয় না']) assert.ok(html.includes(text),text);
  // The owner wants a single private channel: no public Issue, no second security route.
  assert.doesNotMatch(html, /github\.com\/chugc\/Web-Linked-Structure\/issues/, 'no public Issue link is offered');
  assert.doesNotMatch(html, /security\/advisories/, 'no second security route is offered');
  const manifest = require('../scripts/offline-manifest.cjs').makeManifest(site).files;
  for (const asset of ['feedback.html','assets/feedback.css','assets/feedback.js']) assert.ok(manifest.some(x => x.path === asset), asset);
});
test('security policy routes every report through the one private inbox', () => {
  const policy = fs.readFileSync(path.join(__dirname,'../SECURITY.md'),'utf8');
  assert.match(policy, /feedback\.html/);
  assert.match(policy, /সাইট পরিচালকের ইমেইলে/, 'the only channel is the owner inbox');
  assert.doesNotMatch(policy, /security\/advisories|Web-Linked-Structure\/issues/, 'no public or advisory route');
  assert.match(policy, /Windows Full\/Lite এখনো unsigned/);
  assert.match(policy, /Android release-signed beta/);
  assert.match(policy, /non-debuggable/);
  assert.match(policy, /archive-এর Android beta\.1\/beta\.2 debug APK-গুলো debug-signed\/debuggable/);
  assert.match(policy, /প্রকাশ্যে কোথাও যায় না/);
});


test('ordinary feedback goes straight to the owner Gmail through Apps Script, with no CI job in between', () => {
  const html = read('feedback.html'), js = read('assets/feedback.js');
  // The wallet-and-contacts lecture and the JavaScript notice are gone by request.
  assert.doesNotMatch(html, /ফোন নম্বর|সংবেদনশীল/, 'no PII lecture is shown');
  assert.doesNotMatch(html, /GitHub অ্যাকাউন্ট লাগে না|JavaScript প্রয়োজন/, 'no account/JS note is shown');
  // One private channel only: the owner's inbox.
  assert.doesNotMatch(html, /security\/advisories|github\.com\/chugc\/Web-Linked-Structure\/issues/,
    'no alternate public or advisory route is offered');
  // Delivery is a Google Apps Script web app: no Supabase, no token, no GitHub Actions cron.
  assert.match(js, /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/, 'the deployed Apps Script /exec URL is wired');
  assert.doesNotMatch(js, /supabase|functions\/v1\/|GITHUB_TOKEN|SERVICE_ROLE_KEY|Authorization/);
  assert.ok(js.includes("'Content-Type':'text/plain;charset=utf-8'"), 'simple CORS request, no preflight');
  for (const token of ["credentials:'omit'", '15000', 'button.disabled', 'form.reset()', "error === 'rate_limit'"]) assert.ok(js.includes(token), token);
  assert.match(html, /assets\/feedback\.js\?v=5/);
  // The expensive cron plus its OIDC bridge are gone.
  assert.equal(fs.existsSync(path.join(root, '.github/workflows/feedback-issues.yml')), false, 'no per-hour feedback cron');
  const mailer = fs.readFileSync(path.join(root, 'apps-script/feedback-mailer.gs'), 'utf8');
  assert.match(mailer, /Session\.getEffectiveUser\(\)\.getEmail\(\)/, 'the recipient is the script owner, never a literal address');
  assert.doesNotMatch(mailer, /[\w.+-]+@(?:gmail|yahoo|outlook)\./, 'no personal address is committed');
  assert.match(mailer, /MAX_PER_HOUR = 20/);
  assert.match(mailer, /if \(data\.website\) return reply\(\{accepted: true\}\)/, 'bot trap');
});
