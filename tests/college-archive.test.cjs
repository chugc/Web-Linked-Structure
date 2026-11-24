'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const archive = require('../scripts/college-archive.cjs');
const {makeManifest} = require('../scripts/offline-manifest.cjs');
const root = path.resolve(__dirname, '..'), site = path.join(root, 'site');
const read = file => fs.readFileSync(path.join(site, file), 'utf8');
const copy = () => JSON.parse(JSON.stringify(archive.data));

test('archive capture dates, publication dates and unknown update dates stay distinct', () => {
  assert.equal(archive.validate(archive.data), archive.data);
  const html = archive.renderArchive();
  assert.match(html, /datetime="2026-04-14"/);
  assert.match(html, /তথ্য হালনাগাদের তারিখ নয়/);
  assert.match(html, /বর্তমান নির্দেশনা ধরে আবেদন বা লেনদেন কোরো না/);
  assert.match(html, /datetime="2023-12-31"/);
  assert.match(html, /web\/20260118170916\/https:\/\/chugc\.edu\.bd\/\?p=984/);
  assert.match(html, /datetime="2026-02-03"/);
  assert.match(html, /সময়সীমা চলছে—এমন দাবি করা হচ্ছে না/);
  const bad = copy(); bad.homepage.contentUpdatedAt = '2026-04-14';
  assert.throws(() => archive.validate(bad), /unknown/);
});

test('old contact data and results page are not misrepresented as current contacts or a college profile', () => {
  const info = read('college-info.html');
  assert.match(info, /id="archive-info"/);
  assert.match(info, /পুরোনো যোগাযোগের তথ্য দেখো — বর্তমান বলে যাচাই করা নয়/);
  assert.match(info, /\+880832556059/);
  assert.doesNotMatch(info, /href="tel:\+?880832556059"/);
  assert.match(info, /href="tel:02996608459"/,'preserve the existing booklet contact');
  assert.match(info, /ইমেইল: <span class="archive-email"/);
  assert.match(info, /ফলাফল<\/strong> পৃষ্ঠাও আছে—এটি কলেজের পরিচিতি পৃষ্ঠা নয়/);
  assert.match(info, /web\/20260414160043\/https:\/\/chugc\.edu\.bd\/\?page_id=167/);
  for (const text of ['১৮ অক্টোবর ১৯৬৯','৬ এপ্রিল ১৯৭০','২৮ অক্টোবর ১৯৮৬','জাতীয় বিশ্ববিদ্যালয়ের কলেজ কোড']) assert.ok(info.includes(text));
});

test('gallery keeps the supplied local campus photo and only two specifically sourced online archive images', () => {
  const gallery = archive.renderGallery();
  assert.equal((gallery.match(/<figure /g)||[]).length,3);
  assert.equal((gallery.match(/data-archive-src=/g)||[]).length,2);
  assert.equal((gallery.match(/<img /g)||[]).length,1,'no archival img src before explicit consent');
  assert.match(gallery, /src="assets\/college-campus\.webp"/);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(site,'assets/college-campus.webp'))).digest('hex');
  assert.equal(hash,'6f59c08d3eb4b5ccdaf398758970678088fd2ad11edb29315311cd3f00a63892');
  assert.doesNotMatch(gallery, /<img[^>]*\bsrc="https?:/);
  assert.equal((gallery.match(/<button class="archive-load"[^>]* hidden>/g)||[]).length,2);
  assert.match(gallery, /JavaScript ছাড়াও/);
  assert.match(gallery, /অফলাইন প্যাকেজে থাকা ছবির প্রতিশ্রুতি নয়/);
  for (const p of archive.data.gallery.filter(p=>p.kind==='archive-remote')) {
    assert.ok(gallery.includes(archive.archiveUrl(p,true)));
    assert.ok(gallery.includes(p.title));
  }
});

