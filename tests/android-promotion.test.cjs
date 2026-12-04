'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {config, signedAndroid, androidReleaseUrl, androidDownloadUrl, downloadUrl, checkSignedAndroidMetadata} = require('../scripts/app-release.cjs');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const copy = () => structuredClone(signedAndroid);

test('primary signed Android has its own reviewed public provenance and never relabels the Full/debug contract', () => {
  assert.equal(checkSignedAndroidMetadata(), signedAndroid);
  assert.notEqual(signedAndroid.tag, config.tag);
  assert.notEqual(signedAndroid.file, config.android.file);
  assert.match(config.android.file, /-android-debug\.apk$/);
  assert.match(signedAndroid.file, /-android-release\.apk$/);
  assert.equal(signedAndroid.android.applicationId, 'bd.edu.chugc.studyportal');
  // The signed record must track the signed APK's own version, not a stale number.
  assert.equal(signedAndroid.android.versionCode, Number(signedAndroid.version.split('.').pop().replace('beta.', '')));
  assert.equal(signedAndroid.android.minSdk, 23);
  const signer = read('scripts/android_signing.py');
  assert.ok(signer.includes('data/app-release.json'));
  assert.doesNotMatch(signer, /android-signed-release\.json/, 'published download metadata must not become private signing input');
  const cert = signedAndroid.assets.find(a => a.file === 'ANDROID-SIGNING-CERT.der');
  assert.equal(cert.sha256, signedAndroid.android.certificateSha256);
  const apk = signedAndroid.assets.find(a => a.file === signedAndroid.file);
  assert.ok(apk.bytes > 1024 * 1024);
  assert.notEqual(apk.sha256, cert.sha256, 'APK checksum and signer fingerprint are different identities');
});

test('public Android metadata rejects debug relabelling, wrong provenance, migration claims and extra/private files', () => {
  const invalid = [
    r => { r.repository = 'someone/else'; },
    r => { r.producingRepository = 'someone/else'; },
    r => { r.version = 'main'; },
    r => { r.tag = config.tag; },
    r => { r.file = config.android.file; },
    r => { r.releaseId = 0; },
    r => { r.sourceCommit = 'main'; },
    r => { r.workflowRun = 'https://github.com/other/repo/actions/runs/123'; },
    r => { r.workflowRun = r.workflowRun.replace('github.com', 'githubXcom'); },
    r => { r.android.applicationId = 'bd.edu.hsc2027'; },
    r => { r.android.versionCode = 0; },
    r => { r.android.minSdk = -1; },
    r => { r.android.debuggable = true; },
    r => { r.android.debugSigned = true; },
    r => { r.automaticProgressMigration = true; },
    r => { r.android.certificateSha256 = 'a'.repeat(64); },
    r => { r.assets.push({file:'private.p12', bytes:2048, sha256:'a'.repeat(64)}); },
    r => { r.assets.pop(); },
    r => { r.assets[0].bytes = 0; },
    r => { r.assets[0].bytes = 1.5; },
    r => { r.assets[0].sha256 = 'not-a-sha256'; },
  ];
  for (const mutate of invalid) {
    const record = copy(); mutate(record);
    assert.throws(() => checkSignedAndroidMetadata(record), mutate.toString());
  }
});

test('all current Android actions point to signed assets; old debug APK remains only in the collapsed archive', () => {
  const page = read('site/android-app.html');
  const archive = page.match(/<section[^>]*id="android-archive"[\s\S]*?<\/section>/)[0];
  const outside = page.replace(archive, '');
  const primary = outside.match(/<a class="btn btn-p android-download" href="([^"]+)"/g);
  assert.equal(primary.length, 1);
  assert.ok(primary[0].includes(androidDownloadUrl()));
  assert.ok(outside.includes(`class="android-release-link" href="${androidReleaseUrl}"`));
  assert.doesNotMatch(outside, /-android-debug\.apk/);
  // The archive keeps pointing at the release that is actually downloadable; its
  // filename belongs to that release, not to the version being prepared.
  assert.ok(archive.includes('class="android-debug-download" href="'));
  assert.match(archive, /<details>/);
  assert.doesNotMatch(archive, /<details\b[^>]*\bopen\b/);
  assert.match(archive, /debug-signed ও debuggable APK/);
  assert.match(archive, /প্রধান Android download নয়/);
  for (const file of ['SHA256SUMS.txt', 'BUILD-INFO.json', 'ANDROID-VERIFICATION.txt', 'ANDROID-SIGNING-CERT.der']) assert.ok(outside.includes(`href="${androidDownloadUrl(file)}"`), file);
  assert.ok(outside.includes(signedAndroid.android.certificateSha256));
  assert.match(outside, /release-signed ও non-debuggable APK/);
  assert.match(outside, /signing key আলাদা/);
  assert.match(outside, /app আনইনস্টল বা data clear কোরো না/);
  assert.match(outside, /স্বয়ংক্রিয় export, স্থানান্তর বা sync নেই/);
  assert.match(outside, /Play Protect/);
  for (const platform of ['windows', 'linux']) assert.ok(page.includes(downloadUrl(config[platform].file)));
  assert.ok(page.includes(downloadUrl('SHA256SUMS.txt')), 'Full desktop checksum must not silently become Android-only');
});

test('current public guides and signed notes agree on exact producing source/run/signer and the APK bytes', () => {
  const notes = read('docs/android-signed-release-notes.md');
  const apk = signedAndroid.assets.find(a => a.file === signedAndroid.file);
  for (const token of [signedAndroid.tag, signedAndroid.file, signedAndroid.sourceCommit, signedAndroid.workflowRun, signedAndroid.android.certificateSha256, apk.sha256, apk.bytes.toLocaleString('en-US')]) assert.ok(notes.includes(token), token);
  for (const file of ['README.md', 'docs/android-signing.md', 'docs/application-releases.md', 'SECURITY.md']) {
    const text = read(file);
    assert.ok(text.includes(signedAndroid.tag), file);
    assert.doesNotMatch(text, /এখনো signed release প্রকাশিত হয়নি|signed release এখনো প্রকাশিত হয়নি|স্থায়ী signing key সেট না থাকায়|স্থায়ী release signing key এখনো (?:provision|কনফিগার)/, file);
    assert.match(text, /আনইনস্টল/, `${file}: protect old progress`);
  }
  assert.ok(read('site/assets/android-download.css').includes('.android-fingerprint code{overflow-wrap:anywhere;'));
});
