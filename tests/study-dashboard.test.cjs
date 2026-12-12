'use strict';
// Study time, charts and the syllabus tree must read and write the same keys the
// chapter tracker already uses, so one backup carries everything and no second,
// competing progress store appears on the site.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const studyIndex = JSON.parse(
  read('site/assets/study-index.js').match(/var data=(\{.*?\});/s)[1]);

/* Minimal DOM: enough for the code paths these modules touch. */
function makeHarness(options = {}) {
  const store = Object.assign({}, options.store || {});
  const nodes = {};
  const listeners = [];
  const localStorage = {
    get length() { return Object.keys(store).length; },
    key(i) { return Object.keys(store)[i] || null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; }
  };

  function node(tag, attrs = {}) {
    const el = {
      tagName: tag, children: [], attributes: attrs, style: {}, hidden: false,
      textContent: '', innerHTML: '', value: '', checked: false,
      getAttribute: n => (n in el.attributes ? el.attributes[n] : null),
      setAttribute(n, v) { el.attributes[n] = String(v); },
      removeAttribute(n) { delete el.attributes[n]; },
      appendChild(child) { el.children.push(child); return child; },
      addEventListener(type, fn) { listeners.push({el, type, fn}); },
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({width: 320, height: 180}),
      offsetParent: {},
      focus() {}
    };
    return el;
  }

  const document = {
    readyState: 'complete', hidden: false,
    documentElement: {getAttribute: () => options.theme || 'light'},
    getElementById: id => nodes[id] || null,
    createElement: tag => node(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn) { listeners.push({el: document, type, fn}); }
  };
  const window = {
    HSC_STUDY_INDEX: studyIndex,
    devicePixelRatio: 1,
    localStorage,
    document,
    addEventListener() {},
    setTimeout: fn => { fn(); return 1; },
    clearTimeout() {}
  };
  const context = {window, document, navigator: {}, Math, JSON, Object, Array, String, Number,
    parseInt, parseFloat, isFinite, isNaN, Date, console,
    bn: n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d])};
  context.globalThis = context;
  vm.createContext(context);
  return {store, nodes, document, window, context, listeners, node};
}

function load(harness, file) {
  vm.runInContext(read(file), harness.context, {filename: file});
}

test('study time is stored under the tracker namespace so one backup carries it', () => {
  const h = makeHarness();
  load(h, 'site/assets/study-stats.js');
  const study = h.window.HSC_STUDY_TIME;
  assert.ok(study, 'the page exposes one study-time API');

  const now = new Date('2026-11-24T18:00:00+06:00').getTime();
  const saved = study.add(25, 'physics', now);
  assert.equal(saved.dayTotal, 25);
  // A second session on the same day adds up instead of replacing.
  study.add(40, 'physics', now);
  assert.equal(study.today(now), 65);
  assert.equal(study.total(), 65);

  // The key lives in the same namespace the tracker backup already matches.
  assert.ok(h.store['hsc2027:sessions'], 'sessions kept under the hsc2027 namespace');
  assert.equal(study.lastDays(1, now)[0].minutes, 65);
});

test('bad input never writes a session and never breaks the total', () => {
  const h = makeHarness();
  load(h, 'site/assets/study-stats.js');
  const study = h.window.HSC_STUDY_TIME;
  for (const bad of [0, -5, NaN, Infinity, 601, 'abc', null, undefined]) {
    assert.equal(study.add(bad, 'math'), null, `rejected ${String(bad)}`);
  }
  assert.equal(study.total(), 0);
  // A corrupt stored value must not throw; it reads as no sessions.
  h.store['hsc2027:sessions'] = '{not json';
  assert.equal(study.total(), 0);
  h.store['hsc2027:sessions'] = JSON.stringify([{day: 'x', minutes: 10}, {day: '2026-11-24', minutes: 30}]);
  assert.equal(study.total(), 30, 'only valid entries count');
});

test('the weekly chart groups by local day, oldest first, and ends today', () => {
  const h = makeHarness();
  load(h, 'site/assets/study-stats.js');
  const study = h.window.HSC_STUDY_TIME;
  const now = new Date('2026-11-24T09:00:00+06:00').getTime();
  study.add(30, '', now);
  study.add(45, '', now - 864e5);
  const days = study.lastDays(7, now);
  assert.equal(days.length, 7);
  assert.equal(days[6].minutes, 30, 'today is last');
  assert.equal(days[5].minutes, 45, 'yesterday is next to it');
  assert.equal(days[0].minutes, 0);
  assert.ok(days.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d.day)));
});

test('the timer records a finished session and the backup carries it', () => {
  const upgrade = read('site/assets/upgrade.js');
  // The timer must hand finished minutes to the shared store, not keep a private count.
  assert.match(upgrade, /recordSession\(selectedMinutes\)/);
  assert.match(upgrade, /window\.HSC_STUDY_TIME/);
  // A backup without sessions (older export) still restores progress.
  assert.match(upgrade, /sessions: sessions\}/);
  assert.match(upgrade, /Array\.isArray\(parsed\.sessions\)/);
});

