# CHUGC Study Portal 1.0.0-beta.6 — Android release-signed beta

Android-এর প্রধান download এখন **স্থায়ী maintainer key দিয়ে release-signed, non-debuggable APK**। এটি এখনো sideloaded beta—কলেজের আনুষ্ঠানিক app, Play Store publication/certification বা security audit নয়। Signing-এর পরও Play Protect/unknown-source/installation warning আসতে পারে; security বন্ধ করবেন না।

## এই সংস্করণে কী বদলেছে

- **সাইটের আপডেট আর বাটন ছাড়াই আসে।** আগে manifest মিললে "নতুন তথ্য এসেছে · চাপো" বাটন দেখাতো; beta.6 থেকে hash-যাচাই করা snapshot পরের রিফ্রেশেই নিজে থেকে চালু হয়, আর ব্যর্থ হলে তবেই একটা retry বাটন আসে।
- **শুধু বদলানো ফাইল নামে।** আগের snapshot-এর byte-মিল থাকা ফাইল নতুন staging-এ কপি হয় (`carryOver`), তাই একটা নোটিশ বদলালে কয়েক KB, পুরো ৫.৩ MB নয়। কপি করা বাইটও SHA-256 দিয়ে যাচাই হয়।
- **অ্যাপে ফিরলেই যাচাই,** সাথে ৬০ সেকেন্ড পরে আরেকবার।
- ২০২৬/৭৭ কলেজ বিজ্ঞপ্তি (০১–০৮ ডিসেম্বর শ্রেণি বন্ধ) সহ সর্বশেষ site content বান্ডল করা।

## ডাউনলোড ও যাচাই

