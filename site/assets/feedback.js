// Review form → the site owner's own Gmail, through a Google Apps Script web app.
// No GitHub Actions, no database, no server: the site only POSTs JSON here and
// Google mails it. The recipient address is never written anywhere — the script
// belongs to the owner, so Session.getEffectiveUser() is the owner's account.
// To change a deployed copy: paste this file into Apps Script, then
// Deploy → Manage deployments → Edit → New version.
(function () {
  var form = document.getElementById('feedback-form');
  var status = document.getElementById('feedback-status');
  if (!form || !status) return;
  var button = form.querySelector('button[type="submit"]');
  button.disabled = false;
  // Set this to the Apps Script /exec URL after deploying (see docs/feedback-worker.md).
  var endpoint = 'APPS_SCRIPT_EXEC_URL';
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (button.disabled) return; // Also prevent duplicate programmatic submits while pending.
    if (endpoint.indexOf('APPS_SCRIPT_EXEC_URL') !== -1) {
      status.textContent = 'এই মুহূর্তে মতামত পাঠানোর ব্যবস্থা সক্রিয় নয়। পরে আবার চেষ্টা করো।';
      return;
    }
    var title = form.elements.title.value.trim(), body = form.elements.body.value.trim();
    if (!title || !body) { status.textContent = 'বিষয় ও মতামত দুটোই লিখো।'; return; }
    if (title.length > 120 || body.length > 500) { status.textContent = 'বিষয় সর্বোচ্চ ১২০ ও মতামত সর্বোচ্চ ৫০০ অক্ষরে লিখো।'; return; }
    button.disabled = true;
    status.textContent = 'পাঠানো হচ্ছে…';
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 15000);
    try {
      // text/plain keeps this a "simple" CORS request, so Apps Script needs no preflight.
      var response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'},
        credentials:'omit', cache:'no-store', redirect:'follow', referrerPolicy:'no-referrer',
        body:JSON.stringify({title:title, body:body, site:'HSC 2027 স্টাডি পোর্টাল', page:location.pathname, website:''}),
        signal:controller.signal});
      var result = await response.json();
      if (!response.ok || result.accepted !== true) {
        if (result && result.error === 'rate_limit') { status.textContent = 'এখন অনেক মতামত এসেছে। এক ঘণ্টা পরে আবার চেষ্টা করো।'; return; }
        throw new Error('unconfirmed');
      }
      // Do not erase any edits made while the request was in flight.
      if (form.elements.title.value.trim() === title && form.elements.body.value.trim() === body) form.reset();
      status.textContent = 'তোমার মতামত পাঠানো হয়েছে। ধন্যবাদ!';
    } catch (error) {
      status.textContent = 'মতামত পাঠানো হয়েছে কি না নিশ্চিত হওয়া যায়নি। ইন্টারনেট ও সংযোগ যাচাই করো। লেখা রয়ে গেছে; আবার পাঠালে একই মতামত দুবার যেতে পারে।';
    } finally { clearTimeout(timer); button.disabled = false; }
  });
}());
