'use strict';
// Separate, immutable system-WebView release; never replace the full app assets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {makeManifest} = require('./offline-manifest.cjs');
const config = require('../data/lite-release.json');
const root = path.resolve(__dirname, '..');
const platforms = ['windows', 'linux'];
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const releaseUrl = `https://github.com/${config.repository}/releases/tag/${config.tag}`;
const downloadUrl = file => `https://github.com/${config.repository}/releases/download/${config.tag}/${file}`;
const checks = JSON.parse(read('desktop-lite/smoke-checks.json')).map(item => item.name);

function checkConfiguration() {
  assert.equal(config.productName, 'CHUGC Study Portal Lite');
  assert.match(config.version, /^\d+\.\d+\.\d+-beta\.\d+$/);
  assert.equal(config.tag, `study-portal-lite-v${config.version}`);
  assert.equal(config.repository, 'numb-netizen/Web-Linked-Structure');
  assert.equal(config.maxPackageBytes, 12 * 1024 ** 2);
  assert.equal(config.windows.file, `CHUGC-Study-Portal-Lite-${config.version}-windows-x64.zip`);
  assert.equal(config.windows.assemblyName, 'CHUGC-Study-Portal-Lite');
  assert.equal(config.windows.framework, 'net48');
  assert.equal(config.windows.arch, 'x64');
  assert.equal(config.linux.file, `CHUGC-Study-Portal-Lite-${config.version}-linux.deb`);
  assert.equal(config.linux.packageName, 'chugc-study-portal-lite');
  assert.equal(config.linux.debianVersion, config.version.replace('-beta.', '~beta.'));
  assert.equal(config.linux.architecture, 'all');
  const csproj = read('desktop-lite/windows/HscLite.csproj');
  for (const token of [`<Version>${config.version}</Version>`, `<TargetFramework>${config.windows.framework}</TargetFramework>`,
    `<AssemblyName>${config.windows.assemblyName}</AssemblyName>`, '<PlatformTarget>x64</PlatformTarget>']) assert.ok(csproj.includes(token), token);
  assert.doesNotMatch(csproj, /SelfContained|PublishSingleFile|net10\.0/, 'no private framework/browser bundle');
  assert.ok(read('desktop-lite/windows/Program.cs').includes(`Version = "${config.version}"`));
  assert.ok(read('desktop-lite/linux/hsc-lite.py').includes(`VERSION = '${config.version}'`));
  assert.ok(read('desktop-lite/START-HERE.txt').includes(`${config.productName} ${config.version}`));
  assert.equal(checks.length, 8);
  const page = read('site/android-app.html');
  for (const platform of platforms) assert.ok(page.includes(`href="${downloadUrl(config[platform].file)}"`), `${platform} Lite link`);
  assert.ok(page.includes(`href="${releaseUrl}"`));
  assert.ok(page.includes(`href="${downloadUrl('SHA256SUMS.txt')}"`));
  assert.doesNotMatch(page, /Temp\/releases|desktop-lite-v0\./);
  return config;
}

