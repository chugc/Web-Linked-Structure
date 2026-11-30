const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {buildIndex, generate} = require('../scripts/study-index.cjs');
const {pages, subjectGroups} = require('../scripts/site-graph.cjs');
const {makeManifest} = require('../scripts/offline-manifest.cjs');

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

test('study-index generator stays deterministic and matches site-graph and tracker chapters', () => {
  const checkRes = generate(true);
  assert.equal(checkRes.stale, false);
  const built = buildIndex();
  const bundle = require('../site/assets/study-index.js');
  assert.deepEqual(bundle, built);
  assert.equal(built.pages.length, Object.keys(pages).length);

  const expectedSubjects = [
    ...subjectGroups.common,
    ...subjectGroups.science,
    ...subjectGroups.arts,
    ...subjectGroups.commerce
  ];
  assert.equal(built.subjects.length, expectedSubjects.length);
  const totalItems = built.subjects.reduce((sum, s) => sum + s.items.length, 0);
  const trackerHtml = read('site/tracker.html');
  const trackerItems = (trackerHtml.match(/class="(?:chap|item)"[^>]*data-subject="/g) || []).length;
  assert.equal(totalItems, trackerItems);
  assert.equal(totalItems, 394);
});

test('all 37 HTML pages include Quick Finder outside nav and include upgrade assets in offline manifest', () => {
  const htmlFiles = fs.readdirSync(SITE).filter(f => f.endsWith('.html') && !f.startsWith('google')).sort();
  assert.equal(htmlFiles.length, 37);

  for (const file of htmlFiles) {
    const html = read('site/' + file);
    const nav = html.match(/<nav>[\s\S]*?<\/nav>/)[0];
    assert.ok(!nav.includes('quick-finder'), `${file}: quick finder must not crowd <nav>`);
    assert.equal((html.match(/id="quick-finder-bar"/g) || []).length, 1, file);
    assert.match(html, /id="quick-finder-open"[^>]*aria-controls="quick-finder-dialog"[^>]*hidden/, file);
    assert.match(html, /href="assets\/upgrade\.css\?v=\d+"/, file);
    assert.ok(html.includes('src="assets/study-index.js?v=1"'), file);
    assert.match(html, /src="assets\/upgrade\.js\?v=\d+"/, file);
  }

  const manifest = new Set(makeManifest(SITE).files.map(f => f.path));
  for (const asset of ['assets/upgrade.css', 'assets/study-index.js', 'assets/upgrade.js']) {
    assert.ok(manifest.has(asset), asset);
  }
});

test('home dashboard, tracker tools and routine focus timer preserve static fallbacks and safety invariants', () => {
  const indexHtml = read('site/index.html');
  assert.equal((indexHtml.match(/id="study-dashboard"/g) || []).length, 1);
  assert.match(indexHtml, /id="dashboard-live"[^>]*hidden/);
  for (const href of ['tracker.html', 'routine.html', 'classes.html', 'college-routine.html']) {
    assert.ok(indexHtml.includes(`href="${href}"`), href);
  }
  for (const removedMcq of ['bangla.html#bangla-mcq', 'ict.html#ict-mcq', 'class="dabi-teaser" href="ict-mcq-test.html"']) {
    assert.equal(indexHtml.includes(removedMcq), false, `home page must not feature MCQ card: ${removedMcq}`);
  }
  const ictHtml = read('site/ict.html');
  for (let i = 1; i <= 6; i++) {
    assert.ok(ictHtml.includes(`id="ict-ch${i}"`), `ict.html chapter anchor ict-ch${i}`);
    assert.ok(ictHtml.includes(`data-mcq-chapter="ict-ch${i}"`), `ict.html chapter MCQ tag ict-ch${i}`);
  }
  assert.ok(ictHtml.includes('href="ict-mcq-test.html"'), 'ict.html Chapter 2 links to ict-mcq-test.html');
  assert.ok(read('site/ict-mcq-test.html').includes('href="ict.html#ict-ch2"'), 'ict-mcq-test.html tags ICT Chapter 2');
  const banglaHtml = read('site/bangla.html');
  assert.equal((banglaHtml.match(/data-mcq-chapter="/g) || []).length, 26, 'all 26 Bangla chapters have direct MCQ tags');

  const trackerHtml = read('site/tracker.html');
  assert.equal((trackerHtml.match(/id="tracker-tools"/g) || []).length, 1);
  assert.match(trackerHtml, /id="tracker-tools"[^>]*hidden/);
  assert.ok(trackerHtml.includes('class="tracker-backup"'));
  assert.ok(trackerHtml.includes('id="tracker-import-btn"'));

  const routineHtml = read('site/routine.html');
  assert.equal((routineHtml.match(/id="focus-timer"/g) || []).length, 1);
  const routineStart = routineHtml.indexOf('<!-- STUDY ROUTINES:START -->');
  const routineEnd = routineHtml.indexOf('<!-- STUDY ROUTINES:END -->');
  const timerStart = routineHtml.indexOf('<!-- FOCUS TIMER:START -->');
  assert.ok(timerStart > -1 && (timerStart < routineStart || timerStart > routineEnd), 'focus timer stays outside STUDY ROUTINES markers');

  const css = read('site/assets/upgrade.css');
  assert.doesNotMatch(css, /https?:|@import/);
  assert.match(css, /prefers-reduced-motion:reduce/);

  const js = read('site/assets/upgrade.js');
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|innerHTML|eval\(/);
  assert.doesNotMatch(js, /\.replaceChildren\(/);
});

test('the home page offers one visible subject picker that leads straight to a reading page', () => {
  const home = read('site/index.html');
  assert.match(home, /<form class="quick-read" id="quick-read" action="[a-z0-9-]+\.html" method="get">/,
    'reading starts from a real form so it works with JavaScript off');
  assert.match(home, /<label for="quick-read-subject">[^<]*বিষয়[^<]*<\/label>/);
  // Every subject page of the site is offered, and each option points at a page that exists.
  const options = [...home.matchAll(/<option value="([a-z0-9-]+\.html)">([^<]+)<\/option>/g)]
    .filter(([, href]) => !['science.html', 'arts.html', 'commerce.html'].includes(href));
  assert.ok(options.length >= 17, `expected every subject, found ${options.length}`);
  for (const [, href] of options) assert.ok(fs.existsSync(path.join(SITE, href)), href);
  // It sits in the hero, above every other call to action, so it is the easiest thing to reach.
  assert.ok(home.indexOf('id="quick-read"') < home.indexOf('id="study-dashboard"'));
  assert.ok(home.indexOf('id="quick-read"') < home.indexOf('id="departments"'));
  const js = read('site/assets/upgrade.js');
  assert.match(js, /getElementById\('quick-read'\)/);
  assert.doesNotMatch(js.slice(js.indexOf('quick-read')), /innerHTML|fetch\(|XMLHttpRequest/);
  // Navigation is a form attribute, never a URL assembled from page text.
  assert.match(js, /setAttribute\('formaction', select\.value\)/);
  assert.doesNotMatch(js.slice(js.indexOf('quick-read')), /location\.(?:assign|replace|href)/);
});

test('upgrade.js powers Quick Finder, Smart Dashboard, Tracker filter/backup and Focus Timer including blocked storage', () => {
  const studyIndex = require('../site/assets/study-index.js');

  function makeClassList(owner) {
    return {
      _set() { return new Set((owner.className || '').split(/\s+/).filter(Boolean)); },
      add(c) { const s = this._set(); s.add(c); owner.className = [...s].join(' '); },
      remove(c) { const s = this._set(); s.delete(c); owner.className = [...s].join(' '); },
      contains(c) { return this._set().has(c); }
    };
  }

  function createHarness(options) {
    const opts = options || {};
    const nodesById = {};
    const docListeners = {};

    function makeNode(tag, className, id) {
      const listeners = {};
      const attrs = {};
      const node = {
        tagName: String(tag || 'div').toUpperCase(),
        id: id || '',
        className: className || '',
        textContent: '',
        value: '',
        type: '',
        hidden: false,
        disabled: false,
        max: 0,
        children: [],
        parentNode: null,
        style: {},
        setAttribute(k, v) {
          attrs[k] = String(v);
          if (k === 'id') { this.id = String(v); nodesById[this.id] = this; }
          if (k === 'class') this.className = String(v);
        },
        getAttribute(k) {
          if (k === 'id') return this.id || null;
          if (k === 'class') return this.className || null;
          return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
        },
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k); },
        removeAttribute(k) { delete attrs[k]; },
        appendChild(child) {
          child.parentNode = this;
          this.children.push(child);
          if (child.id) nodesById[child.id] = child;
          return child;
        },
        removeChild(child) {
          const idx = this.children.indexOf(child);
          if (idx >= 0) this.children.splice(idx, 1);
          child.parentNode = null;
          return child;
        },
        get firstChild() { return this.children[0] || null; },
        addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
        dispatch(type, extra) {
          const evt = Object.assign({type, target: this, preventDefault() {}}, extra || {});
          for (const fn of listeners[type] || []) fn.call(this, evt);
        },
        click() { this.dispatch('click'); },
        focus() { document.activeElement = this; },
        select() {},
        scrollIntoView() {},
        closest() { return null; },
        matches(sel) {
          if (sel === '.quick-finder-bar') return this.classList.contains('quick-finder-bar');
          if (sel === 'a.subj[href]') return this.tagName === 'A' && this.classList.contains('subj') && !!this.getAttribute('href');
          if (sel === '[data-dash-dept]') return this.hasAttribute('data-dash-dept');
          if (sel === '[data-dept-filter]') return this.hasAttribute('data-dept-filter');
          if (sel === '[data-focus-minutes]') return this.hasAttribute('data-focus-minutes');
          if (sel === '.track-grid .tcard') return this.classList.contains('tcard');
          if (sel === '.chap, .item' || sel === '.chap,.item') return this.classList.contains('chap') || this.classList.contains('item');
          if (sel === '.meta') return this.classList.contains('meta');
          if (sel === '.live-prog-pill') return this.classList.contains('live-prog-pill');
          if (sel === 'h3') return this.tagName === 'H3';
          if (sel === 'input,button,a[href]') {
            return this.tagName === 'INPUT' || this.tagName === 'BUTTON' || (this.tagName === 'A' && !!this.getAttribute('href'));
          }
          return false;
        },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
          const out = [];
          function walk(n) {
            for (const c of n.children) {
              if (c.matches(sel)) out.push(c);
              walk(c);
            }
          }
          walk(this);
          return out;
        }
      };
      node.classList = makeClassList(node);
      if (id) nodesById[id] = node;
      return node;
    }

    const body = makeNode('body');

    // Quick Finder trigger
    const qfBar = body.appendChild(makeNode('div', 'quick-finder-bar', 'quick-finder-bar'));
    qfBar.hidden = true;
    const qfOpen = qfBar.appendChild(makeNode('button', 'quick-finder-trigger', 'quick-finder-open'));
    qfOpen.hidden = true;

    // Subject card on department page
    const subjCard = body.appendChild(makeNode('a', 'subj'));
    subjCard.setAttribute('href', 'ict.html');
    subjCard.appendChild(makeNode('div', 'meta'));

    // Smart Dashboard
    const dashLive = body.appendChild(makeNode('div', 'dashboard-live', 'dashboard-live'));
    dashLive.hidden = true;
    dashLive.setAttribute('data-active-dept', 'all');
    for (const dept of ['all', 'science', 'arts', 'commerce']) {
      const b = dashLive.appendChild(makeNode('button', 'dash-dept-btn'));
      b.setAttribute('data-dash-dept', dept);
    }
    for (const g of ['common', 'science', 'arts', 'commerce']) {
      const card = dashLive.appendChild(makeNode('div', 'dashboard-group-card', 'dash-card-' + g));
      card.appendChild(makeNode('span', '', 'dash-cnt-' + g));
      card.appendChild(makeNode('span', '', 'dash-bar-' + g));
    }
    dashLive.appendChild(makeNode('div', '', 'dash-next-steps'));
    dashLive.appendChild(makeNode('p', '', 'dash-overall-summary'));

    // Tracker tools + sample cards
    const trackerTools = body.appendChild(makeNode('div', 'tracker-tools', 'tracker-tools'));
    trackerTools.hidden = true;
    for (const dept of ['all', 'common', 'science', 'arts', 'commerce']) {
      const b = trackerTools.appendChild(makeNode('button', 'tracker-dept-btn'));
      b.setAttribute('data-dept-filter', dept);
    }
    const stateSelect = trackerTools.appendChild(makeNode('select', '', 'tracker-state'));
    stateSelect.value = 'all';
    trackerTools.appendChild(makeNode('input', '', 'tracker-search'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-filter-reset'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-empty-reset'));
    trackerTools.appendChild(makeNode('p', '', 'tracker-filter-status'));
    trackerTools.appendChild(makeNode('div', '', 'tracker-empty'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-export-json'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-import-btn'));
    trackerTools.appendChild(makeNode('input', '', 'tracker-import-file'));
    trackerTools.appendChild(makeNode('textarea', '', 'tracker-backup-code'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-copy-code'));
    trackerTools.appendChild(makeNode('button', '', 'tracker-apply-code'));
    trackerTools.appendChild(makeNode('p', '', 'tracker-backup-status'));

    const trackGrid = body.appendChild(makeNode('div', 'track-grid'));
    function addTcard(subject, titleText, chapters) {
      const tcard = trackGrid.appendChild(makeNode('div', 'tcard'));
      tcard.setAttribute('data-subject', subject);
      const h3 = tcard.appendChild(makeNode('h3'));
      h3.textContent = titleText;
      for (const [ch, nameText, isDoneInit] of chapters) {
        const item = tcard.appendChild(makeNode('div', isDoneInit ? 'item done' : 'item'));
        item.setAttribute('data-subject', subject);
        item.setAttribute('data-chapter', ch);
        item.setAttribute('aria-checked', isDoneInit ? 'true' : 'false');
        item.textContent = nameText;
      }
      return tcard;
    }
    const ictCard = addTcard('ict', 'তথ্য ও যোগাযোগ প্রযুক্তি (ICT)', [['0', 'বিশ্ব ও বাংলাদেশ প্রেক্ষিত', true], ['1', 'কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং', false]]);
    const phyCard = addTcard('physics', 'পদার্থবিজ্ঞান', [['0', 'ভৌত জগৎ ও পরিমাপ', false]]);

    // Focus timer
    const focusRoot = body.appendChild(makeNode('section', 'focus-timer', 'focus-timer'));
    const focusControls = focusRoot.appendChild(makeNode('div', '', 'focus-timer-controls'));
    focusControls.hidden = true;
    focusRoot.appendChild(makeNode('p', '', 'focus-fallback'));
    for (const m of ['25', '35', '45', '5']) {
      const b = focusControls.appendChild(makeNode('button', 'focus-preset-btn'));
      b.setAttribute('data-focus-minutes', m);
    }
    focusControls.appendChild(makeNode('p', '', 'focus-clock'));
    focusControls.appendChild(makeNode('p', '', 'focus-phase'));
    focusControls.appendChild(makeNode('progress', '', 'focus-progress'));
    focusControls.appendChild(makeNode('p', '', 'focus-completed'));
    focusControls.appendChild(makeNode('p', '', 'focus-live'));
    focusControls.appendChild(makeNode('button', '', 'focus-start'));
    focusControls.appendChild(makeNode('button', '', 'focus-reset'));
    focusControls.appendChild(makeNode('select', '', 'focus-subject'));
    focusControls.appendChild(makeNode('a', '', 'focus-subject-link'));

    const store = Object.assign({'hsc2027:ict:0': '1', 'site:theme': 'dark', 'unrelated:key': 'keep'}, opts.initialStore || {});
    const localStorage = opts.blockStorage ? {
      get length() { throw new Error('blocked'); },
      key() { throw new Error('blocked'); },
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
      removeItem() { throw new Error('blocked'); }
    } : {
      get length() { return Object.keys(store).length; },
      key(i) { return Object.keys(store)[i] || null; },
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; }
    };

    let now = 10000;
    let intervalFn = null;
    const document = {
      body,
      hidden: false,
      activeElement: body,
      documentElement: {classList: {contains: () => false}},
      getElementById: id => nodesById[id] || null,
      createElement: tag => makeNode(tag),
      querySelector: sel => body.querySelector(sel),
      querySelectorAll: sel => body.querySelectorAll(sel),
      addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
      dispatchKey(key, extra) {
        const evt = Object.assign({type: 'keydown', key, target: body, preventDefault() {}}, extra || {});
        for (const fn of docListeners.keydown || []) fn(evt);
      }
    };

    const window = {
      HSC_STUDY_INDEX: studyIndex,
      document,
      localStorage,
      location: {href: 'tracker.html', hash: ''},
      setInterval(fn) { intervalFn = fn; return 1; },
      clearInterval() { intervalFn = null; },
      addEventListener() {},
      dispatchEvent() {}
    };

    function FakeDate() {}
    FakeDate.now = () => now;
    FakeDate.prototype.toISOString = () => '2026-11-24T00:00:00.000Z';

    vm.runInNewContext(read('site/assets/upgrade.js'), {
      window, document, navigator: {}, Date: FakeDate, Math, JSON, Object, Array, String, Number, parseInt,
      setInterval: fn => { intervalFn = fn; return 1; },
      clearInterval: () => { intervalFn = null; },
      setTimeout: fn => fn()
    });

    return {nodesById, store, document, window, ictCard, phyCard, subjCard, stepTime(ms) { now += ms; if (intervalFn) intervalFn(); }};
  }

  // 1. Normal operation
  const h = createHarness();
  assert.equal(h.nodesById['quick-finder-bar'].hidden, false);
  assert.equal(h.nodesById['quick-finder-open'].hidden, false);
  assert.ok(h.nodesById['quick-finder-dialog'], 'dialog mounted before trigger is shown so aria-controls resolves');

  // Subject live completion badge on .subj card
  const pill = h.subjCard.querySelector('.live-prog-pill');
  assert.ok(pill && pill.textContent.includes('১/৬'));

  // Smart Dashboard live stats
  assert.equal(h.nodesById['dashboard-live'].hidden, false);
  assert.match(h.nodesById['dash-cnt-common'].textContent, /১\//);

  // Quick Finder open via Ctrl+K, query ICT, Tab focus-trap, close via Escape
  h.document.dispatchKey('k', {ctrlKey: true});
  assert.equal(h.nodesById['quick-finder-dialog'].hidden, false);
  h.nodesById['quick-finder-input'].value = 'নেটওয়ার্কিং';
  h.nodesById['quick-finder-input'].dispatch('input');
  assert.ok(h.nodesById['quick-finder-results'].children.length >= 1);
  h.document.dispatchKey('Tab', {shiftKey: true});
  h.document.dispatchKey('Escape');
  assert.equal(h.nodesById['quick-finder-dialog'].hidden, true);

  // Tracker department & state filtering
  assert.equal(h.nodesById['tracker-tools'].hidden, false);
  const sciBtn = h.nodesById['tracker-tools'].querySelectorAll('[data-dept-filter]').find(b => b.getAttribute('data-dept-filter') === 'science');
  sciBtn.click();
  assert.equal(h.ictCard.hidden, false); // common subject included for science
  assert.equal(h.phyCard.hidden, false);

  h.nodesById['tracker-state'].value = 'done';
  h.nodesById['tracker-state'].dispatch('change');
  assert.equal(h.ictCard.hidden, false);
  assert.equal(h.phyCard.hidden, true); // physics has 0 done items

  // Tracker backup & restore preserves non-hsc2027 keys and ignores invalid keys
  h.nodesById['tracker-copy-code'].click();
  const codeArea = h.nodesById['tracker-backup-code'];
  assert.ok(codeArea.value.includes('ict:0'));
  codeArea.value = JSON.stringify({
    schemaVersion: 1,
    completed: ['physics:0', '../evil', 'site:theme']
  });
  h.nodesById['tracker-apply-code'].click();
  assert.equal(h.store['hsc2027:physics:0'], '1');
  assert.equal(h.store['hsc2027:ict:0'], undefined);
  assert.equal(h.store['site:theme'], 'dark');
  assert.equal(h.store['unrelated:key'], 'keep');
  assert.equal(h.store['hsc2027:site:theme'], undefined);

  // Focus Study Timer countdown, pause, resume & completion
  assert.equal(h.nodesById['focus-clock'].textContent, '২৫:০০');
  h.nodesById['focus-start'].click(); // start
  h.stepTime(60 * 1000);
  assert.equal(h.nodesById['focus-clock'].textContent, '২৪:০০');
  h.nodesById['focus-start'].click(); // pause
  assert.match(h.nodesById['focus-live'].textContent, /বিরতিতে/);
  h.nodesById['focus-start'].click(); // resume
  h.stepTime(24 * 60 * 1000 + 1000);
  assert.equal(h.nodesById['focus-clock'].textContent, '০০:০০');
  assert.match(h.nodesById['focus-live'].textContent, /সম্পন্ন/);

  // 2. Blocked localStorage resilience
  const blocked = createHarness({blockStorage: true});
  assert.equal(blocked.nodesById['quick-finder-bar'].hidden, false);
  assert.equal(blocked.nodesById['dashboard-live'].hidden, false);
  assert.equal(blocked.nodesById['tracker-tools'].hidden, false);
});
