// Build dated archive notes and a consent-only gallery, never a live staff/social scraper.
// node scripts/college-archive.cjs [--check]
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const data = require('../data/college-archive.json');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function validate(input) {
  if (input.schemaVersion !== 1 || input.homepage.contentUpdatedAt !== null) throw Error('Keep unknown content-update dates unknown');
  if (input.homepage.originalUrl !== 'https://chugc.edu.bd/' || input.homepage.capture !== '20260414142643' || input.homepage.captureDate !== '2026-04-14') throw Error('Review archive provenance before changing the pinned source');
  const sources = [input.homepage, ...input.historicalNotices, ...input.gallery.filter(p => p.kind === 'archive-remote'), input.legacyResults];
  for (const source of sources) {
    const url = new URL(source.originalUrl);
    if (url.origin !== 'https://chugc.edu.bd' || url.username || url.password || url.hash || !/^\d{14}$/.test(source.capture)) throw Error('Only pinned official-college HTTPS archive sources are allowed');
  }
  if (!Array.isArray(input.teacherSocialLinks) || input.teacherSocialLinks.length) throw Error('Teacher social links require a separate manual identity/source review; do not guess or auto-import');
  if (input.gallery.length !== 3 || new Set(input.gallery.map(p => p.id)).size !== 3) throw Error('Expected three distinct, reviewed gallery entries');
  const local = input.gallery.filter(p => p.kind === 'local');
  if (local.length !== 1 || local[0].path !== 'assets/college-campus.webp' || local[0].width !== 1000 || local[0].height !== 400) throw Error('Keep the supplied campus image unchanged');
  const bytes = fs.readFileSync(path.join(root, 'site', local[0].path));
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== local[0].sha256) throw Error('Campus image changed');
  for (const photo of input.gallery) {
    if (!/^[a-z0-9-]+$/.test(photo.id) || !photo.title || !photo.alt || !photo.caption) throw Error('Gallery entries need safe IDs, captions and text alternatives');
    if (!['local', 'archive-remote'].includes(photo.kind)) throw Error('Unknown gallery source');
    if (photo.kind === 'archive-remote' && !/^https:\/\/chugc\.edu\.bd\/wp-content\/uploads\/\d{4}\/\d{2}\/[A-Za-z0-9_-]+\.jpg$/.test(photo.originalUrl)) throw Error('Unexpected archival image source');
  }
  return input;
}
function archiveUrl(source, image = false) {
  return `https://web.archive.org/web/${source.capture}${image ? 'im_' : ''}/${source.originalUrl}`;
}
const external = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)} ↗</a>`;
function renderArchive(input = data) {
  validate(input);
  const source = external(archiveUrl(input.homepage), 'পুরোনো অফিসিয়াল সাইটের সংরক্ষিত পৃষ্ঠা');
  return `<section class="college-section archive-section" id="archive-info" aria-labelledby="archive-info-title">
  <p class="archive-kicker">পুরোনো অফিসিয়াল সাইট · ঐতিহাসিক তথ্য</p>
  <h2 id="archive-info-title">আর্কাইভে কলেজের তথ্য</h2>
  <div class="archive-warning"><p>${source} — <time datetime="${esc(input.homepage.captureDate)}">${esc(input.homepage.captureDateBn)}</time>-এ সংরক্ষিত। এটি তথ্য হালনাগাদের তারিখ নয়; ভিতরে আরও পুরোনো লেখা আছে।</p><p>যোগাযোগ, শিক্ষক, পদবি, ফরম ও সময়সূচি বদলে যেতে পারে। পুরোনো নোটিশকে বর্তমান নির্দেশনা ধরে আবেদন বা লেনদেন কোরো না।</p></div>
  <dl class="archive-facts"><div><dt>আর্কাইভে উল্লিখিত EIIN</dt><dd>${esc(input.facts.eiin)}</dd></div><div><dt>আর্কাইভে উল্লিখিত ঠিকানা</dt><dd>${esc(input.facts.address)}</dd></div></dl>
  <details class="archive-contact"><summary>পুরোনো যোগাযোগের তথ্য দেখো — বর্তমান বলে যাচাই করা নয়</summary><div><p>আর্কাইভের ফোন: <span dir="ltr">${esc(input.facts.historicalPhone)}</span></p><p>আর্কাইভের ইমেইল: <span class="archive-email" dir="ltr">${esc(input.facts.historicalEmail)}</span></p><p>এই পুরোনো নম্বরে সরাসরি কলের বোতাম যোগ করা হয়নি। <a href="#college-contact">বইভিত্তিক যোগাযোগের তথ্যও দেখো</a>; ব্যবহারের আগে কলেজের সঙ্গে মিলিয়ে নাও।</p></div></details>
  <h3>পুরোনো লেখার উল্লেখ — চালু নোটিশ নয়</h3>
  <div class="archive-notices">${input.historicalNotices.map(n => `<article><p class="archive-kicker"><time datetime="${esc(n.publishedDate)}">${esc(n.publishedDateBn)}</time> · পুরোনো প্রকাশনা</p><h4>${esc(n.title)}</h4><p>${esc(n.summary)}</p>${external(archiveUrl(n), 'সংরক্ষিত উৎস দেখো')}</article>`).join('')}</div>
  <p class="college-note">আর্কাইভে পুরোনো <strong>${esc(input.legacyResults.title)}</strong> পৃষ্ঠাও আছে—এটি কলেজের পরিচিতি পৃষ্ঠা নয়। ${external(archiveUrl(input.legacyResults), 'সেই সংরক্ষিত পৃষ্ঠা')} · ${external(input.legacyResults.originalUrl, 'আগের ফলাফল URL (বন্ধ থাকতে পারে)')}</p>
