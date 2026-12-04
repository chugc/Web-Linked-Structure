# CGC Study Platform: Android, Windows ও Linux

প্রধান **Android release-signed beta**: [`study-portal-v1.0.0-beta.6-android-signed`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.6-android-signed)। Windows/Linux Full এবং পুরোনো debug Android আছে [`study-portal-v1.0.0-beta.4`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.4)-এ (আগের `study-portal-v1.0.0-beta.2` অপরিবর্তিত); Lite-এর release আলাদা। সাধারণ ব্যবহারকারীর ডাউনলোড পেজ: https://chugc.bond/android-app.html । ঐতিহাসিক পেজের filename রাখা হয়েছে যাতে বিদ্যমান navigation/deep link না ভাঙে।

## প্যাকেজ ও পরিচয়

| Platform | Package | Application identity |
| --- | --- | --- |
| Android 6.0+ (প্রধান, signed) | `CHUGC-Study-Portal-1.0.0-beta.6-android-release.apk` (**বর্তমানে প্রকাশিত**) | `bd.edu.chugc.studyportal` |
| পুরোনো Android archive (debug) | `CGC-Study-Platform-1.0.0-beta.7-android-debug.apk` | একই ID, **ভিন্ন signing key** |
| Windows 10/11 x64 | `CGC-Study-Platform-1.0.0-beta.7-windows-x64-setup.exe` | Electron app ID `bd.edu.chugc.studyportal.desktop` |
| Linux x86_64 | `CGC-Study-Platform-1.0.0-beta.7-linux-x86_64.AppImage` | executable `cgc-study-platform` |

Android namespace/source package ইচ্ছাকৃতভাবে `bd.edu.hsc2027`-তেই আছে; installable application ID আলাদা। আগে ডাউনলোড করা Temp/HSC 2027 app overwrite হয় না। নতুন app, পুরোনো app, browser ও device-এর tracker আলাদা; automatic migration/sync নেই। পুরোনো তথ্য রাখতে পুরোনো app/data মুছবেন না। Tracker-এর বিদ্যমান `hsc2027:*` keys ও site-এর quiz/রুটিন অপরিবর্তিত।

পূর্ণ Windows installer ও Linux AppImage-এ Chromium/Electron bundle করা হয়; আলাদা .NET বা WebView2 Runtime লাগে না। নতুন beta.3/beta.4-তে এই রিপোর নিজস্ব feedback form ও SHA-256 site sync আছে; পুরোনো beta.1/beta.2 release ও তার bytes অপরিবর্তিত। পাশাপাশি `desktop-lite/`-এর **আলাদা ছোট system-library সংস্করণ** [`study-portal-lite-v1.0.0-beta.4`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-lite-v1.0.0-beta.4) Windows x64 ZIP / Linux .deb দেয়; তার prerequisites, testing ও publication আলাদা: [Lite নির্দেশনা](lite-applications.md)। ARM desktop native build দাবি করা হচ্ছে না।

## Beta signing ও নিরাপত্তা

- প্রধান Android APK **release-signed ও non-debuggable**; owner-এর persistent key provision সম্পূর্ণ। এটি sideloaded beta, Play Store certification নয়; Play Protect/installation warning সরার নিশ্চয়তা নেই। [Public fingerprint, APK checksum ও exact provenance](android-signed-release-notes.md)।
- [স্থায়ী Android signing workflow](android-signing.md)-এর producing [run 45046015701](https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/45046015701) exact source `6b62d78d10af2a75c6691d8272ef8e50619fc3e1` থেকে offline release-payload instrumentation, pinned signature/payload এবং actual signed APK install/launch/rejected-run-as পাস করেছে। নতুন permanent key নয়—পরের release-এ একই backed-up key reuse করুন।
- **Archive-এর debug-signed/debuggable beta.1/beta.2 APK-এর key আলাদা; নতুন release-signed APK দিয়ে সেগুলো সরাসরি update হবে না।** একই application ID বলে পাশে আলাদা install-এর দাবিও নয়। পুরোনো progress রাখতে app আনইনস্টল/data clear করবেন না; পুরোনো app রেখেই সাইট/feedback ব্যবহার করুন। Automatic export/migration/sync নেই। পুরোনো tags/assets/hashes বদলানো হয়নি।
- Windows build **unsigned**; SmartScreen সতর্ক করতে পারে। CI-র throwaway signing certificate শুধু পরীক্ষার জন্য, release-এ যায় না। বিশ্বস্ত production certificate ছাড়া signed দাবি করা হয় না। Protected `windows-signing` workflow-র নিরাপত্তা শর্ত অপরিবর্তিত; Full/Lite ও Linux-এর করণীয় [Desktop signing নির্দেশনা](desktop-signing.md)-এ। Android key এগুলো sign করে না।
- Linux AppImage চালাতে distro-উপযোগী system libraries/FUSE/sandbox support লাগতে পারে। Root বা `--no-sandbox` ব্যবহারকারীর নির্দেশনা নয়; headless CI-র sandbox flag শুধু isolated test runner-এর জন্য।
- App navigation শুধু bundled pages-কে privileged renderer-এ রাখে। Desktop-এ Node integration বন্ধ, context isolation ও sandbox চালু; permissions deny থাকে। বাইরের portal/video/browser link-এ app privilege দেওয়া হয় না। কোনো analytics/account/student-data collection যোগ হয়নি। Feedback-এর পৃথক private queue কেবল ব্যবহারকারীর পাঠানো public Issue-এর লেখা রাখে; [feedback নির্দেশনা](feedback-worker.md) দেখুন।

## Release contract ও build

