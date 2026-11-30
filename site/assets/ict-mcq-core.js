/* ICT topic practice only. No network, storage, tracker changes or exam-service dependency. */
(function (root) {
  'use strict';
  var COUNTS = [10, 20, 24], SECONDS_PER_QUESTION = 40, MAX_PICKS = 3;
  function validText(value) { return typeof value === 'string' && value.trim().length > 0; }
  function validateBank(bank) {
    if (!bank || bank.schemaVersion !== 1 || bank.subject !== 'ict' || bank.topic !== 'network-topology-cable' ||
        bank.source !== 'ai_draft' || bank.teacherVerified !== false || !validText(bank.sourceNote) ||
        !Array.isArray(bank.questions) || bank.questions.length !== 24) throw Error('Invalid ICT topic bank');
    var ids = new Set(), prompts = new Set();
    bank.questions.forEach(function (q) {
      if (!q || !/^ict-topology-cable-\d{3}$/.test(q.id) || ids.has(q.id) || !validText(q.prompt) || prompts.has(q.prompt) ||
          !Array.isArray(q.options) || q.options.length !== 4 || !q.options.every(validText) || new Set(q.options).size !== 4 ||
          !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3 || !validText(q.explanation) ||
          ['easy', 'medium', 'hard'].indexOf(q.difficulty) === -1) throw Error('Invalid ICT question');
      ids.add(q.id); prompts.add(q.prompt);
    });
    return bank;
  }
  function shuffle(values, random) {
    var copy = values.slice(); random = random || Math.random;
    for (var i = copy.length - 1; i > 0; i--) {
      var r = random();
      if (!(r >= 0 && r < 1)) throw Error('Invalid shuffle value');
      var j = Math.floor(r * (i + 1)), temp = copy[i]; copy[i] = copy[j]; copy[j] = temp;
    }
    return copy;
  }
  function createAttempt(bank, count, options) {
    validateBank(bank); options = options || {};
    if (COUNTS.indexOf(count) === -1) throw Error('Invalid question count');
    var now = options.now == null ? Date.now() : options.now;
    if (!Number.isFinite(now)) throw Error('Invalid clock');
    // Linear on purpose: the same questions come in the same order every attempt, so
    // the test follows the topik note from top to bottom. Options stay shuffled.
    var questions = bank.questions.slice(0, count).map(function (q) {
      var order = shuffle([0, 1, 2, 3], options.random);
      return {id:q.id, prompt:q.prompt, options:order.map(function (i) { return q.options[i]; }),
        answer:order.indexOf(q.answer), explanation:q.explanation, difficulty:q.difficulty};
    });
    return {questions:questions, answers:questions.map(function () { return null; }), picks:questions.map(function () { return 0; }),
      deadline:options.timed === false ? null : now + count * SECONDS_PER_QUESTION * 1000, result:null};
  }
  function remainingSeconds(attempt, now) {
    return attempt.deadline === null ? null : Math.max(0, Math.ceil((attempt.deadline - (now == null ? Date.now() : now)) / 1000));
  }
  function expired(attempt, now) { return remainingSeconds(attempt, now) === 0; }
  function choose(attempt, index, answer, now) {
    if (attempt.result || expired(attempt, now) || !Number.isInteger(index) || index < 0 || index >= attempt.questions.length ||
        !Number.isInteger(answer) || answer < 0 || answer > 3 || attempt.picks[index] >= MAX_PICKS || attempt.answers[index] === answer) return false;
    attempt.answers[index] = answer; attempt.picks[index]++; return true;
  }
  function finish(attempt, now) {
    if (attempt.result) return attempt.result;
    var correct = 0, skipped = 0;
    attempt.questions.forEach(function (q, i) {
      if (attempt.answers[i] === null) skipped++;
      else if (attempt.answers[i] === q.answer) correct++;
    });
    attempt.result = {correct:correct, wrong:attempt.questions.length - correct - skipped, skipped:skipped,
      total:attempt.questions.length, timeUp:expired(attempt, now)};
    return attempt.result;
  }
  var core = {counts:COUNTS, secondsPerQuestion:SECONDS_PER_QUESTION, maxPicks:MAX_PICKS,
    validateBank:validateBank, shuffle:shuffle, createAttempt:createAttempt, remainingSeconds:remainingSeconds,
    expired:expired, choose:choose, finish:finish};
  if (typeof module === 'object' && module.exports) module.exports = core; else root.HSC_ICT_MCQ_CORE = core;
}(typeof globalThis !== 'undefined' ? globalThis : this));
