/* Study time tracking, weekly activity and subject charts.
   Everything stored here lives in the same hsc2027 storage namespace as the
   chapter tracker, so one backup covers both. Charts are drawn by hand on a
   canvas: no chart library, no CDN, and they still work with no network. */
(function () {
  'use strict';

  // This module carries its own digits so it never depends on another script's global.
  function bn(value) {
    return String(value).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; });
  }

  var SESSION_KEY = 'hsc2027:sessions';
  var MAX_SESSIONS = 400;
  var DAY = 864e5;

  var root = document;
  var index = window.HSC_STUDY_INDEX || null;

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
  function todayKey(now) {
    var d = new Date(now === undefined ? Date.now() : now);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /* ---------- Sessions ---------- */

  function loadSessions() {
    var raw = readRaw(SESSION_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (s) {
        return s && typeof s.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.day) &&
          typeof s.minutes === 'number' && isFinite(s.minutes) && s.minutes > 0 && s.minutes <= 600;
      });
    } catch (_) { return []; }
  }

  function totalMinutes() {
    return loadSessions().reduce(function (sum, s) { return sum + s.minutes; }, 0);
  }

  /* Record study time. `subject` is a study-index id or an empty string for
     unspecific study; day defaults to today so a timer that finished at
     23:59:58 belongs to the day it actually ran. */
  function addSession(minutes, subject, now) {
    var mins = Math.round(Number(minutes));
    if (!isFinite(mins) || mins <= 0 || mins > 600) return null;
    var sessions = loadSessions();
    var previous = sessions.reduce(function (sum, s) {
      return s.day === todayKey(now) && s.subject === (subject || '') ? sum + s.minutes : sum;
    }, 0);
    var session = {
      day: todayKey(now),
      minutes: mins,
      subject: typeof subject === 'string' ? subject : '',
      at: new Date(now === undefined ? Date.now() : now).toISOString()
    };
    sessions.push(session);
    if (sessions.length > MAX_SESSIONS) sessions = sessions.slice(sessions.length - MAX_SESSIONS);
    writeRaw(SESSION_KEY, JSON.stringify(sessions));
    return {session: session, dayTotal: previous + mins};
  }

  /* Minutes studied on each of the last `days` days, oldest first. */
  function lastDays(days, now) {
    var end = now === undefined ? Date.now() : now;
    var out = [];
    var byDay = {};
    loadSessions().forEach(function (s) { byDay[s.day] = (byDay[s.day] || 0) + s.minutes; });
    for (var i = days - 1; i >= 0; i--) {
      var key = todayKey(end - i * DAY);
      out.push({day: key, minutes: byDay[key] || 0});
    }
    return out;
  }

  /* Minutes per subject for the tracker's own subject ids. */
  function perSubject() {
    var bySubject = {};
    loadSessions().forEach(function (s) {
      if (!s.subject) return;
      bySubject[s.subject] = (bySubject[s.subject] || 0) + s.minutes;
    });
    return bySubject;
  }

  function formatMinutes(mins) {
    var n = Math.round(Number(mins) || 0);
    if (n < 60) return bn(n) + ' মিনিট';
    var h = Math.floor(n / 60), m = n % 60;
    return bn(h) + ' ঘণ্টা' + (m ? ' ' + bn(m) + ' মিনিট' : '');
  }

  /* ---------- Canvas helpers ---------- */

  function ink() {
    var dark = root.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: dark ? '#c9dcda' : '#5f6e80',
      line: dark ? 'rgba(201,220,218,.18)' : '#dfe5eb',
      bar: dark ? '#76badb' : '#1c6e86',
      barSoft: dark ? 'rgba(118,186,219,.25)' : 'rgba(28,110,134,.18)',
      accent: dark ? '#91c7bc' : '#236d61'
    };
  }

  /* Size a canvas for the device pixel ratio so lines stay crisp. */
  function prepare(canvas) {
    var box = canvas.parentNode.getBoundingClientRect ? canvas.parentNode.getBoundingClientRect() : {width: 320};
    var cssWidth = Math.max(240, Math.floor(box.width || 320));
    var cssHeight = Number(canvas.getAttribute('data-height')) || 180;
    var ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssWidth * ratio);
    canvas.height = Math.round(cssHeight * ratio);
    canvas.style.width = cssWidth + 'px';
    canvas.style.height = cssHeight + 'px';
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    return {ctx: ctx, width: cssWidth, height: cssHeight, c: ink()};
  }

  /* Bar chart of daily study minutes. Values are read from the DOM, so the same
     chart works from stored sessions without duplicating any data. */
  function drawWeek(canvas) {
    var frame = prepare(canvas);
    if (!frame) return;
    var ctx = frame.ctx, c = frame.c, W = frame.width, H = frame.height;
    var days = JSON.parse(canvas.getAttribute('data-days') || '[]');
    if (!days.length) return;
    var padL = 8, padR = 8, padT = 16, padB = 26;
    var chartW = W - padL - padR, chartH = H - padT - padB;
    var max = Math.max(60, Math.max.apply(null, days.map(function (d) { return d.minutes; })));
    var slot = chartW / days.length;
    var barW = Math.min(34, slot * 0.62);
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';

    // baseline
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT + chartH + 0.5);
    ctx.lineTo(W - padR, padT + chartH + 0.5);
    ctx.stroke();

    days.forEach(function (d, i) {
      var x = padL + slot * i + (slot - barW) / 2;
      var h = Math.round(chartH * (d.minutes / max));
      var y = padT + chartH - h;
      ctx.fillStyle = d.minutes ? c.bar : c.barSoft;
      if (h < 2) h = 2;
      var r = Math.min(4, barW / 2, h);
      ctx.beginPath();
      ctx.moveTo(x, padT + chartH);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.lineTo(x + barW - r, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
      ctx.lineTo(x + barW, padT + chartH);
      ctx.closePath();
      ctx.fill();
      if (d.minutes) {
        ctx.fillStyle = c.text;
        ctx.fillText(bn(d.minutes), x + barW / 2, y - 5);
      }
      ctx.fillStyle = c.text;
      ctx.fillText(d.label, x + barW / 2, H - 8);
    });
  }

  /* Progress bars per subject: done chapters against the real total. */
  function drawSubjects(canvas) {
    var frame = prepare(canvas);
    if (!frame) return;
    var ctx = frame.ctx, c = frame.c, W = frame.width, H = frame.height;
    var rows = JSON.parse(canvas.getAttribute('data-rows') || '[]');
    if (!rows.length) return;
    var rowH = Math.min(30, Math.max(20, (H - 8) / rows.length));
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    var labelW = Math.min(96, W * 0.36);
    var barX = labelW + 8, barW = W - barX - 44;
    rows.forEach(function (row, i) {
      var y = 6 + i * rowH;
      ctx.fillStyle = c.text;
      var label = row.title.length > 13 ? row.title.slice(0, 12) + '…' : row.title;
      ctx.fillText(label, 0, y + rowH * 0.62);
      ctx.fillStyle = c.barSoft;
      ctx.fillRect(barX, y + rowH * 0.3, barW, 7);
      ctx.fillStyle = c.bar;
      ctx.fillRect(barX, y + rowH * 0.3, Math.max(0, Math.round(barW * row.pct / 100)), 7);
      ctx.fillStyle = c.text;
      ctx.textAlign = 'right';
      ctx.fillText(bn(row.pct) + '%', W, y + rowH * 0.62);
      ctx.textAlign = 'left';
    });
  }

  var painters = {week: drawWeek, subjects: drawSubjects};

  function paint() {
    var canvases = root.querySelectorAll('canvas[data-study-chart]');
    for (var i = 0; i < canvases.length; i++) {
      var painter = painters[canvases[i].getAttribute('data-study-chart')];
      if (!painter) continue;
      // A canvas the page is hiding has no width; skipping keeps it blank until shown.
      if (!canvases[i].offsetParent && canvases[i].getBoundingClientRect().width === 0) continue;
      try { painter(canvases[i]); } catch (_) { /* a chart is never worth breaking the page */ }
    }
  }

  /* ---------- Page wiring ---------- */

  function hydrateSummary() {
    // Show the encouragement, not a dead chart, until the first session is logged.
    var empty = root.getElementById('week-empty');
    if (empty) empty.hidden = totalMinutes() > 0;
    var targets = root.querySelectorAll('[data-study-summary]');
    for (var i = 0; i < targets.length; i++) {
      var kind = targets[i].getAttribute('data-study-summary');
      var total = totalMinutes();
      var text;
      if (kind === 'total') text = total ? formatMinutes(total) : 'এখনো কোনো সেশন নেই';
      else if (kind === 'week') text = formatMinutes(lastDays(7).reduce(function (s, d) { return s + d.minutes; }, 0));
      else if (kind === 'today') text = formatMinutes(lastDays(1)[0].minutes);
      targets[i].textContent = text;
    }
  }

  function hydrateWeek() {
    var canvas = root.getElementById('studyWeekChart');
    if (!canvas) return;
    var days = lastDays(7);
    var names = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
    canvas.setAttribute('data-days', JSON.stringify(days.map(function (d) {
      var date = new Date(d.day + 'T12:00:00');
      return {minutes: d.minutes, label: names[date.getDay()]};
    })));
  }

  function hydrateSubjects() {
    var canvas = root.getElementById('studySubjectChart');
    if (!canvas || !index || !Array.isArray(index.subjects)) return;
    var rows = [];
    index.subjects.forEach(function (subject) {
      var items = Array.isArray(subject.items) ? subject.items : [];
      var done = 0;
      for (var i = 0; i < items.length; i++) {
        if (readRaw('hsc2027:' + subject.id + ':' + items[i][0]) === '1') done++;
      }
      if (!items.length) return;
      rows.push({title: subject.shortTitle || subject.title, pct: Math.round(done / items.length * 100)});
    });
    rows.sort(function (a, b) { return b.pct - a.pct; });
    canvas.setAttribute('data-rows', JSON.stringify(rows.slice(0, 6)));
    canvas.setAttribute('data-height', String(Math.max(120, rows.slice(0, 6).length * 30 + 12)));
  }

  function hydrate() {
    hydrateSummary();
    hydrateWeek();
    hydrateSubjects();
    paint();
  }

  /* The focus timer reports finished sessions here; nothing else needs to know
     how the timer works inside. */
  window.HSC_STUDY_TIME = {
    add: addSession,
    total: totalMinutes,
    lastDays: lastDays,
    today: function (now) { return lastDays(1, now)[0].minutes; },
    format: formatMinutes,
    refresh: hydrate,
    paint: paint
  };

  if (root.readyState === 'loading') root.addEventListener('DOMContentLoaded', hydrate);
  else hydrate();

  // Charts must be redrawn when the theme flips or the window is resized.
  window.addEventListener('resize', function () {
    if (window.clearTimeout) clearTimeout(window.__studyChartTimer);
    window.__studyChartTimer = window.setTimeout ? window.setTimeout(paint, 150) : paint();
  });
  window.addEventListener('site:themechange', paint);
  root.addEventListener('visibilitychange', function () { if (!root.hidden) paint(); });
}());