`data/app-release.json` native build/version/ID ও পুরোনো তিন-platform Full/debug packaging contract; তার debug filename/tag বদলে পুরোনো bytes-কে signed বলা যাবে না। **প্রধান signed Android publication আলাদা** `data/android-signed-release.json`-এ: reviewed exact source/run/release ID, public certificate fingerprint, পাঁচটি public asset-এর GitHub-reported size/digest। এটি private signing-এর input নয় এবং ভবিষ্যৎ native build version-এর চেয়ে published download version পিছিয়ে থাকতে পারে। `node scripts/app-release.cjs --check` দুই contract ও site-এর primary-signed/archival-debug/অপরিবর্তিত desktop links আলাদাভাবে মিলিয়ে দেখে। নতুন version-এ native versionCode/Gradle/package.json/lockfile মেলাতে হবে; সফলভাবে নতুন signed release যাচাই ও প্রকাশের পরেই publication record/site links বদলাবেন।

`.github/workflows/app-release.yml` (**Package CGC Study Platform**) working branch-এ version manifest/workflow বদলালে, অথবা manual dispatch-এ native package যাচাই করে; draft তৈরির জন্য আলাদা manual `prepare_release=true` লাগে:

1. Node regressions ও Python policy tests চালায়।
2. Android unit tests + debug APK/instrumentation APK build করে; `aapt` দিয়ে identity/version এবং `apksigner` দিয়ে certificate/signature যাচাই করে।
3. Windows ও Linux native runner-এ source এবং packaged-app offline smoke tests চালায়: navigation, persisted chapter tracker, তিনটি study plan, ১৩০-question MCQ শুরু/উত্তর/submit এবং worksheet; network-blocked feedback ও mocked success/quota/server-failure/edit-retention।
4. ঠিক তিনটি package-এর format header/size পরীক্ষা করে, SHA-256 checksum ও source/run provenance তৈরি করে।
5. কেবল তিন platform সফল এবং manual `prepare_release=true` হলে **draft prerelease** তৈরি করে; কখনো automatic public release নয়। বিদ্যমান release/tag overwrite করে না।

আলাদা Android online/offline emulator ও আট-suite website CI-ও review করতে হবে। Package workflow-এর draft-ই এই অতিরিক্ত check-গুলোর success-এর বিকল্প নয়। Release-এর `BUILD-INFO.json`-এ exact source commit ও build run থাকে। Source/version পুনরায় build করতে হলে নতুন version/tag দিন; প্রকাশিত bytes clobber করবেন না।

### Signed Android publication ও site deployment

বর্তমান signed Android-এর [release notes](android-signed-release-notes.md) ও [key/workflow guide](android-signing.md) দেখুন। নতুন Android release-এর ক্ষেত্রে **Android signing workflow** ব্যবহার করুন; নিচের পুরোনো Full/debug publisher দিয়ে প্রধান signed APK তৈরি হয় না। Five-file allowlist, exact producing-run source, pinned signer, non-debuggable identity, payload tests, actual signed install এবং public digests review করে পৃথক `study-portal-v<version>-android-signed` draft publish করুন। পুরোনো Full/Lite release বা tag retarget/clobber নয়।

### ঐতিহাসিক Full/debug publisher-এর publication rules

1. Draft-এর exact source SHA ও successful native/website/emulator runs যাচাই করুন। তিনটি filename, `SHA256SUMS.txt`, `BUILD-INFO.json`, `ANDROID-VERIFICATION.txt` এবং warnings review করুন।
2. Explicit version tag দিয়ে draft publish করুন, যেমন `gh release edit study-portal-v1.0.0-beta.6 --draft=false --prerelease`। কোনো key/password এই command-এ লাগে না।
3. Release API-তে তিন binary asset-এর nonzero size/digest ও public URL আছে নিশ্চিত করুন; তারপর green-check PR merge করে site links deploy করুন। `/releases/latest` ব্যবহার করা হয় না, কারণ prerelease সেখানে নাও আসতে পারে।
4. Pages deployment ও live download page যাচাই করুন। Site update করা আর নতুন native binary publish করা আলাদা কাজ।

Release binary, unpacked app, node_modules বা keystore Git-এ রাখা হয় না। Binaries GitHub Releases-এ, CI scratch/artifacts পৃথক storage-এ থাকে। GitHub Packages/OCI phone installer নয়; এই user-facing publication GitHub Releases-এই।

## Offline scope

বাংলা font, পড়ার পেজ, local tracker, তিনটি study routine ও MCQ offline snapshot-এর অংশ। Android, Windows ও Linux—সব অ্যাপেই `https://chugc.bond/` থেকে `offline-manifest.json` ও প্রতিটি ফাইলের সম্পূর্ণ SHA-256-যাচাইকৃত update প্রস্তুত ও সক্রিয় করা যায়; interrupted update পুরোনো সম্পূর্ণ copy রাখে। **সাইট-আপডেট নিজে থেকেই চালু হয়** — hash যাচাই হওয়া snapshot পরের রিফ্রেশেই দেখায়, ব্যবহারকারীকে বাটন চাপতে হয় না; শুধু ব্যর্থ হলে একটা retry বাটন আসে। শুধু **নতুন গল্পের** ফাইল ডাউনলোড হয়, অপরিবর্তিত পেজ/ছবি ডিভাইসের আগের copy থেকেই মিলিয়ে নেওয়া হয়। কোনো binary auto-install/update নেই।

একই Android installation-এর storage compatibility-এর জন্য internal intercepted origin `https://hsc2027.de5.net` রাখা হয়েছে; এই host-এ page fetch করে app চলে না। Online update base নতুন domain-ই। External links, feedback, YouTube, WhatsApp ও college portal-এর জন্য internet প্রয়োজন। Portal credentials কেবল portal-এই ব্যবহার করতে হবে।
