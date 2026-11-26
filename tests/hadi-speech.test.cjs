'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {makeManifest} = require('../scripts/offline-manifest.cjs');
const {graph} = require('../scripts/site-graph.cjs');
const root=path.resolve(__dirname,'..'),site=path.join(root,'site');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function boxes(buffer,start=0,end=buffer.length) {
  const result=[];
  while(start+8<=end) {
    const size=buffer.readUInt32BE(start),type=buffer.subarray(start+4,start+8).toString('latin1');
    assert.ok(size>=8 && start+size<=end,'valid MP4 box'); result.push({type,start:start+8,end:start+size});start+=size;
  }
  assert.equal(start,end);return result;
}

test('the real final speech MP4 and poster are byte-identical to the pinned source', () => {
  const video=fs.readFileSync(path.join(site,'assets/hadis-special-speech.mp4'));
  assert.equal(video.length,9034749); assert.equal(digest(video),'0e506581cda58c4c62cbe85115e7620386df38b557b49d9ab7e81535e3caaf06');
  const top=boxes(video); assert.equal(top[0].type,'ftyp');
  const moov=top.find(b=>b.type==='moov'),mdat=top.find(b=>b.type==='mdat'); assert.ok(moov.end<mdat.start,'metadata precedes media for streaming');
  const children=boxes(video,moov.start,moov.end);const mvhd=children.find(b=>b.type==='mvhd');
  assert.equal(video[mvhd.start],0);
  assert.ok(Math.abs(video.readUInt32BE(mvhd.start+16)/video.readUInt32BE(mvhd.start+12)-115.193)<0.001);
  assert.equal(children.filter(b=>b.type==='trak').length,2,'video and audio tracks');
  assert.ok(video.includes(Buffer.from('avc1'))); assert.ok(video.includes(Buffer.from('mp4a')));
  const poster=fs.readFileSync(path.join(site,'assets/hadis-special-speech-poster.webp'));
  assert.equal(poster.length,19616); assert.equal(digest(poster),'d59e8f6bdd4cdb9d7eeee43793b9bb4901e0738b2deeb574be04b55f5babc636');
});

test('speech playback is explicit, with a real fallback and no invented captions/transcript', () => {
  const html=read('site/hadi-speech.html');
  assert.match(html, /<video id="speech-video" controls playsinline preload="none" width="720" height="720" poster="assets\/hadis-special-speech-poster\.webp"/);
  assert.match(html, /<source id="speech-source" src="assets\/hadis-special-speech\.mp4" type="video\/mp4">/);
  assert.doesNotMatch(html, /\bautoplay\b|<iframe|<track|clarity\.ms/);
  assert.match(html, /যাচাই করা সাবটাইটেল বা পূর্ণ প্রতিলিপি নেই/);
  assert.match(html, /সম্পূর্ণ টেক্সট বিকল্প নেই/);
  assert.match(html, /href="https:\/\/github.com\/numb-netizen\/Temp\/raw\/f7e5613d3d1a267eac896ff07ae2a9cc80423e1d\/site\/assets\/hadis-special-speech.mp4" target="_blank" rel="nofollow noopener noreferrer"/);
  assert.doesNotMatch(read('site/assets/hadi-speech.js'), /\.play\(|\.load\(|fetch\(|localStorage|innerHTML/);
  assert.match(read('site/index.html'), /href="hadi-speech\.html"/);
  assert.ok(graph['hadi-speech'].has('student-group')&&graph['student-group'].has('hadi-speech'));
});

test('only the page, poster and interface enter offline updates; every native packager excludes the MP4', () => {
  const manifest=makeManifest(site).files.map(f=>f.path);
  assert.ok(!manifest.some(f=>f.endsWith('.mp4')));
  for (const file of ['hadi-speech.html','assets/hadis-special-speech-poster.webp','assets/hadi-speech.css','assets/hadi-speech.js']) assert.ok(manifest.includes(file),file);
  assert.match(read('android/app/build.gradle'), /assets\.exclude '\*\*\/\*\.mp4'/);
  assert.ok(require('../desktop/package.json').build.extraResources.find(r=>r.from==='../site').filter.includes('!**/*.mp4'));
  assert.match(read('desktop-lite/windows/build.ps1'), /Get-ChildItem -LiteralPath \(Join-Path \$out 'site'\) -Recurse -File -Filter '\*\.mp4' \| Remove-Item -Force/);
  assert.match(read('desktop-lite/linux/build-deb.sh'), /find "\$app\/site" -type f -name '\*\.mp4' -delete/);
  assert.match(read('scripts/lite-release.cjs'), /filter\(file => !file\.endsWith\('\.mp4'\)\)/);
});
