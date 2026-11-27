# HSC 2027 — চুনারুঘাট সরকারি কলেজ 🎓

চুনারুঘাট সরকারি কলেজের HSC ব্যাচ ২০২৭-এর শিক্ষার্থীদের জন্য তৈরি স্টাডি প্ল্যাটফর্ম।

**সাইটের মূল ঠিকানা:** https://web.chugc.workers.dev/

## ফরমাল একাডেমিক ডিজাইন

- হালকা reading canvas, নেভি–টিল রং, স্থানীয় **Hind Siliguri** বাংলা ফন্ট এবং একই SVG আইকন সেটে হোম ও ভেতরের ৩৭টি পেজ সাজানো। আগের সংরক্ষিত লাইট/ডার্ক পছন্দ বজায় থাকে; নতুন ব্যবহারকারীর ডিফল্ট লাইট।
- হোমে বিভাগ, কলেজ বিজ্ঞপ্তি, দরকারি তথ্য, বিষয়ের ডিরেক্টরি ও অনলাইন ক্লাস আলাদা সেকশনে আছে। নেটওয়ার্কের চিত্র native details দিয়ে প্রয়োজনে খোলা যায়।
- ডিরেক্টরির সার্চ বাংলা নাম ও ইংরেজি URL-নাম (যেমন `physics`) দিয়ে বর্তমান পেজেই ফিল্টার করে; সার্ভারে তথ্য পাঠায় না। JavaScript বন্ধ থাকলে সার্চ/টগল লুকিয়ে সাধারণ লিংক ও মেনু দেখায়।
- Skip link, keyboard focus, Escape-এ মেনু বন্ধ করা, responsive layout ও reduced-motion সমর্থন আছে। পুরোনো glow, marquee ও অনবরত চলমান heading/scene আর লোড হয় না; নতুন মসৃণ text entrance একবার হয়ে থেমে যায়।
- `site/assets/style.css` মূল design tokens/layout, `theme.css` ডার্ক রং ও `interface.js` মেনু/সার্চ সামলায়। `scripts/site-shell.cjs` থেকে shared header/footer ও `assets/icons.svg` তৈরি হয়; `site-navigation.cjs` সেটি HTML-এ বসায়।
- ফন্টগুলো `site/assets/fonts/`-এ WOFF2 হিসেবে আছে; লাইসেন্স `OFL.txt`-সহ offline manifest-এ অন্তর্ভুক্ত। ফন্ট/আইকনের জন্য CDN লাগে না। সাইটটি শিক্ষার্থীদের উদ্যোগ, কলেজের আনুষ্ঠানিক ওয়েবসাইট নয়।
- বাংলা **১** যাতে **৯**-এর মতো অস্পষ্ট না দেখায়, শুধু `০–৯` সংখ্যার জন্য ৩.৮ KB Noto Sans Bengali subset (`numerals.css`) আছে। অক্ষরের আগের ফন্ট ও সব আসল সংখ্যা/ট্র্যাকার key অপরিবর্তিত; নতুন ফন্টের লাইসেন্সও অফলাইনে থাকে। [সংখ্যার ফন্টের উৎস ও তৈরির বিবরণ](docs/bengali-numerals.md)।

## গ্লাসি–গ্যালাক্সি UI ও কলেজের ছবি

- হোমের পুরো ব্যাকগ্রাউন্ডে **ব্যবহারকারীর আপলোড করা কলেজ ভবনের ছবিটি** আছে; আগের আলাদা photo card নয়। ছবির সবুজ, আকাশি ও ইটের উষ্ণ রঙের সঙ্গে deep-teal overlay ও glass panel মেলানো। ফোনে ওপরের background area-তে ভবন দেখা যায়; খুব লম্বা cover crop দিয়ে ছবির সরু অংশ দেখানো হয় না। হোমসহ ৩৭-পেজের shared shell-এ হালকা campus backdrop; light/dark reading preference আগের মতো থাকে।
- **হালকা অ্যানিমেশন** বোতামটি মেনুতে নয়—সব পেজের মূল কনটেন্টে মাঝ বরাবর থাকে। চাপলে পুরো বন্ধ না হয়ে কম ইফেক্টের **হালকা মোড**, আবার চাপলে পূর্ণ মোড হয়। আগের `site:motion-paused` key-ই রাখা হয়েছে: পুরোনো `1` এখন হালকা মোড বোঝায়। পছন্দ reload, অন্য পেজ ও একই origin-এর অন্য tab-এও মেলে। OS-এর reduced motion সবসময় অগ্রাধিকার পেয়ে সব motion থামায়; tab background-এ গেলেও সাময়িক থামে।
- JavaScript বা নতুন motion script না চললে sky স্থির ও বোতাম লুকানো থাকে। `backdrop-filter` না থাকলে solid panel, reduced-transparency-তে opaque panel থাকে। কোনো WebGL/canvas, animation loop বা বাইরের runtime dependency নেই। `galaxy.css` / `galaxy.js` আলাদা progressive enhancement, পড়ার মূল design অপরিবর্তিত।
- একই ছবিটি কলেজ পরিচিতির heading-এরও background। স্থানীয় `college-campus.webp` ১০০০×৪০০, প্রায় ১৩৪ KiB; original upload `docs/images/college-campus-original.png`-এ অক্ষত। প্রত্যাখ্যাত gate photo ও সংবাদপত্রের photo credit সরানো হয়েছে। কোনো AI-তৈরি ক্যাম্পাস বা Facebook/CDN hotlink নেই; background app-এর offline manifest-এ আছে। [ছবির উৎস ও rights সংক্রান্ত নোট](docs/college-photo.md); কোনো open-content license বা কলেজের আনুষ্ঠানিক অনুমোদন দাবি করা হয়নি।
- **পূর্ণ মোডে প্রচুর র‌্যান্ডম অ্যানিমেশন:** তারার কণা, cross-star, shooting-star, floating halo, nebula, star drift ও light sweep। Desktop-এ ১১৮টি ও phone-এ ৬৩টি randomized decoration; অবস্থান, পথ, রং, মাপ, গতি ও phase প্রতি ভিজিটে বদলায়। ছবি ও layout স্থির থাকে; অধিকাংশ লেখায় একবারের entrance animation আছে, অনবরত দুলতে থাকা heading নয়। Galaxy-তে CSS animation ও লেখায় finite Web Animations API চলে, JS কোনো frame/timer loop চালায় না; বারবার মোড বা tab বদলালে নতুন node জমে না।
- **পুরোনো ডিভাইসের জন্য হালকা মোড:** desktop-এ ১৮টি, phone-এ ১০টি সহজ চলমান কণা থাকে। বাড়তি node DOM থেকে সরিয়ে দেওয়া হয়, লুকিয়ে বা memory-তে cache করে রাখা হয় না। বড় nebula/star/ribbon, shooting-star/halo, glow/shadow ও blur/backdrop-filter বাদ যায়; কলেজের আসল background ছবিটি থাকে। শুধু গতি ধীর করা নয়—চলমান node ও rendering work সত্যিই কমে। নির্দিষ্ট CPU/GPU/RAM সাশ্রয়ের শতাংশ বা সব ডিভাইসে একই ফল দাবি করা হয়নি।
- নতুন regression tests: `tests/galaxy-design.test.cjs` ও `tests/galaxy-browser.cjs` — motion preference, cross-tab sync, script/storage failure, no-JS, reduced motion/transparency, responsive layout, স্থানীয় ছবি ও keyboard controls যাচাই করে।


## নতুন হোম, তিন বিভাগের রুটিন ও কলেজ পোর্টাল

