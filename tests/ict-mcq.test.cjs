'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const core = require('../site/assets/ict-mcq-core.js');
const generator = require('../scripts/ict-mcq.cjs');
const bank = require('../site/assets/ict-mcq-bank.js');
const {pages, graph, hrefFor} = require('../scripts/site-graph.cjs');
const {makeManifest} = require('../scripts/offline-manifest.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const copy = () => structuredClone(bank);
function random(seed) { return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; }; }

test('the exact pinned 24 ICT drafts and explanations remain separate from the PDF-based Bangla bank', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, generator.SOURCE))).digest('hex'), generator.SOURCE_SHA256);
  assert.deepEqual(bank, generator.loadBank()); core.validateBank(bank);
  const raw = JSON.parse(read(generator.SOURCE));
  assert.deepEqual(bank.questions.map(q => q.id), Array.from({length:24}, (_, i) => `ict-topology-cable-${String(i + 1).padStart(3, '0')}`));
  const positions = [0, 0, 0, 0];
  bank.questions.forEach((q, i) => {
    const row = raw.questions.ict['1'][i];
    // The pinned source always lists the correct option first. The generator rotates
    // it to position i % 4 so the bank itself is not answerable by picking (ক) every
    // time; the prompt, all four options, the explanation and the difficulty must
    // still be exactly the pinned text.
    assert.equal(q.prompt, row[0]);
    assert.deepEqual(q.options.slice().sort(), row.slice(1, 5).slice().sort());
    assert.equal(q.options[q.answer], row[1], `${q.id}: the marked option is still the source answer`);
    assert.equal(q.answer, i % 4, `${q.id}: the answer is rotated, not pinned to (ক)`);
    assert.equal(q.explanation, row[5]); assert.equal(q.difficulty, row[6]);
    positions[i % 4]++;
    assert.ok(q.explanation.length >= 60);
  });
  // A learner must not be able to guess by position.
  assert.deepEqual(positions, [6, 6, 6, 6]);
  assert.equal(bank.source, 'ai_draft'); assert.equal(bank.teacherVerified, false);
  assert.match(bank.sourceNote, /শিক্ষকের যাচাই বাকি/);
  assert.equal(bank.provenance.commit, generator.SOURCE_COMMIT);
  assert.equal(bank.topic, 'network-topology-cable');
  assert.equal(require('../data/bangla-mcq.json').questions.length, 130);
  assert.match(read('.gitattributes'), /^data\/mcq\/ict-topology-cable\.json text eol=lf$/m);
});

test('invalid or misleading topic banks fail closed', () => {
  const mutations = [b=>{b.schemaVersion=2;}, b=>{b.subject='bangla';}, b=>{b.topic='all';}, b=>{b.teacherVerified=true;}, b=>{b.source='verified';},
    b=>{b.sourceNote='';}, b=>{b.questions.pop();}, b=>{b.questions[0].id=b.questions[1].id;}, b=>{b.questions[0].prompt=b.questions[1].prompt;},
    b=>{b.questions[0].options[0]=b.questions[0].options[1];}, b=>{b.questions[0].answer=4;}, b=>{b.questions[0].explanation='';}, b=>{b.questions[0].difficulty='approved';}];
  for (const mutate of mutations) { const b=copy(); mutate(b); assert.throws(()=>core.validateBank(b), /Invalid ICT/); }
});

test('10/20/24 unique questions and shuffled options always carry the correct answer without mutating the source', () => {
  const before=JSON.stringify(bank); const byId=new Map(bank.questions.map(q=>[q.id,q]));
  for (const count of [10,20,24]) for (let seed=1;seed<=12;seed++) {
    const a=core.createAttempt(bank,count,{now:0,random:random(seed)});
    assert.equal(a.questions.length,count); assert.equal(new Set(a.questions.map(q=>q.id)).size,count);
    assert.equal(a.deadline,count*40000); assert.deepEqual(a.answers,Array(count).fill(null));
    for (const q of a.questions) {
      const source=byId.get(q.id);
      assert.deepEqual(q.options.slice().sort(),source.options.slice().sort());
      assert.equal(q.options[q.answer],source.options[source.answer]);
    }
  }
  assert.notDeepEqual(core.createAttempt(bank,24,{random:random(1)}).questions,core.createAttempt(bank,24,{random:random(2)}).questions);
  assert.equal(JSON.stringify(bank),before);
  for (const count of [0,5,25,100,'10',NaN]) assert.throws(()=>core.createAttempt(bank,count));
  assert.throws(()=>core.createAttempt(bank,10,{now:Infinity}));
  assert.throws(()=>core.shuffle([1,2],()=>1));
});

