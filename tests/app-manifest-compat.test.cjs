// The published offline manifest is the only thing installed apps can update from.
// Android validates every entry before writing anything, and rejects the WHOLE
// manifest if one path is unacceptable. That is what happened: the font licences
// (*.txt) were listed but not allowed by the app, so checkForUpdate() always threw
// and no installed build could ever receive a site change. Keep the two in step.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'site/offline-manifest.json'), 'utf8'));
const java = fs.readFileSync(
  path.join(root, 'android/app/src/main/java/bd/edu/hsc2027/OfflineManifest.java'), 'utf8');

// Mirrors OfflineManifest.safePath(), read from the shipped Java source so a change
// in either place shows up here instead of silently breaking app updates.
const LICENCES = new Set(['assets/fonts/ofl.txt', 'assets/fonts/ofl-noto-sans-bengali.txt']);

function safePathFromJava(source, file) {
  assert.match(source, /FONT_LICENCES = new HashSet<>\(java\.util\.Arrays\.asList\(\s*"assets\/fonts\/ofl\.txt", "assets\/fonts\/ofl-noto-sans-bengali\.txt"\)\)/,
    'the app must accept both bundled font licences');
  assert.match(source, /if \(lower\.endsWith\("\.txt"\)\) return FONT_LICENCES\.contains\(lower\);/,
    'text is allowed only for the exact licence files');
  assert.match(source, /\.\*\\\\\.\(html\|css\|js\|png\|jpe\?g\|webp\|gif\|svg\|woff2\?\)\$/,
    'the general extension list is the rest of the delivered types');
  if (/\.txt$/.test(file)) return LICENCES.has(file.toLowerCase());
  return /\.(html|css|js|png|jpe?g|webp|gif|svg|woff2?)$/.test(file);
}

test('every published manifest entry is a path the installed app accepts', () => {
  const rejected = manifest.files.map(entry => entry.path).filter(file => !safePathFromJava(java, file));
  assert.deepEqual(rejected, [],
    `these paths make the app reject the entire manifest: ${rejected.join(', ')}`);
});

test('the app still refuses traversal, hidden files and unknown types', () => {
  const source = java;
  assert.match(source, /!path\.matches\("\[A-Za-z0-9_\.\/-\]\+"\)/, 'path characters are restricted');
  assert.match(source, /segment\.isEmpty\(\) \|\| segment\.startsWith\("\.\.?"\)/,
    'traversal and hidden segments are refused');
  assert.match(source, /MAX_FILE = 5L \* 1024 \* 1024/, 'a single file stays under 5 MB');
  assert.match(source, /MAX_TOTAL = 25L \* 1024 \* 1024/, 'one snapshot stays under 25 MB');
  assert.match(source, /MAX_FILES = 300/);
  // A zip, a JSON file or a root-level text file is never fetched.
  for (const file of ['assets/file.json', 'assets/app.zip', 'notes.txt'])
    assert.equal(safePathFromJava(source, file), false, file);
});

test('the published snapshot stays inside the app budget', () => {
  const total = manifest.files.reduce((sum, entry) => sum + entry.size, 0);
  assert.ok(manifest.files.length <= 300, `${manifest.files.length} files`);
  assert.ok(total <= 25 * 1024 * 1024, `${(total / 1048576).toFixed(1)} MB`);
  for (const entry of manifest.files) assert.ok(entry.size <= 5 * 1024 * 1024, entry.path);
  for (const required of ['index.html', 'assets/style.css', 'assets/app.js'])
    assert.ok(manifest.files.some(entry => entry.path === required), required);
});

test('a failed update stays quiet in the app instead of crashing it', () => {
  const activity = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/bd/edu/hsc2027/MainActivity.java'), 'utf8');
  assert.match(activity, /catch \(Exception ignored\)/,
    'an unusable manifest must not take the reader down; the bundled copy keeps working');
});
