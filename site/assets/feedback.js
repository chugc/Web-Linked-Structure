(function () {
  var form = document.getElementById('feedback-form');
  var status = document.getElementById('feedback-status');
  if (!form || !status) return;
  var button = form.querySelector('button[type="submit"]');
  button.disabled = false;
  var endpoint = 'https://cciwbmtmlrlgpgewiaqk.supabase.co/functions/v1/study-feedback/submit';
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (button.disabled) return; // Also prevent duplicate programmatic submits while pending.
    var title = form.elements.title.value.trim(), body = form.elements.body.value.trim();
    if (!title || !body) { status.textContent = 'বিষয় ও মতামত দুটোই লিখো।'; return; }
    if (title.length > 120 || body.length > 500) { status.textContent = 'বিষয় সর্বোচ্চ ১২০ ও মতামত সর্বোচ্চ ৫০০ অক্ষরে লিখো।'; return; }
    button.disabled = true;
    status.textContent = 'পাঠানো হচ্ছে…';
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 15000);
    try {
      var response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'},
        credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
        body:JSON.stringify({title:title, body:body}), signal:controller.signal});
      if (response.status === 429) { status.textContent = 'এখন অনেক মতামত এসেছে। এক ঘণ্টা পরে আবার চেষ্টা করো।'; return; }
      if (response.status === 400) { status.textContent = 'বিষয় ও মতামত যাচাই করে আবার পাঠাও। লেখাটি রয়ে গেছে।'; return; }
      var result = await response.json();
      if (!response.ok || result.accepted !== true) throw new Error('unconfirmed');
      // Do not erase any edits made while the request was in flight.
      if (form.elements.title.value.trim() === title && form.elements.body.value.trim() === body) form.reset();
      status.textContent = 'তোমার মতামত গ্রহণ করা হয়েছে। কিছু সময় পরে এটি এই সাইট ও অ্যাপের প্রকাশ্য GitHub Issue হিসেবে যুক্ত হবে। ধন্যবাদ!';
    } catch (error) {
      status.textContent = 'মতামত গ্রহণ হয়েছে কি না নিশ্চিত হওয়া যায়নি। ইন্টারনেট ও সংযোগ যাচাই করো। লেখা রয়ে গেছে; আবার পাঠালে একই মতামত দুবার যেতে পারে।';
    } finally { clearTimeout(timer); button.disabled = false; }
  });
}());
