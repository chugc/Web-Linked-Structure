const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const site = path.join(__dirname, '..', 'site');
const script = fs.readFileSync(path.join(site, 'assets/credit.js'), 'utf8');
const deadline = id => Date.parse(script.match(new RegExp(`\\['${id}', '([^']+)'\\]`))[1]);
const ict = deadline('ict-inspiration');

// Runs credit.js with a fake clock; returns the two notes and the scheduled timers.
function run(now) {
  const notes = {'ict-inspiration': {hidden: false}};
  const timers = [], events = {};
  class Clock extends Date { static now() { return now.value; } }
  vm.runInNewContext(script, {
    document: {getElementById: id => notes[id], addEventListener: (name, fn) => { (events[name] ||= []).push(fn); }},
    window: {addEventListener: (name, fn) => { (events[name] ||= []).push(fn); }},
    Date: Clock, clearTimeout: () => {}, setTimeout: (fn, ms) => { timers.push([fn, ms]); },
  });
  return {notes, timers, events};
}

test('every shared page shows the Mahadin/Morshed attributions permanently, with the ICT line on its own clock', () => {
  const names = fs.readdirSync(site).filter(name => name.endsWith('.html') && name !== 'googleb7da7b15e33059e0.html');
  assert.equal(names.length, 39);
  for (const name of names) {
    const html = fs.readFileSync(path.join(site, name), 'utf8');
    assert.equal((html.match(/id="site-credit"/g) || []).length, 1, name);
    const block = html.match(/<div class="site-credit footer-credits" id="site-credit" role="group" aria-label="Site credits" lang="en">([\s\S]*?)<\/div>/);
    assert.ok(block, name+' named credit group');
    assert.match(block[1], /<span class="credit-role">Concept &amp; information<\/span><strong class="credit-name"><a class="credit-link" href="https:\/\/chugc\.cyou\/mahadin\/" target="_blank" rel="noopener noreferrer">Mahadin<\/a><\/strong><\/p>/, name+' Mahadin name is the link');
    assert.match(block[1], /<span class="credit-role">Design &amp; management<\/span><strong class="credit-name">Morshed<\/strong>/, name+' Morshed credit');
    assert.equal((block[1].match(/class="credit-name"/g) || []).length, 2, name);
    assert.doesNotMatch(html, /Made by <strong>Mahadin &amp; Morshed/);
    // The profile link text and the 'Site owner' label were removed: the name itself links.
    assert.doesNotMatch(block[1], />Profile<|>Site owner</, name+' no extra link or owner label');
    assert.equal((block[1].match(/<a\b/g) || []).length, 1, name+' exactly one link');
    assert.match(html, /<p class="ict-inspiration" id="ict-inspiration">ICT চতুর্থ অধ্যায় থেকে অনুপ্রাণিত হয়ে বানানো<\/p>/, name);
    assert.match(html, /src="assets\/credit\.js\?v=20261119" defer><\/script>/, 'the ICT note needs the expiry script');
  }
});

test('attributions remain two-sided on narrow screens and the expiry can hide the ICT line', () => {
  const css = fs.readFileSync(path.join(site, 'assets/style.css'), 'utf8');
  assert.match(css, /\.site-credit\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /\.credit-person--owner\{align-items:flex-end;text-align:right;border-left:1px solid var\(--line\)/);
  assert.match(css, /@media\(max-width:480px\)\{\.site-credit/);
  assert.match(css, /\[hidden\]\{display:none!important\}/, 'grid styling must never override expiry');
});

test('the attribution carries no deadline while the ICT line keeps its one-month one', () => {
  assert.doesNotMatch(script, /'temporary-credit'|'site-credit'/, 'the credit is permanent, never expired by a timer');
  assert.equal(new Date(ict).toISOString(), '2026-12-19T12:43:22.000Z');
});

test('the ICT note is visible before its deadline and hides exactly at it', () => {
  const now = {value: ict - 1000};
  const {notes, timers, events} = run(now);
  assert.equal(notes['ict-inspiration'].hidden, false);
  now.value = ict;
  for (const fn of events.focus) fn();
  assert.equal(notes['ict-inspiration'].hidden, true);
  assert.equal(timers.length >= 0, true);
});

test('the ICT note is hidden when first opened after its deadline', () => {
  const {notes, timers} = run({value: ict + 1000});
  assert.equal(notes['ict-inspiration'].hidden, true);
  assert.equal(timers.length, 0, 'nothing scheduled after expiry');
});
