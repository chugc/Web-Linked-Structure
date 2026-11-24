/* Only a user's explicit button click starts an archival image request. No storage, SDK or embed. */
(function () {
  'use strict';
  var figures = document.querySelectorAll('#photo-gallery [data-archive-src]');
  Array.prototype.forEach.call(figures, function (figure) {
    var url = figure.getAttribute('data-archive-src');
    // Restrict even edited markup to this reviewed college's archived uploads.
    if (!/^https:\/\/web\.archive\.org\/web\/20260414142643im_\/https:\/\/chugc\.edu\.bd\/wp-content\/uploads\/2025\/12\/IMG-202512(?:16-WA0025|14-WA0006)\.jpg$/.test(url)) return;
    var frame = figure.querySelector('.archive-photo-frame');
    var placeholder = figure.querySelector('.archive-photo-placeholder');
    var button = figure.querySelector('.archive-load');
    var status = figure.querySelector('.archive-photo-status');
    if (!frame || !placeholder || !button || !status) return;
    var state = 'idle', image = null, timer = null;
    button.hidden = false;
    function failed() {
      if (state !== 'loading') return;
      clearTimeout(timer);
      state = 'error';
      if (image) {
        image.onload = image.onerror = null;
        image.removeAttribute('src');
        if (image.parentNode) image.parentNode.removeChild(image);
      }
      image = null;
      placeholder.hidden = false;
      button.setAttribute('aria-disabled', 'false');
      button.textContent = 'আবার লোডের চেষ্টা করো';
      status.textContent = 'আর্কাইভের ছবিটি লোড করা যায়নি। ইন্টারনেট দেখো অথবা নিচের “আর্কাইভে মূল ছবি” লিংকটি আলাদা ব্রাউজারে খোলো।';
    }
    button.addEventListener('click', function () {
      if (state === 'loading') return;
      if (state === 'loaded' || state === 'hidden') {
        var show = state === 'hidden';
        image.hidden = !show;
        placeholder.hidden = show;
        state = show ? 'loaded' : 'hidden';
        button.textContent = show ? 'ছবি আড়াল করো' : 'লোড করা ছবিটি দেখো';
        status.textContent = show ? 'আগে লোড করা ছবিটি দেখানো হচ্ছে।' : 'ছবি আড়াল করা হয়েছে। আবার দেখালে নতুন download হবে না।';
        return;
      }
      state = 'loading';
      button.setAttribute('aria-disabled', 'true');
      button.textContent = 'ছবি লোড হচ্ছে…';
      status.textContent = 'তোমার অনুরোধে বাইরের আর্কাইভ থেকে ছবিটি লোড হচ্ছে।';
      image = document.createElement('img');
      image.alt = figure.getAttribute('data-archive-alt');
      image.referrerPolicy = 'no-referrer';
      image.decoding = 'async';
      image.hidden = true;
      image.onload = function () {
        if (state !== 'loading') return;
        clearTimeout(timer);
        state = 'loaded';
        image.hidden = false;
        placeholder.hidden = true;
        button.setAttribute('aria-disabled', 'false');
        button.textContent = 'ছবি আড়াল করো';
        status.textContent = 'আর্কাইভের ছবিটি লোড হয়েছে। উৎসের পুরোনো ক্যাপশন নিচে আছে।';
      };
      image.onerror = failed;
      frame.appendChild(image);
      timer = setTimeout(failed, 15000);
      image.src = url;
    });
  });
}());
