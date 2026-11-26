# CHUGC Study Portal Lite {{VERSION}}

Full-এর পাশাপাশি সাইট sync ও feedback-সহ **Lite {{VERSION}}**। আগের Full ও Lite beta.1/beta.2 releases অপরিবর্তিত আছে। এটি আলাদা ছোট **system-WebView** বিকল্প; Electron, Chromium বা ব্যক্তিগত .NET runtime bundle করা হয়নি।

| প্যাকেজ | ডাউনলোড | প্রকৃত archive-এর মাপ |
| --- | --- | --- |
{{SIZE_TABLE}}

## Windows x64

- **Windows 10 version 1903+ / Windows 11**, **.NET Framework 4.8+** ও **Microsoft Edge WebView2 Runtime** প্রয়োজন। এই Windows সংস্করণে Framework 4.8 OS component; WebView2 সাধারণত Windows 11 ও অনেক Windows 10-এ থাকে, কিন্তু সব পরিবর্তিত/পুরোনো installation-এ নিশ্চিত নয়। অনুপস্থিত হলে Microsoft-এর official source থেকে আলাদা install লাগবে; অ্যাপ কিছু স্বয়ংক্রিয়ভাবে download/install করে না। **.NET 10 Desktop Runtime প্রয়োজন নেই।**
- ZIP-এর **সব ফাইল extract** করে `CHUGC-Study-Portal-Lite.exe` চালান। Administrator access বা loopback server প্রয়োজন নেই। WebView2 virtual-host mapping থেকে bundled পেজ চলে—`https://chugc.cc.cd/` এখানে স্থানীয় snapshot, live page fetch নয়।
- **Unsigned beta**; SmartScreen সতর্ক করতে পারে। SHA-256 যাচাই করুন; Windows security বন্ধ করবেন না। ARM/32-bit native Windows build নয়।

## Linux

- `.deb`: **Ubuntu 24.04 / Debian 12+ compatible system**, Python 3.9+, PyGObject, GTK 3 ও **WebKitGTK 4.1 (2.40+)**। Ubuntu 24.04 x86_64-এ installed-package GUI test হয়েছে। Package-এর `Architecture: all` মানে Python/assets architecture-independent; প্রতিটি Linux distribution/CPU-তে test করা হয়েছে—এমন দাবি নয়।
- `sudo apt install ./CHUGC-Study-Portal-Lite-{{VERSION}}-linux.deb` দিয়ে install, তারপর menu বা terminal-এ `chugc-study-portal-lite`। `.deb` অন্য distribution-এ সরাসরি install হয় না। Dependencies না থাকলে apt ইন্টারনেট থেকে বড় অতিরিক্ত download/install করতে পারে।
- শুধু public bundled static files-এর জন্য `127.0.0.1:19829`-এ server; LAN-এ bind নয়, directory listing/write API নেই। Port occupied থাকলে নিরাপদে startup বন্ধ হয়। Root হিসেবে চালাবেন না, browser sandbox বন্ধ করবেন না।

## কাজ, offline ও তথ্য

- স্থানীয় বাংলা fonts, অধ্যায়ের tracker, বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষার তিন routine, **১৩০ প্রশ্নের বাংলা MCQ** ও worksheet offline কাজ করে। MCQ start/answer/submit/review, সাত দিনের প্রতিটি routine, পৃষ্ঠা বদল ও process restart-এর পর tracker/theme persistence—দুই OS-এর **আসল packaged app**-এ পরীক্ষা হয়েছে। `TEST-RESULTS.json`-এ ব্যবহৃত system-engine version ও ফল আছে। এটি beta smoke/regression পরীক্ষা, সব OS/hardware-এ নিশ্চয়তা নয়।
- ভিডিও, feedback, college portal, WhatsApp ও external links-এর জন্য internet প্রয়োজন। Portal credentials অ্যাপ নেয় না। External page সাধারণ browser-এ; permissions deny, কোনো native JS bridge বা analytics/account যোগ হয়নি।
- Lite, full app, Android, পুরোনো HSC Lite ও browser-এর profile **আলাদা**। Automatic progress migration/sync নেই; পুরোনো progress রাখতে পুরোনো app/data মুছবেন না। Lite profile clear করলে নিজের স্থানীয় progress হারাবে।
- নতুন site content-এর জন্য অনলাইনে `https://web.chugc.workers.dev/` থেকে `offline-manifest.json` ও প্রতিটি ফাইলের SHA-256 hash যাচাই করে নিরাপদে site update নেওয়া যায়; binary auto-update নেই। **ছোট archive মানেই dependencies-সহ মোট install size ছোট বা RAM কম—এমন নিশ্চয়তা নয়।**

## সাইট ও অ্যাপের নিজস্ব feedback

`feedback.html`-এ বিষয় ও বিবরণ পাঠালে GitHub account ছাড়াই গ্রহণের চেষ্টা হয়। **লেখা এই রিপোর public GitHub Issue হবে**—ব্যক্তিগত তথ্য, ফোন/রোল/পাসওয়ার্ড বা নিরাপত্তার দুর্বলতা দেবেন না। অ্যাপ হলে Full/Lite, version ও OS জানান। ইন্টারনেট ও JavaScript লাগে; পুরো CHUGC সাইট/অ্যাপ মিলিয়ে ঘণ্টায় ৫টি গ্রহণ হয়। Issue delivery সাধারণত ১৫ মিনিট অন্তর, GitHub বিলম্ব হতে পারে। Offline/ব্যর্থতায় লেখা থাকে; acknowledgement হারালে আবার পাঠানোয় duplicate হতে পারে। নিরাপত্তা রিপোর্ট শুধু https://github.com/numb-netizen/Temp/security/advisories/new (একই মালিকের আগে থেকে সক্রিয় Temp private পথ; login প্রয়োজন)।

নতুন private `study_feedback_queue`/`study-feedback` service ও এই রিপোর exact signed main worker ব্যবহৃত; Temp-এর পুরোনো queue/function/records/worker অপরিবর্তিত। পুরোনো beta.1 bundled form পুরোনো Temp পথে যেতে পারে—এই নতুন {{VERSION}} বা https://web.chugc.workers.dev/feedback.html ব্যবহার করুন। Native smoke-এ real network-blocked offline request ও **mocked** accepted/quota/server/network failure পরীক্ষা হয়; production test Issue/submission নয়। Tracker/quiz উত্তর বা credentials পাঠানো হয় না।

## যাচাই ও উৎস

`SHA256SUMS.txt` দুই package এবং public metadata-এর hash রাখে। `BUILD-INFO.json`-এ প্রকৃত byte size, exact source/run ও runtime requirements। `START-HERE.txt`-এ install/data নির্দেশনা। Windows ZIP-এর WebView2 SDK adapter/loader ছাড়া browser engine ও framework runtime বিতরণ করা হয়নি; `COPYRIGHT.txt`, SDK license এবং bundled fonts-এর license সঙ্গে আছে।

- Source commit: [`{{SOURCE_SHA}}`](https://github.com/chugc/Web-Linked-Structure/commit/{{SOURCE_SHA}})
- Build and native tests: {{RUN_URL}}
- এই immutable prerelease: {{RELEASE_URL}}
- Download page: https://web.chugc.workers.dev/android-app.html#lite-download
- Full desktop apps / পুরোনো debug Android (পৃথক {{VERSION}}): https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v{{VERSION}}
- প্রধান signed Android (পৃথক, Lite signing নয়): https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.4-android-signed
- আগের Lite beta.1 / beta.2 (অপরিবর্তিত): https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-lite-v1.0.0-beta.2
