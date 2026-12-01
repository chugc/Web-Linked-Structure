const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const site = path.join(__dirname, '..', 'site');
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(site, 'assets', 'app.js'), 'utf8');
const script = app.slice(app.indexOf('/* ---------- COLLEGE NOTICE'));

// Runs the notice block against the row parsed from the real markup, with a fake clock.
function setup(time) {
  const rowMatch = html.match(/<div class="meet-row" data-start="([^"]+)" data-end="([^"]+)">/);
  const status = {textContent: ''};
  const row = {
    dataset: {start: rowMatch[1], end: rowMatch[2]},
    querySelector: sel => (sel === '.meet-status' ? status : null),
  };
  const done = {hidden: true};
  let now = Date.parse(time);
  let tick;
  class Clock extends Date { static now() { return now; } }
  vm.runInNewContext(script, {
    document: {
      querySelector: sel =>
        sel === '#college-notice' ? {querySelector: s => (s === '.meet-row' ? row : null)}
          : sel === '#notice-done' ? done : null,
    },
    Date: Clock, setInterval: fn => { tick = fn; },
    bn: n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]),
  });
  return {row, done, status, at: t => { now = Date.parse(t); tick(); }};
}

test('the parents-meeting notice is gone and the class-suspension notice replaces it', () => {
  assert.ok(!html.includes('parents-meeting'), 'the old notice section and links are removed');
  assert.ok(!html.includes('অভিভাবক সমাবেশ'), 'the old meeting text is removed');
  assert.ok(!fs.existsSync(path.join(site, 'assets/parents-meeting-notice-2026.jpg')),
    'the old notice image is not shipped any more');
  assert.ok(html.indexOf('id="college-notice"') > html.indexOf('id="departments"') &&
    html.indexOf('id="college-notice"') < html.indexOf('<section id="structure"'),
    'the current notice stays prominent, before the full directory');
  for (const text of [
    'বিজ্ঞপ্তি · নং ২০২৬/৭৭ · ৩০ নভেম্বর ২০২৬',
    'শ্রেণি কার্যক্রম <span class="grad">বন্ধ</span>',
    '০১/১২/২০২৬ থেকে ০৮/১২/২০২৬',
    'এইচএসসি সার্টিফিকেট (সাপ্লিমেন্টারি) পরীক্ষা',
    'সরকারি ছুটির দিন ব্যতীত',
    'প্রফেসর মোঃ আব্দুল মান্নান চৌধুরী',
  ]) assert.ok(html.includes(text), text);
  assert.ok(html.includes('href="#college-notice"'), 'the shortcut points at the live notice');
  assert.doesNotMatch(html, /href="#parents-meeting"/);
});

test('the original notice image is shown with a source label and ships offline', () => {
  assert.match(html,
    /<img src="assets\/class-suspended-notice-2026\.jpg" width="1996" height="2844" loading="lazy" alt="[^"]*শ্রেণি ও পাঠদান বন্ধ[^"]*">/);
  assert.match(html, /<figcaption>[\s\S]*?এখান থেকে নেওয়া — কলেজের মূল বিজ্ঞপ্তি/);
  const file = path.join(site, 'assets/class-suspended-notice-2026.jpg');
  assert.ok(fs.statSync(file).size < 400 * 1024, 'compressed for phones');
  const manifest = JSON.parse(fs.readFileSync(path.join(site, 'offline-manifest.json'), 'utf8'));
  assert.ok(manifest.files.some(x => x.path === 'assets/class-suspended-notice-2026.jpg'));
  assert.ok(!manifest.files.some(x => x.path === 'assets/parents-meeting-notice-2026.jpg'));
});

test('the closure matches the notice: 1 December start, last closed day 8 December', () => {
  const page = setup('2026-11-30T10:00:00+06:00');
  assert.equal(new Date(page.row.dataset.start).toISOString(), '2026-11-30T18:00:00.000Z');
  assert.equal(new Date(page.row.dataset.end).toISOString(), '2026-12-08T18:00:00.000Z');
  // The notice is in Bangladesh time, so the weekday must be read after the +06:00 shift.
  const weekday = iso => new Date(Date.parse(iso) + 6 * 36e5).getUTCDay();
  assert.equal(weekday(page.row.dataset.start), 2, '1 December 2026 is a Tuesday');
  assert.equal(weekday(page.row.dataset.end), 3, 'the range closes the day after Tuesday 8 December');
});

test('the notice counts down, reports the closure, then classes running again', () => {
  const page = setup('2026-11-30T10:00:00+06:00');
  assert.equal(page.status.textContent, 'আগামীকাল থেকে');
  assert.equal(page.row.dataset.state, 'today');
  assert.equal(page.done.hidden, true);

  page.at('2026-11-26T10:00:00+06:00');
  assert.equal(page.status.textContent, 'আর ৫ দিন বাকি');

  page.at('2026-12-01T08:00:00+06:00');
  assert.equal(page.row.dataset.state, 'live');
  assert.equal(page.status.textContent, 'চলছে · বাকি ৭ দিন (০৮ ডিসেম্বর পর্যন্ত)');

  page.at('2026-12-08T23:30:00+06:00');
  assert.equal(page.status.textContent, 'চলছে · আজ শেষ দিন (০৮ ডিসেম্বর)');
  assert.equal(page.done.hidden, true);

  page.at('2026-12-09T00:00:00+06:00');
  assert.equal(page.row.dataset.state, 'done');
  assert.equal(page.status.textContent, '✓ সম্পন্ন হয়েছে — ক্লাস চালু');
  assert.equal(page.done.hidden, false);
});
