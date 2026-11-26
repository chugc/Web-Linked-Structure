const test = require('node:test');
const assert = require('node:assert/strict');
const {checkService, endpoint, origins} = require('../scripts/check-feedback-service.cjs');

test('public deployment probe checks real CORS/anonymous denial without any submit, credential or private read', async () => {
  const calls = [];
  const mock = async (url, options) => {
    calls.push({url, options});
    assert.equal(options.headers?.Authorization, undefined);
    assert.equal(options.body, undefined);
    if (options.method === 'GET') {
      assert.equal(url, endpoint+'/queue');
      return Response.json({error:'unauthorized'}, {status:401});
    }
    assert.equal(options.method, 'OPTIONS'); assert.equal(url, endpoint+'/submit');
    const origin = options.headers.Origin;
    return new Response(null, {status:204, headers:origins.includes(origin) ? {
      'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Access-Control-Allow-Headers':'content-type'} : {}});
  };
  assert.deepEqual(await checkService(mock), {preflightOrigins:5, untrustedOriginRejected:true, anonymousQueueRejected:true,
    productionSubmissions:0, queueItemsRead:0});
  assert.equal(calls.length, 7);
  assert.equal(calls.filter(call => call.options.method === 'GET').length, 1);
});

test('deployment probe fails visibly on a missing/incorrect CORS service and never accepts a public queue', async () => {
  await assert.rejects(checkService(async () => new Response('', {status:503})), /preflight/);
  await assert.rejects(checkService(async () => new Response(null, {status:204})), /web\.chugc\.workers\.dev/);
  const preflight = async (_url, options) => options.method === 'GET' ? Response.json([], {status:200}) : new Response(null, {status:204,
    headers:origins.includes(options.headers.Origin) ? {'access-control-allow-origin':options.headers.Origin,
      'access-control-allow-methods':'POST', 'access-control-allow-headers':'content-type'} : {}});
  await assert.rejects(checkService(preflight), /anonymous queue access/);
});
