const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {waitForPagesArtifact} = require('../scripts/wait-pages-artifact.cjs');
const env = {GITHUB_REPOSITORY:'numb-netizen/Web-Linked-Structure', GITHUB_RUN_ID:'123', GITHUB_RUN_ATTEMPT:'2',
  GITHUB_SHA:'a'.repeat(40), EXPECTED_ARTIFACT_ID:'456', PAGES_ARTIFACT_NAME:'github-pages-123-2', GH_TOKEN:'offline-test-token'};
const artifact = {id:456, name:env.PAGES_ARTIFACT_NAME, expired:false, size_in_bytes:1000,
  workflow_run:{id:123, head_sha:env.GITHUB_SHA}};
const response = (artifacts, status=200, total_count=artifacts.length) => ({ok:status===200, status, json:async()=>({total_count, artifacts})});

test('Pages waits for exact upload readiness, ignoring old-attempt names; every request is read-only and bounded', async () => {
  let calls=0, pauses=0;
  const result = await waitForPagesArtifact({env, pause:async ms=>{assert.equal(ms,2000);pauses++;}, fetcher:async(url, init)=>{
    assert.ok(url.startsWith('https://api.github.com/repos/numb-netizen/Web-Linked-Structure/actions/runs/123/artifacts?'));
    assert.ok(url.includes('name=github-pages-123-2'));
    assert.equal(init.method,'GET'); assert.equal(init.redirect,'error'); assert.ok(init.signal);
    assert.equal(init.headers.Authorization,'Bearer offline-test-token'); assert.equal(init.body,undefined);
    return ++calls===1 ? response([]) : response([{...artifact,id:100,name:'github-pages-123-1'},artifact]);
  }});
  assert.deepEqual(result,{id:456,name:'github-pages-123-2'}); assert.equal(calls,2); assert.equal(pauses,1);
});

test('Pages readiness cannot silently time out into a deployment', async () => {
  let calls=0, pauses=0;
  await assert.rejects(waitForPagesArtifact({env, attempts:3, pause:async()=>{pauses++;}, fetcher:async()=>{calls++;return response([]);}}), /bounded readiness window/);
  assert.equal(calls,3); assert.equal(pauses,2);
});

test('Pages rejects wrong upload/source/run, duplicates, expired/empty and truncated metadata', async () => {
  const cases = [response([artifact,artifact]), response([{...artifact,id:789}]), response([{...artifact,expired:true}]),
    response([{...artifact,size_in_bytes:0}]), response([{...artifact,workflow_run:{id:999,head_sha:env.GITHUB_SHA}}]),
    response([{...artifact,workflow_run:{id:123,head_sha:'b'.repeat(40)}}]), response([artifact],200,101)];
  for (const value of cases) await assert.rejects(waitForPagesArtifact({env,pause:async()=>assert.fail('must fail immediately'),fetcher:async()=>value}));
});

test('Pages retries only transient HTTP errors, not missing permissions', async () => {
  for (const status of [401,403,404]) await assert.rejects(waitForPagesArtifact({env,pause:async()=>assert.fail('permanent errors must not retry'),fetcher:async()=>response([],status)}),new RegExp(`HTTP ${status}`));
  const responses=[response([],503),response([],429),response([artifact])];
  assert.equal((await waitForPagesArtifact({env,pause:async()=>{},fetcher:async()=>responses.shift()})).id,456);
});

test('Pages gate fails before networking on invalid or mismatched workflow inputs', async () => {
  for (const changes of [{GITHUB_REPOSITORY:'other/repo'},{GITHUB_RUN_ATTEMPT:'0'},{GITHUB_RUN_ID:'../123'},
    {EXPECTED_ARTIFACT_ID:''},{GITHUB_SHA:'main'},{PAGES_ARTIFACT_NAME:'github-pages'},{GH_TOKEN:''}]) {
    await assert.rejects(waitForPagesArtifact({env:{...env,...changes},fetcher:async()=>assert.fail('no networking')}));
  }
});

test('Pages upload, readiness and deployment use one run-attempt-specific artifact name without deleting old artifacts', () => {
  const workflow=fs.readFileSync(path.join(__dirname,'../.github/workflows/pages.yml'),'utf8');
  assert.ok(workflow.includes('PAGES_ARTIFACT_NAME: github-pages-${{ github.run_id }}-${{ github.run_attempt }}'));
  assert.ok(workflow.includes('name: ${{ env.PAGES_ARTIFACT_NAME }}'));
  assert.ok(workflow.includes('artifact_name: ${{ env.PAGES_ARTIFACT_NAME }}'));
  assert.ok(workflow.includes('EXPECTED_ARTIFACT_ID: ${{ steps.pages_artifact.outputs.artifact_id }}'));
  assert.ok(workflow.indexOf('node scripts/wait-pages-artifact.cjs') < workflow.indexOf('uses: actions/deploy-pages'));
  assert.match(workflow,/actions: read/); assert.doesNotMatch(workflow,/actions: write|--clobber|DELETE/);
});
