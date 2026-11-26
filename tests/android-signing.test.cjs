const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const workflow = read('.github/workflows/android-signing.yml');
const job = name => workflow.split(`\n  ${name}:\n`)[1].split(/\n  [a-z][a-z-]+:\n/)[0];

test('permanent Android key is restricted to manually dispatched own-main protected job', () => {
  const sign = job('sign');
  for (const clause of ["github.repository == 'chugc/Web-Linked-Structure'", "github.ref == 'refs/heads/main'", "github.event_name == 'workflow_dispatch'", 'environment: android-signing', 'needs: [check, release-test]']) assert.ok(sign.includes(clause), clause);
  assert.ok(job('check').includes('check-environment'), 'missing environment must fail before the secret job can auto-create one');
  assert.ok(workflow.includes('secrets.ANDROID_SIGNING_KEYSTORE_BASE64'));
  assert.ok(workflow.includes('secrets.ANDROID_SIGNING_PASSWORD'));
  assert.ok(workflow.includes('vars.ANDROID_SIGNING_CERT_SHA256'));
  for (const name of ['check', 'release-test', 'install', 'draft']) assert.doesNotMatch(job(name), /\$\{\{\s*secrets\./, `${name} must not receive private signing material`);
  assert.doesNotMatch(sign, /gradlew|npm ci|smoke-sign|create-key/);
  assert.doesNotMatch(workflow, /pull_request_target|--clobber|--draft=false/);
});

test('release signing preserves tested payload, rejects debug/identity/certificate mismatch and uploads public files only', () => {
  const script = read('scripts/android_signing.py');
  for (const required of ['PrivateKeyEntry', 'outside_checkout', 'CHUGC_KEY_PASSWORD']) assert.ok(script.includes(required), required);
  for (const required of ['refusing unsigned/debug fallback', 'application-debuggable', 'android:(?:debuggable|testOnly)', 'Duplicate APK ZIP entries', 'Signing changed the tested APK payload', 'pinned public fingerprint', 'v1-signing-enabled', 'v2-signing-enabled', 'TemporaryDirectory', 'no test APKs or private keys']) assert.ok(script.includes(required), required);
  const sign = job('sign');
  assert.match(sign, /path: \|\n\s+release\/android-signed\/\*-android-release\.apk/);
  assert.doesNotMatch(sign, /path: release\/?\s*$/m);
  assert.match(sign, /ANDROID-SIGNING-CERT\.der/);
  assert.match(sign, /certificate_sha256/);
  assert.match(job('install'), /needs\.sign\.outputs\.certificate_sha256/);
});

test('real non-debuggable release instrumentation is offline-enforced before signing and actual signed install is gated before draft', () => {
  assert.ok(job('release-test').includes('-PinstrumentationBuildType=release testReleaseUnitTest assembleRelease assembleReleaseAndroidTest'));
  const gradle = read('android/app/build.gradle');
  assert.match(gradle, /testBuildType providers\.gradleProperty\('instrumentationBuildType'\)\.getOrElse\('debug'\)/);
  assert.match(gradle, /release\s*\{\s*debuggable false/);
  const offline = read('android/ci/release-signing-test.sh');
  assert.ok(offline.indexOf('svc wifi disable') < offline.indexOf('am instrument'));
  assert.ok(offline.indexOf('svc data disable') < offline.indexOf('am instrument'));
  for (const token of ['smoke-sign', 'OfflineSiteTest', 'requireOffline true', 'INSTRUMENTATION_FAILED', 'RELEASE-TEST-RESULTS.json']) assert.ok(offline.includes(token), token);
  assert.match(read('android/ci/signed-install-test.sh'), /run-as bd\.edu\.chugc\.studyportal/);
  assert.ok(job('install').includes('signed-install-test.sh'));
  assert.match(job('draft'), /needs: \[sign, install\]/);
  assert.match(job('draft'), /inputs\.prepare_signed_draft/);
  assert.match(job('draft'), /--target "\$GITHUB_SHA" --draft --prerelease/);
  assert.match(job('draft'), /refusing to overwrite/);
  assert.match(job('draft'), /android-signed/);
});

test('instructions distinguish the verified signed publication from historical debug packages and protect the existing key/data', () => {
  // Bengali text may be stored precomposed or decomposed (য় vs য + ়), so compare
  // normalized text instead of pinning one exact byte sequence.
  const docs = read('docs/android-signing.md').normalize('NFC');
  const published = require('../data/android-signed-release.json');
  for (const required of ['স্থায়ী key provision সম্পূর্ণ', 'release-signed Android beta প্রকাশিত', 'create-key', 'provision', 'main', '16', 'backup', '403', 'Windows', 'Linux', 'Play Protect', 'আনইনস্টল', 'private key', 'দুটি environment secret', 'নতুন করে তৈরি/replace করবেন না', published.tag, published.sourceCommit, published.workflowRun, published.android.certificateSha256]) assert.ok(docs.includes(required.normalize('NFC')), required);
  assert.doesNotMatch(docs, /এখনো signed release প্রকাশিত হয়নি|key এখনো provision করা হয়নি/);
  const readme = read('README.md');
  assert.ok(readme.includes('docs/android-signing.md'));
  // Historical source contracts remain honestly debug-signed, never relabelled.
  assert.match(require('../data/app-release.json').android.file, /-android-debug\.apk$/);
  assert.ok(read('site/android-app.html').includes('debug-signed ও debuggable APK'));
  assert.ok(read('site/android-app.html').includes('release-signed ও non-debuggable APK'));
  for (const extension of ['*.jks', '*.keystore', '*.p12', '*.pfx', '*.key']) assert.ok(read('.gitignore').includes(extension));
});

test('the signing job names missing environment inputs without ever printing a value', () => {
  const sign = job('sign');
  // A diagnostic step must come before the real sign step, otherwise a missing
  // secret produces an opaque exit code 1 and no way to tell what is unset.
  const diag = sign.indexOf('Report which signing inputs are missing');
  const real = sign.indexOf('Sign exact tested release');
  assert.ok(diag > 0 && real > diag, 'presence check runs before signing');
  const block = sign.slice(diag, real);
  for (const name of ['ANDROID_SIGNING_KEYSTORE_BASE64', 'ANDROID_SIGNING_PASSWORD', 'ANDROID_SIGNING_CERT_SHA256'])
    assert.ok(block.includes(name), name);
  // Only lengths are echoed; never the value itself.
  assert.match(block, /\$\{#value\}/);
  assert.doesNotMatch(block, /echo "\$(ANDROID_SIGNING_|value)/);
  assert.match(block, /provision --keystore/);
  // The real step keeps the SigningError line visible instead of swallowing it.
  assert.match(sign.slice(real), /if ! python3 scripts\/android_signing\.py sign/);
  assert.match(sign.slice(real), /::error::android_signing\.py refused to sign/);
});
