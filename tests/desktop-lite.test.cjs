const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const lite = require('../scripts/lite-release.cjs');
const full = require('../scripts/app-release.cjs');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const context = {sourceSha: 'c'.repeat(40), repository: lite.config.repository,
  runUrl: `https://github.com/${lite.config.repository}/actions/runs/123`};
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('full and Lite installers have separate pinned download contracts', () => {
  assert.equal(lite.checkConfiguration(), lite.config);
  assert.equal(full.checkConfiguration(), full.config);
  assert.notEqual(lite.config.tag, full.config.tag);
  const html = read('site/android-app.html');
  for (const platform of full.platforms) assert.ok(html.includes(full.downloadUrl(full.config[platform].file)));
  for (const platform of lite.platforms) assert.ok(html.includes(lite.downloadUrl(lite.config[platform].file)));
  assert.doesNotMatch(html, /HSC-2027-Lite|Temp\/releases|desktop-lite-v0\./);
  for (const item of ['Windows x64 installer', 'Linux x64 AppImage', 'Windows x64 Lite ZIP', 'Linux Lite .deb',
    '.NET Framework 4.8+', 'WebView2 Runtime', 'WebKitGTK 4.1 (2.40+)', 'unsigned beta', 'অগ্রগতি আলাদা', 'SmartScreen', 'disk space', 'Root', 'sync']) assert.ok(html.includes(item), item);
});

test('Lite uses the Windows OS framework and shared engines, not a bundled Chromium or .NET runtime', () => {
  const cs = read('desktop-lite/windows/HscLite.csproj');
  assert.match(cs, /<TargetFramework>net48<\/TargetFramework>/);
  assert.match(cs, /<PlatformTarget>x64<\/PlatformTarget>/);
  assert.match(cs, /Microsoft\.Web\.WebView2/);
  assert.doesNotMatch(cs, /net10|PublishSingleFile|SelfContained/);
  const program = read('desktop-lite/windows/Program.cs');
  assert.match(program, /SetVirtualHostNameToFolderMapping/);
  assert.doesNotMatch(program, /HttpListener|SiteServer|AddHostObjectToScript|PostWebMessage/);
  const linux = read('desktop-lite/linux/hsc-lite.py');
  assert.match(linux, /gi\.require_version\('WebKit2', '4\.1'\)/);
  assert.match(linux, /context\.set_sandbox_enabled\(True\)/);
  assert.doesNotMatch(linux, /DISABLE_SANDBOX|set_sandbox_enabled\(False\)/);
  const script = read('desktop-lite/linux/build-deb.sh');
  assert.match(script, /cp -a site\/\./);
  assert.match(script, /gir1\.2-webkit2-4\.1 \(>= 2\.40\)/);
  assert.match(script, /Architecture: all/);
});

test('native wrappers keep permissions denied, no native JS bridge, safe navigation and isolated profiles', () => {
  const win = read('desktop-lite/windows/Program.cs'), linux = read('desktop-lite/linux/hsc-lite.py');
  for (const text of ['CoreWebView2PermissionState.Deny', 'NavigationStarting', 'NewWindowRequested',
    'AreHostObjectsAllowed = false', 'IsWebMessageEnabled = false', 'CHUGCStudyPortalLite', 'IsUserInitiated', 'WebResourceRequested']) assert.ok(win.includes(text), text);
  for (const text of ['permission-request', 'decide-policy', 'req.deny()', 'is_user_gesture()', 'chugc-study-portal-lite',
    'NetworkProxySettings', '127.0.0.1:9', 'os.geteuid() == 0']) assert.ok(linux.includes(text), text);
  assert.doesNotMatch(linux, /register_script_message_handler|UserScript\.new/);
  assert.match(read('desktop-lite/linux/server.py'), /\('127\.0\.0\.1', 19829\)/);
});

test('both packaged-app test phases share the actual quiz, three routine, worksheet and persistence checks', () => {
  const checks = JSON.parse(read('desktop-lite/smoke-checks.json'));
  assert.equal(checks.length, 8);
  assert.ok(checks.some(c => c.check.includes("['science','arts','commerce']")));
  assert.ok(checks.some(c => c.check.includes('HSC_BANGLA_MCQ_BANK.questions.length !== 130') && c.check.includes('#mcq-confirm-yes') && c.check.includes('.mcq-review-item')));
  assert.ok(checks.some(c => c.check.includes('.sheet-question')));
  assert.equal(checks.find(c => c.page === 'feedback.html').setup, 'feedback-smoke.js');
  assert.match(read('.gitattributes'), /^tests\/fixtures\/feedback-smoke\.js text eol=lf$/m);
  for (const file of ['desktop-lite/windows/Program.cs', 'desktop-lite/linux/hsc-lite.py']) {
    const source = read(file);
    for (const text of ['smoke-checks.json', '--verify-persistence', 'persistenceAfterRestart', 'offlineRenderer']) assert.ok(source.includes(text), file + ': ' + text);
  }
});

