const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../site/assets/mcq-core.js');
const bank = require('../data/ict-mcq.json');
const {validateIctBank, sheetRows, outputs, generate} = require('../scripts/ict-full-mcq.cjs');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));

test('ICT bank has 48 validated chapter-aligned questions across all 6 ICT chapters', () => {
  assert.equal(validateIctBank(bank), true);
  assert.equal(bank.schemaVersion, 1);
  assert.equal(bank.subject, 'ict');
  assert.equal(bank.chapters.length, 6);
  assert.equal(bank.questions.length, 48);

  const ictHtml = read('site/ict.html');
  const trackerHtml = read('site/tracker.html');
  for (let index = 0; index < bank.chapters.length; index++) {
    const chapter = bank.chapters[index];
    assert.equal(chapter.trackerChapter, String(index));
    const chapterQuestions = bank.questions.filter(q => q.chapterId === chapter.id);
    assert.equal(chapterQuestions.length, 8, chapter.id);
    for (const html of [ictHtml, trackerHtml]) {
      assert.ok(html.includes(`data-subject="ict" data-chapter="${chapter.trackerChapter}"`), chapter.id);
    }
  }
});

test('invalid ICT MCQ answer keys, duplicate options, duplicate IDs and bad chapters fail closed', () => {
  const mutations = [
    b => { b.schemaVersion = 2; },
    b => { b.subject = 'physics'; },
    b => { b.questions[0].answer = 4; },
    b => { b.questions[0].answer = '0'; },
    b => { b.questions[0].options[2] = b.questions[0].options[0]; },
    b => { b.questions[1].id = b.questions[0].id; },
    b => { b.questions[0].chapterId = 'missing-chapter'; },
    b => { b.questions[0].explanation = ''; }
  ];
  for (const mutate of mutations) {
    const candidate = clone(bank);
    mutate(candidate);
    assert.throws(() => validateIctBank(candidate), /Invalid ICT MCQ/);
  }
});

test('generated ICT browser bank, script-free sheet and CSV export stay in sync', () => {
  assert.deepEqual(require('../site/assets/ict-full-mcq-bank.js'), bank);
  assert.deepEqual(generate(true), []);
  assert.equal(sheetRows(bank).length, 49);
  assert.ok(sheetRows(bank).every(row => row.length === 13));

  const sheet = read('site/assets/ict-full-mcq-sheet.html');
  assert.equal((sheet.match(/class="sheet-question"/g) || []).length, 48);
  assert.equal((sheet.match(/class="sheet-answer"/g) || []).length, 48);
  assert.doesNotMatch(sheet, /<script\b/);
  assert.match(sheet, /\.\.\/ict\.html#ict-mcq/);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  for (const q of bank.questions) {
    assert.ok(sheet.includes(`data-question-id="${q.id}"`), q.id);
    assert.ok(sheet.includes(esc(q.explanation)), q.id);
  }

  const csvText = read('docs/ict-full-mcq-sheet.csv');
  assert.ok(csvText.startsWith('\uFEFF"ID"'));
  assert.match(read('.gitattributes'), /docs\/ict-full-mcq-sheet\.csv -text whitespace=[^\n]*cr-at-eol/);

  const candidate = clone(bank);
  candidate.questions[0].prompt = '<script>alert(1)</script>';
  candidate.questions[0].id = 'ict-"<&';
  const rendered = outputs(candidate);
  assert.ok(rendered.get('site/assets/ict-full-mcq-sheet.html').includes('data-question-id="ict-&quot;&lt;&amp;"'));
  assert.ok(rendered.get('site/assets/ict-full-mcq-sheet.html').includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!rendered.get('site/assets/ict-full-mcq-bank.js').includes('<script>'));
});

