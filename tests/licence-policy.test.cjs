// The project is proprietary: reuse, rebranding and public operation are
// forbidden without written permission. These assertions keep the policy from
// being quietly softened or deleted, and keep the third-party carve-out honest.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const license = read('LICENSE');

test('the licence forbids reuse, rebranding and running a copy under someone else name', () => {
  assert.match(license, /All rights reserved/);
  assert.match(license, /PROPRIETARY/);
  // The three prohibitions the owner asked for, stated explicitly.
  assert.match(license, /under your own name, brand, account,[\s\S]{0,80}domain, package name, application identity or repository/);
  assert.match(license, /operate the Materials, or any copy or derivative of them, as a website,[\s\S]{0,60}application, service, product or public resource/);
  assert.match(license, /present the Materials, or any part of them, as your own work/);
  // Visibility is not a grant, and forks carry no licence.
  assert.match(license, /Public visibility of this repository is not an open-source grant/);
  assert.match(license, /A fork on GitHub, or a copy obtained from any source, does not carry a licence/);
  // The limited exceptions must stay narrow and must not become a general grant.
  assert.match(license, /Personal, non-public, offline study by an individual student/);
  assert.match(license, /applicable law makes non-waivable/);
  assert.doesNotMatch(license, /\bMIT\b|\bApache License\b|\bGPL\b|\bpublic domain\b/, 'no permissive licence text may creep in');
});

test('third-party fonts and the WebView2 SDK keep their own terms, separate from the project policy', () => {
  const carve = license.slice(license.indexOf('Third-party components'));
  assert.match(carve, /SIL Open Font License 1\.1/);
  assert.match(carve, /Microsoft Edge WebView2 SDK/);
  assert.ok(carve.length > 100, 'the carve-out is a real paragraph, not a bare mention');
  // The bundled licence files must still exist for the carve-out to be true.
  assert.match(read('site/assets/fonts/OFL.txt'), /SIL OPEN FONT LICENSE Version 1\.1/);
});

test('the README states the prohibition in plain Bengali next to the full licence', () => {
  const readme = read('README.md');
  const index = readme.indexOf('ব্যবহারের অনুমতি — কঠোর নিষেধাজ্ঞা');
  assert.ok(index > 0, 'the Bengali policy section survives');
  const section = readme.slice(index, index + 4000);
  assert.match(section, /\[LICENSE\]\(LICENSE\)/, 'links to the full licence');
  assert.match(section, /নিজের নাম\/ব্র্যান্ড\/ডোমেইন/, 'name/brand/domain reuse is called out');
  assert.match(section, /চালানো/, 'operating a copy is called out');
  assert.match(section, /public visibility কোনো licence নয়/, 'visibility is explicitly not a licence');
  // The README must not describe the project as open source anywhere.
  assert.doesNotMatch(readme, /open[ -]?source (licence|license)\b/i);
});