test('Lite CI checks both real packages before an explicitly requested draft and cannot replay the stale public publisher', () => {
  const ci = read('.github/workflows/desktop-lite.yml');
  for (const text of ['tests/*lite*', 'data/lite-release.json', 'needs: [validate, linux, windows]', 'inputs.prepare_release',
    '--verify-linux', 'windows/test-package.ps1', 'lite-first.json', 'lite-restart.json', 'node scripts/lite-release.cjs --prepare release',
    '--draft --prerelease', 'refusing to overwrite', 'git ls-remote --tags origin', 'node scripts/check-feedback-service.cjs']) assert.ok(ci.includes(text), text);
  assert.doesNotMatch(ci, /--clobber|--draft=false|publish_beta|pull_request_target|secrets\.|DISABLE_SANDBOX/);
  assert.equal(fs.existsSync(path.join(root, '.github/workflows/desktop-lite-publish.yml')), false);
  const attributes = read('.gitattributes');
  assert.match(attributes, /^site\/\*\* -text$/m, 'hashed snapshot bytes must not undergo Windows CRLF checkout conversion');
  assert.match(attributes, /^desktop-lite\/\*\* text eol=lf$/m);
  assert.match(attributes, /^LICENSE text eol=lf$/m);
  assert.match(attributes, /^docs\/bangla-mcq-sheet\.csv -text /m, 'keep the deliberate BOM/CRLF CSV unchanged');
  assert.ok(ci.includes("'.gitattributes'"));
});

function smokeReport(platform, restart) {
  return {schemaVersion: 1, platform, productName: lite.config.productName, version: lite.config.version,
    success: true, offlineRenderer: true, persistenceAfterRestart: restart, policyTestsPassed: true,
    framework: platform === 'windows' ? '.NET Framework 4.8' : 'Python 3 / GTK 3', architecture: platform === 'windows' ? 'x64' : 'all',
    engine: platform === 'windows' ? 'Microsoft Edge WebView2 TEST-FIXTURE' : 'WebKitGTK TEST-FIXTURE', checks: lite.checks, error: null};
}
// Synthetic format fixtures exercise the release verifier, not real application builds.
function fixture() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-lite-fixture-'));
  const release = path.join(temp, 'release'), windows = path.join(temp, 'windows');
  fs.mkdirSync(release); fs.mkdirSync(windows);
  fs.cpSync(path.join(root, 'site'), path.join(windows, 'site'), {recursive: true, filter: source => !source.endsWith('.mp4')});
  for (const file of ['smoke-checks.json', 'START-HERE.txt']) fs.copyFileSync(path.join(root, 'desktop-lite', file), path.join(windows, file));
  fs.copyFileSync(path.join(root, 'tests/fixtures/feedback-smoke.js'), path.join(windows, 'feedback-smoke.js'));
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(windows, 'LICENSE-GPL-3.0.txt'));
  for (const file of ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll']) fs.writeFileSync(path.join(windows, file), 'TEST FIXTURE');
  fs.writeFileSync(path.join(windows, 'WEBVIEW2-SDK-LICENSE.txt'), 'TEST FIXTURE ONLY '.repeat(30));
  const pe = Buffer.alloc(1024); pe.write('MZ'); pe.writeUInt32LE(128, 0x3c); pe.write('PE\0\0', 128); pe.writeUInt16LE(0x8664, 132);
  fs.writeFileSync(path.join(windows, lite.config.windows.assemblyName + '.exe'), pe);
  execFileSync('zip', ['-q', '-r', path.join(release, lite.config.windows.file), '.'], {cwd: windows});
  execFileSync('bash', ['desktop-lite/linux/build-deb.sh', release], {cwd: root});
  for (const platform of lite.platforms) {
    const file = lite.config[platform].file, absolute = path.join(release, file);
    const verification = {schemaVersion: 1, platform, sourceCommit: context.sourceSha, workflowRun: context.runUrl,
      artifact: {file, bytes: fs.statSync(absolute).size, sha256: hash(absolute)},
      firstLaunch: smokeReport(platform, false), afterRestart: smokeReport(platform, true)};
    fs.writeFileSync(path.join(release, `${platform.toUpperCase()}-VERIFICATION.json`), JSON.stringify(verification));
  }
  return {temp, release, windows};
}