- [Android release APK](https://github.com/chugc/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.6-android-signed/CHUGC-Study-Portal-1.0.0-beta.6-android-release.apk) — **13,318,927 bytes**, Android 6.0+ / Android System WebView।
- [SHA256SUMS.txt](https://github.com/chugc/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.6-android-signed/SHA256SUMS.txt), [ANDROID-VERIFICATION.txt](https://github.com/chugc/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.6-android-signed/ANDROID-VERIFICATION.txt), [public certificate](https://github.com/chugc/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.6-android-signed/ANDROID-SIGNING-CERT.der), [BUILD-INFO.json](https://github.com/chugc/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.6-android-signed/BUILD-INFO.json)। Private key/password বা instrumentation APK প্রকাশ করা হয়নি।
- Application ID: `bd.edu.chugc.studyportal`; version `1.0.0-beta.6` (beta.5-এর versionCode `5`-এর পরের `6`), minSdk 23।

APK SHA-256:

```text
aa2b6abd3b70cea9688e6c39284aff02180d316373bdf211d6b7a24591e96b31
```

Public signing-certificate SHA-256 (file checksum নয়):

```text
b272f92a219ddaa5e9e3b9fc25a5a3d8544080e4bb381e0c7bbe858d301a8fc8
```

APK hash সঠিক file bytes চেনে; certificate fingerprint signer চেনে। এই fingerprint **beta.2 ও beta.4 signed release-ের সঙ্গে হুবহু একই**—অর্থাৎ একই backed-up key ব্যবহৃত হয়েছে, নতুন key তৈরি হয়নি। পরিচিত owner-controlled publication-এর fingerprint-এর সঙ্গে মিলিয়ে নিন—শুধু একই download-এর key/manifest পাওয়া নিজে থেকে owner identity-এর প্রমাণ নয়। Android SDK tools থাকলে `apksigner verify --verbose --print-certs <downloaded.apk>` দিয়ে signer যাচাই করা যায়। পরের signed release-এ একই স্থায়ী key রাখতে হবে।

## উৎস ও পরীক্ষার প্রমাণ

- Exact source: [`165e4ff241d33cabc8b0612164f075db2564f506`](https://github.com/chugc/Web-Linked-Structure/commit/165e4ff241d33cabc8b0612164f075db2564f506)।
- Producing workflow: [47298071022](https://github.com/chugc/Web-Linked-Structure/actions/runs/47298071022); `check`, `release-test`, `sign`, `install`, `draft` সব পাস। এটি আগের artifact থেকে metadata মেশানো নয়; ওই source/key দিয়ে পূর্ণ gated run-এর ফল।
- Unsigned non-debuggable release payload-এ disposable test key দিয়ে offline emulator instrumentation: বাংলা fonts/pages, tracker, তিন বিভাগের routine, ১৩০-question quiz ও mock/offline feedback। Production feedback test submission নয়।
- Protected manual-main job: tested payload অপরিবর্তিত, expected persistent certificate pin, v1+v2 signatures, zip alignment, package/version এবং non-debuggable/non-testOnly manifest যাচাই। Tested unsigned APK-এর SHA-256 `08f5cccfe692d24715c490dd9ad3e02295c1822c6e4793408f90d40e560087d7`, signing-এর পর payload hash `f9e3d279d94fa3c883aebfaf185d7b769e30d112152f0a27f85536c999d175c4`।
- Key-less job: **প্রকৃত signed APK** আবার verify করে offline install/launch এবং `run-as` debugging নিষিদ্ধ থাকা পরীক্ষা করেছে। এটি পূর্বের পূর্ণ payload instrumentation-এর বদলি নয়।
- Public release asset digests/size GitHub API-র `asset.digest` (sha256) ও `size`-এর সঙ্গে মিলিয়ে নথিভুক্ত; পাঁচটি asset-ই checksum-এ মিলেছে। Agent sandbox-এ asset-download host সীমাবদ্ধ থাকায় আলাদা local APK verification চালানো হয়নি; cryptographic/payload/native verification উপরের CI gates-এ হয়েছে।

## পুরোনো Android app/data — গুরুত্বপূর্ণ

**আগের beta.1/beta.2/beta.3 debug APK-গুলোর signing certificate আলাদা। নতুন signed APK দিয়ে সেগুলো সরাসরি update করা যাবে না। পুরোনো progress রাখতে app আনইনস্টল বা data clear করবেন না।** একই application ID; ওই debug app-এর পাশে এই release app আলাদাভাবে install করার দাবিও করা হচ্ছে না।

পুরোনো app রেখে [অনলাইন সাইট](https://chugc.bond/) বা [বর্তমান feedback form](https://chugc.bond/feedback.html) ব্যবহার করতে পারেন। Automatic export, migration, sync বা old-key recovery নেই; Android-এর signature update checks bypass করা হয়নি। পুরোনো `bd.edu.hsc2027` app-এর identity অবশ্য আলাদা, তার data-ও আলাদা থাকে।

## বৈশিষ্ট্য, feedback ও অন্য platform

Bundled পেজ, বাংলা fonts, ১৩০ MCQ, তিন routine ও local tracker অফলাইনে থাকে। Site-content update হলে সম্পূর্ণ hash-যাচাই ও ব্যবহারকারীর সম্মতির নিয়ম থাকে; APK/binary auto-update নয়। Video, external portal, WhatsApp ও feedback-এ internet লাগে। কোনো portal password নেওয়া হয় না।

সাধারণ সমস্যা [feedback form](https://chugc.bond/feedback.html)-এ পাঠানো যায়, GitHub account লাগে না; লেখা **এই রিপোর public Issue হবে**। ব্যক্তিগত তথ্য/security vulnerability নয়। পুরো সাইট/apps মিলিয়ে ঘণ্টায় পাঁচটি; queue-তে গ্রহণ মানেই Issue তখনই প্রকাশ নয়। Private security report: [একই owner-এর সক্রিয় security-only route](https://github.com/numb-netizen/Temp/security/advisories/new), এই project/version উল্লেখ করুন।

- [সব platform-এর download page](https://chugc.bond/android-app.html)
- [Windows/Linux Full beta.5](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.6)
- [Windows/Linux Lite beta.5](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-lite-v1.0.0-beta.6)
- [Windows ও Linux signing নির্দেশনা](https://github.com/chugc/Web-Linked-Structure/blob/main/docs/desktop-signing.md)

এই Android signature Windows/Linux-কে sign করে না। Windows Full/Lite এখনো unsigned; Linux package-এ এই কাজের মাধ্যমে নতুন signature যোগ হয়নি। Lite-এর shared-library requirements ও download বনাম total-install-size/RAM caveat অপরিবর্তিত। নতুন **পৃথক** `study-portal-v1.0.0-beta.6-android-signed` prerelease; পুরোনো Full/Lite beta.1/beta.2/beta.3 tags, assets, hashes বা release notes overwrite করা হয়নি।
