/* In-page ICT MCQ practice: no network, account, cookies or stored answers. */
(function () {
  'use strict';
  const root = document.querySelector('#ict-mcq');
  if (!root) return;
  const $ = id => root.querySelector('#' + id);
  const bank = window.HSC_ICT_FULL_MCQ_BANK, core = window.HSC_MCQ;
  if (!core || !bank || bank.schemaVersion !== 1 || !Array.isArray(bank.questions) || !bank.questions.length || !Array.isArray(bank.chapters)) return;
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const chapterNames = new Map(bank.chapters.map(c => [c.id, c.title]));
  const categoryLabel = cat => cat === 'problem' ? 'কোড, সংখ্যা ও প্রয়োগ' : 'ধারণাগত প্রশ্ন';
  let session = null, current = 0, active = false, timer = null, lastResult = null, lastPool = [], lastMinutes = 0, lastCount = 10, confirmation = null, warned = false;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function focus(id) {
    const el = $(id);
    if (!el) return;
    el.scrollIntoView({behavior:'instant', block:'start'});
    el.focus({preventScroll:true});
  }
  function say(text) { $('ict-mcq-live').textContent = text; }
  function stage(id) {
    for (const name of ['ict-mcq-setup', 'ict-mcq-running', 'ict-mcq-result']) $(name).hidden = name !== id;
    $('ict-mcq-confirm').hidden = true;
    confirmation = null;
  }
  function stopTimer() { if (timer !== null) { clearInterval(timer); timer = null; } }
  function filterPool(chapterId, category) {
    return bank.questions.filter(q => (chapterId === 'all' || q.chapterId === chapterId) && (category === 'all' || q.category === category));
  }
  function selectedPool() { return filterPool($('ict-mcq-chapter').value, $('ict-mcq-category').value); }
  function updateAvailability() {
    const pool = selectedPool(), count = Math.min(Number($('ict-mcq-count').value), pool.length);
    $('ict-mcq-availability').textContent = 'এই বাছাইয়ে ' + bn(pool.length) + 'টি প্রশ্ন আছে; টেস্টে ' + bn(count) + 'টি আসবে।' + (pool.length < Number($('ict-mcq-count').value) ? ' প্রশ্ন কম থাকায় সবগুলো নেওয়া হবে।' : '');
    $('ict-mcq-start').disabled = !pool.length;
  }
  function showSetup() {
    active = false; stopTimer(); session = null;
    stage('ict-mcq-setup'); updateAvailability(); focus('ict-mcq-setup-title');
    $('ict-mcq-open').setAttribute('aria-expanded', 'true');
  }
  function updateProgress() {
    const done = session.answers.filter(a => a !== null).length;
    $('ict-mcq-answered').textContent = bn(session.questions.length) + 'টির মধ্যে ' + bn(done) + 'টির উত্তর দেওয়া হয়েছে';
    $('ict-mcq-progress').max = session.questions.length;
    $('ict-mcq-progress').value = done;
    [...$('ict-mcq-palette').children].forEach((button, index) => {
      const answered = session.answers[index] !== null;
      button.textContent = bn(index + 1) + (answered ? ' ✓' : '');
      button.setAttribute('aria-label', 'প্রশ্ন ' + bn(index + 1) + ', ' + (answered ? 'উত্তর দেওয়া' : 'উত্তর বাকি'));
      button.toggleAttribute('data-answered', answered);
      if (index === current) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    });
  }
  function renderQuestion(moveFocus = true) {
    const q = session.questions[current];
    $('ict-mcq-question-index').textContent = 'প্রশ্ন ' + bn(current + 1) + ' / ' + bn(session.questions.length);
    $('ict-mcq-prompt').textContent = q.prompt;
    $('ict-mcq-question-meta').textContent = chapterNames.get(q.chapterId) + ' · ' + categoryLabel(q.category) + ' · ' + q.topic + ' · ' + q.id;
    const options = $('ict-mcq-options');
    options.textContent = '';
    q.options.forEach((text, index) => {
      const label = node('label', undefined, 'mcq-option'), input = document.createElement('input');
      input.type = 'radio'; input.name = 'ict-mcq-answer'; input.value = String(index); input.checked = session.answers[current] === index;
      const copy = node('span');
      copy.append(node('b', core.letters[index] + '.'), document.createTextNode(text));
      label.append(input, copy);
      options.append(label);
      input.addEventListener('change', () => {
        if (!active || expire()) return;
        session.answers[current] = index;
        updateProgress();
        $('ict-mcq-clear').disabled = false;
        say('প্রশ্ন ' + bn(current + 1) + ' এর উত্তর বাছাই করা হয়েছে।');
      });
    });
    $('ict-mcq-prev').disabled = current === 0;
    $('ict-mcq-next').disabled = current === session.questions.length - 1;
    $('ict-mcq-clear').disabled = session.answers[current] === null;
    updateProgress();
    if (moveFocus) focus('ict-mcq-question-index');
  }
  function start(pool, count, minutes) {
    stopTimer();
    session = core.createSession(pool, count, minutes);
    active = true; current = 0; warned = false;
    lastPool = pool.slice(); lastCount = count; lastMinutes = minutes;
    stage('ict-mcq-running');
    $('ict-mcq-palette').textContent = '';
    session.questions.forEach((q, index) => {
      const button = node('button'); button.type = 'button';
      button.addEventListener('click', () => { if (!active || expire()) return; current = index; renderQuestion(); });
      $('ict-mcq-palette').append(button);
    });
    renderQuestion(); tick();
    if (active && session.deadline !== null) timer = setInterval(tick, 1000);
    say(bn(session.questions.length) + 'টি ICT প্রশ্নের টেস্ট শুরু হয়েছে।');
  }
  function expire() {
    if (active && core.remainingSeconds(session) === 0) { finish(true); return true; }
    return false;
  }
  function tick() {
    if (!active) return;
    const remaining = core.remainingSeconds(session), clock = $('ict-mcq-clock');
    if (remaining === null) { clock.textContent = 'সময় নির্ধারিত নয়'; clock.parentElement.removeAttribute('data-urgent'); return; }
    clock.textContent = bn(Math.floor(remaining / 60)).padStart(2, '০') + ':' + bn(remaining % 60).padStart(2, '০');
    clock.parentElement.toggleAttribute('data-urgent', remaining <= 60);
    if (remaining === 0) { finish(true); return; }
    if (remaining <= 60 && !warned) { warned = true; say('সময় শেষ হতে এক মিনিটের কম বাকি।'); }
  }
  function confirmAction(action) {
    if (!active || expire()) return;
    confirmation = action;
    const missing = session.answers.filter(a => a === null).length;
    $('ict-mcq-confirm-title').textContent = action === 'submit' ? 'টেস্ট জমা দিতে চাও?' : 'চলমান টেস্ট বাদ দিতে চাও?';
    $('ict-mcq-confirm-text').textContent = action === 'submit' ? (missing ? bn(missing) + 'টি প্রশ্নের উত্তর বাকি। এগুলো ০ নম্বর হিসেবে গণনা হবে।' : 'সব প্রশ্নের উত্তর দেওয়া হয়েছে। জমা দিলে উত্তর আর বদলানো যাবে না।') : 'এই টেস্টের উত্তর মুছে যাবে। সেটআপ থেকে নতুন টেস্ট শুরু করতে পারবে।';
    $('ict-mcq-confirm-yes').textContent = action === 'submit' ? 'জমা দিয়ে ফল দেখো' : 'হ্যাঁ, টেস্ট বাদ দাও';
    $('ict-mcq-confirm').hidden = false;
    focus('ict-mcq-confirm-title');
  }
  function renderReview(result) {
    const review = $('ict-mcq-review');
    review.textContent = '';
    const statusNames = {correct:'✓ সঠিক', wrong:'✕ ভুল', skipped:'— উত্তর দেওয়া হয়নি'};
    result.details.forEach((d, index) => {
      const q = d.question, detail = node('details', undefined, 'mcq-review-item');
      detail.dataset.status = d.status; detail.dataset.questionId = q.id;
      const summary = node('summary');
      summary.append(node('strong', statusNames[d.status]), document.createTextNode(bn(index + 1) + '. ' + q.prompt));
      const body = node('div', undefined, 'mcq-review-body');
      body.append(node('p', 'তোমার উত্তর: ' + (d.selected === null ? 'উত্তর দেওয়া হয়নি' : core.letters[d.selected] + '. ' + q.options[d.selected])));
      body.append(node('p', 'সঠিক উত্তর: ' + core.letters[q.answer] + '. ' + q.options[q.answer], 'mcq-answer-correct'));
      const options = node('ol', undefined, 'mcq-review-options');
      q.options.forEach((o, i) => options.append(node('li', core.letters[i] + '. ' + o)));
      body.append(options, node('p', q.explanation), node('p', categoryLabel(q.category) + ' · পাঠ্যাংশ: ' + q.topic + ' · ' + q.id + ' · AI-রচিত অনুশীলন', 'mcq-question-meta'));
      const report = node('a', 'এই প্রশ্নে সমস্যা জানাও ↗');
      report.href = 'feedback.html'; report.className = 'mcq-text-button';
      body.append(report); detail.append(summary, body); review.append(detail);
    });
  }
  function finish(timedOut) {
    if (!active) return;
    active = false; stopTimer();
    lastResult = core.grade(session); stage('ict-mcq-result');
    $('ict-mcq-score').textContent = bn(lastResult.correct) + ' / ' + bn(lastResult.total);
    $('ict-mcq-percent').textContent = bn(lastResult.percent) + '% সঠিক';
    $('ict-mcq-correct').textContent = bn(lastResult.correct);
    $('ict-mcq-wrong').textContent = bn(lastResult.wrong);
    $('ict-mcq-skipped').textContent = bn(lastResult.skipped);
    $('ict-mcq-result-reason').textContent = timedOut ? 'সময় শেষ হয়েছে। তোমার বাছাই করা উত্তরগুলো দিয়ে ফল হিসাব করা হয়েছে।' : 'টেস্ট জমা হয়েছে। এবার ব্যাখ্যাগুলো পড়ে ধারণা ঝালিয়ে নাও।';
    $('ict-mcq-retry-wrong').disabled = lastResult.wrong + lastResult.skipped === 0;
    renderReview(lastResult); focus('ict-mcq-result-title');
    say('টেস্ট শেষ। ' + bn(lastResult.total) + ' এর মধ্যে ' + bn(lastResult.correct) + 'টি সঠিক।');
  }
  function csvRows() {
    return [
      ['ID', 'অধ্যায়', 'পাঠ্যাংশ', 'ধরন', 'প্রশ্ন', 'ক', 'খ', 'গ', 'ঘ', 'সঠিক অপশন', 'সঠিক উত্তর', 'ব্যাখ্যা', 'উৎস নোট'],
      ...bank.questions.map(q => [q.id, chapterNames.get(q.chapterId), q.topic, categoryLabel(q.category), q.prompt, ...q.options, core.letters[q.answer], q.options[q.answer], q.explanation, 'AI-রচিত অনুশীলন প্রশ্ন (পাঠ্যক্রমের ধারণার আলোকে প্রস্তুত; বোর্ড প্রশ্ন নয়)'])
    ];
  }

  bank.chapters.forEach(chapter => {
    const option = node('option', chapter.title);
    option.value = chapter.id;
    $('ict-mcq-chapter').append(option);
  });
  $('ict-mcq-open').addEventListener('click', () => {
    if (active) { focus('ict-mcq-question-index'); return; }
    showSetup();
  });
  $('ict-mcq-close').addEventListener('click', () => { stage(null); $('ict-mcq-open').setAttribute('aria-expanded', 'false'); $('ict-mcq-open').focus(); });
  for (const id of ['ict-mcq-chapter', 'ict-mcq-category', 'ict-mcq-count']) $(id).addEventListener('change', updateAvailability);
  $('ict-mcq-config').addEventListener('submit', e => {
    e.preventDefault();
    const pool = selectedPool();
    if (!pool.length) return;
    start(pool, Number($('ict-mcq-count').value), Number($('ict-mcq-duration').value));
  });
  $('ict-mcq-prev').addEventListener('click', () => { if (!active || expire() || !current) return; current--; renderQuestion(); });
  $('ict-mcq-next').addEventListener('click', () => { if (!active || expire() || current >= session.questions.length - 1) return; current++; renderQuestion(); });
  $('ict-mcq-clear').addEventListener('click', () => { if (!active || expire()) return; session.answers[current] = null; renderQuestion(false); $('ict-mcq-options').querySelector('input').focus(); say('এই প্রশ্নের উত্তর মুছে দেওয়া হয়েছে।'); });
  $('ict-mcq-submit').addEventListener('click', () => confirmAction('submit'));
  $('ict-mcq-exit').addEventListener('click', () => confirmAction('exit'));
  $('ict-mcq-confirm-no').addEventListener('click', () => { $('ict-mcq-confirm').hidden = true; confirmation = null; focus('ict-mcq-question-index'); });
  $('ict-mcq-confirm-yes').addEventListener('click', () => { if (!active || expire()) return; if (confirmation === 'submit') finish(false); else if (confirmation === 'exit') showSetup(); });
  $('ict-mcq-retry').addEventListener('click', () => start(lastPool, lastCount, lastMinutes));
  $('ict-mcq-retry-wrong').addEventListener('click', () => {
    if (!lastResult) return;
    const ids = new Set(lastResult.details.filter(d => d.status !== 'correct').map(d => d.question.id));
    const pool = bank.questions.filter(q => ids.has(q.id));
    if (pool.length) start(pool, pool.length, lastMinutes);
  });
  $('ict-mcq-new').addEventListener('click', showSetup);
  $('ict-mcq-csv').addEventListener('click', () => {
    const blob = new Blob([core.csv(csvRows())], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'hsc-2027-ict-mcq.csv'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('pagehide', stopTimer);
  window.addEventListener('pageshow', () => { if (active) { tick(); if (active && session.deadline !== null && timer === null) timer = setInterval(tick, 1000); } });
  $('ict-mcq-open').hidden = false;
  $('ict-mcq-open').setAttribute('aria-expanded', 'false');
  if (!document.documentElement.classList.contains('hsc-android-app') && typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') $('ict-mcq-csv').hidden = false;
  $('ict-mcq-fallback').hidden = true;
  updateAvailability();
  function openForChapter(chapterId) {
    if (!chapterNames.has(chapterId)) return false;
    if (active) stopTimer();
    active = false;
    $('ict-mcq-chapter').value = chapterId;
    showSetup();
    return true;
  }
  if (typeof document.querySelectorAll === 'function') {
    Array.prototype.forEach.call(document.querySelectorAll('[data-mcq-chapter]'), link => {
      link.addEventListener('click', e => {
        const id = link.getAttribute('data-mcq-chapter');
        if (openForChapter(id)) e.preventDefault();
      });
    });
  }
  try {
    if (typeof URLSearchParams !== 'undefined' && typeof location !== 'undefined' && location.search) {
      const requested = new URLSearchParams(location.search).get('chapter');
      if (requested) openForChapter(requested);
    }
  } catch (_) {}
})();
