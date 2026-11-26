const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('a standalone workflow is the only IndexNow publisher after the Pages retirement', () => {
  const yml = read('.github/workflows/indexnow.yml');
  // The site is served by Cloudflare Workers and the Pages publisher was removed
  // entirely, so this workflow is the only thing that ever talks to IndexNow.
  assert.equal(fs.existsSync(path.join(root, '.github/workflows/pages.yml')), false, 'retired Pages workflow stays deleted');
  assert.match(yml, /^on:\n/m);
  assert.match(yml, /branches: \[main\]/);
  assert.match(yml, /- 'site\/\*\*'/);
  assert.match(yml, /fetch-depth: 0/, 'changed-page list needs git history');
  assert.match(yml, /node --test tests\/indexnow\.test\.cjs/, 'endpoint/key/change mapping is tested first');
  assert.match(yml, /if: github\.repository == 'chugc\/Web-Linked-Structure'/);

  // Never publish anything, never write to the repo.
  assert.doesNotMatch(yml, /deploy-pages|wrangler deploy|git push|contents: write/);
  assert.match(yml, /permissions:\n  contents: read/);

  // Wait for the Workers build to serve the new sitemap and key before pinging.
  const wait = yml.indexOf('Wait until the Workers build serves');
  const submit = yml.indexOf('Submit changed pages to IndexNow');
  assert.ok(wait > 0 && submit > wait, 'staleness guard runs before the submission');
  const guard = yml.slice(wait, submit);
  assert.match(guard, /SITE_ORIGIN: https:\/\/web\.chugc\.workers\.dev/);
  assert.match(guard, /\$SITE_ORIGIN\/sitemap\.xml/);
  assert.match(guard, /\$SITE_ORIGIN\/\$key_file/);
  assert.match(yml.slice(wait, submit), /continue-on-error: true/);
  assert.match(yml.slice(wait, submit), /sleep 15/);

  // Correct script arguments for both modes.
  assert.match(yml, /node scripts\/indexnow\.cjs --before "\$BEFORE" --after "\$GITHUB_SHA"/);
  assert.match(yml, /node scripts\/indexnow\.cjs --all/);
  assert.match(yml, /indexnow_all:/);
});

test('the IndexNow key file stays public, unique and self-describing', () => {
  const keys = fs.readdirSync(path.join(root, 'site')).filter(name => /^[a-f0-9]{32}\.txt$/.test(name));
  assert.equal(keys.length, 1, 'exactly one key file, so findKey() cannot be ambiguous');
  const value = fs.readFileSync(path.join(root, 'site', keys[0]), 'utf8').trim();
  assert.equal(value, keys[0].slice(0, -4), 'file content must be the key itself');
});
