const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// A `needs:` that names a job which does not exist makes the whole workflow file
// invalid: GitHub answers HTTP 422 and the workflow can never be dispatched at all.
// That happened once — the Android job was removed but `draft` still needed it — so
// every workflow is now parsed here, without any YAML dependency.

const workflows = () => fs.readdirSync(path.join(root, '.github/workflows')).filter(n => /\.ya?ml$/.test(n));
const text = name => fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8');

// Jobs live at two spaces of indentation; `needs` at four.
function jobsIn(yaml) {
  const jobs = [];
  let current = null;
  const needs = {};
  const releases = {};
  for (const line of yaml.split('\n')) {
    const job = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (job) { current = job[1]; jobs.push(current); needs[current] = []; releases[current] = []; continue; }
    const need = /^ {4}needs:\s*(.+?)\s*$/.exec(line);
    if (need && current) {
      needs[current] = need[1].replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean);
      continue;
    }
    const env = /^ {4}environment:\s*(\S+)\s*$/.exec(line);
    if (env && current) releases[current] = [env[1]];
  }
  return {jobs, needs};
}

test('every needs: names a job that exists in the same workflow', () => {
  for (const name of workflows()) {
    const {jobs, needs} = jobsIn(text(name));
    const known = new Set(jobs);
    for (const [job, list] of Object.entries(needs)) {
      for (const dep of list) assert.ok(known.has(dep), `${name}: job '${job}' needs '${dep}', which does not exist`);
    }
  }
});

test('the app and Lite release workflows can actually be started by hand', () => {
  for (const name of ['app-release.yml', 'desktop-lite.yml']) {
    const yaml = text(name);
    assert.match(yaml, /^  workflow_dispatch:/m, `${name} is dispatchable`);
    const {jobs, needs} = jobsIn(yaml);
    assert.ok(jobs.includes('draft'), `${name} drafts a release`);
    assert.ok(needs.draft.length > 1, `${name} draft waits for the built packages`);
    for (const dep of needs.draft) assert.ok(jobs.includes(dep), `${name}: draft needs a real job '${dep}'`);
  }
});

test('the packaging jobs never publish without an explicit, guarded dispatch', () => {
  for (const name of ['app-release.yml', 'desktop-lite.yml']) {
    const yaml = text(name);
    const draft = yaml.slice(yaml.indexOf('\n  draft:'));
    assert.match(draft, /inputs\.prepare_release/, `${name}: draft is opt-in`);
    assert.match(draft, /gh release create/, `${name}: creates a release`);
    assert.match(draft, /--draft/, `${name}: never publishes directly`);
    assert.match(draft, /--prerelease/, `${name}: betas stay prereleases`);
    assert.match(draft, /refusing|already exists/i, `${name}: refuses to overwrite a published version`);
  }
});
