const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('every published app flavour is mirrored into GitHub Packages without rebuilding', () => {
  const workflow = read('.github/workflows/package-apps.yml');
  const script = read('scripts/publish-packages.sh');

  // Packaging is a mirror, not a second build: it must read releases and never compile.
  assert.match(workflow, /packages:\s*write/, 'the job needs the packages scope');
  assert.doesNotMatch(workflow, /gradlew|electron-builder|npm run build|make all/, 'no rebuild happens here');
  assert.match(workflow, /gh release download|publish-packages\.sh/, 'bytes come from a release');

  // Triggered manually and on every newly published release.
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /types:\s*\[published\]/);
  assert.match(workflow, /if:\s*github\.repository == 'chugc\/Web-Linked-Structure'/, 'fork runs cannot push packages');

  // The command inherited from the previous workflow lives here, not in the YAML.
  assert.match(script, /oras push/, 'ghcr push happens through oras');
  assert.match(script, /gh release download/, 'assets are downloaded from the release');
  assert.match(script, /--artifact-type application\/vnd\.chugc\.study-portal\.app\.v1/);
  // Moving beta tag so the newest build is findable without a version number.
  assert.match(script, /oras tag .*:.*\s+beta/, 'a beta channel tag is published');
});

test('the package plan covers Android, Windows, Linux and Lite separately', () => {
  const script = read('scripts/publish-packages.sh');
  for (const suffix of ['android', 'android-debug', 'windows', 'linux', 'lite-linux', 'lite-windows'])
    assert.ok(script.includes(suffix), `package ${suffix} is planned`);
  // Signed and debug Android must never land in the same package.
  assert.match(script, /\*-android-signed\*\)[\s\S]*?\*-android\*\)/, 'signed is matched before debug');
});
