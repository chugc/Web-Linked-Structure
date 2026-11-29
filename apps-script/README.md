# মতামত → নিজের Gmail (GitHub Actions ছাড়া)

সাইটের মতামত ফর্ম এখন সরাসরি **Google Apps Script** দিয়ে পরিচালকের Gmail-এ যায়।
আগে Supabase queue + প্রতি ঘণ্টায় ৪ বার চলা `feedback-issues.yml` লাগত —
মাসে প্রায় **২৮৮০ রান**। সেটা অ্যাকাউন্টের ওপর বড় চাপ ফেলছিল, তাই সরানো হয়েছে।

## ✅ এখন সক্রিয়

`site/assets/feedback.js`-এ deployed `/exec` URL বসানো আছে এবং লাইভ পরীক্ষায়
`{"ok":true,"v":2}` ফেরত দেয়।

## কোড বদলাতে হলে

1. `feedback-mailer.gs`-এর নতুন কোড Apps Script-এ বসান
2. **Deploy → Manage deployments → Edit → New version**
3. `/exec` URL একই থাকে, তাই সাইটে কিছু বদলাতে হবে না

> 💡 কোড বদলালে Deploy → **Manage deployments** → Edit → **New version** দিতে হবে।

## যা নিজে থেকেই আছে

| সুরক্ষা | কীভাবে |
|---|---|
| প্রাপকের ঠিকানা কোথাও লেখা নেই | `Session.getEffectiveUser().getEmail()` — স্ক্রিপ্টের মালিককেই বোঝায় |
| ঘণ্টায় সর্বোচ্চ ২০টি | `CacheService` + `LockService` |
| বটের ফাঁদ | লুকানো `website` ফিল্ড ভরলে চুপচাপ সফল দেখায়, মেইল যায় না |
| দৈর্ঘ্য সীমা | subject ১২০, body ৫০০ অক্ষর, নাম ৬০, ইমেইল ১০০ |

## ফর্মের ঘর (৫টি)

| ঘর | বাধ্যতামূলক | কাজ |
|---|---|---|
| বিষয় (title) | ✅ | মেইলের subject |
| মতামত (body) | ✅ | মেইলের মূল অংশ |
| নাম (name) | ✕ | subject-এ যোগ হয়, জানায় কে পাঠিয়েছে |
| ইমেইল (email) | ✕ | সঠিক হলে `replyTo` — সরাসরি উত্তর দেওয়া যায় |
| website | ✕ | **লুকানো ফাঁদ** — মানুষ দেখে না, বট ভরে ফেলে |

প্রতিটি মেইলে **সাইট URL** (`web.chugc.workers.dev`), **রিপো URL**
(`github.com/chugc/Web-Linked-Structure`), পেজের path ও বাংলাদেশ সময় থাকে।

**খরচ:** Google-এর ফ্রি কোটা (Gmail ~১০০ মেইল/দিন), **GitHub Actions ০ মিনিট**।