test('three distinct picks lock a question; unchanged, invalid, expired and finished choices do not count', () => {
  const a=core.createAttempt(bank,10,{now:0,random:random(4)});
  assert.equal(core.choose(a,0,0,1),true); assert.equal(a.picks[0],1);
  assert.equal(core.choose(a,0,0,2),false); assert.equal(a.picks[0],1);
  assert.equal(core.choose(a,0,1,3),true); assert.equal(core.choose(a,0,2,4),true);
  assert.equal(core.choose(a,0,3,5),false); assert.equal(a.answers[0],2); assert.equal(a.picks[0],3);
  for (const [i,answer] of [[-1,0],[10,0],[1,4],[1,0.5],[0.5,0]]) assert.equal(core.choose(a,i,answer,5),false);
  assert.equal(core.choose(a,1,0,a.deadline),false); assert.equal(a.answers[1],null);
  core.finish(a,5); assert.equal(core.choose(a,1,0,6),false);
});

test('absolute deadlines, untimed mode and idempotent grading distinguish correct/wrong/skipped', () => {
  const a=core.createAttempt(bank,10,{now:1000,random:random(5)});
  assert.equal(core.remainingSeconds(a,1000),400); assert.equal(core.remainingSeconds(a,1001),400);
  assert.equal(core.expired(a,400999),false); assert.equal(core.expired(a,401000),true); assert.equal(core.remainingSeconds(a,999999),0);
  core.choose(a,0,a.questions[0].answer,1001); core.choose(a,1,(a.questions[1].answer+1)%4,1002);
  const result=core.finish(a,2000);
  assert.deepEqual(result,{correct:1,wrong:1,skipped:8,total:10,timeUp:false}); assert.equal(core.finish(a,999999),result);
  const timed=core.createAttempt(bank,20,{now:0}); assert.equal(core.finish(timed,800000).timeUp,true);
  const untimed=core.createAttempt(bank,24,{now:0,timed:false});
  assert.equal(core.remainingSeconds(untimed,9e12),null); assert.equal(core.expired(untimed,9e12),false);
  untimed.questions.forEach((q,i)=>assert.equal(core.choose(untimed,i,q.answer,9e12),true));
  assert.deepEqual(core.finish(untimed,9e12),{correct:24,wrong:0,skipped:0,total:24,timeUp:false});
});

test('the generated static sheet, escaped text and local scripts support honest no-JS/offline fallback', () => {
  execFileSync(process.execPath,['scripts/ict-mcq.cjs','--check'],{cwd:root});
  assert.deepEqual(generator.generate(true),[]);
  const html=read('site/ict-mcq-test.html'); assert.ok(html.includes(generator.renderSheet(bank)));
  assert.equal((html.match(/class="ict-sheet-question"/g)||[]).length,24);
  assert.match(html, /<form id="ict-test-setup"[^>]*hidden>/);
  // The review replaced the unverified claim: the page now says the questions were
  // checked, and still refuses to pretend it is a board paper.
  assert.match(html, /প্রতিটি প্রশ্ন, উত্তর ও ব্যাখ্যা মিলিয়ে যাচাই করা হয়েছে/);
  assert.doesNotMatch(html, /কোনো শিক্ষক এখনো এগুলো যাচাই করেননি/);
  assert.doesNotMatch(html, /AI-লিখিত খসড়া প্রশ্ন/);
  assert.match(html, /বোর্ডের প্রশ্ন বা আনুষ্ঠানিক পরীক্ষা নয়/);
  assert.match(html, /ICT ২য় অধ্যায়/); assert.match(html, /সময়সীমা থাকবে না/);
  const b=copy(); b.questions[0].prompt='<script>alert("not markup")</script>';
  assert.doesNotMatch(generator.renderSheet(b), /<script>/); assert.match(generator.renderSheet(b), /&lt;script&gt;/);
  const source=['ict-mcq-core.js','ict-mcq-test.js'].map(f=>read('site/assets/'+f)).join('\n');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon|supabase|localStorage|sessionStorage|innerHTML|outerHTML|\.chap/);
  assert.match(source, /textContent/); assert.match(source, /visibilitychange/); assert.match(source, /pagehide/);
  const manifest=makeManifest(path.join(root,'site')).files.map(f=>f.path);
  for (const file of ['ict-mcq-test.html','assets/ict-mcq-core.js','assets/ict-mcq-bank.js','assets/ict-mcq-test.js','assets/ict-mcq-test.css']) assert.ok(manifest.includes(file),file);
});

test('the topic is reciprocally discoverable without reclassifying subjects or changing ICT tracker identities', () => {
  assert.equal(pages['ict-mcq-test'].kind,'practice'); assert.equal(pages['ict-mcq-test'].subject,'ict');
  for (const id of ['index','ict','classes','tracker','feedback']) assert.ok(graph[id].has('ict-mcq-test')&&graph['ict-mcq-test'].has(id));
  assert.equal(hrefFor('ict-mcq-test','classes'),'classes.html#class-ict');
  assert.equal(hrefFor('ict-mcq-test','tracker'),'tracker.html#track-ict');
  const ict=read('site/ict.html');
  assert.deepEqual([...ict.matchAll(/data-subject="ict" data-chapter="(\d+)"/g)].map(m=>Number(m[1])),[0,1,2,3,4,5]);
  assert.match(ict, /class="btn btn-p" href="ict-mcq-test\.html"/);
  assert.match(read('site/index.html'), /href="ict-mcq-test\.html"/);
});
