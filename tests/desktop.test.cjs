const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const {isInternal, isExternal, resolveSitePath} = require('../desktop/policy.cjs');
const {UPDATE_ORIGIN, isSafeRelativePath, validateManifest, createSiteUpdater} = require('../desktop/updater.cjs');

test('desktop navigation separates bundled pages and safe external links', () => {
  for (const url of ['hscapp://site/index.html', 'hscapp://site/tracker.html#test']) assert.equal(isInternal(url), true);
  for (const url of ['hscapp://evil/index.html', 'file:///etc/passwd', 'javascript:alert(1)', 'https://site/index.html', 'hscapp://site.evil/index.html', 'hscapp://site:123/index.html']) assert.equal(isInternal(url), false, url);
  for (const url of ['https://youtube.com/', 'http://example.com/', 'mailto:test@example.org', 'tel:+8801234']) assert.equal(isExternal(url), true, url);
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'hscapp://site/index.html', 'https://user:pass@example.com/']) assert.equal(isExternal(url), false, url);
});

test('desktop protocol only resolves paths inside the bundled site', () => {
  const root = path.resolve(__dirname, '../site');
  assert.equal(resolveSitePath(root, 'hscapp://site/'), path.join(root,'index.html'));
  assert.equal(resolveSitePath(root, 'hscapp://site/assets/style.css?v=1'), path.join(root,'assets','style.css'));
  for (const url of ['file:///etc/passwd','hscapp://evil/index.html','hscapp://site/%00secret','hscapp://site/%5c..%5csecret','hscapp://site/%E0%A4%A']) assert.equal(resolveSitePath(root,url), null, url);
  // URL normalization may normalize .. but must always remain inside the site.
  const resolved = resolveSitePath(root, 'hscapp://site/%2e%2e/desktop/main.cjs');
  assert.ok(!resolved || resolved.startsWith(root + path.sep));
});

test('desktop packages a site snapshot and hardens the renderer', () => {
  const root = path.join(__dirname,'..');
  const pkg = require('../desktop/package.json');
  const main = fs.readFileSync(path.join(root,'desktop/main.cjs'),'utf8');
  assert.ok(pkg.build.extraResources.some(r=>r.from==='../site' && r.to==='site'));
  for (const s of ['nodeIntegration:false','contextIsolation:true','sandbox:true','setWindowOpenHandler','setPermissionRequestHandler']) assert.ok(main.includes(s),s);
  assert.match(main, /hscapp:\/\/site\/index\.html/);
  assert.equal(pkg.build.nsis.deleteAppDataOnUninstall,false);
  assert.ok(pkg.build.files.includes('updater.cjs'));
  assert.ok(pkg.build.extraResources.some(r => r.from === '../LICENSE' && r.to === 'COPYRIGHT.txt'));
});

test('desktop online site updater verifies SHA-256 manifests, reuses unchanged files, and rejects tampering', async () => {
  assert.equal(UPDATE_ORIGIN, 'https://web.chugc.workers.dev/');
  for (const ok of ['index.html', 'assets/app.js', 'assets/fonts/OFL.txt']) assert.equal(isSafeRelativePath(ok), true);
  for (const bad of ['', '/index.html', '../secret', 'assets/../x', '.env', 'assets\\app.js', 'assets/']) assert.equal(isSafeRelativePath(bad), false);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-desktop-updater-'));
  try {
    const bundled = path.join(tmp, 'bundled'), userData = path.join(tmp, 'userData');
    fs.mkdirSync(path.join(bundled, 'assets'), {recursive: true});
    const indexV1 = Buffer.from('<h1>v1</h1>');
    const styleV1 = Buffer.from('body{color:#111}');
    const hash = b => crypto.createHash('sha256').update(b).digest('hex');
    fs.writeFileSync(path.join(bundled, 'index.html'), indexV1);
    fs.writeFileSync(path.join(bundled, 'assets/style.css'), styleV1);
    const manifestV1 = {version: 1, files: [
      {path: 'assets/style.css', size: styleV1.length, sha256: hash(styleV1)},
      {path: 'index.html', size: indexV1.length, sha256: hash(indexV1)},
    ]};
    fs.writeFileSync(path.join(bundled, 'offline-manifest.json'), JSON.stringify(manifestV1));

    const indexV2 = Buffer.from('<h1>v2 updated</h1>');
    const manifestV2 = {version: 1, files: [
      {path: 'assets/style.css', size: styleV1.length, sha256: hash(styleV1)},
      {path: 'index.html', size: indexV2.length, sha256: hash(indexV2)},
    ]};
    const requested = [];
    const mockFetch = async url => {
      requested.push(url);
      if (url === UPDATE_ORIGIN + 'offline-manifest.json') return new Response(JSON.stringify(manifestV2), {status: 200});
      if (url === UPDATE_ORIGIN + 'index.html') return new Response(indexV2, {status: 200});
      throw new Error('Unexpected fetch: ' + url);
    };
    const updater = createSiteUpdater({bundledRoot: bundled, userDataDir: userData, fetcher: mockFetch});
    assert.equal(updater.getActiveRoot(), bundled);
    const res = await updater.sync();
    assert.equal(res.updated, true);
    assert.deepEqual(requested, [UPDATE_ORIGIN + 'offline-manifest.json', UPDATE_ORIGIN + 'index.html'], 'unchanged style.css reused locally');
    assert.equal(fs.readFileSync(path.join(updater.getActiveRoot(), 'index.html'), 'utf8'), '<h1>v2 updated</h1>');
    assert.equal(fs.readFileSync(path.join(updater.getActiveRoot(), 'assets/style.css'), 'utf8'), 'body{color:#111}');

    // Persists across restart when bundled snapshot is unchanged
    const restarted = createSiteUpdater({bundledRoot: bundled, userDataDir: userData, fetcher: mockFetch});
    assert.equal(fs.readFileSync(path.join(restarted.getActiveRoot(), 'index.html'), 'utf8'), '<h1>v2 updated</h1>');

    // Tampered payload is rejected without corrupting activeRoot
    const badManifest = {version: 1, files: [{path: 'index.html', size: 7, sha256: 'a'.repeat(64)}]};
    await assert.rejects(createSiteUpdater({
      bundledRoot: bundled,
      userDataDir: userData,
      fetcher: async url => url.endsWith('offline-manifest.json') ? new Response(JSON.stringify(badManifest)) : new Response('tamperd'),
    }).sync(), /Checksum mismatch/);
    assert.equal(fs.readFileSync(path.join(restarted.getActiveRoot(), 'index.html'), 'utf8'), '<h1>v2 updated</h1>');
    assert.throws(() => validateManifest({version: 1, files: [{path: '../evil', size: 1, sha256: 'a'.repeat(64)}]}));
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});
