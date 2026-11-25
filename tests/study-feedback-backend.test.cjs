const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {generateKeyPairSync, createSign} = require('node:crypto');
const {handle, verifyActions} = require('../supabase/functions/study-feedback/index.js');
const legacy = require('../supabase/functions/feedback/index.js');
const env = {SUPABASE_URL:'https://db.example', SUPABASE_SERVICE_ROLE_KEY:'not-a-real-key'};
const root = 'https://example.test/functions/v1/study-feedback/';
const id = 'aabbccdd-1234-4567-8901-123456789abc';
const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength:2048});
const jwk = {...publicKey.export({format:'jwk'}), kid:'test', alg:'RS256'};
const jwks = () => Response.json({keys:[jwk]});
function claims() {
  const now = Math.floor(Date.now()/1000);
  return {iss:'https://token.actions.githubusercontent.com', aud:'https://web.chugc.workers.dev/study-feedback-processor',
    repository:'chugc/Web-Linked-Structure', ref:'refs/heads/main',
    workflow_ref:'chugc/Web-Linked-Structure/.github/workflows/feedback-issues.yml@refs/heads/main',
    event_name:'schedule', iat:now, nbf:now-1, exp:now+300};
}
function token(data = claims(), header = {alg:'RS256', kid:'test'}) {
  const raw = [header, data].map(value => Buffer.from(JSON.stringify(value)).toString('base64url')).join('.');
  return raw + '.' + createSign('RSA-SHA256').update(raw).sign(privateKey).toString('base64url');
}
function request(route, data, headers = {}) {
  return new Request(root+route, {method:'POST', headers:{'content-type':'application/json', ...headers}, body:JSON.stringify(data)});
}
function authorized(route, data) {
  const headers = {authorization:'Bearer '+token()};
  return data === undefined ? new Request(root+route, {headers}) : request(route, data, headers);
}
function withJwks(database) {
  return (url, options) => String(url).endsWith('/.well-known/jwks') ? jwks() : database(String(url), options);
}

test('new submit writes only its separate RPC, trims input and returns no private database fields', async () => {
  const calls = [];
  const response = await handle(request('submit', {title:' অ্যাপের সমস্যা ', body:' বিবরণ\nদ্বিতীয় লাইন '}, {origin:'hscapp://site'}), env,
    async (url, options) => { calls.push({url, options}); return Response.json(id); });
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), {accepted:true});
  assert.equal(response.headers.get('access-control-allow-origin'), 'hscapp://site');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://db.example/rest/v1/rpc/enqueue_study_feedback');
  assert.deepEqual(JSON.parse(calls[0].options.body), {p_title:'অ্যাপের সমস্যা', p_body:'বিবরণ\nদ্বিতীয় লাইন'});
});

test('new submit rejects invalid types, controls, malformed/oversized JSON and bad content types before database access', async () => {
  let calls = 0;
  const db = async () => { calls++; throw Error('must not query'); };
  for (const data of [null, [], {}, {title:1, body:'x'}, {title:' ', body:'x'}, {title:'x', body:'\n '},
    {title:'a'.repeat(121), body:'x'}, {title:'x', body:'a'.repeat(501)},
    {title:'x\nheading', body:'x'}, {title:'x', body:'bad\u0000text'}]) {
    assert.equal((await handle(request('submit', data), env, db)).status, 400, JSON.stringify(data));
  }
  for (const [body, headers] of [['{', {}], ['x'.repeat(4097), {}], ['{}', {'content-length':'4097'}],
    ['{}', {'content-type':'text/plain'}], ['{}', {'content-type':'application/json-evil'}]]) {
    const req = new Request(root+'submit', {method:'POST', headers:{'content-type':'application/json', ...headers}, body});
    assert.equal((await handle(req, env, db)).status, 400);
  }
  assert.equal(calls, 0);
  assert.equal((await handle(request('submit', {title:'x', body:'y'}), {}, db)).status, 503);
  assert.equal(calls, 0);
});

test('separate service reports quota/unavailable honestly without leaking internal errors', async () => {
  const req = () => request('submit', {title:'x', body:'y'});
  const limited = await handle(req(), env, async () => Response.json({message:'feedback_rate_limit'}, {status:400}));
  assert.equal(limited.status, 429); assert.deepEqual(await limited.json(), {error:'rate_limit'});
  for (const db of [async () => Response.json({message:'internal credentials must never leak'}, {status:500}),
    async () => { throw Error('private stack/secret'); }]) {
    const response = await handle(req(), env, db);
    assert.equal(response.status, 503); assert.deepEqual(await response.json(), {error:'unavailable'});
  }
});

test('CHUGC CORS accepts only public and current native origins, never the unrelated legacy Lite server', async () => {
  const allowed = ['https://web.chugc.workers.dev', 'https://chugc.cc.cd', 'https://hsc2027.de5.net', 'hscapp://site', 'http://127.0.0.1:19829'];
  for (const origin of [...allowed, 'http://127.0.0.1:19828', 'http://localhost:19829', 'null',
    'https://web.chugc.workers.dev.evil.example', 'http://web.chugc.workers.dev', 'https://evil.example']) {
    const response = await handle(new Request(root+'submit', {method:'OPTIONS', headers:{origin}}), env);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), allowed.includes(origin) ? origin : null, origin);
    assert.equal(response.headers.get('vary'), 'Origin');
    assert.notEqual(response.headers.get('access-control-allow-origin'), '*');
  }
});

