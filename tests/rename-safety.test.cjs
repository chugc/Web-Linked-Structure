'use strict';
// A rename is a display change only. These identities decide whether an already
// installed app keeps receiving updates, so they must survive any rebranding.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('a rebrand never changes the identities Android and Windows use for updates', () => {
  const config = JSON.parse(read('data/app-release.json'));
  const signed = JSON.parse(read('data/android-signed-release.json'));
  // The install identity is what Android matches to update or reject an APK.
  assert.equal(config.android.applicationId, 'bd.edu.chugc.studyportal');
  assert.equal(signed.android.applicationId, config.android.applicationId);
  // The signing certificate's subject is the signer's identity, not the product's
  // display name. Changing it would ship a different signer and break updates.
  assert.match(read('scripts/android_signing.py'), /CN=CHUGC Study Portal/);
  assert.equal(signed.android.certificateSha256, 'b272f92a219ddaa5e9e3b9fc25a5a3d8544080e4bb381e0c7bbe858d301a8fc8');
  // Desktop keeps its bundle identity for the same reason.
  assert.equal(JSON.parse(read('desktop/package.json')).build.appId, 'bd.edu.chugc.studyportal.desktop');
});

test('the names people actually see carry the new brand', () => {
  const config = JSON.parse(read('data/app-release.json'));
  assert.equal(config.productName, 'CGC Study Platform');
  assert.match(read('android/app/src/main/res/values/strings.xml'), />CGC Study Platform</);
  assert.doesNotMatch(read('android/app/src/main/res/values/strings.xml'), /CHUGC Study Portal/);
  const html = read('site/android-app.html');
  assert.doesNotMatch(html, /CHUGC Study Portal|CHUGC STUDY PORTAL/);
  assert.match(html, /CGC STUDY PLATFORM/);
});

test('published releases keep the names they were signed and hashed under', () => {
  // Old bytes are immutable: their filenames are in checksums, notes and mirrors.
  const signed = JSON.parse(read('data/android-signed-release.json'));
  if (signed.version !== JSON.parse(read('data/app-release.json')).version) {
    assert.match(signed.file, /^CHUGC-Study-Portal-/, 'the live beta.6 APK cannot be renamed');
  }
  const mirror = read('scripts/mirror-verified-releases.cjs');
  for (const name of ['CHUGC-Study-Portal-1.0.0-beta.1-android-debug.apk',
    'CHUGC-Study-Portal-Lite-1.0.0-beta.1-linux.deb']) {
    assert.ok(mirror.includes(name), `archived release name is part of the verified record: ${name}`);
  }
});
