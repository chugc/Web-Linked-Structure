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

test('only the separately scoped main delivery job has issue/OIDC permissions and a modest schedule', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const source = read('.github/workflows/feedback-issues.yml');
  const triggers = source.slice(source.indexOf('\non:'), source.indexOf('\npermissions:'));
  assert.match(triggers, /workflow_dispatch:/);
  assert.match(triggers, /cron: '7,22,37,52 \* \* \* \*'/);
  assert.doesNotMatch(triggers, /push:|pull_request/);
  const diagnostic = source.slice(source.indexOf('  diagnostic:'), source.indexOf('  deliver:'));
  assert.doesNotMatch(diagnostic, /id-token: write|issues: write|GITHUB_TOKEN:/);
  assert.match(source, /if: github.repository == 'chugc\/Web-Linked-Structure' && github.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(source, /continue-on-error|\|\| true|actions\/github-script/);
  const processor = read('scripts/process-feedback.cjs');
  assert.match(processor, /functions\/v1\/study-feedback/);
  assert.match(processor, /web\.chugc\.workers\.dev\/study-feedback-processor/);
  assert.doesNotMatch(processor, /numb-netizen\/Temp|functions\/v1\/feedback['"/]/);
});