async function sha256(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function walk(directory, prefix = '') {
  const files = [];
  for (const entry of fs.readdirSync(path.join(directory, prefix), {withFileTypes: true})) {
    assert.ok(!entry.isSymbolicLink(), `no symlinks in Windows payload: ${prefix}${entry.name}`);
    if (entry.isDirectory()) files.push(...walk(directory, prefix + entry.name + '/'));
    else { assert.ok(entry.isFile()); files.push(prefix + entry.name); }
  }
  return files;
}
function sameFile(actual, source) {
  assert.deepEqual(fs.readFileSync(actual), fs.readFileSync(path.join(root, source)), source + ': exact tested source required');
}
function verifySite(directory) {
  // Deliberate website-only media exclusion; every other byte is still checked exactly.
  const expected = walk(path.join(root, 'site')).filter(file => !file.endsWith('.mp4')).sort();
  assert.deepEqual(walk(directory).sort(), expected, 'no extra or missing bundled files');
  assert.deepEqual(makeManifest(directory), makeManifest(path.join(root, 'site')), 'bundled pages/fonts/quiz must match tested source');
  for (const file of expected) sameFile(path.join(directory, file), 'site/' + file);
}
function verifyWindowsTree(directory) {
  const files = walk(directory);
  const main = config.windows.assemblyName + '.exe';
  for (const file of [main, 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WEBVIEW2-SDK-LICENSE.txt',
    'START-HERE.txt', 'smoke-checks.json', 'feedback-smoke.js', 'LICENSE-GPL-3.0.txt']) assert.ok(files.includes(file), file);
  assert.ok(files.some(file => file.endsWith('WebView2Loader.dll')), 'WebView2 SDK loader required, not the browser runtime');
  const pe = fs.readFileSync(path.join(directory, main));
  assert.equal(pe.subarray(0, 2).toString(), 'MZ');
  const offset = pe.readUInt32LE(0x3c);
  assert.equal(pe.subarray(offset, offset + 4).toString('hex'), '50450000');
  assert.equal(pe.readUInt16LE(offset + 4), 0x8664, 'x64 PE, not AnyCPU/ARM');
  assert.ok(fs.statSync(path.join(directory, 'WEBVIEW2-SDK-LICENSE.txt')).size > 200);
  const forbidden = /(^|\/)(?:chrome|msedge|msedgewebview2|electron|hostfxr|hostpolicy|coreclr)(?:[.\/-]|$)|\.runtimeconfig\.json$|v8_context_snapshot|icudtl\.dat/i;
  const adapters = /^(?:Microsoft\.Web\.WebView2\.(?:Core|WinForms)\.dll|WebView2Loader\.dll)$/;
  const documents = new Set([main, main + '.config', 'WEBVIEW2-SDK-LICENSE.txt', 'START-HERE.txt', 'smoke-checks.json', 'feedback-smoke.js', 'LICENSE-GPL-3.0.txt']);
  for (const file of files) {
    assert.doesNotMatch(file, forbidden, 'Lite must not redistribute a browser/.NET runtime');
    assert.ok(file.startsWith('site/') || documents.has(file) || adapters.test(file), 'unexpected Windows payload: ' + file);
  }
  verifySite(path.join(directory, 'site'));
  sameFile(path.join(directory, 'smoke-checks.json'), 'desktop-lite/smoke-checks.json');
  sameFile(path.join(directory, 'feedback-smoke.js'), 'tests/fixtures/feedback-smoke.js');
  sameFile(path.join(directory, 'START-HERE.txt'), 'desktop-lite/START-HERE.txt');
  sameFile(path.join(directory, 'LICENSE-GPL-3.0.txt'), 'LICENSE');
  return files.length;
}
function verifyWindowsArchive(file) {
  const entries = execFileSync('unzip', ['-Z1', file], {encoding: 'utf8'}).trim().split(/\r?\n/);
  for (const entry of entries) assert.ok(entry && !entry.startsWith('/') && !entry.includes('\\') && !entry.split('/').some(p => p === '..' || p.startsWith('.')), 'safe ZIP path: ' + entry);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-lite-zip-'));
  try {
    execFileSync('unzip', ['-q', file, '-d', temp]);
    verifyWindowsTree(temp);
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
}
function verifyLinuxPackage(file) {
  assert.equal(fs.readFileSync(file).subarray(0, 8).toString(), '!<arch>\n', 'Debian ar header');
  const field = name => execFileSync('dpkg-deb', ['--field', file, name], {encoding: 'utf8'}).trim();
  assert.equal(field('Package'), config.linux.packageName);
  assert.equal(field('Version'), config.linux.debianVersion);
  assert.equal(field('Architecture'), 'all');
  for (const dependency of ['python3 (>= 3.9)', 'python3-gi', 'gir1.2-gtk-3.0', 'gir1.2-webkit2-4.1 (>= 2.40)']) assert.ok(field('Depends').includes(dependency), dependency);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-lite-deb-'));
  try {
    const payload = path.join(temp, 'payload'), control = path.join(temp, 'control');
    execFileSync('dpkg-deb', ['--extract', file, payload]);
    execFileSync('dpkg-deb', ['--control', file, control]);
    assert.deepEqual(fs.readdirSync(control).sort(), ['control'], 'no privileged maintainer scripts');
    const pkg = config.linux.packageName, app = path.join(payload, 'opt', pkg);
    verifySite(path.join(app, 'site'));
    for (const source of ['hsc-lite.py', 'policy.py', 'server.py']) sameFile(path.join(app, source), 'desktop-lite/linux/' + source);
    sameFile(path.join(app, 'smoke-checks.json'), 'desktop-lite/smoke-checks.json');
    sameFile(path.join(app, 'feedback-smoke.js'), 'tests/fixtures/feedback-smoke.js');
    sameFile(path.join(payload, 'usr/share/doc', pkg, 'START-HERE.txt'), 'desktop-lite/START-HERE.txt');
    sameFile(path.join(payload, 'usr/share/doc', pkg, 'copyright'), 'LICENSE');
    assert.equal(fs.readlinkSync(path.join(payload, 'usr/bin', pkg)), `/opt/${pkg}/hsc-lite.py`);
    assert.match(fs.readFileSync(path.join(payload, 'usr/share/applications', pkg + '.desktop'), 'utf8'), new RegExp(`^Exec=${pkg}$`, 'm'));
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
}

function verifyReport(report, platform, persistence) {
  assert.equal(report.platform, platform);
  assert.equal(report.version, config.version);
  assert.equal(report.productName, config.productName);
  assert.equal(report.success, true, platform + ': native smoke must succeed');
  assert.equal(report.offlineRenderer, true);
  assert.equal(report.persistenceAfterRestart, persistence);
  assert.equal(report.policyTestsPassed, true);
  assert.equal(report.architecture, platform === 'windows' ? 'x64' : 'all');
  assert.ok(typeof report.engine === 'string' && report.engine.length > 10, 'record actual shared engine version');
  assert.deepEqual(report.checks, checks, 'quiz, all routines, worksheet and persistent chapter/theme checks required');
  assert.equal(report.error, null);
}
function provenance({sourceSha, runUrl, repository}) {
  assert.match(sourceSha || '', /^[a-f0-9]{40}$/);
  assert.equal(repository, config.repository);
  assert.match(runUrl || '', /^https:\/\/github\.com\/numb-netizen\/Web-Linked-Structure\/actions\/runs\/[0-9]+$/);
}
async function recordVerification(platform, file, first, second, output, context) {
  assert.ok(platforms.includes(platform)); provenance(context);
  const reports = [first, second].map(p => JSON.parse(fs.readFileSync(p, 'utf8')));
  reports.forEach((report, i) => verifyReport(report, platform, i === 1));
  fs.writeFileSync(output, JSON.stringify({schemaVersion: 1, platform, sourceCommit: context.sourceSha,
    workflowRun: context.runUrl, artifact: {file: path.basename(file), bytes: fs.statSync(file).size, sha256: await sha256(file)},
    firstLaunch: reports[0], afterRestart: reports[1]}, null, 2) + '\n');
}

async function prepareRelease(directory, context) {
  checkConfiguration(); provenance(context);
  const verificationNames = platforms.map(p => `${p.toUpperCase()}-VERIFICATION.json`);
  assert.deepEqual(fs.readdirSync(directory).sort(), [...platforms.map(p => config[p].file), ...verificationNames].sort(),
    'expected exactly two Lite packages and their native verification reports; no stale/private files');
  const artifacts = [], tests = [];
  for (const platform of platforms) {
    const file = config[platform].file, absolute = path.join(directory, file);
    const stat = fs.lstatSync(absolute);
    assert.ok(stat.isFile() && !stat.isSymbolicLink());
    assert.ok(stat.size > 1024 ** 2 && stat.size < config.maxPackageBytes, 'small package size budget (1–12 MiB): ' + file);
    if (platform === 'windows') verifyWindowsArchive(absolute); else verifyLinuxPackage(absolute);
    const artifact = {platform, file, bytes: stat.size, sha256: await sha256(absolute)};
    const report = JSON.parse(fs.readFileSync(path.join(directory, `${platform.toUpperCase()}-VERIFICATION.json`), 'utf8'));
    assert.equal(report.platform, platform);
    assert.equal(report.sourceCommit, context.sourceSha, 'tested source must be this exact commit');
    assert.equal(report.workflowRun, context.runUrl, 'both packages must be from this one workflow run');
    assert.deepEqual(report.artifact, {file, bytes: stat.size, sha256: artifact.sha256}, 'native-tested bytes must equal released bytes');
    verifyReport(report.firstLaunch, platform, false);
    verifyReport(report.afterRestart, platform, true);
    artifacts.push(artifact); tests.push(report);
  }
  const info = {schemaVersion: 1, productName: config.productName, version: config.version, repository: config.repository,
    sourceCommit: context.sourceSha, workflowRun: context.runUrl, bundledBrowserEngine: false, bundledFrameworkRuntime: false,
    automaticBinaryUpdates: false, windows: {architecture: 'x64', authenticodeSigned: false,
      requirements: ['Windows 10 1903+ / Windows 11', '.NET Framework 4.8+', 'Microsoft Edge WebView2 Runtime']},
    linux: {packageArchitecture: 'all', testedDistribution: 'Ubuntu 24.04 x86_64',
      requirements: ['Debian 12+ / Ubuntu 24.04 compatible .deb system', 'Python 3.9+', 'PyGObject', 'GTK 3', 'WebKitGTK 4.1 (2.40+)']}, artifacts};
  fs.writeFileSync(path.join(directory, 'BUILD-INFO.json'), JSON.stringify(info, null, 2) + '\n');
  fs.writeFileSync(path.join(directory, 'TEST-RESULTS.json'), JSON.stringify({schemaVersion: 1, tests}, null, 2) + '\n');
  fs.writeFileSync(path.join(directory, 'START-HERE.txt'), read('desktop-lite/START-HERE.txt'));
  const sums = artifacts.map(a => `${a.sha256}  ${a.file}`);
  for (const file of ['START-HERE.txt', 'BUILD-INFO.json', 'TEST-RESULTS.json']) sums.push(`${await sha256(path.join(directory, file))}  ${file}`);
  fs.writeFileSync(path.join(directory, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
  const table = artifacts.map(a => `| ${a.platform} | [${a.file}](${downloadUrl(a.file)}) | ${a.bytes.toLocaleString('en-US')} bytes (${(a.bytes / 1024 ** 2).toFixed(2)} MiB) |`).join('\n');
  fs.writeFileSync(path.join(directory, 'RELEASE-NOTES.md'), read('docs/lite-release-notes.md')
    .replaceAll('{{VERSION}}', config.version).replaceAll('{{SOURCE_SHA}}', context.sourceSha).replaceAll('{{RUN_URL}}', context.runUrl)
    .replaceAll('{{RELEASE_URL}}', releaseUrl).replaceAll('{{SIZE_TABLE}}', table));
  return info;
}

module.exports = {config, platforms, checks, releaseUrl, downloadUrl, checkConfiguration, verifyWindowsTree, verifyLinuxPackage,
  verifyReport, recordVerification, prepareRelease};
if (require.main === module) {
  const context = {sourceSha: process.env.GITHUB_SHA, repository: process.env.GITHUB_REPOSITORY,
    runUrl: `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`};
  (async () => {
    const [command, ...args] = process.argv.slice(2);
    if (command === '--check') { checkConfiguration(); console.log(`Lite release contract ${config.tag}: system dependencies, version and separate downloads match.`); }
    else if (command === '--github-output') {
      checkConfiguration();
      for (const [key, value] of Object.entries({tag: config.tag, version: config.version, windows_file: config.windows.file, linux_file: config.linux.file})) console.log(`${key}=${value}`);
    } else if (command === '--verify-windows' && args.length === 1) console.log(`Verified ${verifyWindowsTree(path.resolve(args[0]))} Windows payload files.`);
    else if (command === '--verify-linux' && args.length === 1) { verifyLinuxPackage(path.resolve(args[0])); console.log('Verified Debian identity, dependencies and exact bundled snapshot.'); }
    else if (command === '--record' && args.length === 5) await recordVerification(...args, context);
    else if (command === '--prepare' && args.length === 1) await prepareRelease(path.resolve(args[0]), context);
    else throw Error('Usage: lite-release.cjs --check | --github-output | --verify-windows DIR | --verify-linux DEB | --record PLATFORM PACKAGE FIRST_REPORT RESTART_REPORT OUTPUT | --prepare DIR');
  })().catch(error => {
    console.error(error);
    if (process.env.GITHUB_ACTIONS === 'true') console.error('::error title=Lite release verification::' + String(error.stack || error).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A'));
    process.exitCode = 1;
  });
}
