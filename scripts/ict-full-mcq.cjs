// Rebuild the local, offline-safe ICT MCQ bank, printable sheet and CSV from one source.
//   node scripts/ict-mcq.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const core = require('../site/assets/mcq-core.js');
const ROOT = path.resolve(__dirname, '..');
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ict-mcq.json'), 'utf8'));
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const categoryLabel = category => category === 'problem' ? 'কোড, সংখ্যা ও প্রয়োগ' : 'ধারণাগত প্রশ্ন';

function validateIctBank(data) {
  const fail = message => { throw new Error('Invalid ICT MCQ bank: ' + message); };
  if (!data || data.schemaVersion !== 1 || data.subject !== 'ict' || !Array.isArray(data.chapters) || !data.chapters.length || !Array.isArray(data.questions) || !data.questions.length) fail('schema');
  const chapters = new Set(), ids = new Set(), prompts = new Set();
  for (const c of data.chapters) {
    if (!c.id || !c.title || !c.kind || chapters.has(c.id) || typeof c.trackerChapter !== 'string') fail('chapter');
    chapters.add(c.id);
  }
  for (const q of data.questions) {
    if (!q.id || ids.has(q.id) || !chapters.has(q.chapterId)) fail('question id/chapter');
    if (typeof q.prompt !== 'string' || !q.prompt.trim() || prompts.has(q.prompt.normalize('NFC'))) fail('prompt');
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => typeof o !== 'string' || !o.trim()) || new Set(q.options.map(o => o.normalize('NFC').trim())).size !== 4) fail('options');
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3 || typeof q.explanation !== 'string' || !q.explanation.trim()) fail('answer/explanation');
    if (!['concept', 'problem'].includes(q.category) || typeof q.topic !== 'string' || !q.topic.trim()) fail('category/topic');
    ids.add(q.id); prompts.add(q.prompt.normalize('NFC'));
  }
  for (const id of chapters) if (!data.questions.some(q => q.chapterId === id)) fail('empty chapter');
  return true;
}

function sheetRows(data) {
  const chapters = new Map(data.chapters.map(c => [c.id, c.title]));
  return [
    ['ID', 'অধ্যায়', 'পাঠ্যাংশ', 'ধরন', 'প্রশ্ন', 'ক', 'খ', 'গ', 'ঘ', 'সঠিক অপশন', 'সঠিক উত্তর', 'ব্যাখ্যা', 'উৎস নোট'],
    ...data.questions.map(q => [
      q.id,
      chapters.get(q.chapterId),
      q.topic,
      categoryLabel(q.category),
      q.prompt,
      ...q.options,
      core.letters[q.answer],
      q.options[q.answer],
      q.explanation,
      'AI-রচিত অনুশীলন প্রশ্ন (পাঠ্যক্রমের ধারণার আলোকে প্রস্তুত; বোর্ড প্রশ্ন নয়)'
    ])
  ];
}