</section>`;
}
function renderGallery(input = data) {
  validate(input);
  return `<section class="college-section archive-section" id="photo-gallery" aria-labelledby="photo-gallery-title">
  <p class="archive-kicker">ছবি, উৎস ও স্মৃতি</p><h2 id="photo-gallery-title">কলেজের ফটো গ্যালারি</h2>
  <p class="archive-intro">ক্যাম্পাসের ছবিটি এই সাইটেই আছে। অন্য দুইটি ছবির লিংক পুরোনো অফিসিয়াল সাইটের গ্যালারি থেকে নেওয়া; বোতাম না চাপলে কোনো বাইরের ছবি বা Facebook content লোড হয় না।</p>
  <p class="archive-warning">আর্কাইভের ছবির জন্য ইন্টারনেট ও বাইরের সার্ভার লাগবে; ছবি নাও পাওয়া যেতে পারে। অফলাইন বা অ্যাপে না চললে “আর্কাইভে মূল ছবি” লিংকটি আলাদা ব্রাউজারে খোলো। এগুলো অফলাইন প্যাকেজে থাকা ছবির প্রতিশ্রুতি নয়।</p>
  <div class="archive-gallery">${input.gallery.map(photo => {
    const local = photo.kind === 'local';
    return `<figure class="archive-photo" id="gallery-${esc(photo.id)}"${local ? '' : ` data-archive-src="${esc(archiveUrl(photo, true))}" data-archive-alt="${esc(photo.alt)}"`}>
    <div class="archive-photo-frame" id="gallery-frame-${esc(photo.id)}">${local ? `<a href="${esc(photo.path)}" target="_blank" rel="noopener noreferrer" aria-label="ক্যাম্পাসের সম্পূর্ণ ছবিটি খোলো"><img src="${esc(photo.path)}" alt="${esc(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async"></a>` : '<p class="archive-photo-placeholder">পুরোনো আর্কাইভের ছবি<br>নিজে চালু করলে অনলাইনে লোড হবে</p>'}</div>
    <figcaption><h3>${esc(photo.title)}</h3><p>${esc(photo.caption)}</p>${local ? `<p>${external(photo.path, 'পূর্ণ ছবিটি দেখো')}</p>` : `<button class="archive-load" type="button" aria-describedby="gallery-status-${esc(photo.id)}" hidden>অনলাইনে ছবিটি লোড করো</button><p class="archive-photo-status" id="gallery-status-${esc(photo.id)}" role="status" aria-live="polite">ছবি লোড করা হয়নি। মূল ছবির লিংক JavaScript ছাড়াও খোলা যাবে।</p><p>${external(archiveUrl(photo, true), 'আর্কাইভে মূল ছবি')}</p>`}</figcaption>
  </figure>`;
  }).join('')}</div>
  <p class="college-note">আর্কাইভের দুইটি শিরোনাম ও ক্যাপশন ${external(archiveUrl(input.homepage), 'কলেজের সংরক্ষিত মূল পৃষ্ঠা')} থেকে নেওয়া। ছবি ধারণের তারিখ, বর্তমান কর্মস্থল বা ছবিতে কারও পরিচয় অনুমান করা হয়নি। ছবির অধিকার মূল স্বত্বাধিকারীর; নতুন কোনো উন্মুক্ত লাইসেন্স বা কলেজের অনুমোদন দাবি করা হচ্ছে না।</p>
  <p class="archive-jumps"><a href="teachers.html#teacher-sources">শিক্ষকতথ্যের উৎস ও profile-link নীতি →</a><a href="#archive-info">আর্কাইভের তথ্য ও তারিখ ↑</a></p>
