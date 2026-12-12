/* Exam > subject > chapter > sub-topic tree, plus exam countdowns.

   The tree is a view over data the site already has: subjects and chapters come
   from the study index (the same list the tracker uses), so a chapter ticked in
   the tree is the very same hsc2027:<subject>:<chapter> key the tracker writes.
   Sub-topics are the only extra level and live under hsc2027:syllabus. */
(function () {
  'use strict';

  // This module carries its own digits so it never depends on another script's global.
  function bn(value) {
    return String(value).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; });
  }

  var TREE_KEY = 'hsc2027:syllabus';
  var index = window.HSC_STUDY_INDEX || null;
  var root = document;

  function readRaw(key) {
    try { return window.localStorage ? window.localStorage.getItem(key) : null; }
    catch (_) { return null; }
  }
  function writeRaw(key, value) {
    try {
      if (!window.localStorage) return false;
      window.localStorage.setItem(key, value);
      return true;
    } catch (_) { return false; }
  }
  function readDone(subjectId, chapter) {
    return readRaw('hsc2027:' + subjectId + ':' + chapter) === '1';
  }
  function writeDone(subjectId, chapter, done) {
    if (done) writeRaw('hsc2027:' + subjectId + ':' + chapter, '1');
    else {
      try { if (window.localStorage) window.localStorage.removeItem('hsc2027:' + subjectId + ':' + chapter); }
      catch (_) {}
    }
  }
  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }
  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- Storage ---------- */

  var DEFAULT = {schemaVersion: 1, exams: []};

  function loadTree() {
    var raw = readRaw(TREE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT));
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.exams)) return JSON.parse(JSON.stringify(DEFAULT));
      // Keep only the shape the UI can render; a corrupt entry must not blank the page.
      parsed.exams = parsed.exams.filter(function (exam) {
        return exam && typeof exam.name === 'string' && exam.name.trim();
      }).map(function (exam) {
        exam.id = exam.id || uid('exam');
        exam.date = /^\d{4}-\d{2}-\d{2}$/.test(exam.date || '') ? exam.date : '';
        exam.subjects = Array.isArray(exam.subjects) ? exam.subjects : [];
        exam.subjects = exam.subjects.filter(function (s) { return s && s.id; }).map(function (s) {
          s.topics = Array.isArray(s.topics) ? s.topics : [];
          s.topics = s.topics.filter(function (t) { return t && typeof t.title === 'string' && t.title.trim(); })
            .map(function (t) { return {id: t.id || uid('topic'), title: t.title, done: t.done === true}; });
          return s;
        });
        return exam;
      });
      return parsed;
    } catch (_) { return JSON.parse(JSON.stringify(DEFAULT)); }
  }

  function saveTree(tree) {
    return writeRaw(TREE_KEY, JSON.stringify(tree));
  }

  /* ---------- Countdown ---------- */

  function daysUntil(dateString, now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString || '')) return null;
    var parts = dateString.split('-');
    var target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 0, 0, 0, 0);
    if (isNaN(target.getTime())) return null;
    var start = new Date(now === undefined ? Date.now() : now);
    var today = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 864e5);
  }

  /* ---------- Rendering ---------- */

  function subjectById(id) {
    if (!index || !Array.isArray(index.subjects)) return null;
    for (var i = 0; i < index.subjects.length; i++) {
      if (index.subjects[i].id === id) return index.subjects[i];
    }
    return null;
  }

  function renderChips(subject, examSubject, exam) {
    var items = Array.isArray(subject.items) ? subject.items : [];
    var html = '';
    items.forEach(function (item) {
      var chapter = item[0], title = item[1];
      var done = readDone(subject.id, chapter);
      var topics = (examSubject.topics || []).filter(function (t) { return t.chapter === chapter; });
      html += '<li class="tree-chapter">' +
        '<label class="tree-check">' +
        '<input type="checkbox" data-chapter-toggle="1" data-exam="' + esc(exam.id) + '" data-subject="' + esc(subject.id) + '"' +
        ' data-chapter="' + esc(chapter) + '"' + (done ? ' checked' : '') + '>' +
        '<span>' + esc(title) + '</span></label>' +
        '<button class="tree-add-topic" type="button" data-add-topic="1" data-exam="' + esc(exam.id) + '"' +
        ' data-subject="' + esc(subject.id) + '" data-chapter="' + esc(chapter) + '"' +
        ' aria-label="' + esc(title) + ' — উপ-বিষয় যোগ করো">+ উপ-বিষয়</button>';
      if (topics.length) {
        html += '<ul class="tree-topics">';
        topics.forEach(function (t) {
          html += '<li><label class="tree-topic"><input type="checkbox" data-topic-toggle="1" data-exam="' + esc(exam.id) +
            '" data-topic="' + esc(t.id) + '"' + (t.done ? ' checked' : '') + '><span>' + esc(t.title) + '</span></label>' +
            '<button class="tree-del" type="button" data-del-topic="1" data-exam="' + esc(exam.id) + '" data-topic="' + esc(t.id) +
            '" aria-label="' + esc(t.title) + ' মুছো">×</button></li>';
        });
        html += '</ul>';
      }
      html += '</li>';
    });
    return html;
  }

  function renderTree(tree) {
    var host = root.getElementById('syllabus-tree');
    var empty = root.getElementById('syllabus-empty');
    if (!host) return;
    if (!tree.exams.length) {
      host.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    var html = '';
    tree.exams.forEach(function (exam) {
      var left = daysUntil(exam.date);
      html += '<details class="exam-block"' + (tree.exams.length === 1 ? ' open' : '') + '>' +
        '<summary><span class="exam-name">' + esc(exam.name) + '</span>' +
        (left === null ? '' : '<span class="exam-left">' + (left > 0 ? bn(left) + ' দিন বাকি' : (left === 0 ? 'আজ' : bn(-left) + ' দিন আগে')) + '</span>') +
        '</summary>' +
        '<div class="exam-tools">' +
        '<label class="tree-field"><span>বিষয়</span><select data-add-subject="' + esc(exam.id) + '" aria-label="বিষয় বেছে নাও">' +
        '<option value="">বিষয় বেছে নাও…</option>' +
        (index && Array.isArray(index.subjects) ? index.subjects.map(function (s) {
          return '<option value="' + esc(s.id) + '">' + esc(s.title) + '</option>';
        }).join('') : '') +
        '</select></label>' +
        '<button class="btn btn-g" type="button" data-do-add-subject="' + esc(exam.id) + '">বিষয় যোগ করো</button>' +
        '<button class="tree-del exam-del" type="button" data-del-exam="' + esc(exam.id) + '" aria-label="' + esc(exam.name) + ' পরীক্ষাটি মুছো">পরীক্ষা মুছো</button>' +
        '</div>';
      if (!exam.subjects.length) {
        html += '<p class="tree-note">এই পরীক্ষায় এখনো কোনো বিষয় যোগ করা হয়নি।</p>';
      }
      exam.subjects.forEach(function (examSubject) {
        var subject = subjectById(examSubject.id);
        var title = subject ? subject.title : examSubject.id;
        html += '<div class="tree-subject">' +
          '<div class="tree-subject-head"><h3>' + esc(title) + '</h3>' +
          '<button class="tree-del" type="button" data-del-subject="1" data-exam="' + esc(exam.id) + '" data-subject="' + esc(examSubject.id) + '" aria-label="' + esc(title) + ' সরাও">×</button></div>';
        if (!subject || !Array.isArray(subject.items) || !subject.items.length) {
          html += '<p class="tree-note">এই বিষয়ের অধ্যায়ের তালিকা নেই।</p>';
        } else {
          html += '<ul class="tree-chapters">' + renderChips(subject, examSubject, exam) + '</ul>';
        }
        html += '</div>';
      });
      html += '</details>';
    });
    host.innerHTML = html;
  }

  function renderExams(tree) {
    var list = root.getElementById('exam-list');
    var empty = root.getElementById('exam-empty');
    if (!list) return;
    var dated = tree.exams.filter(function (e) { return daysUntil(e.date) !== null; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!dated.length) {
      list.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    list.innerHTML = dated.map(function (exam) {
      var left = daysUntil(exam.date);
      var state = left > 0 ? bn(left) + ' দিন বাকি' : (left === 0 ? 'আজ' : bn(-left) + ' দিন আগে');
      return '<li class="exam-item"><span class="exam-item-name">' + esc(exam.name) + '</span>' +
        '<span class="exam-item-date">' + esc(exam.date) + '</span>' +
        '<span class="exam-item-left' + (left >= 0 && left <= 30 ? ' is-near' : '') + '">' + state + '</span></li>';
    }).join('');
  }

  function render() {
    var tree = loadTree();
    renderTree(tree);
    renderExams(tree);
    return tree;
  }

  /* ---------- Actions ---------- */

  function findExam(tree, id) {
    for (var i = 0; i < tree.exams.length; i++) if (tree.exams[i].id === id) return tree.exams[i];
    return null;
  }
  function findExamSubject(exam, id) {
    for (var i = 0; i < exam.subjects.length; i++) if (exam.subjects[i].id === id) return exam.subjects[i];
    return null;
  }

  function addExam(name, date) {
    var clean = String(name || '').trim();
    if (!clean) return false;
    var tree = loadTree();
    tree.exams.push({id: uid('exam'), name: clean.slice(0, 60),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : '', subjects: []});
    if (!saveTree(tree)) return false;
    render();
    return true;
  }

  function addSubject(examId, subjectId) {
    if (!subjectId) return false;
    var tree = loadTree();
    var exam = findExam(tree, examId);
    if (!exam) return false;
    if (findExamSubject(exam, subjectId)) return false;
    exam.subjects.push({id: subjectId, topics: []});
    if (!saveTree(tree)) return false;
    render();
    return true;
  }

  function addTopic(examId, subjectId, chapter, title) {
    var clean = String(title || '').trim().slice(0, 80);
    if (!clean) return false;
    var tree = loadTree();
    var exam = findExam(tree, examId);
    if (!exam) return false;
    var examSubject = findExamSubject(exam, subjectId);
    if (!examSubject) return false;
    examSubject.topics.push({id: uid('topic'), title: clean, chapter: chapter, done: false});
    if (!saveTree(tree)) return false;
    render();
    return true;
  }

  /* With no explicit state, the tick flips: an unset chapter becomes done. */
  function toggleChapter(subjectId, chapter, done) {
    var next = typeof done === 'boolean' ? done : !readDone(subjectId, chapter);
    writeDone(subjectId, chapter, next);
    // The tracker shows the same chapters; let it refresh without a reload.
    if (window.HSC_STUDY_TIME && typeof window.HSC_STUDY_TIME.refresh === 'function' &&
        root.getElementById('studySubjectChart')) window.HSC_STUDY_TIME.refresh();
    return true;
  }

  function toggleTopic(examId, topicId, done) {
    var tree = loadTree();
    var exam = findExam(tree, examId);
    if (!exam) return false;
    var changed = false;
    exam.subjects.forEach(function (s) {
      s.topics.forEach(function (t) { if (t.id === topicId) { t.done = done === true; changed = true; } });
    });
    if (!changed) return false;
    saveTree(tree); render();
    return true;
  }

  function remove(kind, examId, id) {
    var tree = loadTree();
    var exam = findExam(tree, examId);
    if (!exam) return false;
    if (kind === 'exam') tree.exams = tree.exams.filter(function (e) { return e.id !== examId; });
    else if (kind === 'subject') exam.subjects = exam.subjects.filter(function (s) { return s.id !== id; });
    else if (kind === 'topic') {
      exam.subjects.forEach(function (s) { s.topics = s.topics.filter(function (t) { return t.id !== id; }); });
    } else return false;
    if (!saveTree(tree)) return false;
    render();
    return true;
  }

  /* ---------- Wiring ---------- */

  function init() {
    if (!root.getElementById('syllabus-tree')) return;
    render();

    var addExamBtn = root.getElementById('syllabus-add-exam');
    if (addExamBtn) {
      addExamBtn.addEventListener('click', function () {
        var nameEl = root.getElementById('syllabus-exam-name');
        var dateEl = root.getElementById('syllabus-exam-date');
        if (!addExam(nameEl ? nameEl.value : '', dateEl ? dateEl.value : '')) {
          if (nameEl) { nameEl.focus(); nameEl.setAttribute('aria-invalid', 'true'); }
          return;
        }
        if (nameEl) { nameEl.value = ''; nameEl.removeAttribute('aria-invalid'); }
        if (dateEl) dateEl.value = '';
      });
    }

    // One delegated listener keeps the tree working after every re-render.
    var host = root.getElementById('syllabus-tree');
    host.addEventListener('click', function (event) {
      var t = event.target;
      if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-del-exam')) {
        if (window.confirm && !window.confirm('এই পরীক্ষা আর এর বিষয়গুলো মুছে ফেলবে?')) return;
        remove('exam', t.getAttribute('data-del-exam'));
      } else if (t.getAttribute('data-do-add-subject')) {
        var examId = t.getAttribute('data-do-add-subject');
        var select = host.querySelector('select[data-add-subject="' + examId + '"]');
        if (select) addSubject(examId, select.value);
      } else if (t.getAttribute('data-add-topic')) {
        var title = window.prompt ? window.prompt('উপ-বিষয়ের নাম লিখো') : null;
        if (title) addTopic(t.getAttribute('data-exam'), t.getAttribute('data-subject'),
          t.getAttribute('data-chapter'), title);
      } else if (t.getAttribute('data-del-subject')) {
        remove('subject', t.getAttribute('data-exam'), t.getAttribute('data-subject'));
      } else if (t.getAttribute('data-del-topic')) {
        remove('topic', t.getAttribute('data-exam'), t.getAttribute('data-topic'));
      }
    });
    host.addEventListener('change', function (event) {
      var t = event.target;
      if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-chapter-toggle')) {
        toggleChapter(t.getAttribute('data-subject'), t.getAttribute('data-chapter'), t.checked);
      } else if (t.getAttribute('data-topic-toggle')) {
        toggleTopic(t.getAttribute('data-exam'), t.getAttribute('data-topic'), t.checked);
      }
    });
  }

  window.HSC_SYLLABUS = {load: loadTree, save: saveTree, addExam: addExam, addSubject: addSubject,
    addTopic: addTopic, remove: remove, toggleChapter: toggleChapter, toggleTopic: toggleTopic,
    daysUntil: daysUntil, render: render};

  if (root.readyState === 'loading') root.addEventListener('DOMContentLoaded', init);
  else init();
}());
