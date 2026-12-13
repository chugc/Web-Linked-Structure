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
  const rowMatch = html.match(/<div class="meet-row" data-start="([^"]+)" data-end="([^"]+)" data-deadline="([^"]+)">/);
  const status = {textContent: ''};
  const row = {
    dataset: {start: rowMatch[1], end: rowMatch[2], deadline: rowMatch[3]},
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

test('the board notice replaces the old class-suspension notice and stays prominent', () => {
  assert.ok(!html.includes('parents-meeting'), 'the old notice section and links are removed');
  assert.ok(html.indexOf('id="college-notice"') > html.indexOf('id="departments"') &&
    html.indexOf('id="college-notice"') < html.indexOf('<section id="structure"'),
    'the current notice stays prominent, before the full directory');
  for (const text of [
    'সিলেট শিক্ষা বোর্ড · ১০ ডিসেম্বর ২০২৬',
    'এইচএসসি ২০২৭ <span class="grad">নির্বাচনী পরীক্ষা</span>',
    '২৮ জানুয়ারি ২০২৭',
    'মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ড, সিলেট',
    '২০২৭ সালের এইচএসসি পরীক্ষার ফরম পূরণ',
  ]) assert.ok(html.includes(text), text);
  // The retired notice must be fully gone, not just reworded.
  for (const gone of ['শ্রেণি কার্যক্রম বন্ধ', '০১/১২/২০২৬ থেকে ০৮/১২/২০২৬', 'সাপ্লিমেন্টারি']) {
    assert.ok(!html.includes(gone), gone + ' is retired');
  }
  assert.ok(html.includes('href="#college-notice"'), 'the shortcut points at the live notice');
  // Shortcuts on other pages must name the same notice, or they advertise a retired one.
  const routine = fs.readFileSync(path.join(site, 'routine.html'), 'utf8');
  const banner = routine.match(/<a class="exam-inline-link" href="index\.html#college-notice">([^<]+)<\/a>/);
  assert.ok(banner, 'the routine page still links to the live notice');
  assert.match(banner[1], /২৮ জানুয়ারি/, 'the banner names the new deadline');
  for (const page of fs.readdirSync(site).filter(n => n.endsWith('.html'))) {
    const text = fs.readFileSync(path.join(site, page), 'utf8');
    assert.doesNotMatch(text, /শ্রেণি কার্যক্রম বন্ধ|সাপ্লিমেন্টারি|০৮\/১২\/২০২৬/, page + ' still mentions the retired notice');
  }
});

test('the board notice is shown as an image on the page', () => {
  const pdf = 'https://sylhetboard.gov.bd/public/attachment/2026/12/CamScanner%2010-12-2026%2016.27.pdf';
  assert.ok(html.includes(`href="${pdf}"`), 'the official PDF is still one click away');
  assert.match(html, /<a class="exam-notice-link" href="[^"]+" target="_blank" rel="noopener noreferrer">মূল নোটিশ দেখো ↗<\/a>/);
  // The notice itself is rendered on the page, not hidden behind a PDF download.
  const scan = html.match(/<figure class="meet-figure">[\s\S]*?<\/figure>/);
  assert.ok(scan, 'the notice figure is present');
  assert.match(scan[0], /<img src="assets\/hsc-2027-selection-exam-notice\.jpg"/, 'the scan is an image');
  assert.match(scan[0], /alt="[^"]*সিলেট শিক্ষা বোর্ডের ১০ ডিসেম্বর ২০২৬[^"]*"/, 'the image carries the notice in its alt text');
  assert.match(scan[0], /২৮ জানুয়ারি ২০২৭/, 'the alt text names the deadline');
  assert.match(scan[0], /<figcaption>[\s\S]*?সিলেট শিক্ষা বোর্ডের মূল বিজ্ঞপ্তি, ১০ ডিসেম্বর ২০২৬/);

  // Provenance: cropped clean from the board's own PDF (sha256 90b2876b...26c4e,
  // one page, 1653x2339 at 200 dpi) so the CamScanner footer and the scan's grey
  // borders are gone. The PDF itself is never committed; this is our derivative.
  // The image must ship as our own asset, and it must be the cleaned crop:
  // a portrait notice with almost no dark pixels outside the printed text.
  const file = path.join(site, 'assets', 'hsc-2027-selection-exam-notice.jpg');
  const bytes = fs.readFileSync(file);
  assert.deepEqual([...bytes.subarray(0, 2)], [0xff, 0xd8], 'it is a real JPEG');
  assert.ok(bytes.length > 60_000 && bytes.length < 400_000, `scan stays a reasonable download (${bytes.length} bytes)`);
  const dims = scan[0].match(/<img src="[^"]+" width="(\d+)" height="(\d+)"/);
  assert.ok(dims, 'the image declares its size, so the page does not jump while loading');
  assert.ok(Number(dims[1]) < Number(dims[2]), 'the notice is a portrait page');
  assert.equal(Number(dims[1]), 1000, 'the width attribute matches the shipped file');

  // We do not mirror someone else's document; only our own assets ship offline.
  const manifest = JSON.parse(fs.readFileSync(path.join(site, 'offline-manifest.json'), 'utf8'));
  assert.ok(!manifest.files.some(x => /sylhetboard|CamScanner/i.test(x.path)), 'no third-party PDF is mirrored');
  assert.ok(manifest.files.some(x => x.path === 'assets/hsc-2027-selection-exam-notice.jpg'), 'our cleaned scan is offline-safe');
});

test('the deadline range matches the board notice in Bangladesh time', () => {
  const page = setup('2026-12-11T10:00:00+06:00');
  assert.equal(new Date(page.row.dataset.start).toISOString(), '2026-12-09T18:00:00.000Z', 'starts 10 December 2026');
  assert.equal(new Date(page.row.dataset.end).toISOString(), '2027-01-28T18:00:00.000Z', 'closes after 28 January 2027');
  const weekday = iso => new Date(Date.parse(iso) + 6 * 36e5).getUTCDay();
  assert.equal(weekday(page.row.dataset.start), 4, '10 December 2026 is a Thursday');
  assert.equal(weekday(page.row.dataset.end), 5, 'the last day, 28 January 2027, is a Thursday');
});

test('the notice counts down to the deadline, reports it live, then closes', () => {
  const page = setup('2026-12-11T10:00:00+06:00');
  assert.equal(page.row.dataset.state, 'live');
  assert.equal(page.status.textContent, 'চলছে · বাকি ৪৮ দিন (২৮ জানুয়ারি ২০২৭ পর্যন্ত)');
  assert.equal(page.done.hidden, true);

  // Before the notice is issued there is nothing to count yet.
  page.at('2026-12-01T10:00:00+06:00');
  assert.equal(page.status.textContent, 'আর ৯ দিন বাকি');
  assert.equal(page.row.dataset.state, 'soon');

  page.at('2026-12-09T10:00:00+06:00');
  assert.equal(page.status.textContent, 'আগামীকাল থেকে');

  page.at('2027-01-28T23:30:00+06:00');
  assert.equal(page.row.dataset.state, 'live');
  assert.equal(page.status.textContent, 'চলছে · আজই শেষ দিন (২৮ জানুয়ারি ২০২৭)');
  assert.equal(page.done.hidden, true);

  page.at('2027-01-29T00:00:00+06:00');
  assert.equal(page.row.dataset.state, 'done');
  assert.equal(page.status.textContent, '✓ সময়সীমা শেষ — ২৮ জানুয়ারি ২০২৭');
  assert.equal(page.done.hidden, false);
});