test('a chapter ticked in the syllabus tree is the same key the tracker reads', () => {
  const h = makeHarness();
  h.nodes['syllabus-tree'] = h.node('div');
  h.nodes['exam-list'] = h.node('ul');
  load(h, 'site/assets/syllabus.js');
  const tree = h.window.HSC_SYLLABUS;
  assert.ok(tree);

  assert.equal(tree.addExam('HSC ২০২৭', '2027-06-06'), true);
  const loaded = tree.load();
  assert.equal(loaded.exams.length, 1);
  const examId = loaded.exams[0].id;
  assert.equal(tree.addSubject(examId, 'physics'), true);
  assert.equal(tree.addSubject(examId, 'physics'), false, 'the same subject is not added twice');
  assert.equal(tree.addTopic(examId, 'physics', '0', 'ভেক্টর'), true);

  tree.toggleChapter('physics', '0', true);
  assert.equal(h.store['hsc2027:physics:0'], '1', 'tracker reads this exact key');
  tree.toggleChapter('physics', '0', false);
  assert.equal(h.store['hsc2027:physics:0'], undefined, 'unticking clears the tracker key');
});

test('countdown counts calendar days and survives a bad date', () => {
  const h = makeHarness();
  h.nodes['syllabus-tree'] = h.node('div');
  load(h, 'site/assets/syllabus.js');
  const {daysUntil} = h.window.HSC_SYLLABUS;
  const now = new Date('2026-11-24T23:30:00+06:00').getTime();
  assert.equal(daysUntil('2026-11-24', now), 0, 'an exam today is today even late at night');
  assert.equal(daysUntil('2026-11-25', now), 1);
  assert.equal(daysUntil('2026-11-30', now), 6);
  assert.equal(daysUntil('2026-11-20', now), -4);
  assert.equal(daysUntil('', now), null);
  assert.equal(daysUntil('not-a-date', now), null);
});

test('the tree refuses to store garbage and keeps working with storage blocked', () => {
  const h = makeHarness({store: {'hsc2027:syllabus': '{"exams":[{"name":"  "},{"name":"ঠিক আছে"}]}'}});
  h.nodes['syllabus-tree'] = h.node('div');
  load(h, 'site/assets/syllabus.js');
  const tree = h.window.HSC_SYLLABUS;
  assert.equal(tree.load().exams.length, 1, 'a nameless exam is dropped');
  assert.equal(tree.addExam('   ', '2027-01-01'), false, 'blank names are refused');

  const blocked = makeHarness();
  blocked.window.localStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() { throw new Error('blocked'); },
    get length() { throw new Error('blocked'); },
    key() { throw new Error('blocked'); }
  };
  blocked.context.window = blocked.window;
  blocked.nodes['syllabus-tree'] = blocked.node('div');
  load(blocked, 'site/assets/syllabus.js');
  assert.doesNotThrow(() => blocked.window.HSC_SYLLABUS.load());
  assert.equal(blocked.window.HSC_SYLLABUS.load().exams.length, 0);
});

test('the dashboard ships no second progress store and no outside code', () => {
  const page = read('site/study.html');
  const stats = read('site/assets/study-stats.js');
  const tree = read('site/assets/syllabus.js');
  for (const source of [page, stats, tree]) {
    // chugc.bond is our own host; wa.me is the footer contact link; schema.org names JSON-LD vocabulary.
    assert.doesNotMatch(source, /https?:\/\/(?!chugc\.bond|chugc\.cyou|github\.com|wa\.me|schema\.org)/, 'no CDN or outside font');
    assert.doesNotMatch(source, /tailwind/i, 'the site does not depend on a CDN CSS framework');
  }
  // Every key belongs to the one namespace the tracker backup already covers.
  // Two keys exist, and neither competes with chapter progress:
  //   sessions — reading time, so study hours survive a backup restore
  //   syllabus — exam/subject/sub-topic structure, never a chapter tick
  const keys = [...stats.matchAll(/'(hsc2027:[a-z-]+)'/g), ...tree.matchAll(/'(hsc2027:[a-z-]+)'/g)]
    .map(m => m[1]);
  assert.ok(keys.length >= 2, 'modules declare their keys');
  for (const key of keys) {
    assert.ok(['hsc2027:sessions', 'hsc2027:syllabus'].includes(key), `unexpected store: ${key}`);
  }
  // Chapter completion has exactly one home: the tracker's own per-chapter key.
  assert.doesNotMatch(stats, /hsc2027:syllabus/);
  assert.match(tree, /'hsc2027:' \+ subjectId \+ ':' \+ chapter/);
});

test('the dashboard page loads the modules in dependency order and is in the site index', () => {
  const page = read('site/study.html');
  const order = ['study-index.js', 'study-stats.js', 'syllabus.js', 'upgrade.js']
    .map(f => page.indexOf(f));
  assert.ok(order.every(i => i !== -1), 'all scripts present');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'index and time load before the timer uses them');
  // The page must be reachable from the shared site graph, not only by typing its URL.
  const index = read('site/assets/study-index.js');
  const data = JSON.parse(index.match(/var data=(\{[\s\S]*?\});/)[1]);
  const entry = data.pages.find(page => page.id === 'study');
  assert.ok(entry, 'study.html is registered in the site index');
  assert.equal(entry.href, 'study.html');
  assert.match(read('scripts/site-graph.cjs'), /study: \{label: /);
});

test('charts are drawn by hand, so they render with no network and no library', () => {
  const stats = read('site/assets/study-stats.js');
  assert.match(stats, /getContext\('2d'\)/);
  assert.match(stats, /devicePixelRatio/);
  assert.doesNotMatch(stats, /Chart\.js|chartjs|d3|plotly/i);
  // A canvas the page is hiding has no width; painting it must be skipped, not fail.
  assert.match(stats, /offsetParent/);
  assert.match(stats, /catch/);
});
