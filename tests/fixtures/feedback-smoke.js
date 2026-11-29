// Test-only driver. Native --smoke runs block the internet; Android is disconnected.
// First exercise a REAL failed offline fetch, then MOCK every response. Never use
// this driver against a production/network-enabled browser or app context.
(function () {
  window.__feedbackSmokePassed = false;
  window.__feedbackSmokeError = null;
  window.__feedbackSmokePromise = (async function () {
    var form = document.getElementById('feedback-form');
    var status = document.getElementById('feedback-status');
    var button = form && form.querySelector('button[type="submit"]');
    // The live delivery endpoint is the owner's Apps Script web app.
    var endpoint = 'https://script.google.com/macros/s/AKfycbw3tHCOgdv2brR87JVGsVRZuXZJgn1IpvnbTUnnEBWFLz_t72gqwdGFbe3HLa-LOe22/exec';
    var realFetch = window.fetch;
    function check(value, message) { if (!value) throw Error(message); }
    function fill() { form.elements.title.value = 'অ্যাপ পরীক্ষার মতামত'; form.elements.body.value = 'শুধু বিচ্ছিন্ন পরীক্ষায়: <b>@name</b> & বাংলা।'; }
    function send() { form.dispatchEvent(new Event('submit', {bubbles:true, cancelable:true})); }
    async function settled() {
      for (var n = 0; n < 200 && button.disabled; n++) await new Promise(function (resolve) { setTimeout(resolve, 25); });
      check(!button.disabled, 'feedback request did not finish');
    }
    function retained() { check(form.elements.body.value.indexOf('শুধু বিচ্ছিন্ন') === 0, 'failed submit erased text'); }
    try {
      check(form && status && button && !button.disabled, 'bundled feedback form is not ready');
      // One channel only: no public Issue link and no separate advisory route.
      check(!document.querySelector('.feedback-next'), 'public Issue link must not be bundled');
      check(!document.querySelector('.feedback-security'), 'advisory route must not be bundled');
      check(!document.querySelector('a[href*="security/advisories"]'), 'no advisory anchor is bundled');
      check(!document.querySelector('a[href*="/issues"]'), 'no Issue anchor is bundled');
      // All harnesses deny this one real outbound request BEFORE it can leave.
      fill(); send(); await settled(); retained();
      check(status.textContent.indexOf('নিশ্চিত হওয়া যায়নি') >= 0, 'offline request falsely reported success');
      var calls = 0, mode = 202, finish;
      window.fetch = async function (url, options) {
        calls++;
        check(url === endpoint && options.method === 'POST', 'unexpected feedback endpoint/method');
        check(options.credentials === 'omit' && options.redirect === 'follow', 'feedback privacy options missing');
        var data = JSON.parse(options.body);
        check(data.title === 'অ্যাপ পরীক্ষার মতামত' && data.body.indexOf('শুধু বিচ্ছিন্ন') === 0, 'payload changed');
        if (mode === 'offline') throw new TypeError('mock network failure');
        if (mode === 'pending') return new Promise(function (resolve) { finish = resolve; });
        if (mode === 'invalid') return new Response('not json', {status:202});
        return new Response(JSON.stringify(mode === 202 ? {accepted:true} : {accepted:false, error: mode === 429 ? 'rate_limit' : 'test_only'}), {status: mode === 202 || mode === 429 ? 200 : mode, headers:{'content-type':'application/json'}});
      };
      fill(); send(); await settled();
      check(status.textContent.indexOf('ধন্যবাদ') >= 0 && form.elements.body.value === '', 'accepted response not handled');
      // The success sentence is "…পাঠানো হয়েছে।" while every failure message is
      // "…পাঠানো হয়েছে কি না নিশ্চিত…", so match the thank-you tail only.
      function reportedSuccess() { return status.textContent.indexOf('ধন্যবাদ') >= 0; }
      for (var value of [429, 400, 503, 'offline', 'invalid']) {
        mode = value; fill(); send(); await settled(); retained();
        check(!reportedSuccess(), 'failure falsely reported success');
        if (mode === 429) check(status.textContent.indexOf('এক ঘণ্টা পরে') >= 0, 'quota message missing');
      }
      mode = 'pending'; fill(); var before = calls; send(); send();
      check(calls === before + 1 && button.disabled, 'duplicate in-flight submission');
      form.elements.body.value = 'আমার নতুন লেখা';
      finish(new Response('{"accepted":true}', {status:200, headers:{'content-type':'application/json'}}));
      await settled();
      check(form.elements.body.value === 'আমার নতুন লেখা', 'in-flight edits were erased');
      check(calls === 7, 'unexpected number of mocked submissions');
      form.reset(); status.textContent = '';
      window.__feedbackSmokePassed = true;
    } finally { window.fetch = realFetch; }
  }()).catch(function (error) { window.__feedbackSmokeError = String(error.stack || error); return false; });
  return true;
}());
