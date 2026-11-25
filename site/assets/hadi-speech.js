/* No autoplay, preload, analytics or persistence. Keep a usable online fallback on media failure. */
(function () {
  'use strict';
  var video = document.getElementById('speech-video'), source = document.getElementById('speech-source');
  var status = document.getElementById('speech-status');
  if (!video || !source || !status) return;
  function failed() { status.hidden = false; }
  video.addEventListener('error', failed); source.addEventListener('error', failed);
}());
