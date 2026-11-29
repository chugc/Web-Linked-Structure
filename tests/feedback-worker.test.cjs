const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {isDeliveryContext, run} = require('../scripts/process-feedback.cjs');
const owner = {GITHUB_REPOSITORY: 'chugc/Web-Linked-Structure', GITHUB_REF: 'refs/heads/main',
  GITHUB_WORKFLOW_REF: 'chugc/Web-Linked-Structure/.github/workflows/feedback-issues.yml@refs/heads/main', GITHUB_EVENT_NAME: 'schedule'};

test('CHUGC processor ownership is exact and never accepts the Temp worker, branches, forks or other events', () => {
  assert.equal(isDeliveryContext(owner), true);
  assert.equal(isDeliveryContext({...owner, GITHUB_EVENT_NAME:'workflow_dispatch'}), true);
  for (const patch of [{GITHUB_REPOSITORY:'numb-netizen/Temp'}, {GITHUB_REPOSITORY:'numb-netizen/Web-Linked-Structure'}, {GITHUB_REF:'refs/heads/test'},
    {GITHUB_WORKFLOW_REF:'chugc/Web-Linked-Structure/.github/workflows/some-other.yml@refs/heads/main'}, {GITHUB_EVENT_NAME:'push'},
    {GITHUB_EVENT_NAME:'pull_request'}, {GITHUB_REPOSITORY:'attacker/Web-Linked-Structure'}]) assert.equal(isDeliveryContext({...owner, ...patch}), false);
  assert.equal(isDeliveryContext({}), false);
});

test('non-owner worker exits before token/queue/issue requests; authorized delivery errors still fail', async () => {
  const oldFetch = global.fetch, oldEnv = {...process.env};
  let calls = 0;
  global.fetch = async () => { calls++; throw Error('Network intentionally unavailable'); };
  try {
    Object.assign(process.env, owner, {GITHUB_REPOSITORY:'numb-netizen/Temp',
      GITHUB_WORKFLOW_REF:'numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main'});
    delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
    assert.deepEqual(await run(), {skipped:true, owner:'chugc/Web-Linked-Structure'});
    assert.equal(calls, 0);
    Object.assign(process.env, owner, {ACTIONS_ID_TOKEN_REQUEST_URL:'https://oidc.example/token'});
    await assert.rejects(run(), /Network intentionally unavailable/);
    assert.equal(calls, 1);
  } finally { global.fetch = oldFetch; process.env = oldEnv; }
});

test('feedback delivery no longer needs a per-hour GitHub Actions job at all', () => {
  const root = path.join(__dirname, '..');
  // The Supabase queue + OIDC bridge + 4-per-hour cron cost ~2880 runs a month and
  // contributed to an account suspension. Delivery is now a Google Apps Script
  // web app that mails the owner directly, so the cron must stay deleted.
  assert.equal(fs.existsSync(path.join(root, '.github/workflows/feedback-issues.yml')), false,
    'the per-hour feedback workflow stays removed');
  const workflows = fs.readdirSync(path.join(root, '.github/workflows'));
  for (const name of workflows) {
    const source = fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8');
    assert.doesNotMatch(source, /cron: '\d+,\d+,\d+,\d+ \* \* \* \*'/, `${name}: no 4-per-hour cron is allowed back`);
    assert.doesNotMatch(source, /process-feedback\.cjs/, `${name}: the OIDC feedback bridge is retired`);
  }
  // The replacement is a self-hosted Apps Script mailer with a per-hour cap and a bot trap.
  const mailer = fs.readFileSync(path.join(root, 'apps-script/feedback-mailer.gs'), 'utf8');
  assert.match(mailer, /MAX_PER_HOUR/);
  assert.match(mailer, /CacheService/);
  assert.match(mailer, /if \(data\.website\) return reply/);
});
