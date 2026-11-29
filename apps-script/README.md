# মতামত → নিজের Gmail (GitHub Actions ছাড়া)

সাইটের মতামত ফর্ম এখন সরাসরি **Google Apps Script** দিয়ে পরিচালকের Gmail-এ যায়।
আগে Supabase queue + প্রতি ঘণ্টায় ৪ বার চলা `feedback-issues.yml` লাগত —
মাসে প্রায় **২৮৮০ রান**। সেটা অ্যাকাউন্টের ওপর বড় চাপ ফেলছিল, তাই সরানো হয়েছে।

## একবার সেটআপ (１０ মিনিট)

1. [script.google.com](https://script.google.com) → **New project**
2. `feedback-mailer.gs`-এর পুরো কোড বসান
3. একবার `testEmail` ফাংশন **Run** করে অনুমতি দিন (নিজের Gmail-এ একটা পরীক্ষা-মেইল যাবে)
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. যে **`/exec` URL** পাবেন, সেটা `site/assets/feedback.js`-এ
   `var endpoint = 'APPS_SCRIPT_EXEC_URL';` লাইনে বসান
6. Commit + push

> 💡 কোড বদলালে Deploy → **Manage deployments** → Edit → **New version** দিতে হবে।

## যা নিজে থেকেই আছে

| সুরক্ষা | কীভাবে |
|---|---|
| প্রাপকের ঠিকানা কোথাও লেখা নেই | `Session.getEffectiveUser().getEmail()` — স্ক্রিপ্টের মালিককেই বোঝায় |
| ঘণ্টায় সর্বোচ্চ ২০টি | `CacheService` + `LockService` |
| বটের ফাঁদ | লুকানো `website` ফিল্ড ভরলে চুপচাপ সফল দেখায়, মেইল যায় না |
| দৈর্ঘ্য সীমা | subject ১২০, body ৫০০ অক্ষর |

**খরচ:** Google-এর ফ্রি কোটা (Gmail ~১০০ মেইল/দিন), **GitHub Actions ০ মিনিট**।
