/* HSC 2027 Portal Upgrade: Quick Finder, Smart Dashboard, Tracker Filter/Backup & Focus Timer.
   Progressive enhancement only: zero network calls, DOM-node construction only, safe when storage is blocked. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof window === 'undefined' || !document.querySelector) return;

  var index = window.HSC_STUDY_INDEX;
  var isOurApp = !!(document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('hsc-android-app'));

  function bn(n) {
    return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; });
  }
  function padBn(n) {
    var s = bn(n);
    return n < 10 ? '০' + s : s;
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function normalize(text) {
    return String(text || '').normalize('NFKC').toLocaleLowerCase().replace(/[০-৯]/g, function (d) {
      return String('০১২৩৪৫৬৭৮৯'.indexOf(d));
    }).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  }
  function readStorage(key) {
    try { return window.localStorage ? window.localStorage.getItem(key) : null; }
    catch (_) { return null; }
  }
  function writeStorage(key, value) {
    try {
      if (!window.localStorage) return false;
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
      return true;
    } catch (_) { return false; }
  }
  function isDone(subjectId, itemKey) {
    return readStorage('hsc2027:' + subjectId + ':' + itemKey) === '1';
  }

  /* ---------- 1. Global Quick Finder (Pages, Subjects, Chapters & Tools) ---------- */
  (function initQuickFinder() {
    var bar = document.querySelector('.quick-finder-bar');
    var trigger = document.getElementById('quick-finder-open');
    if (!bar || !trigger || !index || !Array.isArray(index.pages)) return;

    var searchCorpus = [];
    (index.shortcuts || []).forEach(function (tool) {
      searchCorpus.push({
        title: tool.title,
        subtitle: tool.subtitle,
        badge: 'স্টাডি টুল',
        href: tool.href,
        norm: normalize(tool.title + ' ' + tool.subtitle + ' ' + tool.keywords),
        priority: 1
      });
    });
    index.pages.forEach(function (page) {
      if (isOurApp && page.id === 'android-app') return;
      var badge = page.kind === 'subject' ? 'বিষয় পেজ' : page.kind === 'department' ? 'বিভাগ' : page.kind === 'tool' ? 'পড়ার টুল' : 'কলেজ ও তথ্য';
      searchCorpus.push({
        title: page.title,
        subtitle: page.shortTitle !== page.title ? page.shortTitle + ' · সরাসরি পেজে যান' : 'সরাসরি পেজে যান',
        badge: badge,
        href: page.href,
        norm: normalize(page.title + ' ' + page.shortTitle + ' ' + page.id + ' ' + page.group + ' ' + badge),
        priority: 2
      });
    });
    (index.subjects || []).forEach(function (subject) {
      (subject.items || []).forEach(function (pair) {
        var key = pair[0], name = pair[1];
        searchCorpus.push({
          title: name,
          subtitle: subject.shortTitle + ' · অধ্যায় প্রস্তুতি ও ট্র্যাকার',
          badge: subject.shortTitle,
          href: subject.href,
          norm: normalize(name + ' ' + subject.shortTitle + ' ' + subject.id + ' ' + key),
          priority: 3
        });
      });
    });

    var backdrop = null, input = null, resultsBox = null, countStatus = null, activeIdx = 0, currentLinks = [];

    function renderResults() {
      if (!resultsBox || !input) return;
      var q = normalize(input.value);
      var words = q ? q.split(/\s+/) : [];
      var matches = [];
      for (var i = 0; i < searchCorpus.length; i++) {
        var entry = searchCorpus[i];
        if (!words.length) {
          if (entry.priority <= 2 && matches.length < 12) matches.push(entry);
        } else {
          var ok = true;
          for (var w = 0; w < words.length; w++) {
            if (!entry.norm.includes(words[w])) { ok = false; break; }
          }
          if (ok) matches.push(entry);
          if (matches.length >= 24) break;
        }
      }
      resultsBox.textContent = '';
      currentLinks = [];
      activeIdx = 0;
      if (!matches.length) {
        resultsBox.appendChild(el('p', 'quick-finder-empty', 'মিলছে এমন কোনো পেজ বা অধ্যায় পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।'));
        countStatus.textContent = '০টি ফলাফল';
        return;
      }
      countStatus.textContent = q ? (bn(matches.length) + 'টি ফলাফল পাওয়া গেছে') : 'দ্রুত যাওয়ার জনপ্রিয় পেজ ও টুল';
      matches.forEach(function (item, idx) {
        var link = el('a', 'quick-finder-item');
        link.href = item.href;
        if (idx === 0) link.setAttribute('data-active', 'true');
        var copy = el('span', 'quick-finder-item-copy');
        copy.appendChild(el('strong', '', item.title));
        copy.appendChild(el('small', '', item.subtitle));
        var badge = el('span', 'quick-finder-badge', item.badge);
        link.appendChild(copy);
        link.appendChild(badge);
        link.addEventListener('click', function () { closeFinder(false); });
        resultsBox.appendChild(link);
        currentLinks.push(link);
      });
    }

    function setActive(nextIdx) {
      if (!currentLinks.length) return;
      activeIdx = (nextIdx + currentLinks.length) % currentLinks.length;
      currentLinks.forEach(function (a, i) {
        if (i === activeIdx) {
          a.setAttribute('data-active', 'true');
          if (a.scrollIntoView) a.scrollIntoView({block: 'nearest'});
        } else {
          a.removeAttribute('data-active');
        }
      });
    }

    function ensureModal() {
      if (backdrop) return;
      backdrop = el('div', 'quick-finder-backdrop');
      backdrop.id = 'quick-finder-dialog';
      backdrop.hidden = true;
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'quick-finder-label');

      var modal = el('div', 'quick-finder-modal');
      var head = el('div', 'quick-finder-head');
      var headTop = el('div', 'quick-finder-head-top');
      var label = el('label', '', 'পেজ, বিষয় বা অধ্যায় দ্রুত খুঁজুন');
      label.id = 'quick-finder-label';
      label.setAttribute('for', 'quick-finder-input');
      var closeBtn = el('button', 'quick-finder-close', 'বন্ধ করুন (Esc)');
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', function () { closeFinder(true); });
      headTop.appendChild(label);
      headTop.appendChild(closeBtn);

      var inputWrap = el('div', 'quick-finder-input-wrap');
      input = el('input', 'quick-finder-input');
      input.id = 'quick-finder-input';
      input.type = 'search';
      input.autocomplete = 'off';
      input.placeholder = 'যেমন: ভেক্টর, HTML, লালসালু, physics, রুটিন, MCQ…';
      inputWrap.appendChild(input);

      var meta = el('div', 'quick-finder-meta');
      countStatus = el('span', '', '');
      countStatus.setAttribute('role', 'status');
      countStatus.setAttribute('aria-live', 'polite');
      var hint = el('span', '', '↑↓ দিয়ে বাছাই · Enter চেপে যান');
      meta.appendChild(countStatus);
      meta.appendChild(hint);

      head.appendChild(headTop);
      head.appendChild(inputWrap);
      head.appendChild(meta);

      resultsBox = el('div', 'quick-finder-results');
      resultsBox.id = 'quick-finder-results';
      modal.appendChild(head);
      modal.appendChild(resultsBox);
      backdrop.appendChild(modal);
      document.body.appendChild(backdrop);

      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeFinder(true);
      });
      input.addEventListener('input', renderResults);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
        else if (e.key === 'Enter' && currentLinks[activeIdx]) {
          e.preventDefault();
          var targetHref = currentLinks[activeIdx].getAttribute('href');
          closeFinder(false);
          window.location.href = targetHref;
        }
      });
      backdrop.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); closeFinder(true); }
      });
    }

    function openFinder() {
      ensureModal();
      backdrop.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      renderResults();
      input.focus();
      input.select();
    }

    function closeFinder(restoreFocus) {
      if (!backdrop || backdrop.hidden) return;
      backdrop.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus) trigger.focus();
    }

    ensureModal();
    bar.hidden = false;
    trigger.hidden = false;
    trigger.addEventListener('click', openFinder);
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (backdrop && !backdrop.hidden) closeFinder(true);
        else openFinder();
        return;
      }
      if (backdrop && !backdrop.hidden) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeFinder(true);
        } else if (e.key === 'Tab') {
          var focusables = Array.prototype.slice.call(backdrop.querySelectorAll('input,button,a[href]')).filter(function (node) {
            return !node.disabled && !node.hidden;
          });
          if (focusables.length) {
            var first = focusables[0], last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var target = e.target;
        var tag = target && target.tagName ? target.tagName.toLowerCase() : '';
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select' && !(target && target.isContentEditable)) {
          e.preventDefault();
          openFinder();
        }
      }
    });
  }());

  /* ---------- 2. Smart Study Dashboard & Subject Card Progress Badges ---------- */
  function computeSubjectStats(subject) {
    var total = subject.items.length, done = 0;
    for (var i = 0; i < total; i++) {
      if (isDone(subject.id, subject.items[i][0])) done++;
    }
    return {id: subject.id, title: subject.title, shortTitle: subject.shortTitle, group: subject.group, href: subject.href, total: total, done: done, pct: total ? Math.round(done / total * 100) : 0};
  }

  function refreshProgressEverywhere() {
    if (!index || !Array.isArray(index.subjects)) return;
    var statsById = {};
    index.subjects.forEach(function (s) { statsById[s.id] = computeSubjectStats(s); });

    // Decorate subject cards on department pages (.subj) with live completion pills
    var subjCards = document.querySelectorAll('a.subj[href]');
    for (var i = 0; i < subjCards.length; i++) {
      var card = subjCards[i];
      var href = (card.getAttribute('href') || '').replace(/\.html.*$/, '');
      var st = statsById[href];
      if (!st || !st.total) continue;
      var meta = card.querySelector('.meta');
      if (!meta) continue;
      var pill = meta.querySelector('.live-prog-pill');
      if (!pill) {
        pill = el('span', 'live-prog-pill');
        meta.appendChild(pill);
      }
      pill.textContent = bn(st.done) + '/' + bn(st.total) + ' সম্পন্ন · ' + bn(st.pct) + '%';
    }

    // Update Home Smart Dashboard if present
    var dashLive = document.getElementById('dashboard-live');
    if (!dashLive) return;
    dashLive.hidden = false;

    var activeDept = dashLive.getAttribute('data-active-dept') || 'all';
    var groupTotals = {
      common: {done: 0, total: 0},
      science: {done: 0, total: 0},
      arts: {done: 0, total: 0},
      commerce: {done: 0, total: 0}
    };
    index.subjects.forEach(function (s) {
      var st = statsById[s.id];
      if (groupTotals[s.group]) {
        groupTotals[s.group].done += st.done;
        groupTotals[s.group].total += st.total;
      }
    });

    ['common', 'science', 'arts', 'commerce'].forEach(function (g) {
      var gt = groupTotals[g];
      var pct = gt.total ? Math.round(gt.done / gt.total * 100) : 0;
      var cntNode = document.getElementById('dash-cnt-' + g);
      var barNode = document.getElementById('dash-bar-' + g);
      var cardNode = document.getElementById('dash-card-' + g);
      if (cntNode) cntNode.textContent = bn(gt.done) + '/' + bn(gt.total) + ' · ' + bn(pct) + '%';
      if (barNode) barNode.style.width = pct + '%';
      if (cardNode) {
        var highlighted = activeDept !== 'all' && (g === activeDept || g === 'common');
        if (highlighted) cardNode.setAttribute('data-highlighted', 'true');
        else cardNode.removeAttribute('data-highlighted');
      }
    });

    var scopeSubjects = index.subjects.filter(function (s) {
      if (activeDept === 'all') return true;
      return s.group === 'common' || s.group === activeDept;
    });
    var scopeDone = 0, scopeTotal = 0, nextSubject = null;
    scopeSubjects.forEach(function (s) {
      var st = statsById[s.id];
      scopeDone += st.done;
      scopeTotal += st.total;
      if (!nextSubject && st.total > 0 && st.done < st.total) nextSubject = st;
    });
    var scopePct = scopeTotal ? Math.round(scopeDone / scopeTotal * 100) : 0;
    var scopeLabels = {
      all: 'সব বিভাগের নির্বাচিত আইটেম',
      science: 'বিজ্ঞান ও সাধারণ আবশ্যিক বিষয়',
      arts: 'মানবিক ও সাধারণ আবশ্যিক বিষয়',
      commerce: 'ব্যবসায় শিক্ষা ও সাধারণ আবশ্যিক বিষয়'
    };
    var pctEl = document.getElementById('dashboard-pct');
    var countEl = document.getElementById('dashboard-count');
    var barEl = document.getElementById('dashboard-bar');
    var nextText = document.getElementById('dashboard-next-text');
    var nextLink = document.getElementById('dashboard-next-link');

    if (pctEl) pctEl.textContent = bn(scopePct) + '%';
    if (countEl) countEl.textContent = (scopeLabels[activeDept] || scopeLabels.all) + ': ' + bn(scopeTotal) + 'টির মধ্যে ' + bn(scopeDone) + 'টি সম্পন্ন';
    if (barEl) barEl.style.width = scopePct + '%';

    if (nextText && nextLink) {
      if (nextSubject) {
        var rem = nextSubject.total - nextSubject.done;
        nextText.textContent = 'পরবর্তী প্রস্তাবনা: ' + nextSubject.title + ' — আরও ' + bn(rem) + 'টি অধ্যায়/আইটেম বাকি আছে।';
        nextLink.href = nextSubject.href;
        nextLink.textContent = nextSubject.shortTitle + ' পড়ো →';
      } else {
        nextText.textContent = 'অভিনন্দন! এই বাছাইয়ের তালিকাভুক্ত সব অধ্যায়ে টিক দেওয়া সম্পন্ন হয়েছে। রিভিশন ও MCQ অনুশীলন চালিয়ে যাও।';
        nextLink.href = 'ict.html#ict-mcq';
        nextLink.textContent = 'ICT MCQ অনুশীলন →';
      }
    }
  }

  (function initDashboard() {
    var dashLive = document.getElementById('dashboard-live');
    if (dashLive) {
      var savedDept = readStorage('site:study-dept');
      var validDepts = ['all', 'science', 'arts', 'commerce'];
      var currentDept = validDepts.indexOf(savedDept) >= 0 ? savedDept : 'all';
      var pills = dashLive.querySelectorAll('[data-dash-dept]');
      function setDept(dept, persist) {
        currentDept = validDepts.indexOf(dept) >= 0 ? dept : 'all';
        dashLive.setAttribute('data-active-dept', currentDept);
        for (var i = 0; i < pills.length; i++) {
          pills[i].setAttribute('aria-pressed', String(pills[i].getAttribute('data-dash-dept') === currentDept));
        }
        if (persist) writeStorage('site:study-dept', currentDept);
        refreshProgressEverywhere();
      }
      for (var i = 0; i < pills.length; i++) {
        (function (btn) {
          btn.addEventListener('click', function () {
            setDept(btn.getAttribute('data-dash-dept'), true);
          });
        }(pills[i]));
      }
      setDept(currentDept, false);
    } else {
      refreshProgressEverywhere();
    }
    window.addEventListener('storage', refreshProgressEverywhere);
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.chap, .item, #resetBtn')) {
        setTimeout(refreshProgressEverywhere, 0);
      }
    });
  }());

  /* ---------- 3. Enhanced Tracker Toolbar, Filter & Backup (tracker.html) ---------- */
  (function initTrackerTools() {
    var tools = document.getElementById('tracker-tools');
    if (!tools || !index || !Array.isArray(index.subjects)) return;
    tools.hidden = false;

    var groupBySubject = {};
    index.subjects.forEach(function (s) { groupBySubject[s.id] = s.group; });

    var deptBtns = tools.querySelectorAll('[data-dept-filter]');
    var searchInput = document.getElementById('tracker-search');
    var stateSelect = document.getElementById('tracker-state');
    var resetBtn = document.getElementById('tracker-filter-reset');
    var emptyResetBtn = document.getElementById('tracker-empty-reset');
    var statusEl = document.getElementById('tracker-filter-status');
    var emptyBox = document.getElementById('tracker-empty');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.track-grid .tcard'));

    var activeDept = 'all';
    var savedDept = readStorage('site:study-dept');
    if (savedDept && ['science', 'arts', 'commerce'].indexOf(savedDept) >= 0) activeDept = savedDept;

    function applyFilter() {
      var query = normalize(searchInput ? searchInput.value : '');
      var words = query ? query.split(/\s+/) : [];
      var stateMode = stateSelect ? stateSelect.value : 'all';
      var visibleCards = 0, visibleItems = 0, doneVisibleItems = 0;

      cards.forEach(function (card) {
        var subjId = card.getAttribute('data-subject');
        var group = groupBySubject[subjId] || 'other';
        var deptMatch = activeDept === 'all'
          || (activeDept === 'common' && group === 'common')
          || (activeDept !== 'common' && (group === 'common' || group === activeDept));

        if (!deptMatch) {
          card.hidden = true;
          return;
        }
        var cardTitleNorm = normalize((card.querySelector('h3') ? card.querySelector('h3').textContent : '') + ' ' + subjId);
        var rows = Array.prototype.slice.call(card.querySelectorAll('.chap, .item'));
        var cardMatches = 0;

        rows.forEach(function (row) {
          var rowDone = row.classList.contains('done');
          var stateMatch = stateMode === 'all' || (stateMode === 'done' ? rowDone : !rowDone);
          var textNorm = cardTitleNorm + ' ' + normalize(row.textContent);
          var wordMatch = words.every(function (w) { return textNorm.includes(w); });
          var show = stateMatch && wordMatch;
          row.hidden = !show;
          if (show) {
            cardMatches++;
            visibleItems++;
            if (rowDone) doneVisibleItems++;
          }
        });

        // Keep English-2 or any card with 0 chapters visible if query matches its title and it has no rows
        if (!rows.length) {
          var emptySubjMatch = stateMode !== 'done' && words.every(function (w) { return cardTitleNorm.includes(w); });
          card.hidden = !emptySubjMatch;
          if (emptySubjMatch) visibleCards++;
          return;
        }

        card.hidden = cardMatches === 0;
        if (cardMatches > 0) visibleCards++;
      });

      for (var i = 0; i < deptBtns.length; i++) {
        deptBtns[i].setAttribute('aria-pressed', String(deptBtns[i].getAttribute('data-dept-filter') === activeDept));
      }
      var hasCustomFilter = activeDept !== 'all' || !!query || stateMode !== 'all';
      if (resetBtn) resetBtn.hidden = !hasCustomFilter;
      if (emptyBox) emptyBox.hidden = visibleCards > 0;
      if (statusEl) {
        var pct = visibleItems ? Math.round(doneVisibleItems / visibleItems * 100) : 0;
        statusEl.textContent = bn(visibleCards) + 'টি বিষয় · ' + bn(visibleItems) + 'টি অধ্যায়/আইটেমের মধ্যে ' + bn(doneVisibleItems) + 'টি সম্পন্ন (' + bn(pct) + '%)';
      }
    }

    function resetFilters() {
      activeDept = 'all';
      if (searchInput) searchInput.value = '';
      if (stateSelect) stateSelect.value = 'all';
      applyFilter();
    }

    for (var b = 0; b < deptBtns.length; b++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          activeDept = btn.getAttribute('data-dept-filter') || 'all';
          applyFilter();
        });
      }(deptBtns[b]));
    }
    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && searchInput.value) { searchInput.value = ''; applyFilter(); }
      });
    }
    if (stateSelect) stateSelect.addEventListener('change', applyFilter);
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    // Sync filter when chapters are toggled or global reset runs
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.chap, .item, #resetBtn')) {
        setTimeout(applyFilter, 0);
      }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.key === 'Enter') && e.target && e.target.closest && e.target.closest('.chap, .item')) {
        setTimeout(applyFilter, 0);
      }
    });

    // Progress Backup & Restore
    var exportBtn = document.getElementById('tracker-export-json');
    var importBtn = document.getElementById('tracker-import-btn');
    var importInput = document.getElementById('tracker-import-file');
    var codeArea = document.getElementById('tracker-backup-code');
    var copyBtn = document.getElementById('tracker-copy-code');
    var applyBtn = document.getElementById('tracker-apply-code');
    var backupStatus = document.getElementById('tracker-backup-status');

    function setBackupStatus(msg) {
      if (backupStatus) backupStatus.textContent = msg;
    }
    function buildBackupPayload() {
      var completed = [];
      try {
        if (window.localStorage) {
          for (var i = 0; i < window.localStorage.length; i++) {
            var k = window.localStorage.key(i);
            if (k && /^hsc2027:[a-z0-9-]+:\d+$/.test(k) && window.localStorage.getItem(k) === '1') {
              completed.push(k.slice('hsc2027:'.length));
            }
          }
        }
      } catch (_) {}
      completed.sort();
      // Reading time travels with the chapters: restoring progress on a new phone
      // must not lose the study hours that were logged here.
      var sessions = [];
      try {
        var rawSessions = readStorage('hsc2027:sessions');
        if (rawSessions) {
          var parsed = JSON.parse(rawSessions);
          if (Array.isArray(parsed)) sessions = parsed;
        }
      } catch (_) {}
      return {schemaVersion: 1, batch: 'HSC-2027-CGC', exportedAt: new Date().toISOString(),
        completed: completed, sessions: sessions};
    }

    function syncTrackerDomFromStorage() {
      var chaps = document.querySelectorAll('.chap');
      for (var i = 0; i < chaps.length; i++) {
        var c = chaps[i];
        var done = isDone(c.getAttribute('data-subject'), c.getAttribute('data-chapter'));
        c.classList.toggle('done', done);
        c.setAttribute('aria-checked', String(done));
      }
      var items = document.querySelectorAll('.item');
      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        var subj = it.getAttribute('data-subject') || 'english-2';
        var idx = it.getAttribute('data-item') != null ? it.getAttribute('data-item') : String(j);
        var itemDone = isDone(subj, idx);
        it.classList.toggle('done', itemDone);
        it.setAttribute('aria-checked', String(itemDone));
      }
      cards.forEach(function (card) {
        var all = card.querySelectorAll('.chap, .item').length;
        var dn = card.querySelectorAll('.chap.done, .item.done').length;
        var pct = all ? Math.round(dn / all * 100) : 0;
        var bar = card.querySelector('.bar i');
        var cnt = card.querySelector('.cnt, .prog');
        if (bar) bar.style.width = pct + '%';
        if (cnt) cnt.textContent = bn(dn) + '/' + bn(all) + ' · ' + bn(pct) + '%';
      });
      var totalAll = chaps.length + items.length;
      var totalDone = document.querySelectorAll('.chap.done, .item.done').length;
      var overallPct = totalAll ? Math.round(totalDone / totalAll * 100) : 0;
      var pctNode = document.getElementById('overallPct');
      var barNode = document.getElementById('overallBar');
      var txtNode = document.getElementById('overallTxt');
      if (pctNode) pctNode.textContent = bn(overallPct) + '%';
      if (barNode) barNode.style.width = overallPct + '%';
      if (txtNode) txtNode.textContent = bn(totalDone) + 'টি তালিকার আইটেম সম্পন্ন · আরও ' + bn(totalAll - totalDone) + 'টি বাকি';
      applyFilter();
      refreshProgressEverywhere();
    }

    function restoreFromJsonText(rawText) {
      var parsed;
      try { parsed = JSON.parse(String(rawText || '').trim()); }
      catch (_) { setBackupStatus('ব্যাকআপ তথ্য পড়া যায়নি। সঠিক JSON ফাইল বা কোড দিন।'); return; }
      if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.completed)) {
        setBackupStatus('অবৈধ ব্যাকআপ ফরম্যাট। শুধু এই সাইটের ব্যাকআপ ব্যবহার করুন।');
        return;
      }
      var validKeys = [];
      for (var i = 0; i < parsed.completed.length; i++) {
        var entry = String(parsed.completed[i]);
        if (/^[a-z0-9-]+:\d+$/.test(entry)) validKeys.push(entry);
      }
      try {
        if (!window.localStorage) { setBackupStatus('ব্রাউজারের স্টোরেজ বন্ধ থাকায় সংরক্ষণ করা যায়নি।'); return; }
        var existing = [];
        for (var k = 0; k < window.localStorage.length; k++) {
          var keyName = window.localStorage.key(k);
          if (keyName && /^hsc2027:[a-z0-9-]+:\d+$/.test(keyName)) existing.push(keyName);
        }
        existing.forEach(function (keyName) { window.localStorage.removeItem(keyName); });
        validKeys.forEach(function (suffix) { window.localStorage.setItem('hsc2027:' + suffix, '1'); });
      } catch (_) {
        setBackupStatus('স্টোরেজে লেখার অনুমতি পাওয়া যায়নি।');
        return;
      }
      // Older backups have no sessions array; a restore then only moves progress.
      if (Array.isArray(parsed.sessions)) {
        var keep = parsed.sessions.filter(function (s) {
          return s && /^\d{4}-\d{2}-\d{2}$/.test(String(s.day)) &&
            typeof s.minutes === 'number' && isFinite(s.minutes) && s.minutes > 0 && s.minutes <= 600;
        }).slice(-400);
        writeStorage('hsc2027:sessions', JSON.stringify(keep));
      }
      syncTrackerDomFromStorage();
      if (window.HSC_STUDY_TIME && typeof window.HSC_STUDY_TIME.refresh === 'function') window.HSC_STUDY_TIME.refresh();
      setBackupStatus('সফলভাবে ' + bn(validKeys.length) + 'টি সম্পন্ন অধ্যায়ের অগ্রগতি ফিরিয়ে আনা হয়েছে।');
    }

    if (exportBtn) {
      if (!isOurApp && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        exportBtn.hidden = false;
        exportBtn.addEventListener('click', function () {
          var payload = buildBackupPayload();
          var json = JSON.stringify(payload, null, 2);
          if (codeArea) codeArea.value = JSON.stringify(payload);
          var blob = new Blob([json], {type: 'application/json;charset=utf-8'});
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'hsc-2027-tracker-backup.json';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
          setBackupStatus(bn(payload.completed.length) + 'টি সম্পন্ন আইটেমের ব্যাকআপ ফাইল নামানো হয়েছে।');
        });
      } else {
        exportBtn.hidden = true;
      }
    }

    if (importBtn && importInput) {
      importBtn.addEventListener('click', function () {
        importInput.click();
      });
    }

    if (importInput) {
      importInput.addEventListener('change', function () {
        var file = importInput.files && importInput.files[0];
        if (!file || typeof FileReader === 'undefined') return;
        if (file.size > 512 * 1024) {
          setBackupStatus('ফাইলটি বড়; শুধু ট্র্যাকার ব্যাকআপ (.json) ফাইল দিন।');
          importInput.value = '';
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          restoreFromJsonText(reader.result);
          importInput.value = '';
        };
        reader.onerror = function () {
          setBackupStatus('ফাইলটি পড়া যায়নি।');
          importInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    if (copyBtn && codeArea) {
      copyBtn.addEventListener('click', function () {
        var payload = buildBackupPayload();
        var serialized = JSON.stringify(payload);
        codeArea.value = serialized;
        codeArea.focus();
        codeArea.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(serialized).then(function () {
            setBackupStatus(bn(payload.completed.length) + 'টি আইটেমের ব্যাকআপ কোড কপি হয়েছে। নিরাপদ জায়গায় সংরক্ষণ করুন।');
          }, function () {
            setBackupStatus('ব্যাকআপ কোড বক্সে তৈরি হয়েছে—কপি করে সংরক্ষণ করুন।');
          });
        } else {
          setBackupStatus('ব্যাকআপ কোড বক্সে তৈরি হয়েছে—কপি করে সংরক্ষণ করুন।');
        }
      });
    }

    if (applyBtn && codeArea) {
      applyBtn.addEventListener('click', function () {
        if (!codeArea.value.trim()) {
          setBackupStatus('রিস্টোর করতে আগে ব্যাকআপ কোড বক্সে পেস্ট করুন।');
          codeArea.focus();
          return;
        }
        restoreFromJsonText(codeArea.value);
      });
    }

    // Jump cleanly to any hash target even if previously filtered
    if (window.location.hash && window.location.hash.indexOf('#track-') === 0) {
      activeDept = 'all';
    }
    applyFilter();
  }());

  /* ---------- 4. Interactive Focus Study Timer (routine.html#focus-timer) ---------- */
  (function initFocusTimer() {
    var section = document.getElementById('focus-timer');
    var controls = document.getElementById('focus-timer-controls');
    var fallback = document.getElementById('focus-fallback');
    if (!section || !controls) return;

    if (fallback) fallback.hidden = true;
    controls.hidden = false;

    var clockEl = document.getElementById('focus-clock');
    var phaseEl = document.getElementById('focus-phase');
    var progEl = document.getElementById('focus-progress');
    var completedEl = document.getElementById('focus-completed');
    var liveEl = document.getElementById('focus-live');
    var startBtn = document.getElementById('focus-start');
    var resetBtn = document.getElementById('focus-reset');
    var presetBtns = section.querySelectorAll('[data-focus-minutes]');
    var subjectSelect = document.getElementById('focus-subject');
    var subjectLink = document.getElementById('focus-subject-link');

    if (subjectSelect && index && Array.isArray(index.subjects)) {
      index.subjects.forEach(function (s) {
        var opt = el('option', '', s.title);
        opt.value = s.href;
        // The tracker stores progress by subject id, not by page path.
        opt.setAttribute('data-subject-id', s.id);
        subjectSelect.appendChild(opt);
      });
      subjectSelect.addEventListener('change', function () {
        if (!subjectLink) return;
        if (subjectSelect.value) {
          subjectLink.href = subjectSelect.value;
          subjectLink.hidden = false;
        } else {
          subjectLink.hidden = true;
        }
      });
    }

    var selectedMinutes = 25;
    var totalSeconds = selectedMinutes * 60;
    var remainingSecs = totalSeconds;
    var deadline = null;
    var intervalId = null;
    var running = false;
    var completedCount = 0;

    function announce(msg) {
      if (liveEl) liveEl.textContent = msg;
    }
    function stopInterval() {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }
    function phaseLabel() {
      if (running) return selectedMinutes === 5 ? 'বিরতি চলছে · চোখ ও মনকে বিশ্রাম দাও' : 'মনোযোগী পড়া চলছে · ফোন দূরে রাখো';
      if (remainingSecs === 0) return 'সেশন সম্পন্ন! একটু বিরতি নিয়ে পরের ধাপে যাও';
      if (remainingSecs < totalSeconds) return 'সেশন বিরতিতে আছে · আবার শুরু করতে পারো';
      return selectedMinutes === 5 ? '৫ মিনিটের ছোট বিরতির জন্য প্রস্তুত' : bn(selectedMinutes) + ' মিনিটের ফোকাস সেশনের জন্য প্রস্তুত';
    }
    function renderTimer() {
      var mins = Math.floor(remainingSecs / 60);
      var secs = remainingSecs % 60;
      if (clockEl) clockEl.textContent = padBn(mins) + ':' + padBn(secs);
      if (phaseEl) phaseEl.textContent = phaseLabel();
      if (progEl) {
        progEl.max = totalSeconds;
        progEl.value = totalSeconds - remainingSecs;
      }
      if (startBtn) {
        startBtn.textContent = running ? 'বিরতি দাও' : (remainingSecs > 0 && remainingSecs < totalSeconds ? 'আবার চালাও' : 'সেশন শুরু করো');
      }
      if (completedEl) completedEl.textContent = 'এই ভিজিটে সম্পন্ন সেশন: ' + bn(completedCount) + 'টি';
    }
    function selectedSubjectId() {
      if (!subjectSelect || !subjectSelect.options.length) return '';
      var chosen = subjectSelect.options[subjectSelect.selectedIndex];
      return chosen ? (chosen.getAttribute('data-subject-id') || '') : '';
    }
    /* Study time is kept by the stats module so the timer, the charts and the
       backup all read one record. Without that module the timer still works. */
    function recordSession(minutes) {
      var store = window.HSC_STUDY_TIME;
      if (!store || typeof store.add !== 'function') return;
      var saved = store.add(minutes, selectedSubjectId());
      if (!saved) return;
      if (completedEl) {
        completedEl.textContent = 'এই ভিজিটে সম্পন্ন সেশন: ' + bn(completedCount) + 'টি · আজ মোট ' + store.format(saved.dayTotal);
      }
    }
    function tick() {
      if (!running || deadline === null) return;
      remainingSecs = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (remainingSecs === 0) {
        running = false;
        deadline = null;
        stopInterval();
        // Every finished preset counts, including the short five-minute one.
        completedCount++;
        recordSession(selectedMinutes);
        renderTimer();
        announce(bn(selectedMinutes) + ' মিনিটের সেশন সম্পন্ন হয়েছে।');
        return;
      }
      renderTimer();
    }
    function selectPreset(mins) {
      running = false;
      deadline = null;
      stopInterval();
      selectedMinutes = mins;
      totalSeconds = mins * 60;
      remainingSecs = totalSeconds;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].setAttribute('aria-pressed', String(Number(presetBtns[i].getAttribute('data-focus-minutes')) === mins));
      }
      renderTimer();
    }

    for (var p = 0; p < presetBtns.length; p++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          selectPreset(Number(btn.getAttribute('data-focus-minutes')) || 25);
        });
      }(presetBtns[p]));
    }

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (running) {
          tick();
          running = false;
          deadline = null;
          stopInterval();
          renderTimer();
          announce('টাইমার বিরতিতে রাখা হয়েছে।');
        } else {
          if (remainingSecs <= 0) remainingSecs = totalSeconds;
          running = true;
          deadline = Date.now() + remainingSecs * 1000;
          renderTimer();
          stopInterval();
          intervalId = setInterval(tick, 1000);
          announce(bn(selectedMinutes) + ' মিনিটের টাইমার শুরু হয়েছে।');
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        running = false;
        deadline = null;
        stopInterval();
        remainingSecs = totalSeconds;
        renderTimer();
        announce('টাইমার রিসেট করা হয়েছে।');
      });
    }

    document.addEventListener('visibilitychange', function () { if (!document.hidden && running) tick(); });
    window.addEventListener('pagehide', stopInterval);
    window.addEventListener('pageshow', function () {
      if (running && deadline !== null) {
        tick();
        if (running && intervalId === null) intervalId = setInterval(tick, 1000);
      }
    });

    renderTimer();
  }());
}());

/* Quick read starter: the submit button belongs to the chosen subject's page.
   A form's `formaction` takes the page from the option the learner picked, so the
   browser navigates natively - with or without JavaScript - and no location value is
   ever built from page text. The last choice is remembered locally. */
(function () {
  var form = document.getElementById('quick-read');
  if (!form) return;
  var select = form.querySelector('select');
  if (!select) return;
  var submit = form.querySelector('button[type="submit"]');
  var pages = [];
  for (var i = 0; i < select.options.length; i++) pages.push(select.options[i].value);
  function sync() {
    if (!submit) return;
    if (pages.indexOf(select.value) === -1) submit.removeAttribute('formaction');
    else submit.setAttribute('formaction', select.value);
  }
  try {
    var saved = localStorage.getItem('hsc2027:last-subject');
    if (saved && pages.indexOf(saved) !== -1) select.value = saved;
  } catch (_) {}
  sync();
  select.addEventListener('change', sync);
  form.addEventListener('submit', function () {
    try { localStorage.setItem('hsc2027:last-subject', select.value); } catch (_) {}
  });
}());
