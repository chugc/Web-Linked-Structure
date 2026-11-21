const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {isDeliveryContext, run} = require('../scripts/process-feedback.cjs');
const owner = {GITHUB_REPOSITORY: 'numb-netizen/Temp', GITHUB_REF: 'refs/heads/main',
  GITHUB_WORKFLOW_REF: 'numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main', GITHUB_EVENT_NAME: 'schedule'};

test('processor ownership is exact: only the original main workflow with schedule/dispatch can request OIDC', () => {
  assert.equal(isDeliveryContext(owner), true);
  assert.equal(isDeliveryContext({...owner, GITHUB_EVENT_NAME:'workflow_dispatch'}), true);
  for (const patch of [{GITHUB_REPOSITORY:'numb-netizen/Web-Linked-Structure'}, {GITHUB_REF:'refs/heads/test'},
    {GITHUB_WORKFLOW_REF:'numb-netizen/Temp/.github/workflows/some-other.yml@refs/heads/main'}, {GITHUB_EVENT_NAME:'push'},
    {GITHUB_EVENT_NAME:'pull_request'}, {GITHUB_REPOSITORY:'attacker/Temp'}]) assert.equal(isDeliveryContext({...owner, ...patch}), false);
  assert.equal(isDeliveryContext({}), false);
});

test('copied worker exits diagnostically before any token/queue/issue request, without hiding failures in the authorized worker', async () => {
  const oldFetch = global.fetch, oldEnv = {...process.env};
  let calls = 0;
  global.fetch = async () => { calls++; throw Error('Network intentionally unavailable'); };
  try {
    Object.assign(process.env, owner, {GITHUB_REPOSITORY:'numb-netizen/Web-Linked-Structure',
      GITHUB_WORKFLOW_REF:'numb-netizen/Web-Linked-Structure/.github/workflows/feedback-issues.yml@refs/heads/main'});
    delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
    assert.deepEqual(await run(), {skipped:true, owner:'numb-netizen/Temp'});
    assert.equal(calls, 0);
    Object.assign(process.env, owner, {ACTIONS_ID_TOKEN_REQUEST_URL:'https://oidc.example/token'});
    await assert.rejects(run(), /Network intentionally unavailable/);
    assert.equal(calls, 1, 'real authorized-worker errors remain failures, not swallowed notifications');
  } finally { global.fetch = oldFetch; process.env = oldEnv; }
});

test('this repository has no duplicate cron and no privileged token in its manual diagnostic job', () => {
  const source = fs.readFileSync(path.join(__dirname, '../.github/workflows/feedback-issues.yml'), 'utf8');
  const triggers = source.slice(source.indexOf('\non:'), source.indexOf('\npermissions:'));
  assert.match(triggers, /workflow_dispatch:/);
  assert.doesNotMatch(triggers, /schedule:|cron:|push:|pull_request/);
  const diagnostic = source.slice(source.indexOf('  diagnostic:'), source.indexOf('  deliver:'));
  assert.doesNotMatch(diagnostic, /id-token: write|issues: write|GITHUB_TOKEN:/);
  assert.match(source, /if: github.repository == 'numb-netizen\/Temp' && github.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(source, /continue-on-error|\|\| true|actions\/github-script/);
});