test('ICT page mounts one progressive-enhancement MCQ desk and keeps offline manifest synced', () => {
  const html = read('site/ict.html');
  const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
  const nav = html.match(/<nav>[\s\S]*?<\/nav>/)[0];
  assert.equal((html.match(/id="ict-mcq"/g) || []).length, 1);
  assert.ok(main.includes('id="ict-mcq"'));
  assert.ok(!nav.includes('ict-mcq-open'));
  assert.ok(main.includes('id="ict-mcq-open" aria-controls="ict-mcq-app" hidden'));
  assert.ok(main.indexOf('id="ict-mcq"') < main.indexOf('data-subject="ict"'));
  assert.match(main, /সার্ভারে পাঠানো বা সংরক্ষণ করা হয় না/);

  for (const [asset, version] of [['mcq-core.js', 1], ['ict-full-mcq-bank.js', 1], ['ict-full-mcq.js', 2]]) {
    assert.equal((html.match(new RegExp(`src="assets/${asset.replace('.', '\\.')}\\?v=${version}"`, 'g')) || []).length, 1);
  }

  const js = read('site/assets/ict-full-mcq.js');
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|innerHTML|eval\(/);
  assert.doesNotMatch(js, /\.replaceChildren\(/);

  const manifest = require('../scripts/offline-manifest.cjs').makeManifest(path.join(ROOT, 'site'));
  const paths = new Set(manifest.files.map(f => f.path));
  for (const file of ['ict.html', 'assets/mcq-core.js', 'assets/ict-full-mcq-bank.js', 'assets/ict-full-mcq.js', 'assets/bangla-mcq.css', 'assets/mcq-sheet.css', 'assets/ict-full-mcq-sheet.html']) {
    assert.ok(paths.has(file), file);
  }
  assert.equal(paths.has('data/ict-mcq.json'), false);
  assert.equal(paths.has('docs/ict-full-mcq-sheet.csv'), false);
});

test('ICT MCQ interactive script starts, navigates, grades and resets cleanly in a DOM harness', () => {
  const nodesById = {};
  function makeNode(tag, id) {
    const listeners = {};
    const attrs = {};
    let text = '';
    const node = {
      tagName: String(tag || 'div').toUpperCase(),
      id: id || '',
      className: '',
      value: '',
      type: '',
      name: '',
      checked: false,
      disabled: false,
      hidden: false,
      open: false,
      max: 0,
      dataset: {},
      children: [],
      parentElement: null,
      parentNode: null,
      style: {},
      get textContent() { return text; },
      set textContent(v) {
        text = String(v);
        if (v === '') this.children = [];
      },
      setAttribute(k, v) { attrs[k] = String(v); if (k === 'id') { this.id = String(v); nodesById[this.id] = this; } },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute(k) { delete attrs[k]; },
      toggleAttribute(k, force) {
        const next = force === undefined ? !Object.prototype.hasOwnProperty.call(attrs, k) : Boolean(force);
        if (next) attrs[k] = ''; else delete attrs[k];
      },
      appendChild(child) {
        if (child && typeof child === 'object') {
          child.parentNode = this;
          child.parentElement = this;
          this.children.push(child);
          if (child.id) nodesById[child.id] = child;
        }
        return child;
      },
      append(...items) {
        for (const item of items) this.appendChild(typeof item === 'string' ? {textContent: item} : item);
      },
      remove() {
        if (this.parentNode) {
          const idx = this.parentNode.children.indexOf(this);
          if (idx >= 0) this.parentNode.children.splice(idx, 1);
        }
      },
      querySelectorAll(sel) {
        const found = [];
        (function walk(node) {
          for (const child of node.children || []) {
            if (sel === 'input' && child.tagName === 'INPUT') found.push(child);
            walk(child);
          }
        }(this));
        return found;
      },
      querySelector(sel) {
        if (sel.startsWith('#')) return nodesById[sel.slice(1)] || null;
        if (sel === 'input') {
          let found = null;
          (function walk(n) {
            for (const c of n.children || []) {
              if (!found && c.tagName === 'INPUT') { found = c; return; }
              walk(c);
            }
          }(this));
          return found;
        }
        return null;
      },
      addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
      dispatch(type, extra) {
        const evt = Object.assign({type, target: this, preventDefault() {}}, extra || {});
        for (const fn of listeners[type] || []) fn.call(this, evt);
      },
      click() { this.dispatch('click'); },
      focus() { document.activeElement = this; },
      scrollIntoView() {}
    };
    if (id) nodesById[id] = node;
    return node;
  }

  const rootNode = makeNode('section', 'ict-mcq');
  const ids = [
    'ict-mcq-open', 'ict-mcq-close', 'ict-mcq-fallback', 'ict-mcq-app', 'ict-mcq-setup', 'ict-mcq-setup-title',
    'ict-mcq-config', 'ict-mcq-chapter', 'ict-mcq-category', 'ict-mcq-count', 'ict-mcq-duration',
    'ict-mcq-availability', 'ict-mcq-start', 'ict-mcq-running', 'ict-mcq-live', 'ict-mcq-question-index',
    'ict-mcq-answered', 'ict-mcq-progress', 'ict-mcq-clock', 'ict-mcq-question-meta',
    'ict-mcq-list', 'ict-mcq-submit',
    'ict-mcq-exit', 'ict-mcq-confirm', 'ict-mcq-confirm-title', 'ict-mcq-confirm-text', 'ict-mcq-confirm-yes',
    'ict-mcq-confirm-no', 'ict-mcq-result', 'ict-mcq-result-title', 'ict-mcq-score', 'ict-mcq-percent',
    'ict-mcq-correct', 'ict-mcq-wrong', 'ict-mcq-skipped', 'ict-mcq-result-reason', 'ict-mcq-retry',
    'ict-mcq-retry-wrong', 'ict-mcq-new', 'ict-mcq-csv', 'ict-mcq-review'
  ];
  for (const id of ids) rootNode.appendChild(makeNode('div', id));
  const clockWrap = makeNode('div', 'ict-mcq-clock-wrap');
  clockWrap.appendChild(nodesById['ict-mcq-clock']);

  nodesById['ict-mcq-open'].hidden = true;
  nodesById['ict-mcq-setup'].hidden = true;
  nodesById['ict-mcq-running'].hidden = true;
  nodesById['ict-mcq-confirm'].hidden = true;
  nodesById['ict-mcq-result'].hidden = true;
  nodesById['ict-mcq-csv'].hidden = true;

  const allOpt = makeNode('option');
  allOpt.value = 'all';
  nodesById['ict-mcq-chapter'].appendChild(allOpt);
  nodesById['ict-mcq-chapter'].value = 'all';
  nodesById['ict-mcq-category'].value = 'all';
  nodesById['ict-mcq-count'].value = '5';
  nodesById['ict-mcq-duration'].value = '0';

  const document = {
    activeElement: null,
    hidden: false,
    body: makeNode('body'),
    documentElement: {classList: {contains: () => false}},
    querySelector: sel => sel === '#ict-mcq' ? rootNode : null,
    createElement: tag => makeNode(tag),
    createTextNode: t => ({textContent: String(t)}),
    addEventListener: () => {}
  };
  const window = {
    HSC_MCQ: core,
    HSC_ICT_FULL_MCQ_BANK: bank,
    document,
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: () => {}
  };

  vm.runInNewContext(read('site/assets/ict-full-mcq.js'), {
    window, document, Math, Date, Number, String, Array, Object, Map, Set, Boolean, setInterval: () => 1, clearInterval: () => {}, setTimeout: () => {}
  });

  assert.equal(nodesById['ict-mcq-open'].hidden, false);
  assert.equal(nodesById['ict-mcq-fallback'].hidden, true);
  assert.equal(nodesById['ict-mcq-chapter'].children.length, 7); // 'all' + 6 chapters

  nodesById['ict-mcq-open'].click();
  assert.equal(nodesById['ict-mcq-setup'].hidden, false);

  nodesById['ict-mcq-chapter'].value = 'ict-ch3';
  nodesById['ict-mcq-chapter'].dispatch('change');
  nodesById['ict-mcq-count'].value = '5';
  nodesById['ict-mcq-config'].dispatch('submit');

  assert.equal(nodesById['ict-mcq-running'].hidden, false);
  // Linear presentation: every question is rendered into one list, in order, all at once.
  const blocks = nodesById['ict-mcq-list'].children;
  assert.equal(blocks.length, 5);
  const digits = '০১২৩৪৫৬৭৮৯';
  blocks.forEach((block, index) => {
    assert.match(block.children[0].textContent, new RegExp(digits[index + 1] + ' / ৫'));
  });
  assert.ok(!('ict-mcq-options' in nodesById), 'no single-question carousel container is left over');
  assert.ok(!('ict-mcq-prev' in nodesById) && !('ict-mcq-next' in nodesById), 'no question-by-question navigation buttons');

  // Select first option on question 1, straight from the list block
  const firstBlockOptions = blocks[0].children[3].children[0]; // section -> fieldset -> options grid
  const firstOptionInput = firstBlockOptions.children[0].children[0];
  firstOptionInput.checked = true;
  firstOptionInput.dispatch('change');
  assert.match(nodesById['ict-mcq-answered'].textContent, /৫টির মধ্যে ১টির উত্তর/);

  // The per-question clear button follows the answer state both ways.
  const clearButton = blocks[0].children[4];
  assert.equal(clearButton.disabled, false, 'a chosen option enables clearing it');
  clearButton.dispatch('click');
  assert.equal(clearButton.disabled, true, 'clearing disables the button again');
  assert.match(nodesById['ict-mcq-answered'].textContent, /৫টির মধ্যে ০টির উত্তর/);
  firstOptionInput.checked = true;
  firstOptionInput.dispatch('change');

  // Submit via inline confirmation
  nodesById['ict-mcq-submit'].click();
  assert.equal(nodesById['ict-mcq-confirm'].hidden, false);
  nodesById['ict-mcq-confirm-yes'].click();

  assert.equal(nodesById['ict-mcq-result'].hidden, false);
  assert.equal(nodesById['ict-mcq-review'].children.length, 5);
});
