/* Local-only ICT practice. Answers live in memory until this page is left/reloaded. */
(function () {
  'use strict';
  var core = window.HSC_ICT_MCQ_CORE, bank = window.HSC_ICT_MCQ_BANK;
  var setup = document.getElementById('ict-test-setup'), quiz = document.getElementById('ict-test-quiz');
  var status = document.getElementById('ict-test-status');
  if (!setup || !quiz || !status) return;
  try { if (!core) throw Error('Missing core'); core.validateBank(bank); }
  catch (_) { return; } // The static question sheet and honest fallback message remain usable.
  var count = document.getElementById('ict-test-count'), timed = document.getElementById('ict-test-timed');
  var timeInfo = document.getElementById('ict-test-time-info'), title = document.getElementById('ict-test-title');
  var list = document.getElementById('ict-test-list'), score = document.getElementById('ict-test-score');
  var timer = document.getElementById('ict-test-timer'), timeLeft = document.getElementById('ict-test-time-left');
  var timeNote = document.getElementById('ict-test-time-note'), answered = document.getElementById('ict-test-answered');
  var submit = document.getElementById('ict-test-submit'), again = document.getElementById('ict-test-again');
  var confirm = document.getElementById('ict-test-confirm'), yes = document.getElementById('ict-test-confirm-yes');
  var no = document.getElementById('ict-test-confirm-no');
  var attempt = null, ticker = null, warned = false, letters = ['ক', 'খ', 'গ', 'ঘ'];
  function bn(value) { return String(value).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }); }
  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function two(value) { return bn(value < 10 ? '0' + value : value); }
  function stopTimer() { if (ticker !== null) clearInterval(ticker); ticker = null; }
  function showTimeInfo() {
    var seconds = Number(count.value) * core.secondsPerQuestion;
    timeInfo.textContent = timed.checked ? bn(count.value) + 'টি প্রশ্নে ' + bn(Math.floor(seconds / 60)) + ' মিনিট' +
      (seconds % 60 ? ' ' + bn(seconds % 60) + ' সেকেন্ড' : '') + '। সময় শেষ হলে স্বয়ংক্রিয়ভাবে ফল দেখাবে।' : 'সময়সীমা নেই। নিজের সুবিধামতো উত্তর দিয়ে জমা দিতে পারবে।';
  }
  function updateAnswered() {
    answered.textContent = bn(attempt.answers.filter(function (value) { return value !== null; }).length) + ' / ' + bn(attempt.questions.length) + 'টি প্রশ্নের উত্তর বাছাই করা হয়েছে।';
  }
  function render() {
    list.textContent = '';
    attempt.questions.forEach(function (q, i) {
      var li = element('li', 'ict-test-question'), fieldset = element('fieldset');
      var legend = element('legend', 'ict-test-stem', bn(i + 1) + '. ' + q.prompt);
      fieldset.appendChild(legend);
      var id = element('p', 'ict-question-id', q.id); id.lang = 'en'; fieldset.appendChild(id);
      q.options.forEach(function (option, n) {
        var label = element('label', 'ict-test-option'), input = element('input');
        input.type = 'radio'; input.name = 'ict-q-' + i; input.value = String(n);
        input.setAttribute('aria-describedby', 'ict-picks-' + i);
        label.appendChild(input); label.appendChild(element('span', null, letters[n] + ') ' + option));
        fieldset.appendChild(label);
      });
      var hint = element('p', 'ict-test-picks', 'সর্বোচ্চ ৩ বার উত্তর বাছতে পারবে।');
      hint.id = 'ict-picks-' + i; hint.tabIndex = -1; hint.setAttribute('role', 'status');
      fieldset.appendChild(hint); li.appendChild(fieldset); list.appendChild(li);
    });
  }
  function grade() {
    if (!attempt || attempt.result) return;
    stopTimer(); var result = core.finish(attempt);
    confirm.hidden = true;
    attempt.questions.forEach(function (q, i) {
      var li = list.children[i], answer = attempt.answers[i];
      Array.prototype.forEach.call(li.querySelectorAll('.ict-test-option'), function (label, n) {
        label.querySelector('input').checked = n === answer;
        label.querySelector('input').disabled = true;
        if (n === q.answer) { label.classList.add('is-right'); label.appendChild(element('strong', 'ict-test-mark', '✓ সঠিক')); }
        else if (n === answer) { label.classList.add('is-wrong'); label.appendChild(element('strong', 'ict-test-mark', '✗ তোমার উত্তর')); }
      });
      var fieldset = li.querySelector('fieldset'), hint = fieldset.querySelector('.ict-test-picks');
      hint.remove();
      fieldset.appendChild(element('p', 'ict-test-feedback', answer === null ? 'উত্তর দাওনি — সঠিক উত্তর: ' + letters[q.answer] :
        answer === q.answer ? 'সঠিক হয়েছে!' : 'ভুল — সঠিক উত্তর: ' + letters[q.answer]));
      fieldset.appendChild(element('p', 'ict-test-explanation', 'ব্যাখ্যা: ' + q.explanation));
      // The per-question live hint is no longer needed after the radios become read-only.
      Array.prototype.forEach.call(fieldset.querySelectorAll('input'), function (input) { input.removeAttribute('aria-describedby'); });
    });
    score.textContent = (result.timeUp ? 'সময় শেষ! স্বয়ংক্রিয়ভাবে ফল দেখানো হয়েছে। ' : '') + 'তোমার নম্বর: ' + bn(result.correct) + ' / ' + bn(result.total) +
      ' (' + bn(Math.round(result.correct * 100 / result.total)) + '%)। সঠিক ' + bn(result.correct) + 'টি · ভুল ' + bn(result.wrong) + 'টি · উত্তর দাওনি ' + bn(result.skipped) +
      'টি। প্রশ্নগুলো AI খসড়া — সন্দেহ হলে পাঠ্যবই ও শিক্ষকের সঙ্গে মিলিয়ে নাও।';
    score.hidden = false; submit.hidden = true; again.hidden = false;
    timer.hidden = true; timeNote.textContent = ''; quiz.classList.add('is-done'); score.focus();
  }
  function tick() {
    if (!attempt || attempt.result || attempt.deadline === null) return;
    var left = core.remainingSeconds(attempt);
    timeLeft.textContent = two(Math.floor(left / 60)) + ':' + two(left % 60);
    timer.classList.toggle('is-low', left <= 60);
    if (left === 0) { grade(); return; }
    if (left <= 60 && !warned) { warned = true; timeNote.textContent = 'আর এক মিনিটেরও কম সময় বাকি।'; }
  }
  setup.addEventListener('submit', function (event) {
    event.preventDefault();
    if (attempt && !attempt.result) return;
    try { attempt = core.createAttempt(bank, Number(count.value), {timed:timed.checked}); }
    catch (_) { status.textContent = 'টেস্ট শুরু হয়নি। বাছাইগুলো দেখে আবার চেষ্টা করো, অথবা নিচের প্রশ্নের শিট পড়ো।'; return; }
    stopTimer(); warned = false; timeNote.textContent = ''; confirm.hidden = true;
    title.textContent = 'টপোলজি ও কেবল — ' + bn(attempt.questions.length) + 'টি প্রশ্ন';
    score.hidden = true; score.textContent = ''; submit.hidden = false; again.hidden = true;
    quiz.classList.remove('is-done'); render(); updateAnswered();
    setup.hidden = true; quiz.hidden = false; timer.hidden = attempt.deadline === null;
    if (attempt.deadline !== null) { tick(); ticker = setInterval(tick, 1000); }
    title.focus();
  });
  list.addEventListener('change', function (event) {
    var input = event.target;
    if (!attempt || input.type !== 'radio' || !/^ict-q-\d+$/.test(input.name) || attempt.result) return;
    if (core.expired(attempt)) { grade(); return; }
    var i = Number(input.name.slice(6));
    if (!core.choose(attempt, i, Number(input.value))) return;
    var li = list.children[i], hint = li.querySelector('.ict-test-picks'), left = core.maxPicks - attempt.picks[i];
    if (left === 0) {
      hint.textContent = 'উত্তর লক হয়ে গেছে — আর বদলানো যাবে না।'; li.classList.add('is-locked');
      // Keep a meaningful keyboard position when the focused radio is disabled.
      if (li.contains(document.activeElement)) hint.focus();
      Array.prototype.forEach.call(li.querySelectorAll('input'), function (radio) { radio.disabled = true; });
    } else hint.textContent = 'আর ' + bn(left) + ' বার উত্তর বাছতে পারবে' + (left === 1 ? ' — পরের বাছাইয়ে লক হবে।' : '।');
    updateAnswered();
  });
  quiz.addEventListener('submit', function (event) {
    event.preventDefault(); if (!attempt || attempt.result) return;
    if (core.expired(attempt)) { grade(); return; }
    var skipped = attempt.answers.filter(function (value) { return value === null; }).length;
    document.getElementById('ict-test-confirm-text').textContent = (skipped ? bn(skipped) + 'টি প্রশ্নের উত্তর দাওনি। ' : '') + 'জমা দিলে আর উত্তর বদলানো যাবে না। জমা দেবে?';
    confirm.hidden = false; yes.focus();
  });
  yes.addEventListener('click', grade);
  no.addEventListener('click', function () { confirm.hidden = true; submit.focus(); });
  confirm.addEventListener('keydown', function (event) { if (event.key === 'Escape') { event.preventDefault(); no.click(); } });
  again.addEventListener('click', function () {
    stopTimer(); attempt = null; list.textContent = ''; quiz.hidden = true; setup.hidden = false;
    timer.classList.remove('is-low'); showTimeInfo(); count.focus();
  });
  // Recheck the absolute deadline after background throttling / the back-forward cache.
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  window.addEventListener('pageshow', function () {
    if (attempt && !attempt.result && attempt.deadline !== null) { tick(); if (!attempt.result && ticker === null) ticker = setInterval(tick, 1000); }
  });
  window.addEventListener('pagehide', stopTimer);
  count.addEventListener('change', showTimeInfo); timed.addEventListener('change', showTimeInfo);
  status.textContent = '২৪টি প্রশ্ন প্রস্তুত। টেস্টের উত্তর ও নম্বর এই পেজের বাইরে পাঠানো বা সংরক্ষণ করা হয় না। পেজ ছাড়লে বা রিলোড করলে চলতি টেস্ট মুছে যাবে।';
  showTimeInfo(); setup.hidden = false;
}());