function renderSheet(data) {
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>ICT MCQ প্রশ্নের শিট · HSC ২০২৭</title>
<link rel="stylesheet" href="style.css?v=3">
<link rel="stylesheet" href="numerals.css?v=1">
<link rel="stylesheet" href="mcq-sheet.css?v=1">
</head>
<body>
<a class="skip-link" href="#sheet">প্রশ্নের শিটে যান</a>
<main class="sheet wrap" id="sheet">
<header>
<p class="eyebrow">HSC ২০২৭ · তথ্য ও যোগাযোগ প্রযুক্তি (ICT)</p>
<h1>ICT MCQ প্রশ্নের শিট</h1>
<p>${escape(data.description)}</p>
<p><strong>${bn(data.chapters.length)}টি অধ্যায় · ${bn(data.questions.length)}টি প্রশ্ন · ধাপে ধাপে ব্যাখ্যাসহ উত্তর</strong></p>
<div class="btns"><a class="btn btn-p" href="../ict.html#ict-mcq">ICT পেজে ফিরে MCQ টেস্ট দাও →</a><a class="btn btn-g" href="#sources">ব্যবহারের নির্দেশনা ও সীমাবদ্ধতা</a></div>
<p class="sheet-help">প্রতিটি প্রশ্নের নিচে “উত্তর ও ব্যাখ্যা” খুলে সমাধান দেখে নাও। ব্রাউজারের Print / Save as PDF দিয়ে সম্পূর্ণ শিটটি সংরক্ষণ করা যাবে। JavaScript ছাড়াও শিটটি পড়া যায় এবং অ্যাপের অফলাইন কপিতেও কাজ করে।</p>
</header>
${data.chapters.map(c => `<section class="sheet-chapter" id="${escape(c.id)}"><h2>${escape(c.title)} <small>${escape(c.kind)}</small></h2>
${data.questions.filter(q => q.chapterId === c.id).map(q => `<article class="sheet-question" data-question-id="${escape(q.id)}">
<h3><span lang="en">${escape(q.id)}</span> · ${escape(q.prompt)}</h3>
<ol class="sheet-options">${q.options.map((o, i) => `<li><b>${core.letters[i]}.</b> ${escape(o)}</li>`).join('')}</ol>
<p class="sheet-provenance">${escape(categoryLabel(q.category))} · পাঠ্যাংশ: ${escape(q.topic)} · AI-রচিত অনুশীলন</p>
<details class="sheet-answer"><summary>উত্তর ও ব্যাখ্যা</summary><div><p><strong>সঠিক উত্তর: ${core.letters[q.answer]}. ${escape(q.options[q.answer])}</strong></p><p>${escape(q.explanation)}</p></div></details>
</article>`).join('\n')}
</section>`).join('\n')}
<section id="sources"><h2>উৎস ও ব্যবহারের নির্দেশনা</h2>
<p>এই শিটের ৪৮টি প্রশ্নই উচ্চমাধ্যমিক তথ্য ও যোগাযোগ প্রযুক্তি (ICT) বিষয়ের ৬টি প্রচলিত অধ্যায়ের মৌলিক ধারণা, সংখ্যা পদ্ধতি, লজিক গেট, HTML, C প্রোগ্রামিং ও SQL অনুশীলনের জন্য <strong>AI-রচিত অনুশীলন প্রশ্ন</strong>। এগুলো কোনো শিক্ষা বোর্ড, কলেজ বা প্রকাশকের প্রশ্নপত্রের প্রতিলিপি নয়।</p>
<p>HSC ২০২৭ ব্যাচের পূর্ণ পাঠ্যসূচি ও মানবণ্টন এখনো আনুষ্ঠানিকভাবে যাচাইকৃত নয়; তাই অনুশীলনের পাশাপাশি নিজের পাঠ্যবই ও কলেজ শিক্ষকের নির্দেশনা অবশ্যই অনুসরণ করো।</p>
<p>কোনো প্রশ্নে সংশোধন বা পরামর্শ থাকলে প্রশ্নের ID উল্লেখ করে <a href="../feedback.html">মতামত পেজে জানাও</a>।</p>
<a class="btn btn-p" href="../ict.html#ict-mcq">ICT পেজের টেস্টে ফিরে যাও</a>
</section>
</main>
</body>
</html>
`;
}

function outputs(data) {
  validateIctBank(data);
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return new Map([
    ['site/assets/ict-full-mcq-bank.js', `// Generated by scripts/ict-full-mcq.cjs. Edit data/ict-mcq.json instead.\n(function(root){'use strict';const bank=${json};if(typeof module==='object'&&module.exports)module.exports=bank;else root.HSC_ICT_FULL_MCQ_BANK=bank;})(typeof globalThis!=='undefined'?globalThis:this);\n`],
    ['site/assets/ict-full-mcq-sheet.html', renderSheet(data)],
    ['docs/ict-full-mcq-sheet.csv', core.csv(sheetRows(data))],
  ]);
}

function generate(check = false) {
  const stale = [];
  for (const [name, content] of outputs(bank)) {
    const file = path.join(ROOT, name);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) continue;
    stale.push(name);
    if (!check) fs.writeFileSync(file, content);
  }
  return stale;
}

if (require.main === module) {
  const check = process.argv.includes('--check'), stale = generate(check);
  if (check && stale.length) { console.error('ICT MCQ exports out of date: ' + stale.join(', ')); process.exitCode = 1; }
  else console.log(check ? 'ICT MCQ bank and sheets are up to date' : `ICT MCQ exports updated: ${stale.length}; ${bank.questions.length} questions`);
}

module.exports = {categoryLabel, validateIctBank, sheetRows, renderSheet, outputs, generate};
