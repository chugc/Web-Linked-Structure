// The app is a thin shell around a copy of site/. A correction only reaches a phone
// because the app picks up offline-manifest.json and switches to the new snapshot by
// itself. These checks keep that promise from regressing back to a "tap to update"
// button, a full re-download for every change, or a version that never moves.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const activity = read('android/app/src/main/java/bd/edu/hsc2027/MainActivity.java');
const store = read('android/app/src/main/java/bd/edu/hsc2027/LocalSiteStore.java');

test('a verified update is switched on without the reader tapping anything', () => {
  const check = activity.slice(activity.indexOf('private void checkForUpdates()'),
    activity.indexOf('private void applyUpdate()'));
  assert.match(check, /if \(snapshot != null\)[\s\S]*?applyUpdate\(\);/,
    'a staged snapshot must be activated in the same pass');
  assert.doesNotMatch(check, /updateButton\.setVisibility\(View\.VISIBLE\)/,
    'the update must not wait behind a button');
  // The button stays as a retry only, after an automatic apply failed.
  const apply = activity.slice(activity.indexOf('private void applyUpdate()'),
    activity.indexOf('protected void onResume()'));
  assert.match(apply, /catch \(java\.io\.IOException e\)[\s\S]*?updateButton\.setVisibility\(View\.VISIBLE\)/);
});

test('a change is only downloaded where the bytes changed', () => {
  assert.match(store, /if \(carryOver\(current, entry, file\)\) continue;/,
    'unchanged files are copied from the device snapshot, not fetched again');
  assert.match(store, /private boolean carryOver\(File snapshot, OfflineManifest\.Entry entry, File destination\)/);
  assert.match(store, /local\.getAbsolutePath\(\)\.equals\(destination\.getAbsolutePath\(\)\)/,
    'a file is never copied onto itself');
  // The reuse path still has to prove the copy with the manifest hash.
  const helper = store.slice(store.indexOf('private boolean carryOver'));
  const body = helper.slice(0, helper.indexOf('private boolean matches'));
  assert.match(body, /OfflineManifest\.hex\(hash\.digest\(\)\)\.equals\(entry\.hash\)/,
    'reused bytes must be verified, not assumed');
  assert.match(body, /if \(!ok\) destination\.delete\(\)/,
    'a rejected copy must not be left in the staging folder');
});

test('the app checks again when it is reopened and shortly after', () => {
  const resume = activity.slice(activity.indexOf('protected void onResume()'),
    activity.indexOf('private boolean route('));
  assert.match(resume, /scheduleRefresh\(\)/, 'returning to the app is an update moment');
  assert.match(resume, /postDelayed\(refresh, REFRESH_DELAY_MS\)/);
  assert.match(activity, /REFRESH_DELAY_MS = 60_000L/);
  assert.match(activity, /removeCallbacks\(refresh\)/, 'no duplicate timers');
});

test('the manifest update path keeps integrity: staging, verification, atomic switch', () => {
  assert.match(store, /if \(!new File\(stage, "\.complete"\)\.createNewFile\(\)\)/);
  assert.match(store, /if \(!stage\.renameTo\(finalDir\)\)/);
  assert.match(store, /if \(!done\) deleteTree\(stage\)/, 'a failed update never half-applies');
  assert.match(store, /FileInputStream\(local\)|new FileInputStream/);
});

test('the shell version moves so the store is rebuilt after this change', () => {
  const gradle = read('android/app/build.gradle');
  const code = Number((gradle.match(/versionCode (\d+)/) || [])[1]);
  const name = (gradle.match(/versionName '([^']+)'/) || [])[1];
  assert.ok(Number.isSafeInteger(code) && code >= 6, `versionCode ${code} must be above the shipped 5`);
  assert.match(name, /^1\.0\.0-beta\.\d+$/);
  assert.equal(Number(name.split('.').pop()), code, 'the code and the beta number agree');
});