</section>`;
}
function renderTeacherSources(input = data) {
  validate(input);
  return `<section class="teacher-section archive-section" id="teacher-sources" aria-labelledby="teacher-sources-title">
  <p class="archive-kicker">উৎসের তারিখ আগে দেখো</p><h2 id="teacher-sources-title">শিক্ষকতথ্য ও যাচাইকৃত profile link</h2>
  <div class="archive-warning"><p>নিচের ছবিযুক্ত পরিচিতি, ফোন ও শিক্ষক পরিষদ আগের বইভিত্তিক তালিকাই আছে। পুরোনো ওয়েবসাইট দেখে সেগুলো বদলানো বা নতুন নিয়োগ/পদোন্নতি ঘোষণা করা হয়নি। ব্যবহারের আগে কলেজের সঙ্গে মিলিয়ে নাও।</p><p>${esc(input.teacherSocialStatus)} কোনো Facebook widget, tracking pixel, login বা account সংযোগ নেই।</p></div>
  <p>${external(archiveUrl(input.homepage), 'কলেজের পুরোনো অনলাইন তালিকার উৎস')} · সংরক্ষিত <time datetime="${esc(input.homepage.captureDate)}">${esc(input.homepage.captureDateBn)}</time>। সেই পৃষ্ঠায় উল্লিখিত মিলি আক্তার তমা ও মোহাম্মদ সাফায়েত মিয়ার পুরোনো তথ্য আলাদা করে নিচে রাখা হয়েছে; বর্তমান দায়িত্ব বা কর্মস্থল যাচাই করা হয়নি।</p>
  <p class="archive-jumps"><a href="college-info.html#photo-gallery">কলেজের ফটো গ্যালারি →</a><a href="college-info.html#archive-info">পুরোনো সাইটের তথ্য ও সীমা →</a></p>
</section>`;
}
function replaceBlock(html, marker, rendered) {
  const start = `<!-- ${marker}:START -->`, end = `<!-- ${marker}:END -->`;
  const from = html.indexOf(start), to = html.indexOf(end);
  if (from < 0 || to < from || html.indexOf(start, from + start.length) >= 0) throw Error(`Missing or duplicated ${marker} markers`);
  return html.slice(0, from) + start + '\n' + rendered + '\n' + end + html.slice(to + end.length);
}
function generate(check = false) {
  const stale = [];
  for (const [name, renderers] of [['college-info.html', [['COLLEGE ARCHIVE', renderArchive], ['COLLEGE GALLERY', renderGallery]]], ['teachers.html', [['TEACHER ARCHIVE SOURCES', renderTeacherSources]]]]) {
    const file = path.join(root, 'site', name), old = fs.readFileSync(file, 'utf8');
    let html = old;
    for (const [marker, render] of renderers) html = replaceBlock(html, marker, render());
    if (html !== old) { stale.push(name); if (!check) fs.writeFileSync(file, html); }
  }
  return stale;
}
if (require.main === module) {
  const check = process.argv.includes('--check'), stale = generate(check);
  if (check && stale.length) { console.error('Stale archive/gallery blocks: ' + stale.join(', ')); process.exitCode = 1; }
  else console.log(check ? 'Dated archive, consent-only gallery and teacher sources are up to date' : `Updated ${stale.length} archive/gallery pages`);
}
module.exports = {data, validate, archiveUrl, renderArchive, renderGallery, renderTeacherSources, replaceBlock, generate};
