/* Progressive enhancements only. The directory and all page links remain static HTML. */
(function () {
  'use strict';
  var burger = document.getElementById('burger');
  var links = document.getElementById('navLinks');
  if (burger && links) {
    burger.hidden = false;
    burger.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      // The disclosure follows its links in the DOM: enter them instead of skipping the menu.
      var firstLink = open && links.querySelector('a');
      if (firstLink) firstLink.focus();
    });
    links.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu(false);
    });
    function closeMenu(returnFocus) {
      var wasOpen = links.classList.contains('open');
      links.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      if (wasOpen && returnFocus) burger.focus();
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu(true);
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('nav')) closeMenu(false);
    });
    document.addEventListener('focusin', function (event) {
      if (!event.target.closest('nav')) closeMenu(false);
    });
    if (window.matchMedia) {
      var desktop = window.matchMedia('(min-width: 1201px)');
      var resize = function () { if (desktop.matches) closeMenu(false); };
      if (desktop.addEventListener) desktop.addEventListener('change', resize);
      else if (desktop.addListener) desktop.addListener(resize);
    }
  }

  // The location strip sits inside the fixed nav, so it can only leave the screen if
  // nav slides up by exactly the strip's height. Below 1200px the strip is hidden and
  // the shift stays zero.
  (function () {
    var root = document.documentElement;
    var strip = document.querySelector('nav > .site-topbar');
    if (!strip) return;
    var shifted = null;
    function apply() {
      var height = window.innerWidth > 1200 ? strip.offsetHeight : 0;
      // The bar has to move UP by the strip's height, so the value is negative.
      // A positive value pushed the bar down and left the strip on screen.
      var shift = height && window.scrollY > 1 ? -height : 0;
      if (shift === shifted) return;
      shifted = shift;
      root.style.setProperty('--nav-shift', shift + 'px');
    }
    apply();
    window.addEventListener('scroll', apply, {passive: true});
    window.addEventListener('resize', apply, {passive: true});
    window.addEventListener('pageshow', apply);
  }());

  var form = document.querySelector('.directory-search');
  var directory = document.querySelector('.network-directory');
  if (!form || !directory) return;
  var input = document.getElementById('directory-query');
  var status = document.getElementById('directory-status');
  var empty = document.getElementById('directory-empty');
  var diagram = document.querySelector('.network-diagram');
  var clear = form.querySelector('[data-search-reset]');
  var groups = Array.prototype.slice.call(directory.querySelectorAll('.network-directory-group'));
  var isOurApp = document.documentElement.classList.contains('hsc-android-app');
  function normalize(text) {
    return text.normalize('NFKC').toLocaleLowerCase().replace(/[০-৯]/g, function (digit) {
      return '০১২৩৪৫৬৭৮৯'.indexOf(digit);
    }).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  }
  var entries = Array.prototype.slice.call(directory.querySelectorAll('a[data-page]')).map(function (link) {
    var group = link.closest('.network-directory-group');
    return {link:link, excluded:isOurApp && link.dataset.page === 'android-app', text:normalize(link.textContent + ' ' + link.dataset.page + ' ' + group.dataset.graphGroup + ' ' + group.querySelector('h3').textContent)};
  });
  function filter() {
    var query = normalize(input.value), words = query ? query.split(/\s+/) : [], count = 0;
    entries.forEach(function (entry) {
      var matches = !entry.excluded && words.every(function (word) { return entry.text.includes(word); });
      entry.link.hidden = !matches;
      if (matches) count++;
    });
    groups.forEach(function (group) {
      group.hidden = !Array.prototype.some.call(group.querySelectorAll('a[data-page]'), function (link) { return !link.hidden; });
    });
    clear.hidden = !input.value;
    empty.hidden = count !== 0;
    status.textContent = String(count).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }) + (query ? 'টি পেজ পাওয়া গেছে' : 'টি পেজে সরাসরি যাওয়ার লিংক');
    if (diagram) diagram.hidden = !!query;
  }
  function reset() {
    input.value = '';
    filter();
    input.focus();
  }
  form.hidden = false;
  status.hidden = false;
  form.addEventListener('submit', function (event) { event.preventDefault(); });
  input.addEventListener('input', filter);
  input.addEventListener('keydown', function (event) { if (event.key === 'Escape') reset(); });
  document.querySelectorAll('[data-search-reset]').forEach(function (button) { button.addEventListener('click', reset); });
  window.addEventListener('pageshow', filter);
  filter();
}());