test('native report verification rejects a missing quiz, failed restart, wrong architecture and a claimed untested version', () => {
  const good = smokeReport('windows', true);
  lite.verifyReport(good, 'windows', true);
  for (const patch of [{checks: lite.checks.slice(1)}, {success: false}, {persistenceAfterRestart: false},
    {version: '0.2.1-beta'}, {architecture: 'arm64'}, {offlineRenderer: false}, {policyTestsPassed: false}, {engine: ''}]) {
    assert.throws(() => lite.verifyReport({...good, ...patch}, 'windows', true));
  }
});

test('release preparation validates both archive contents and native-tested hashes and writes measured immutable metadata', {skip: process.platform === 'win32'}, async () => {
  const f = fixture();
  try {
    const info = await lite.prepareRelease(f.release, context);
    assert.equal(info.sourceCommit, context.sourceSha);
    assert.equal(info.bundledBrowserEngine, false); assert.equal(info.bundledFrameworkRuntime, false);
    assert.equal(info.windows.authenticodeSigned, false);
    assert.equal(info.artifacts.length, 2);
    for (const a of info.artifacts) assert.equal(a.sha256, hash(path.join(f.release, a.file)));
    const sums = fs.readFileSync(path.join(f.release, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
    assert.equal(sums.length, 5);
    for (const line of sums) { const [sum, file] = line.split('  '); assert.equal(sum, hash(path.join(f.release, file))); }
    const notes = fs.readFileSync(path.join(f.release, 'RELEASE-NOTES.md'), 'utf8');
    assert.doesNotMatch(notes, /\{\{[A-Z_]+\}\}/);
    assert.ok(notes.includes(context.sourceSha));
    for (const a of info.artifacts) assert.ok(notes.includes(a.bytes.toLocaleString('en-US') + ' bytes'));
  } finally { fs.rmSync(f.temp, {recursive: true, force: true}); }
});

test('release preparation refuses mixed sources/runs, extra files, changed package bytes and wrong provenance', {skip: process.platform === 'win32'}, async () => {
  const f = fixture();
  try {
    await assert.rejects(lite.prepareRelease(f.release, {...context, repository: 'somebody/else'}));
    await assert.rejects(lite.prepareRelease(f.release, {...context, sourceSha: 'main'}));
    await assert.rejects(lite.prepareRelease(f.release, {...context, runUrl: 'https://evil.example/123'}));
    const reportFile = path.join(f.release, 'WINDOWS-VERIFICATION.json');
    const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
    for (const patch of [{sourceCommit: 'd'.repeat(40)}, {workflowRun: context.runUrl + '9'}, {artifact: {...report.artifact, sha256: '0'.repeat(64)}}]) {
      fs.writeFileSync(reportFile, JSON.stringify({...report, ...patch}));
      await assert.rejects(lite.prepareRelease(f.release, context));
    }
    fs.writeFileSync(reportFile, JSON.stringify(report));
    fs.writeFileSync(path.join(f.release, 'private.pfx'), 'NEVER PUBLISH');
    await assert.rejects(lite.prepareRelease(f.release, context), /exactly two Lite/);
    fs.unlinkSync(path.join(f.release, 'private.pfx'));
    fs.writeFileSync(path.join(f.release, lite.config.windows.file), 'not a ZIP');
    await assert.rejects(lite.prepareRelease(f.release, context), /size budget/);
    fs.writeFileSync(path.join(f.windows, 'electron.exe'), 'a browser bundle is not Lite');
    assert.throws(() => lite.verifyWindowsTree(f.windows), /browser\/\.NET runtime|unexpected Windows payload/);
    fs.unlinkSync(path.join(f.windows, 'electron.exe'));
    const video = path.join(f.windows, 'site/assets/hadis-special-speech.mp4');
    fs.writeFileSync(video, 'website-only media must not sneak into the offline package');
    assert.throws(() => lite.verifyWindowsTree(f.windows), /no extra or missing bundled files/);
    fs.unlinkSync(video);
    const home = path.join(f.windows, 'site/index.html');
    fs.writeFileSync(home, fs.readFileSync(home, 'utf8').replace(/\n/g, '\r\n'));
    assert.throws(() => lite.verifyWindowsTree(f.windows), /bundled pages\/fonts\/quiz must match tested source/, 'do not silently normalize away hash-affecting cross-OS changes');
  } finally { fs.rmSync(f.temp, {recursive: true, force: true}); }
});
