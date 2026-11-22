'use strict';
// Read-only, bounded artifact-index readiness gate. Never deploys or requests OIDC.
const assert = require('node:assert/strict');
const repository = 'numb-netizen/Web-Linked-Structure';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitForPagesArtifact({env = process.env, fetcher = fetch, pause = delay, attempts = 12} = {}) {
  assert.equal(env.GITHUB_REPOSITORY, repository, 'Pages artifact must belong to this repository');
  for (const name of ['GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'EXPECTED_ARTIFACT_ID']) {
    assert.match(env[name] || '', /^[1-9][0-9]*$/, `${name} must be an exact positive ID`);
  }
  assert.match(env.GITHUB_SHA || '', /^[a-f0-9]{40}$/, 'exact source commit required');
  assert.ok(env.GH_TOKEN, 'read-only Actions metadata token required');
  const name = `github-pages-${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT}`;
  assert.equal(env.PAGES_ARTIFACT_NAME, name, 'upload/deploy artifact must be unique to this run attempt');
  const url = `https://api.github.com/repos/${repository}/actions/runs/${env.GITHUB_RUN_ID}/artifacts?per_page=100&name=${encodeURIComponent(name)}`;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await fetcher(url, {method:'GET', redirect:'error', signal:AbortSignal.timeout(10000),
      headers:{Authorization:`Bearer ${env.GH_TOKEN}`, Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28'}});
    if (response.ok) {
      const data = await response.json();
      assert.ok(Array.isArray(data.artifacts), 'invalid artifact-list response');
      assert.ok(data.total_count <= data.artifacts.length, 'artifact list is truncated; refusing ambiguous deployment');
      const matches = data.artifacts.filter(artifact => artifact.name === name);
      assert.ok(matches.length <= 1, 'duplicate attempt-specific Pages artifacts; refusing to choose one');
      if (matches.length === 1) {
        const artifact = matches[0];
        assert.equal(String(artifact.id), env.EXPECTED_ARTIFACT_ID, 'artifact must be the exact upload output');
        assert.equal(artifact.expired, false, 'uploaded artifact must not be expired');
        assert.ok(artifact.size_in_bytes > 0, 'uploaded artifact must be nonempty');
        if (artifact.workflow_run) {
          assert.equal(String(artifact.workflow_run.id), env.GITHUB_RUN_ID);
          assert.equal(artifact.workflow_run.head_sha, env.GITHUB_SHA, 'artifact source must match deployment source');
        }
        return {id:artifact.id, name};
      }
    } else if (response.status !== 429 && response.status < 500) {
      throw new Error(`Pages artifact metadata HTTP ${response.status}; refusing deployment`);
    }
    if (attempt + 1 < attempts) await pause(2000);
  }
  throw new Error('Exact uploaded Pages artifact did not become discoverable within the bounded readiness window');
}
if (require.main === module) {
  waitForPagesArtifact().then(artifact => console.log(`Pages artifact indexed: ${artifact.name} (${artifact.id})`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {waitForPagesArtifact};