test('separate OIDC verifies signature and exact repo/main/workflow/event/audience/time; Temp cannot enter', async () => {
  const req = data => new Request(root+'queue', {headers:{authorization:'Bearer '+token(data)}});
  assert.equal(await verifyActions(req(claims()), jwks), true);
  assert.equal(await verifyActions(req({...claims(), event_name:'workflow_dispatch'}), jwks), true);
  const now = Math.floor(Date.now()/1000);
  for (const patch of [{iss:'evil'}, {aud:'https://hsc2027.de5.net/feedback-processor'}, {aud:'https://chugc.cc.cd/study-feedback-processor'}, {repository:'attacker/repo'},
    {repository:'numb-netizen/Temp', workflow_ref:'numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main'},
    {repository:'numb-netizen/Web-Linked-Structure', workflow_ref:'numb-netizen/Web-Linked-Structure/.github/workflows/feedback-issues.yml@refs/heads/main'},
    {ref:'refs/heads/feature'}, {workflow_ref:'other'}, {event_name:'push'}, {event_name:'pull_request'},
    {exp:now-1}, {exp:'9999999999'}, {iat:now+120}, {iat:now-901}, {nbf:now+120}, {nbf:'not-a-number'}]) {
    assert.equal(await verifyActions(req({...claims(), ...patch}), jwks), false, JSON.stringify(patch));
  }
  let calls = 0;
  const wrongRepo = req({...claims(), repository:'numb-netizen/Temp', workflow_ref:'numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main'});
  assert.equal((await handle(wrongRepo, env, async () => { calls++; throw Error('must not query'); })).status, 401);
  assert.equal(calls, 0, 'a signed legacy-repo identity is rejected before any private DB/JWKS request');
  const parts = token().split('.'); parts[2] = 'A'.repeat(parts[2].length);
  assert.equal(await verifyActions(new Request(root+'queue', {headers:{authorization:'Bearer '+parts.join('.')}}), jwks), false);
  assert.equal(await verifyActions(new Request(root+'queue', {headers:{authorization:'Bearer '+token(claims(), {alg:'HS256', kid:'test'})}}), jwks), false);
  assert.equal(await verifyActions(req(claims()), async () => new Response('', {status:503})), false);
  assert.equal(await legacy.verifyActions(req(claims()), jwks), false, 'new identity still has NO permission on the legacy function');
});

test('private queue and mark touch only study_feedback_queue; no public reader or already-marked overwrite', async () => {
  for (const route of ['queue', 'mark']) {
    const response = await handle(new Request(root+route), env, async () => { throw Error('no public DB access'); });
    assert.equal(response.status, 401);
  }
  let calls = [];
  const database = async (url, options) => { calls.push({url, options}); return Response.json(options.method === 'PATCH' ? [{id}] : []); };
  const response = await handle(authorized('queue'), env, withJwks(database));
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), []);
  assert.equal(calls[0].url, 'https://db.example/rest/v1/study_feedback_queue?select=id,title,body,created_at&issue_number=is.null&order=created_at.asc,id.asc&limit=5');
  assert.equal((await handle(authorized('mark', {id, issue_number:17}), env, withJwks(database))).status, 200);
  assert.equal(calls[1].url, 'https://db.example/rest/v1/study_feedback_queue?id=eq.'+id+'&issue_number=is.null');
  assert.deepEqual(JSON.parse(calls[1].options.body), {issue_number:17});
  assert.equal((await handle(authorized('mark', {id, issue_number:18}), env, withJwks(async () => Response.json([])))).status, 409);
  calls = [];
  for (const data of [{id:'bad&query=x', issue_number:1}, {id, issue_number:0}, {id, issue_number:1.5}, {id, issue_number:'1'}]) {
    assert.equal((await handle(authorized('mark', data), env, withJwks(database))).status, 400);
  }
  assert.equal(calls.length, 0);
  assert.equal((await handle(authorized('queue'), env, withJwks(async () => new Response('', {status:500})))).status, 503);
  assert.equal((await handle(new Request(root+'unknown'), env, database)).status, 404);
});

test('new migration is RLS-private, serialized, service-role-only and never modifies the legacy queue', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const sql = read('supabase/migrations/20261119100000_study_feedback_queue.sql');
  assert.match(sql, /CREATE TABLE public\.study_feedback_queue/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON public\.study_feedback_queue FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.enqueue_study_feedback\(text,text\) FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /pg_advisory_xact_lock\(\d+\)/);
  assert.match(sql, /interval '1 hour'\) >= 5/);
  assert.match(sql, /SECURITY DEFINER SET search_path = pg_catalog, public/);
  assert.doesNotMatch(sql, /\b(?:DROP|TRUNCATE|DELETE)\b|public\.feedback_queue|public\.enqueue_feedback\(/);
  const old = read('supabase/migrations/20261118090000_feedback_queue.sql');
  assert.notEqual(sql.match(/pg_advisory_xact_lock\((\d+)\)/)[1], old.match(/pg_advisory_xact_lock\((\d+)\)/)[1]);
});