- হোমের **CAMPUS · GALAXY** badge/box ও চাওয়া slogan সরিয়ে ফরমাল, তিন লাইনের stylish বাংলা heading করা হয়েছে; আপলোড করা কলেজের background আগেরটিই আছে।
- `routine.html#science`, `#arts`, `#commerce`: আলাদা বিষয়ভিত্তিক দৈনিক সেশন ও সাত দিনের পরিকল্পনা। হোম/বিভাগ/বিষয় থেকে সরাসরি লিংক, keyboard tabs, Back/Forward, no-JS-এ সব রুটিন ও সব বিভাগের print view আছে। এগুলো প্রস্তাবিত ব্যক্তিগত রুটিন, কলেজের অফিসিয়াল সময়সূচি নয়; শুধু নিজের নিবন্ধিত বিষয় অনুসরণ করতে বলা হয়েছে।
- অধিকাংশ মূল লেখা viewport-এ এলে একবার মসৃণভাবে আসে। পূর্ণ মোডে ৬৫০ ms, হালকায় ২৬০ ms/কম দূরত্ব ও কম concurrent effect; OS reduced-motion মানে স্থির লেখা। কনটেন্ট অপেক্ষা করতে গিয়ে লুকানো থাকে না। একই in-content **হালকা অ্যানিমেশন** control কাজ করে; নতুন storage key নেই।
- পুরোনো কলেজ সাইটে **এখন বন্ধ** (ব্যবহারকারীর জানানো বর্তমান অবস্থা), পাশে **[eShiksa শিক্ষার্থী পোর্টাল](https://chugc.eshiksaems.com/)**। কোনো পাসওয়ার্ড পাবলিক কোড/URL-এ বা এই সাইটে রাখা হয় না; লগইন পোর্টালেই করতে হবে।
- রক্ষণাবেক্ষণ ও নিরাপত্তা/compatibility সীমা: [docs/site-updates.md](docs/site-updates.md)।

## ফুটারে আলাদা কৃতিত্ব ও পরিচালনার পরিচয়

- বাম পাশে **Requested by — Mahadin** / **Concept & information**, ডান পাশে **Built & managed by — Morshed** / **Site owner**। সব shared পেজে একই দুই কলাম, ফোনেও পাশাপাশি থাকে; কোনো নতুন profile link বা account যোগ হয়নি।
- `scripts/site-shell.cjs` থেকে markup তৈরি হয়। আগের credit group-এর স্বয়ংক্রিয় লুকানোর মেয়াদ এবং ICT নোটের আলাদা মেয়াদ অপরিবর্তিত; `credit.js` এখন `defer` দিয়ে দুই নোট DOM-এ আসার পর চলে। JavaScript না চললে দুই পরিচয় সাধারণ HTML হিসেবেই থাকে।

## Temp থেকে নির্বাচিত তথ্য হালনাগাদ

- `Temp`-এর `933cbab` snapshot থেকে পৌরনীতি ১ম পত্রের ১ম অধ্যায়ের **Unique e School / মিসকাত স্যার**-এর ক্লাস লিংক বিষয়পেজ ও অনলাইন ক্লাসের তালিকায় যোগ হয়েছে। ভিডিওর বোতাম checkbox-এর বাইরে, তাই ক্লাস খুললে অধ্যায়ের টিক বদলায় না।
- আটটি বিষয়ের পুরোনো “কী পরিবর্তন হয়েছে” বক্স সরেছে; অধ্যায়, tracker key ও বোর্ড/পাঠ্যবইয়ের সূত্র এবং প্রয়োজনীয় সতর্কতা রাখা আছে। বর্তমান বাংলা MCQ, সঠিক সাহিত্যধরনের লেবেল ও নতুন ডিজাইন/রুটিন আগের মতোই আছে।
- এটি পুরো repo কপি বা স্বয়ংক্রিয় sync নয়; সূত্র, আনা/না-আনা পরিবর্তন ও পরীক্ষার বিবরণ: [docs/temp-content-sync.md](docs/temp-content-sync.md)।

## নতুন পোর্টাল আপগ্রেড: স্মার্ট ড্যাশবোর্ড, দ্রুত অনুসন্ধান, ICT MCQ, ট্র্যাকার ব্যাকআপ ও ফোকাস টাইমার

- **দ্রুত অনুসন্ধান (`Ctrl+K` বা `/`):** সব ৩৭টি পেজের মূল কনটেন্টে (ন্যাভবারের বাইরে) **দ্রুত অনুসন্ধান** বোতাম ও কীবোর্ড শর্টকাট যোগ হয়েছে। ৩৪টি পেজ, ১৭টি বিষয় ও ৩৯৪টি অধ্যায় বাংলা বা ইংরেজি শব্দে তাৎক্ষণিকভাবে খুঁজে সরাসরি যাওয়া যায়।
- **হোমে স্মার্ট স্টাডি ড্যাশবোর্ড (`index.html#study-dashboard`):** স্থানীয় ট্র্যাকার অগ্রগতির (`hsc2027:*`) ভিত্তিতে মোট শতাংশ, বিভাগভিত্তিক অগ্রগতি এবং পরবর্তী বাকি অধ্যায়ের সুপারিশ দেখায়। বিভাগ পেজের কার্ডগুলোতেও সম্পন্ন অধ্যায়ের লাইভ ব্যাজ যোগ হয়; JavaScript বন্ধ থাকলে স্ট্যাটিক লিংক ও কার্ডগুলো স্বাভাবিক থাকে।
- **ICT অধ্যায়ভিত্তিক MCQ অনুশীলন (`ict.html#ict-mcq`):** সব ৬টি অধ্যায়ে মোট **৪৮টি AI-রচিত অনুশীলন প্রশ্ন** (ধারণাগত ও কোড/সংখ্যা/প্রয়োগভিত্তিক), ধাপে ধাপে ব্যাখ্যা, প্রিন্টযোগ্য অফলাইন শিট (`site/assets/ict-full-mcq-sheet.html`) এবং CSV এক্সপোর্ট (`docs/ict-full-mcq-sheet.csv`) যোগ হয়েছে। এটি বোর্ড-অনুমোদিত মডেল টেস্ট নয়।
- **উন্নত অধ্যায় ট্র্যাকার ও ব্যাকআপ (`tracker.html#tracker-tools`):** বিভাগভিত্তিক ফিল্টার, সম্পন্ন/বাকি ফিল্টার, তাৎক্ষণিক সার্চ এবং স্থানীয় অগ্রগতির JSON ফাইল বা ব্যাকআপ কোড এক্সপোর্ট/রিস্টোর যোগ হয়েছে (অন্য কোনো স্টোরেজ key পরিবর্তন না করে শুধু `hsc2027:*` অগ্রগতি সংরক্ষণ ও পুনরুদ্ধার করে)।
- **ইন্টারঅ্যাকটিভ ফোকাস স্টাডি টাইমার (`routine.html#focus-timer`):** ২৫/৩৫/৪৫ মিনিট ফোকাস সেশন ও ৫ মিনিট বিরতির প্রিসেট, বিষয় নির্বাচন ও অ্যাক্সেসিবল লাইভ স্ট্যাটাসসহ ওয়াল-ক্লক টাইমার (কোনো নেটওয়ার্ক কল বা স্টোরেজ ছাড়াই)।

## নতুন ভিডিও ও ICT টপিক MCQ

- **[হাদির বিশেষ বক্তব্য](https://web.chugc.workers.dev/hadi-speech.html)** — ১ মিনিট ৫৫ সেকেন্ডের মূল ভিডিও, হোম থেকে লিংক; native player, নিজে চালানো, পোস্টার ও ডাউনলোড। উৎসে যাচাই করা subtitle/পূর্ণ transcript নেই—পেজে এই সীমা স্পষ্ট বলা আছে।
- **[ICT: টপোলজি ও কেবল](https://web.chugc.workers.dev/ict-mcq-test.html)** — ২য় অধ্যায়ের একটি টপিকের **২৪টি AI-খসড়া প্রশ্ন ও ব্যাখ্যা**; শিক্ষকের যাচাই বাকি। ১০/২০/২৪টি নিয়ে offline/local test, ঐচ্ছিক ৪০ সেকেন্ড/প্রশ্ন, ৩ বার বাছাইয়ের পরে lock, নম্বর/ভুল/বাদ ও ব্যাখ্যা। সময়সীমা বন্ধ করা যায়; JavaScript না চললেও সব প্রশ্নের শিট পড়া যায়। নাম/ইমেইল লাগে না; উত্তর/নম্বর কোথাও পাঠানো বা সেভ করা হয় না, tracker-এর টিক বদলায় না।
- `Temp`-এর pinned `f7e5613` থেকে শুধু প্রাসঙ্গিক data/media আনা; online exam backend/analytics নয়। আগের বাংলা MCQ/playlist ও নিজস্ব feedback অপরিবর্তিত। `node scripts/ict-mcq.cjs [--check]` local bank ও HTML sheet তৈরি/যাচাই করে। [সূত্র, checksum, পরীক্ষা ও সীমা](docs/ict-topic-mcq.md)।
- ৯ MB ভিডিওটি website-only; পেজ/পোস্টার/ICT test offline manifest-এ থাকলেও MP4 থাকে না। পরবর্তী Android/Full/Lite package থেকেও MP4 বাদ পড়ে; অ্যাপে প্রয়োজনে **মূল ভিডিও (GitHub)** বাইরের ব্রাউজারে খুলতে হবে। ইতিমধ্যে প্রকাশিত signed APK বা Full/Lite release বদলায় না।

## পুরোনো কলেজ সাইটের তথ্য, গ্যালারি ও শিক্ষক-সূত্র

- **[আর্কাইভের তথ্য](https://web.chugc.workers.dev/college-info.html#archive-info)** — ১৪ এপ্রিল ২০২৬-এর সংরক্ষিত পাতার EIIN/ঠিকানা, আলাদা পুরোনো যোগাযোগ এবং প্রকাশের তারিখসহ ঐতিহাসিক নোটিশের উল্লেখ। Capture date তথ্য হালনাগাদের তারিখ নয়; পুরোনো ফরমকে চালু আবেদন বলা হয় না। বইয়ের ইতিহাস/বর্তমান রাখা যোগাযোগ বদলানো হয়নি; পুরোনো `?page_id=167`-কে সঠিকভাবে ফলাফলের পৃষ্ঠা বলা হয়েছে।
- **[ফটো গ্যালারি](https://web.chugc.workers.dev/college-info.html#photo-gallery)** — আগের ব্যবহারকারী-প্রদত্ত ক্যাম্পাসের লোকাল ছবি এবং আর্কাইভের ক্যাপশনসহ দুইটি পুরোনো ছবির উৎস। বাইরের ছবি শুধু নিজে বোতাম চাপলে লোড হয়; ১৫ সেকেন্ডে না এলে স্পষ্ট error ও মূল ছবির link থাকে। No-JS-তেও source link আছে। দূরের JPEG এই পরিবেশে নামানো/ছবি দেখে যাচাই করা যায়নি; fixture tests সত্যিকারের Wayback availability-এর প্রমাণ নয়। বাইরের ছবিগুলো offline bundle-এ নেই।
- **[শিক্ষকতথ্যের উৎস](https://web.chugc.workers.dev/teachers.html#teacher-sources)** — আগের ১৪টি ছবিযুক্ত পরিচিতি, ফোন ও শিক্ষক পরিষদ অপরিবর্তিত। যাচাইকৃত teacher Facebook URL প্রতিষ্ঠা করা যায়নি, তাই কোনো অনুমানভিত্তিক profile/SDK/embed যোগ হয়নি; পুরোনো তালিকা আলাদা করে চিহ্নিত।
- `data/college-archive.json` ও `node scripts/college-archive.cjs [--check]` তারিখসহ HTML তৈরি/যাচাই করে। remote images/MP4 বাদ থাকে। বিস্তারিত [সূত্র, network/native সীমা ও পরীক্ষা](docs/college-archive-gallery.md)।

## বাংলা ১ম পত্রের MCQ অনুশীলন

- `bangla.html#bangla-mcq`-তে **MCQ টেস্ট দাও**: অধ্যায়, প্রশ্নের ধরন, প্রশ্নসংখ্যা ও সময় বেছে সরাসরি উত্তর দেওয়া যায়। শেষে নম্বর, সঠিক উত্তর, ব্যাখ্যা ও উৎস দেখা যায়; ভুল/বাদ দেওয়া প্রশ্ন আবার দেওয়া যায়।
- ছয় খণ্ড ব্যবহারকারী-প্রদত্ত স্ক্যান থেকে নির্বাচিত/অভিযোজিত **১০৪টি** ও আলাদা চিহ্নিত নতুন **২৬টি AI-রচিত** প্রশ্ন, মোট ২৬ অধ্যায়ে ১৩০টি। এটি পূর্ণ প্রশ্নব্যাংক বা বোর্ড-অনুমোদিত মডেল টেস্ট নয়।
- একই প্রশ্নসেটের script-free, print-friendly শিট ও CSV আছে। টেস্টের উত্তর বা নম্বর কোথাও পাঠানো/সংরক্ষণ হয় না; কোনো account, API বা নতুন runtime dependency নেই। বাংলা পেজেই দেওয়া playlist-এর **সম্পূর্ণ বিষয়ের ওয়ান শট ক্লাস** বোতাম আছে।
- প্রশ্ন সম্পাদনা, এক উৎস থেকে export তৈরি, Google Sheet-এর snapshot ও পরীক্ষার নির্দেশনা: [docs/bangla-mcq.md](docs/bangla-mcq.md)।

## ওয়েবসাইটের কাঠামো (Web-linked / Network Structure)

সাইটের পেজগুলো এখন পারস্পরিক লিংকে যুক্ত; হোম → বিভাগ → বিষয় ধরে যাওয়া বাধ্যতামূলক নয়। বিভাগ বিষয় খোঁজার একটি উপায়, একমাত্র প্রবেশপথ নয়। কয়েকটি সরাসরি সংযোগের উদাহরণ:

```text
পদার্থবিজ্ঞান ↔ উচ্চতর গণিত
পদার্থবিজ্ঞান ↔ অনলাইন ক্লাস ↔ অধ্যায় ট্র্যাকার ↔ স্টাডি রুটিন
বিজ্ঞান বিভাগ ↔ ICT ↔ মানবিক বিভাগ ↔ ব্যবসায় শিক্ষা
কলেজের ক্লাস রুটিন ↔ স্টাডি রুটিন ↔ HSC ২০২৭ সম্ভাব্য রুটিন
```

- হোমের **পেজ নেটওয়ার্ক** (`index.html#structure`) থেকে সব প্রকাশ্য বিভাগ, বিষয়, টুল ও কলেজের তথ্যপেজে সরাসরি যাওয়া যায়। রেখাগুলো কয়েকটি বাস্তব সংযোগের উদাহরণ, সব লিংকের পূর্ণ চিত্র নয়।
- প্রতিটি প্রকাশ্য উপপেজের **এই পেজের সংযোগ** অংশে সম্পর্কিত বিষয়, বিভাগ, পড়ার টুল ও প্রাসঙ্গিক তথ্যের পারস্পরিক লিংক আছে। দীর্ঘ তালিকা খোলা/বন্ধ করা যায়।
- বাংলা, English-এর দুই পত্র ও ICT একই পেজ ব্যবহার করে তিন বিভাগে যুক্ত; বিভাগভিত্তিক আলাদা কপি নয়। অর্থনীতি মানবিকেই আছে, ব্যবসায় শিক্ষার তালিকায় নয়।
- বিষয় থেকে ক্লাস ও ট্র্যাকারের সংশ্লিষ্ট কার্ডে সরাসরি যাওয়া যায়; কার্ডে বিষয়ের পেজে ফেরার লিংকও আছে। নির্দিষ্ট আগের/পরের বিষয়ের বাধ্যতামূলক ক্রম নেই।
- Breadcrumb শুধু বিষয়ের অবস্থান বুঝতে সাহায্য করে, বাধ্যতামূলক যাতায়াতের পথ নয়। বিদ্যমান HTML ফাইলের নাম ও tracker storage key অপরিবর্তিত; নতুন public origin `https://web.chugc.workers.dev` অনুযায়ী canonical হালনাগাদ। সরানো/পুরোনো compatibility পেজগুলো নেটওয়ার্কের বাইরে থাকে।
- নেভিগেশন সাধারণ HTML লিংকে তৈরি: JavaScript বা API ছাড়াই এবং Android/desktop-এর offline snapshot-এ চলে। অনলাইন ভিডিও ও বাইরের সেবায় ইন্টারনেট লাগে।

### নেভিগেশনের ফাইল ও রক্ষণাবেক্ষণ

- `scripts/site-graph.cjs` — প্রকাশ্য পেজ, বিষয়ের বিভাগ এবং দ্বিমুখী সম্পর্কের একক তালিকা।
- `scripts/site-navigation.cjs` — ওই তালিকা থেকে হোম নেটওয়ার্ক, পেজের সংযোগ ও ক্লাস/ট্র্যাকার লিংক HTML-এ বসায়। Generated অংশগুলো START/END মন্তব্যে চিহ্নিত; সেগুলো হাতে না বদলে generator চালাও।
- `site/assets/network.css` — responsive নেটওয়ার্ক ও সংযোগ-প্যানেলের স্টাইল। নতুন কোনো runtime dependency নেই।

নতুন পেজ বা সম্পর্ক যোগ করার পর:

```bash
node scripts/site-shell.cjs
node scripts/ict-full-mcq.cjs
node scripts/study-index.cjs
node scripts/site-navigation.cjs
node scripts/generate-sitemap.cjs
node scripts/breadcrumbs.cjs
node scripts/offline-manifest.cjs site
node --test tests/*.test.cjs
```

`node scripts/site-shell.cjs --check` স্থানীয় আইকন সেট এবং `node scripts/site-navigation.cjs --check` ফাইল না বদলে নেভিগেশন/shared shell হালনাগাদ আছে কি না যাচাই করে। পরীক্ষা ও Pages deployment-এ এই যাচাই চলে। Generated HTML রিপোতেই থাকে, তাই শুধু `site/` সার্ভ করলেই সাইট চলে।

Browser পরীক্ষাগুলো: CI-তে Android presentation, web-linked, galaxy, text motion, তিন study routine, বাংলা MCQ, ICT MCQ, speech playback, college archive/gallery, desktop Lite ও accessibility—**১১টি suite** চলে। Primary axe-core 4.10.3 suite-এ **৩৭টি পেজে mobile/desktop ও light/dark মিলিয়ে ১৪৮টি audit**, সঙ্গে MCQ sheet, খোলা মেনু, storage fallback ও footer credits মিলিয়ে **১৬৪টি audit** থাকে। Default heading/landmark নিয়ম ও WCAG 2.2 target-size চালু; সব পেজে skip link, ৩২০/৭২০ px reflow, text spacing, প্রকৃত no-JS এবং tracker-storage fallback-ও পরীক্ষা হয়।

বাংলা MCQ-তে ১৭টি, study routines-এ ১৪টি, galaxy-তে ৮টি, ICT active/result state-এ ৮টি ও archive/gallery-তে ৮টি audit—primary suite-সহ সব মিলিয়ে **২১৯টি automated accessibility audit**। Speech suite আসল স্থানীয় MP4 চালানো ও play-এর আগে media request না হওয়া পরীক্ষা করে। এগুলো পূর্ণ manual accessibility certification নয়; ভিডিওর যাচাই করা caption/transcript এখনো নেই এবং gradient/photo-র inconclusive ফলের আলাদা review দরকার। [Accessibility review ও সীমাবদ্ধতা](docs/accessibility-review.md) দেখুন। CI pull request ও push-এ test-only Playwright/axe দিয়ে port 8765-এর static site পরীক্ষা করে; কোনো production feedback/test submission লাগে না।


## ফিচারসমূহ

- ⏳ সম্ভাব্য পরীক্ষার তারিখের লাইভ কাউন্টডাউন (সংবাদভিত্তিক, চূড়ান্ত নয়)
- 🕸️ হোমে Web-linked নেটওয়ার্ক ও সব বিষয়ের সরাসরি লিংক
- 📚 বিষয়পেজ — নির্বাচিত প্রস্তুতির চেকলিস্ট; বাংলা ২য় পত্রে দেওয়া ছবিভিত্তিক নির্বাচিত প্রস্তুতি; পূর্ণ তালিকা যাচাই বাকি
- ✅ অধ্যায় ট্র্যাকার — স্টোরেজ ব্যবহার করা গেলে অগ্রগতি ব্রাউজারে অটো-সেভ হয়; ব্যর্থ হলে সতর্কতাসহ বর্তমান পেজে টিক দেওয়া যায়
- 🎥 অনলাইন ক্লাস — 10 Minute School, Shikho ও সাবজেক্টভিত্তিক YouTube ক্লাস
- 🕐 বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষার আলাদা দৈনিক/সাপ্তাহিক স্টাডি রুটিন
- 💬 শিক্ষার্থী গ্রুপ — নিজের দেওয়া উত্তরের ভিত্তিতে গ্রুপের তথ্য দেখা যায়; পরিচয় যাচাই করা হয় না।

## সাইট প্রকাশ (শুধু Cloudflare Workers)

প্রকাশ্য সাইট এখন **Cloudflare Workers**-এ চলে: **https://web.chugc.workers.dev/** — root-এ `site/` ফোল্ডারের কনটেন্ট, শেষে `/site/` নয়। `wrangler.toml`-এ `[assets] directory = "./site"` ঠিক করে দিয়েছে; `CNAME`, `docs/CNAME`, `site/CNAME` আর নেই।

### Cloudflare Workers Builds (স্বয়ংক্রিয় deploy)

`main`-এ push হলে যাতে সাইট নিজে থেকে হালনাগাদ হয়, Cloudflare Dashboard-এ একবার Git integration চালু রাখুন:

1. Cloudflare Dashboard → **Workers & Pages** → worker `web` → **Settings → Build → Connect to Git**।
2. Repository **`chugc/Web-Linked-Structure`**, production branch **`main`** নির্বাচন করুন।
3. Build command ফাঁকা রাখুন, **Deploy command** `npx wrangler deploy` রাখুন (রিপোতে `wrangler.toml`-ই কনফিগারেশন)।
4. সংযোগ করার পর প্রতিটি `main` push-এ নতুন build চলবে। এখনই deploy করতে চাইলে Cloudflare Dashboard থেকেই deploy করুন — GitHub Actions-এ কোনো deploy button নেই।

CI-তে কোনো `wrangler deploy` ধাপ নেই, তাই `.github/workflows/` দিয়েই Workers deploy হয় না — এটা ইচ্ছাকৃত: host credential GitHub Actions-এ রাখা হয়নি।

### GitHub Pages সম্পূর্ণ সরানো হয়েছে

আগের `.github/workflows/pages.yml`, তার artifact-readiness script `scripts/wait-pages-artifact.cjs` এবং সংশ্লিষ্ট test সরানো হয়েছে; এই রিপোতে **Pages publisher আর নেই**, আর GitHub-এ Pages সাইটও চালু নেই। কারণ: সাইট Workers-এ চলে, তাই Pages workflow-এর `deploy` job কখনো সফল হতো না — শুধু লাল deployment history জমাত। `tests/site-deployment.test.cjs` এখন উল্টোটা পাহারা দেয়: কোনো workflow-এ `deploy-pages`/`configure-pages`/`upload-pages-artifact`/`pages: write` ফিরে এলে test fail করবে।

`site/sitemap.xml` ও `site/offline-manifest.json` আগে Pages deploy-এর সময় তৈরি হতো; এখন সেগুলো repo-তে commit করা snapshot, আর `tests/sitemap.test.cjs` ও `tests/offline-manifest.test.cjs` সেটার freshness ধরে রাখে (আসল byte hash-সহ)। লোকালি `node scripts/generate-sitemap.cjs` ও `node scripts/offline-manifest.cjs` চালিয়ে হালনাগাদ করবেন। পুরোনো `/site/` entry-তে শুধু মূল সাইটে যাওয়ার `noindex` redirect আছে।

Public origin, পুরোনো ডোমেইন থেকে storage compatibility ও deployment-এর ইতিহাস: [docs/site-updates.md](docs/site-updates.md)।

## সার্চ ইঞ্জিন sitemap

সাইটের `sitemap.xml`-এ প্রকাশ্য ও প্রাসঙ্গিক পেজগুলোর মূল HTTPS ডোমেইনের URL আছে; `robots.txt` সার্চ ইঞ্জিনকে সেটির অবস্থান জানায়। প্রতিটি পাবলিক পেজে আলাদা বিবরণ ও sitemap-এর সঙ্গে মেলে এমন canonical URL আছে। হোমপেজে WebSite structured data এবং শেয়ারের জন্য Open Graph তথ্যও আছে। সরানো আবেদন ও ভুল তালিকা এবং পুরোনো ভূগোল compatibility পেজে `noindex` আছে; পুরোনো URL ও ডেটা/অগ্রগতি না মুছে সেগুলো sitemap থেকে বাদ রাখা হয়েছে।

`node scripts/generate-sitemap.cjs` চালালে sitemap নতুন করে তৈরি হয়; `node scripts/generate-sitemap.cjs --check` দিয়ে জমা দেওয়া তালিকা যাচাই করা যায় (`tests/sitemap.test.cjs` CI-তে এটাই করে)। সাইটের জন্য ফাইল থাকা মানেই কোনো Search Console বা Bing অ্যাকাউন্টে মালিকানা যাচাই বা sitemap জমা হয়েছে এমন নয়।

### IndexNow (Bing, Yandex, Seznam, Naver, Yep)

আগে IndexNow ping করাটা `.github/workflows/pages.yml`-এর ভিতরে ছিল, কিন্তু ওই Pages deploy job কখনো চলত না — তাই কোনো ping যেত না। Pages publisher-টা পুরোপুরি সরানোর পর এখন **একমাত্র** `.github/workflows/indexnow.yml` `main`-এ `site/**` বদলালেই চলে:

- শুধু **বদলানো পেজের** URL পাঠায় (`--before <আগের sha> --after <নতুন sha>`), শুধু asset cache-busting (`?v=`) বদলালে কিছু পাঠায় না; `workflow_dispatch`-এ `indexnow_all=true` দিলে সitemap-এর সব URL যায়।
- পাঠানোর আগে অপেক্ষা করে যতক্ষণ `https://web.chugc.workers.dev/sitemap.xml` ও `<key>.txt` নতুন Workers build থেকে live না হয় (সর্বোচ্চ ~৫ মিনিট), যাতে search engine পুরোনো তালিকা না পায়।
- নতুন key ফাইল যোগ/বদল করলে `tests/indexnow.test.cjs` fail করবে; key public, ইচ্ছাকৃতভাবে। `node scripts/indexnow.cjs --all --dry-run` দিয়ে payload না পাঠিয়ে দেখা যায়।

**এখনো বাকি (আপনার অ্যাকাউন্টে):** Search Console/Bing-এ property verify করে sitemap জমা দেওয়া — নিচের ধাপগুলো।

### Google ও Bing-এ নিবন্ধন

### GitHub repo সার্চ ফলাফল থেকে আলাদা রাখা

সাইটকে Google/Bing-এ রাখা যায়, আর একইসাথে GitHub repo-র পাতা সার্চ ফলাফল থেকে দূরে রাখা যায়। এখন যা করা আছে:

- সাইটের **প্রতিটি** `github.com/chugc/...` link (`site/android-app.html`, `site/feedback.html` — মোট ২৫টি) `rel="nofollow noopener"` বহন করে। `nofollow` মানে search engine ওই link দিয়ে repo-কে ranking/authority পাঠায় না, কিন্তু **ক্লিক ও APK download আগের মতোই কাজ করে** (rel শুধু crawler-এর জন্য, navigation ব্লক করে না)।
- হোমপেজে repo-র কোনো link নেই; sitemap-এও GitHub URL নেই। তাই repo-তে যাওয়ার একমাত্র পথ ওই দুটো পেজের nofollow লিংক।
- ✅ **নতুন commit-এর author/committer ঠিকানা** `chugc <360343432+chugc@users.noreply.github.com>` — GitHub-এর noreply, তাই আসল Gmail আর নতুন commit-এ প্রকাশ পাবে না। ⚠️ `.git/config` snapshot-এ থাকে না, তাই প্রতিটি commit-এ `git -c user.email=… -c user.name=…` দিয়ে identity ঠিক রাখুন; আর **পুরোনো ১৮টি commit-এ আসল Gmail এখনো history-তে আছে** — সেগুলো শুধু history rewrite (force-push) দিয়েই সরানো যায়, যা সব tag/release unbind করবে।
- 🔎 **ইতিমধ্যে index হওয়া পাতা** (repo, release, PR) নিজে থেকে মুছে যায় না। Google Search Console → **Removals → New request → URL prefix** এবং Brave-এ `site:github.com/chugc` দিয়ে পরীক্ষা করে দেখুন। Removal সাধারণত ~৬ মাসের জন্য কাজ করে; repo-তে বাইরের কোনো লিংক না থাকলে স্থায়ীভাবে সরে যাওয়ার সম্ভাবনা বেশি।

1. [Google Search Console](https://search.google.com/search-console/) খুলে নিজের Google অ্যাকাউন্টে **Add property → URL prefix**-এ `https://web.chugc.workers.dev/` দিন। HTML-file পদ্ধতিতে আপনার অ্যাকাউন্টের জন্য দেওয়া ফাইল লাগবে। রিপোতে থাকা `googleb7da7b15e33059e0.html` কেবল যে অ্যাকাউন্টের জন্য ইস্যু হয়েছে সেটির যাচাইয়ে কাজে লাগবে; অন্য অ্যাকাউন্টের জন্য আলাদা ফাইল লাগতে পারে। নির্দেশনা: [Google ownership verification](https://support.google.com/webmasters/answer/9008080)।
2. মালিকানা যাচাই হলে **Sitemaps**-এ `https://web.chugc.workers.dev/sitemap.xml` জমা দিন। **URL inspection** দিয়ে হোমপেজ পরীক্ষা ও প্রয়োজনে indexing request করা যায়। জমা দেওয়া সফল ও index হওয়া আলাদা বিষয়।
3. [Bing Webmaster Tools](https://www.bing.com/webmasters/) থেকে সাইট যোগ ও যাচাই করুন, অথবা আগে যাচাই করা Search Console property [import করুন](https://blogs.bing.com/webmaster/2019/9/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools/)। এরপর Sitemaps-এ একই URL জমা দিন। আগের `BingSiteAuth.xml` ফাইলও নির্দিষ্ট যাচাইয়ের জন্য; অ্যাকাউন্টে যাচাই সম্পন্ন হয়েছে কি না নিজে দেখুন।
4. নতুন পেজ যোগ করলে নির্ভুল বিষয়ভিত্তিক title ও description, canonical এবং হোম থেকে সাধারণ HTML লিংক দিন; `node --test tests/seo.test.cjs` ও sitemap check চালান। যাচাই ফাইল নিজের অ্যাকাউন্ট অনুযায়ী না বদলে সরাবেন না।

সার্চ ইঞ্জিন নিজস্ব সময়ে crawl/index করে এবং title/snippet নিজে বেছে নিতে পারে; sitemap, structured data বা indexing request থেকে ranking বা নির্দিষ্ট সময়ে উপস্থিতির নিশ্চয়তা নেই। HSC 2027-এর পূর্ণ সিলেবাস এখনো যাচাইকৃত নয়।

## লোকাল প্রিভিউ

```bash
cd site && python3 -m http.server 8000
# http://localhost:8000
```

## স্টাডি সাইটের লোগো

`site/assets/study-logo.png` এই শিক্ষার্থী-ভিত্তিক সাইটের জন্য AI দিয়ে তৈরি একটি নতুন লোগো। পুরোনো কলেজ লোগোর বই, আলো ও পাতার ধারণা থেকে অনুপ্রাণিত হলেও এটি কলেজের আনুষ্ঠানিক প্রতীক নয়।

## সরানো আবেদন পেজের পুরোনো ডেটা

আবেদন পেজ সরানো হয়েছে; পুরোনো `dabi.html`-এ শুধু অপসারণের নোটিশ থাকে যাতে Android-এর আগের বান্ডল করা কপি আপডেটে প্রতিস্থাপিত হয়। বিদ্যমান Supabase ডেটা বা অনুমতি পরিবর্তন করা হয়নি: `dabi_public_supporters` টেবিলের প্রকাশ্য নামগুলো আগের মতো পাবলিক API দিয়ে পড়া এবং নতুন রেকর্ড জমা দেওয়া সম্ভব; রোল নম্বর পাবলিক API থেকে পড়া যায় না। ডেটা বা API অনুমতি সরাতে আলাদা সিদ্ধান্ত ও পদক্ষেপ প্রয়োজন। SQL স্কিমা `supabase/migrations/`-এ আছে।

## CHUGC Study Portal — Android, Windows ও Linux

এই সাইটের **নিজস্ব** অ্যাপের ডাউনলোড: https://web.chugc.workers.dev/android-app.html । **প্রধান Android download** এখন [release-signed beta.4](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.4-android-signed): non-debuggable APK, public signer certificate, SHA-256 checksum ও source/build provenance-সহ। Windows x64 installer ও Linux x64 AppImage আগের [Full beta.2 release](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.2)-এই আছে; পুরোনো debug Android ও Full/Lite beta.1/beta.2 tags/assets/hashes অপরিবর্তিত। পুরোনো Temp app-এর লিংক নয়। বিস্তারিত: [Application releases](docs/application-releases.md), [signed Android release notes](docs/android-signed-release-notes.md)।

### Android অ্যাপ

`android/` হলো Android WebView অ্যাপের সোর্স। নিজস্ব application ID `bd.edu.chugc.studyportal` ও display name **CHUGC Study Portal**; পুরোনো `bd.edu.hsc2027` অ্যাপ overwrite করে না। অধ্যায়/স্টাডি রুটিন/১৩০-question বাংলা MCQ/ফন্ট ও ট্র্যাকার অ্যাপের সঙ্গে offline থাকে। ভিডিও, feedback, WhatsApp ও বাইরের portal-এ ইন্টারনেট লাগে। Android 6.0+ ও Android System WebView প্রয়োজন। বাইরের লিংক অন্য app/browser-এ খোলে; portal password নেওয়া হয় না।

Android Studio-তে `android/` খুলে বা JDK 17 ও Android SDK 35 দিয়ে `cd android && ./gradlew testDebugUnitTest assembleDebug` চালিয়ে APK বানানো যায়। **Build Android app** CI debug artifact তৈরি করে; unified **Package CHUGC Study Portal** workflow তিন platform পরীক্ষা করে; explicit manual `prepare_release=true` দিলে শুধু **draft prerelease** প্রস্তুত করে। অতিরিক্ত website/emulator checks দেখে maintainer প্রকাশ করেন। পুরোনো hardcoded build replay publisher সরানো হয়েছে।

প্রধান Android APK **release-signed ও non-debuggable**; owner-এর স্থায়ী key দিয়ে [পূর্ণ gated run 45046015701](https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/45046015701) source `6b62d78d10af2a75c6691d8272ef8e50619fc3e1` থেকে বানিয়েছে। Offline release-payload instrumentation, pinned signer/payload verification এবং প্রকৃত signed APK install/launch ও rejected `run-as` পাস করেছে। এটি sideloaded beta, Play Store certification নয়; Play Protect/installation warning সরার নিশ্চয়তা নেই। [Signer fingerprint, APK hash ও provenance](docs/android-signed-release-notes.md), [স্থায়ী key reuse/backup নির্দেশনা](docs/android-signing.md)। **Android setup হয়ে গেছে—নতুন key বানাবেন না; একই backed-up key রাখুন।** Private key/password কখনো Git বা chat-এ নয়; agent sandbox-এ permanent key তৈরি করা হয়নি।

**Archive-এর beta.1/beta.2 debug APK-গুলোর signer আলাদা; নতুন signed APK দিয়ে সেগুলো সরাসরি update হবে না।** পুরোনো progress রাখতে app আনইনস্টল/data clear করবেন না; পুরোনো app রেখেই অনলাইন সাইট ও feedback form ব্যবহার করা যায়। স্বয়ংক্রিয় export/migration/sync নেই। নতুন signed APK একই `bd.edu.chugc.studyportal` ID ব্যবহার করে, তাই ওই debug app-এর পাশে আলাদা install-এর দাবিও নয়।

নিজস্ব app, পুরোনো app, phone browser ও device-এর tracker আলাদা; automatic migration/sync হয় না। পুরোনো progress রাখতে পুরোনো app/data মুছবেন না। Android app uninstall/data clear করলে ওই app-এর local tracker হারাবে। User-Agent-এর পুরোনো `HSC2027App` presentation marker রাখা হয়েছে যাতে শুধু নিজের Android app-এ redundant app-download links লুকায়; এটি authentication নয়।

### অফলাইন সাইট ও আপডেট

Pages workflow প্রতিবার deploy করার সময় `scripts/offline-manifest.cjs` দিয়ে ফাইলের SHA-256 তালিকা তৈরি করে। Android অ্যাপ শুধু মূল HTTPS সাইট থেকে ওই তালিকা ও ফাইল ডাউনলোড করে; সম্পূর্ণ সেটের আকার ও প্রতিটি hash যাচাইয়ের পরই ব্যবহারকারীকে নতুন তথ্য চালু করার বোতাম দেখায়। সংযোগ বা যাচাই ব্যর্থ হলে পুরোনো সম্পূর্ণ কপি চালু থাকে। নতুন build-এ remote update `https://web.chugc.workers.dev/` থেকে আসে; অন্তর্নির্মিত এবং হালনাগাদ পেজ ইচ্ছাকৃতভাবে একই পুরোনো intercepted offline `https://hsc2027.de5.net` origin ব্যবহার করে, যাতে একই ইনস্টলেশনের স্থানীয় tracker storage থাকে; কোনো গোপন key অ্যাপে রাখা হয় না। ভিন্ন signing key হলে সরাসরি app update হবে না; পুরোনো progress রাখতে app আনইনস্টল বা data clear করবেন না। পুরোনো app রেখেই অনলাইন সাইট ব্যবহার করতে পারেন।

## Windows ও Linux ডেস্কটপ অ্যাপ (beta)

`desktop/` ফোল্ডারে Electron-এর মাধ্যমে একই ওয়েবসাইটের একটি offline snapshot প্যাকেজ করা হয়। Windows x64-এর জন্য NSIS installer এবং Linux x86_64-এর জন্য AppImage তৈরি হয়। ব্যবহারকারীর tracker তথ্য অ্যাপের নিজস্ব স্থানীয় storage-এ থাকে; ওয়েবসাইট বা অন্য ডিভাইসের সঙ্গে সিঙ্ক হয় না। সাইট পরিবর্তিত হলে নতুন অ্যাপ build দরকার; automatic update নেই। ভিডিও, বাইরের ওয়েব লিংক ও WhatsApp-এর জন্য ইন্টারনেট প্রয়োজন; নতুন snapshot-এ বাংলা ফন্ট স্থানীয়ভাবে থাকে।

```bash
cd desktop
npm ci
npm start
npm run dist:linux  # Linux-এ
npm run dist:win    # Windows-এ
```

Linux AppImage-এ `chmod +x <file>.AppImage` করে চালাতে হয়; কিছু distribution-এ FUSE লাগতে পারে। Windows build unsigned, তাই SmartScreen সতর্ক করতে পারে। শুধু বিশ্বস্ত উৎস থেকে ডাউনলোড করে প্রকাশিত SHA-256 মিলিয়ে নিন। ইনস্টলার স্থানীয় app data মুছে দেয় না, কিন্তু ব্যবহারকারী নিজে app data সরালে tracker হারাবে। `desktop.yml` CI দুই OS-এ offline navigation, tracker, তিন বিভাগের routine ও ১৩০-question quiz পরীক্ষা করে installer তৈরি করে। আলাদা `app-release.yml` workflow তিন platform-এর version/identity মেলানো package, checksum ও build provenance দিয়ে draft release প্রস্তুত করে; review ছাড়া public publish হয় না। Desktop app ID `bd.edu.chugc.studyportal.desktop`; পুরোনো app-এর data আলাদা থাকে।

### বিশ্বস্ত Windows code signing (প্রস্তুত ব্যবস্থা)

**Windows Full/Lite এবং Linux কীভাবে sign করবেন:** [আলাদা ধাপে-ধাপে নির্দেশনা](docs/desktop-signing.md)। Android key অন্য platform-এর জন্য নয়। Windows Lite ও Linux signing এখনো integrate/publish করা হয়নি; Windows provider-এর public নাম/key type জানা দরকার, private material নয়।

বর্তমান প্রকাশিত Windows beta এখনো **unsigned**; শুধু workflow যোগ হলেই এটি signed হয় না। একটি Windows-এ বিশ্বাসযোগ্য **code-signing certificate**, তার private key-সহ password-protected PFX এবং certificate-এর SHA-1 thumbprint প্রয়োজন। এটি কেবল এমন certificate/provider-এর জন্য যেটি নীতিমালা মেনে PFX export অনুমতি দেয়; অনেক বর্তমান CA certificate-এর private key hardware token বা cloud HSM-এ non-exportable থাকে। সেক্ষেত্রে ওই provider-এর supported HSM/cloud signing integration আলাদাভাবে তৈরি করতে হবে; key export করতে বাধ্য করা যাবে না। Linux AppImage এই Windows Authenticode প্রক্রিয়ায় signed হয় না।

1. GitHub repository Settings → Environments-এ `windows-signing` environment আগে তৈরি করুন, deployment শুধু `main`-এ সীমিত করুন এবং সম্ভব হলে required reviewer অনুমোদন দিন। Secrets-এ শুধু environment-এর মাধ্যমে access দিন। Branch protection ও বিশ্বস্ত maintainer review চালু রাখুন।
2. ওই environment-এর secrets হিসেবে `WINDOWS_SIGNING_PFX_BASE64` (সম্পূর্ণ PFX-এর single-line base64) ও `WINDOWS_SIGNING_PFX_PASSWORD` দিন। Environment variable `WINDOWS_SIGNING_CERT_SHA1`-এ ঠিক ৪০টি hex অক্ষরের public certificate thumbprint দিন। কখনো private key-সহ PFX, password বা secret-এর মান চ্যাট, লগ বা Git-এ দেবেন না; public certificate/thumbprint secret নয়। Repository/environment পরিচালনার অনুমতি শুধু বিশ্বস্ত ব্যক্তিদের দিন।
3. Actions → **Sign Windows desktop beta** workflow `main` থেকে চালান। সাইনিং শুধু ওই protected environment-এ চলে। Secrets না থাকলে, PFX/ thumbprint না মিললে, signature বিশ্বস্ত না হলে বা timestamp না থাকলে build ব্যর্থ হয়। Installer ও bundled app দুটির স্বাক্ষর যাচাই এবং offline smoke test পাস করার পরেই artifact তৈরি হবে। প্রথমে publish না করে artifact পরীক্ষা করুন।
4. প্রকাশ করতে workflow-তে `publish_signed_beta` নির্বাচন করলে versioned আলাদা prerelease `study-portal-v<version>-windows-signed` তৈরি হবে; বিদ্যমান unsigned release পরিবর্তিত হয় না। Tag আগে থেকে থাকলে workflow সেটি overwrite করে না। Signature থাকা মানেই SmartScreen-এর কোনো সতর্কতা থাকবে না, এমন নিশ্চয়তা নেই।

CI-তে আলাদা temporary self-signed certificate দিয়ে signing পথ পরীক্ষা হয়; সেটি অবিশ্বস্ত, শুধু পরীক্ষার জন্য এবং কোনো release artifact-এ যায় না। Secret থাকা job-এ CI dependencies-ও key ব্যবহারের সুযোগ পায়; সেই কারণে workflow, lockfile ও dependencies বদল সর্বদা review করুন।

### ছোট system-library Lite অ্যাপ (আলাদা beta)

পূর্ণ অ্যাপের পাশাপাশি **CHUGC Study Portal Lite 1.0.0-beta.2**: [নিজস্ব Lite release](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-lite-v1.0.0-beta.2), [ডাউনলোড ও dependency](https://web.chugc.workers.dev/android-app.html#lite-download)। নতুন feedback-সহ beta.2 যোগ হয়েছে; আগের Full ও Lite beta.1 release/tag/bytes অপরিবর্তিত। Lite-এ Chromium/Electron বা ব্যক্তিগত framework runtime bundle হয় না; archive ছোট হলেও missing system dependency download ও install space বড় হতে পারে। RAM কম হওয়ার নিশ্চয়তা নয়।

- **Windows 10 1903+ / Windows 11 x64:** OS-এর .NET Framework 4.8+ ও shared Edge WebView2 Runtime। .NET 10 Desktop Runtime লাগে না। WebView2 অনুপস্থিত হলে আলাদা official install প্রয়োজন। ZIP পুরো extract করে `CHUGC-Study-Portal-Lite.exe` চালান। Unsigned beta/SmartScreen সতর্কতা প্রযোজ্য। Virtual-host mapping থেকে স্থানীয় snapshot চলে; Windows-এ HTTP server/admin access লাগে না।
- **Ubuntu 24.04 / Debian 12+ compatible .deb:** Python 3.9+, PyGObject, GTK 3 ও WebKitGTK 4.1 (2.40+)। Ubuntu 24.04 x86_64-এ installed-app GUI পরীক্ষা; `Architecture: all` সব distro/CPU পরীক্ষার দাবি নয়। `sudo apt install ./CHUGC-Study-Portal-Lite-1.0.0-beta.2-linux.deb` missing dependency resolve করবে। শুধু public bundled files-এর server `127.0.0.1:19829`-এ; port occupied হলে startup বন্ধ হয়। Root বা sandbox-disable দরকার নেই।

দুটোতে বাংলা fonts, tracker, তিন study plan ও ১৩০-question MCQ/worksheet offline থাকে। Profile full app/browser/পুরোনো Lite থেকে আলাদা; automatic migration/sync/update নেই। পুরোনো progress রাখতে আগের app/data রাখুন। Windows profile `%LOCALAPPDATA%\CHUGCStudyPortalLite`, Linux `$XDG_DATA_HOME/chugc-study-portal-lite`।

Build: Windows-এ `pwsh desktop-lite/windows/build.ps1`; Linux-এ `desktop-lite/linux/build-deb.sh`। `desktop-lite.yml` দুই আসল package install/extract করে offline quiz, routines, tracker/theme এবং **process restart-এর পর persistence** পরীক্ষা করে। Manual `prepare_release=true` কেবল draft প্রস্তুত করে; public publication আলাদাভাবে review করতে হয়। SHA-256, measured byte sizes, exact source/run ও system-engine versions release metadata-তে থাকে। [বিস্তারিত build/security/release নির্দেশনা](docs/lite-applications.md)।

### মতামত ও নিরাপত্তা রিপোর্ট

হোমপেজের **মতামত জানাও** অংশ বা পেজের ফুটার থেকে সাইট ও Full/Lite অ্যাপের ফর্ম খোলে। GitHub লগইন ছাড়াই বিষয়/বিবরণ পাঠানো যায়; গ্রহণের নিশ্চিত বার্তা মানে Dabi-র নতুন private `study_feedback_queue`-তে রাখা হয়েছে, Issue তখনই তৈরি হয়ে গেছে নয়। এই রিপোর নির্দিষ্ট main workflow প্রায় **১৫ মিনিট অন্তর** সর্বোচ্চ পাঁচটি pending item এই রিপোর [প্রকাশ্য Issue](https://github.com/chugc/Web-Linked-Structure/issues)-এ দেয়; GitHub-এর বিলম্ব/নিষ্ক্রিয়তায় বেশি সময় লাগতে পারে। ইন্টারনেট ও JavaScript লাগে; no-JS fallback-এ GitHub login প্রয়োজন।

Issue **সবার জন্য প্রকাশ্য**—ফোন/রোল/পাসওয়ার্ড/ব্যক্তিগত তথ্য বা নিরাপত্তার দুর্বলতা লিখবেন না। পুরো CHUGC সাইট ও অ্যাপ মিলিয়ে ঘণ্টায় সর্বোচ্চ **৫টি** গ্রহণ হয়; এটি সম্পূর্ণ anti-spam নয়। ব্যর্থতা/429-এ লেখা থাকে, pending অবস্থায় duplicate submit বন্ধ, আর পাঠানোর সময় লেখা বদলালে success-এও নতুন লেখা মুছে না। সংযোগ বিচ্ছিন্ন হলে গৃহীত হয়েছে কি না অনিশ্চিত হতে পারে; form আবার পাঠালে duplicate হতে পারে। Worker-এর stable UUID marker প্রকাশের পরে mark ব্যর্থ হলেও পুনরায় Issue তৈরি কমায়।

নতুন endpoint `study-feedback`, queue/RPC, advisory lock, OIDC audience ও repo-scoped worker **Temp-এর পুরোনো service থেকে আলাদা**। শুধু এই রিপোর যাচাইকৃত signed main workflow নতুন private queue পড়তে/mark করতে পারে; anon/authenticated নয়। GitHub token browser বা Supabase-এ যায় না। Temp-এর function/queue/worker/পুরোনো records অপরিবর্তিত; পুরোনো beta.1 bundled form এখনও পুরোনো পথ ব্যবহার করতে পারে। নতুন নিজস্ব feedback-এর জন্য **Full/Lite beta.2** বা বর্তমান সাইট ব্যবহার করুন; আগের release assets overwrite হয়নি। Tracker/quiz উত্তর সংগ্রহ করা হয় না; queue retention/অপব্যবহার owner-কে পর্যবেক্ষণ করতে হয়।

নিরাপত্তার দুর্বলতা পাবলিক ফর্ম/Issue নয়, [আগের সক্রিয় private vulnerability report](https://github.com/numb-netizen/Temp/security/advisories/new)-এ জানান (GitHub login প্রয়োজন)। [SECURITY.md](SECURITY.md), [feedback architecture/deployment/validation](docs/feedback-worker.md)-এ privacy, exact OIDC, পৃথক cron, native mock/offline পরীক্ষা ও পুরোনো duplicate-workflow repair-এর ইতিহাস আছে। পরীক্ষার জন্য production feedback/Issue তৈরি করা হয় না।

## ⚠️ ব্যবহারের অনুমতি — কঠোর নিষেধাজ্ঞা

এই রিপো ও ভেতরের সব কিছু (সাইট, HTML পেজ, CSS/JS, রুটিন, MCQ ও উত্তর, প্রশ্নের শিট, ট্র্যাকার, Android/Windows/Linux অ্যাপের কোড, বিল্ড স্ক্রিপ্ট, ডকুমেন্টেশন এবং proiektের নাম/লোগো) **কপিরাইট সংরক্ষিত**। পূর্ণ শর্ত [LICENSE](LICENSE)-এ; সারমর্ম:

**নিষিদ্ধ (লিখিত অনুমতি ছাড়া):**

| ❌ করা যাবে না |
|---|
| কপি, download, mirror, fork, আর্কাইভ বা পুনরুৎপাদন |
| পুনঃপ্রকাশ, redistribution, sub-license বা বিক্রি |
| পরিবর্তন, অনুবাদ, port বা derivative কাজ |
| **নিজের নাম/ব্র্যান্ড/ডোমেইন/package name/identity-তে প্রকাশ বা deploy** |
| **ওয়েবসাইট/অ্যাপ/সার্ভিস হিসেবে চালানো** (বিনামূল্যেও নয়) |
| নিজের কাজ বলে চালিয়ে দেওয়া, বা copyright/credit/origin মুছে ফেলা |
| proiektের নাম/লোগো ব্যবহার করে ভুল endorsement বোঝানো |

**অনুমোদিত:**

| ✅ |
|---|
| কপিরাইট ধারকরা নিজের নামে ও নিজের অ্যাকাউন্টে |
| একজন শিক্ষার্থীর ব্যক্তিগত, অ-প্রকাশ্য অফলাইন পড়া (পুনঃপ্রকাশ ছাড়া) |
| যে ব্যবহার আইনত বাদ দেওয়া যায় না (fair use/dealing) |

লোকজন দেখতে পায় বলেই ব্যবহারের অনুমতি হয় না — **public visibility কোনো licence নয়**। GitHub-এ fork করলেও উল্লেখিত কোনো ব্যবহারের অনুমতি মেলে না। অননুমোদিত প্রকাশ্য কপি, deployment ও অ্যাপ সরিয়ে নেওয়ার অধিকার কপিরাইট ধারকরা সংরক্ষণ করেন।

বাংলা ফন্ট (SIL OFL 1.1) ও WebView2 SDK-র নিজস্ব শর্ত প্রযোজ্য — সেগুলো এই নিষেধাজ্ঞার বাইরে।

### HSC 2027 পাঠ্যসূচি যাচাইয়ের অবস্থা

সাইটের অধ্যায় চেকলিস্ট এখনো বাছাই করা পুরোনো প্রস্তুতির বিষয়, পূর্ণ বা যাচাইকৃত HSC 2027 সিলেবাস নয়। বিদ্যমান পত্রের লেবেলগুলিও পরীক্ষা বাকি; ট্র্যাকারের শতাংশ কেবল দৃশ্যমান পুরোনো তালিকার জন্য। বাংলা ২য় পত্রে ব্যবহারকারীর দেওয়া সূচির ছবির নির্বাচিত বিষয় ও শুধু সেগুলোর অগ্রগতি দেখানো হয়; ছবিগুলো সরকারি পূর্ণ পাঠ্যসূচির প্রমাণ নয়। ইংরেজি ২য় পত্রে যাচাই শেষ না হওয়া পর্যন্ত অনুমানভিত্তিক তালিকা বা শতাংশ দেখানো হয় না। ২০২৫–২৬ শিক্ষাবর্ষের অফিসিয়াল সূত্র, বিষয়ভিত্তিক ঘাটতি ও নিরাপদ key migration-এর পরিকল্পনা: [পাঠ্যসূচি যাচাই প্রতিবেদন](docs/syllabus-verification.md)।
