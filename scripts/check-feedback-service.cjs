'use strict';
// Read-only public contract probe, run before explicitly preparing a release.
// NO submit POST, credentials, private queue read, test record or Issue creation.
const assert = require('node:assert/strict');
const endpoint = 'https://cciwbmtmlrlgpgewiaqk.supabase.co/functions/v1/study-feedback';
const origins = ['https://chugc.cc.cd', 'https://hsc2027.de5.net', 'https://numb-netizen.github.io', 'hscapp://site', 'http://127.0.0.1:19829'];
async function checkService(fetcher = fetch) {
  for (const origin of [...origins, 'https://untrusted.example']) {
    const response = await fetcher(endpoint + '/submit', {method:'OPTIONS', redirect:'error', signal:AbortSignal.timeout(15000),
      headers:{Origin:origin, 'Access-Control-Request-Method':'POST', 'Access-Control-Request-Headers':'content-type'}});
    assert.equal(response.status, 204, 'deployed public preflight must run without a Supabase JWT');
    assert.equal(response.headers.get('access-control-allow-origin'), origins.includes(origin) ? origin : null, origin);
    if (origins.includes(origin)) {
      assert.match(response.headers.get('access-control-allow-methods') || '', /\bPOST\b/);
      assert.match(response.headers.get('access-control-allow-headers') || '', /\bcontent-type\b/i);
    }
  }
  const denied = await fetcher(endpoint + '/queue', {method:'GET', redirect:'error', signal:AbortSignal.timeout(15000)});
  assert.equal(denied.status, 401, 'anonymous queue access must fail before any database read');
  assert.deepEqual(await denied.json(), {error:'unauthorized'});
  return {preflightOrigins:origins.length, untrustedOriginRejected:true, anonymousQueueRejected:true,
    productionSubmissions:0, queueItemsRead:0};
}
if (require.main === module) checkService().then(result => console.log('Live feedback public contract:', JSON.stringify(result)))
  .catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = {checkService, endpoint, origins};