test('archival data rejects arbitrary domains, invented social profiles, changed imagery and duplicate photo IDs', () => {
  const changedOrigin=copy();changedOrigin.historicalNotices[0].originalUrl='https://example.org/';
  assert.throws(()=>archive.validate(changedOrigin),/official-college/);
  const guessedSocial=copy();guessedSocial.teacherSocialLinks.push({url:'https://www.facebook.com/same-name'});
  assert.throws(()=>archive.validate(guessedSocial),/manual identity/);
  const changedPhoto=copy();changedPhoto.gallery[0].sha256='0'.repeat(64);
  assert.throws(()=>archive.validate(changedPhoto),/Campus image changed/);
  const duplicate=copy();duplicate.gallery[1].id=duplicate.gallery[0].id;
  assert.throws(()=>archive.validate(duplicate),/three distinct/);
  const unexpectedImage=copy();unexpectedImage.gallery[1].originalUrl='https://chugc.edu.bd/elsewhere.png';
  assert.throws(()=>archive.validate(unexpectedImage),/Unexpected archival image/);
});

test('generated archive/gallery blocks are deterministic, escaped and fail closed on absent/duplicate markers', () => {
  assert.deepEqual(archive.generate(true),[]);
  const bad=copy();bad.facts.address='<script>not markup</script>';bad.gallery[1].title='A & B <photo>';
  assert.match(archive.renderArchive(bad),/&lt;script&gt;not markup&lt;\/script&gt;/);
  assert.match(archive.renderGallery(bad),/A &amp; B &lt;photo&gt;/);
  assert.doesNotMatch(archive.renderArchive(bad),/<script>/);
  assert.throws(()=>archive.replaceBlock('missing','TEST','x'),/Missing/);
  assert.throws(()=>archive.replaceBlock('<!-- TEST:START --><!-- TEST:START --><!-- TEST:END -->','TEST','x'),/duplicated/);
});

test('teacher sources make no new social-identity/appointment claim and preserve all existing contact cards', () => {
  const teachers=read('teachers.html');
  assert.match(teachers,/id="teacher-sources"/);
  assert.match(teachers,/যাচাইকৃত Facebook\/profile link এখনো যোগ করা হয়নি/);
  assert.match(teachers,/একই নামের account দেখে পরিচয় অনুমান করা হয়নি/);
  assert.doesNotMatch(teachers,/(?:href|src)="https?:\/\/(?:www\.)?(?:facebook\.com|fb\.com|fbcdn\.net)/);
  assert.match(teachers,/বর্তমান নিয়োগ, কর্মস্থল বা পদোন্নতি যাচাই করা নয়/);
  assert.equal((teachers.match(/<details class="teacher-card" id=/g)||[]).length,14);
  assert.equal((teachers.match(/<details class="council-card">/g)||[]).length,4);
  assert.ok(teachers.includes('college-info.html#photo-gallery'));
  assert.ok(read('college-info.html').includes('teachers.html#teacher-sources'));
});

test('gallery runtime has no eager request, storage, tracking, injection or unbounded retry', () => {
  const js=read('assets/college-gallery.js');
  assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|innerHTML|setInterval|\.replaceChildren\(/);
  assert.ok(js.indexOf("addEventListener('click'") < js.indexOf('image.src = url'));
  assert.match(js,/setTimeout\(failed, 15000\)/);
  assert.match(js,/state === 'loading'/);
  assert.match(js,/image\.referrerPolicy = 'no-referrer'/);
  assert.match(js,/image\.onerror = failed/);
  assert.match(read('assets/college-archive.css'),/min-height:46px/);
  assert.doesNotMatch(read('assets/college-archive.css'),/https?:|@import/);
});

test('only local interface assets enter the offline manifest; home and teachers expose gallery connections', () => {
  const manifest=makeManifest(site);
  assert.equal(manifest.files.length,123);
  assert.equal(manifest.files.some(f=>/https?:|\.mp4$/.test(f.path)),false);
  for (const file of ['college-info.html','teachers.html','assets/college-archive.css','assets/college-gallery.js','assets/college-campus.webp']) assert.ok(manifest.files.some(f=>f.path===file),file);
  assert.ok(read('index.html').includes('href="college-info.html#photo-gallery"'));
  assert.match(read('college-info.html'),/src="assets\/college-gallery.js\?v=1" defer/);
  for (const page of ['college-info.html','teachers.html']) assert.match(read(page),/href="assets\/college-archive.css\?v=1"/);
});
