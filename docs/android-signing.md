# Android স্থায়ী release signing — বর্তমান release ও key reuse

**বর্তমান অবস্থা: owner-এর স্থায়ী key provision সম্পূর্ণ; release-signed Android beta প্রকাশিত।** প্রধান download: [`study-portal-v1.0.0-beta.5-android-signed`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.5-android-signed)। APK non-debuggable; source `19169b80ea138b78d18e6e0ef0367eb2dc1fc96f`, producing [run 46279373629](https://github.com/chugc/Web-Linked-Structure/actions/runs/46279373629)-এর পাঁচটি gate সফল। [APK hash/public certificate/provenance](android-signed-release-notes.md), [public publication record](../data/android-signed-release.json)। Windows Full/Lite এখনো unsigned; পুরোনো Full/Lite beta.1/beta.2 assets/tags/hashes অপরিবর্তিত, archive Android-গুলো debug-signed/debuggable-ই আছে।

**ইতিমধ্যে provision করা Android key নতুন করে তৈরি/replace করবেন না।** নিচের create-key/provision অংশ প্রথম setup বা একই key দিয়ে recovery/resume-এর reference; আপনার জন্য এখন কাজ হলো আগের key ও password-এর encrypted backup রাখা এবং পরের release-এ **একই key reuse** করা। Integration-এর আগের 403 permission সীমাবদ্ধতা ছিল, key অনুপস্থিত থাকার প্রমাণ নয়; owner setup ও protected run সফল হয়েছে।

বর্তমান public signing-certificate SHA-256: `b272f92a219ddaa5e9e3b9fc25a5a3d8544080e4bb381e0c7bbe858d301a8fc8`। এটি private key নয় বা APK checksum নয়।

## কোন platform-এ কী লাগবে

- **Android:** নিজস্ব স্থায়ী private key/keystore যথেষ্ট; CA certificate কিনতে হয় না। নিচের tool আপনার নিজের কম্পিউটারে RSA-4096 / PKCS12 key তৈরি করে। একই key ভবিষ্যৎ release-এ ব্যবহার করতে হবে। এটি Play Store অনুমোদন নয় এবং Play Protect/unknown-source সতর্কতা সরার নিশ্চয়তা নয়।
- **Windows Full ও Lite:** Windows-এ trusted Authenticode code-signing certificate অথবা CA/cloud-HSM signing provider প্রয়োজন। এই Android key দিয়ে Windows sign হয় না। Self-signed test certificate বিশ্বস্ত publisher পরিচয় দেয় না; Windows security/SmartScreen বন্ধ বা নিজের certificate root store-এ install করার নির্দেশ দেওয়া হয় না। বিদ্যমান protected Windows Full workflow-এর শর্ত [README](../README.md#বিশ্বস্ত-windows-code-signing-প্রস্তুত-ব্যবস্থা)-এ আছে; Windows Lite-এর trusted signing integration provider জানা পর্যন্ত বাকি।
- **Linux AppImage / .deb:** আলাদা GPG/Sigstore/package signature দেওয়া যায়, কিন্তু সেটি Android/Windows platform signature নয়। এই setup Linux package sign বা পরিবর্তন করে না। Windows Full/Lite ও Linux-এর আলাদা করণীয়: [Desktop signing নির্দেশনা](desktop-signing.md)।

## ১. নিজের computer-এ key তৈরি ও backup

প্রয়োজন: Python **3.11+**, JDK **17+** (`keytool` PATH-এ), পরে GitHub CLI `gh`। Windows-এ `python3`-এর বদলে `py` ব্যবহার করা যায়। Password/private key কখনো chat, Git, logs, public artifact বা email-এ দেবেন না।

Repository checkout-এর root থেকে নিজের **private local terminal**-এ চালান:

```sh
python3 scripts/android_signing.py create-key --directory "$HOME/chugc-android-signing"
```

PowerShell-এ:

```powershell
py scripts/android_signing.py create-key --directory "$HOME\chugc-android-signing"
```

- Directory আগে থেকে থাকা চলবে না; parent directory থাকতে হবে। Tool checkout-এর ভেতরে, এমনকি ignored `.cache/`-তেও key তৈরি করতে অস্বীকার করে। আগে থেকে key থাকলে overwrite/regenerate করে না। CI-তে permanent key তৈরিও নিষিদ্ধ।
- Unique **16 বা বেশি** printable ASCII অক্ষরের password দিন; space/control/বাংলা অক্ষর নয়। Terminal-এ echo হয় না, command arguments-এ যায় না, কোনো password file তৈরি হয় না। Password manager-এ আলাদা রাখুন। হারালে tool উদ্ধার করতে পারবে না।
- `chugc-release.p12` হলো **গোপন encrypted private keystore**। `PUBLIC-CERT.der` ও `PUBLIC-INFO.json` কেবল public certificate/fingerprint; secret নয়। Alias স্থির: `chugc-study-portal`।
- POSIX-এ নতুন directory `0700`, keystore `0600`। Windows-এ Python-এর chmod পূর্ণ ACL নিয়ন্ত্রণ নয়: non-shared, encrypted user directory ব্যবহার করুন এবং Windows Security → Permissions-এ শুধুমাত্র নিজের account/প্রয়োজনীয় system access রাখুন। Shared/synced/public folder ব্যবহার করবেন না।
- **Provision করার আগে** keystore-এর অন্তত একটি encrypted offline backup এবং password-এর আলাদা নিরাপদ backup রাখুন। Backup কপি খুলে একই alias ও public SHA-256 fingerprint পাওয়া যায় কি না নিজের computer-এ যাচাই করুন। Key হারানো/চুরি হলে existing installs-এর update continuity বিপদে পড়ে।

এই agent-এর sandbox-এ আপনার production key তৈরি করা হয়নি। কোনো permanent key Git, chat বা release-এ রাখা হয়নি।

## ২. GitHub-এ main-only protected environment

[Repository Settings → Environments](https://github.com/chugc/Web-Linked-Structure/settings/environments)-এ:

1. `android-signing` নামের environment তৈরি করুন।
2. **Deployment branches and tags → Selected branches and tags** বেছে কেবল **Branch: `main`** দিন। Wildcard, tag বা অন্য branch নয়। Workflow preflight ঠিক এই policy যাচাই করে; environment না থাকলে auto-create করে key নেওয়ার আগেই থেমে যায়।
3. সম্ভব হলে required reviewer/approval দিন এবং `main`-এ branch protection ও maintainer review চালু করুন। শুধু বিশ্বস্ত maintainers-কে workflow/environment পরিবর্তনের অনুমতি দিন। Sandbox integration secret management-এ **403** পেয়েছিল; owner নিজের Settings/CLI দিয়ে setup সম্পূর্ণ করেছেন। ভবিষ্যতে অনুমোদিত recovery লাগলে owner-এর local access ব্যবহার করুন, এটিকে missing-key diagnosis ধরে setup reset করবেন না। Password, PAT বা অন্য credential agent-কে পাঠাবেন না।

Environment-এর **দুটি environment secret** লাগবে:

| নাম | বিষয় |
| --- | --- |
| `ANDROID_SIGNING_KEYSTORE_BASE64` | সম্পূর্ণ encrypted `.p12`-এর single-line base64 |
| `ANDROID_SIGNING_PASSWORD` | ওই keystore/private-key entry-এর একই password |

Environment variable `ANDROID_SIGNING_CERT_SHA256`-এ public certificate SHA-256-এর ঠিক 64 hex অক্ষর থাকবে (colon ছাড়া)। তিনটিই নিচের tool configure করতে পারে; নিজে base64/password terminal-এ print করতে হবে না।

## ৩. Local tool দিয়ে secrets provision

নিজের GitHub account-এ authenticated `gh` এবং repository environment secrets/variables পরিচালনার যথাযথ অনুমতি লাগবে। Token chat-এ দেবেন না। চালান:

```sh
python3 scripts/android_signing.py provision --keystore "$HOME/chugc-android-signing/chugc-release.p12"
```

PowerShell:

```powershell
py scripts/android_signing.py provision --keystore "$HOME\chugc-android-signing\chugc-release.p12"
```

Tool password গোপনে নেয়, private-key entry ও fingerprint যাচাই করে, আগে environment-এর main-only policy পরীক্ষা করে। Public fingerprint প্রথমে pin করে, তারপর `gh secret set`-এর **stdin** দিয়ে encrypted keystore ও password পাঠায়। তাদের মান terminal/command arguments-এ লেখে না। অন্য certificate pin করা থাকলে স্বয়ংক্রিয় key rotation প্রত্যাখ্যান করে। মাঝপথে setup থামলে **একই backed-up key** দিয়ে আবার চালানো যায়; আলাদা key তৈরি করবেন না।

`403` হলে local GitHub login/permission ঠিক করুন; “সমাধান” হিসেবে key repo/chat-এ রাখবেন না। Environment-এর existing key/fingerprint না বুঝে delete বা replace করবেন না।

## ৪. Sign, test, তারপর পৃথক draft

সব setup ও backup শেষ হলে [Actions → Verify and sign Android release](https://github.com/chugc/Web-Linked-Structure/actions/workflows/android-signing.yml) → **Run workflow → main** নির্বাচন করুন।

- প্রথমে `prepare_signed_draft=false` রাখুন: কেবল যাচাইকৃত public signed artifacts তৈরি হবে।
- Draft চাইলে স্পষ্টভাবে `prepare_signed_draft=true` দিন। **বর্তমান signed release `study-portal-v1.0.0-beta.5-android-signed` ইতিমধ্যে প্রকাশিত**; তাই একই version দিয়ে আবার draft/publish করার চেষ্টা নয়। Existing release/tag overwrite করা হয় না—পরের signed release-এর জন্য আগে version ও versionCode বাড়াতে হবে। `main`-এ এখন `1.0.0-beta.6`/versionCode `6` প্রস্তুত; **signed `beta.5` APK-ই এখনও published**, তাই নতুন signed release বানাতে `android-signing.yml` চালিয়ে `study-portal-v1.0.0-beta.6-android-signed` draft publish করতে হবে, তারপর `data/android-signed-release.json` ও download লিংক আপডেট হবে।
- Workflow শুধুমাত্র নিজের repository, `refs/heads/main`, manual dispatch ও সঠিক workflow identity-তে permanent secret পায়। Push/PR/fork-এ কেবল test চলে, permanent key বা publishing job নয়।
- Key ছাড়াই unsigned **non-debuggable release** ও release-targeted instrumentation build হয়। Disposable test key দিয়ে উভয় APK sign করে আসল Android emulator-এ Wi-Fi/data বন্ধ অবস্থায় fonts/pages, তিন routine, tracker, 130-question quiz ও offline/mock feedback পরীক্ষা হয়। Test private key মুছে যায়; test-signed app/test APK public release-এ যায় না। Production feedback জমা দিয়ে পরীক্ষা করা হয় না।
- Protected job ঠিক সেই tested unsigned APK-ই sign করে; Gradle/npm/dependency installation secret-bearing step-এ চলে না। Pinned certificate, v1+v2 signature, zip alignment, package/version, non-debuggable/non-testOnly manifest এবং signature বাদে অপরিবর্তিত payload hash যাচাই হয়। Missing/wrong key হলে unsigned/debug fallback নেই। Temporary private keystore cleanup হয়; শুধু পাঁচটি allowlisted public file upload হয়।
- আরেকটি key-less emulator job প্রকৃত signed APK install/launch করে; `run-as` data debugging নিষিদ্ধ কি না দেখে। এটি পূর্ণ feature instrumentation-এর বিকল্প নয়: পূর্ণ test পূর্বে একই payload-এ throwaway signer দিয়ে হয়েছে, আর exact production APK-তে install/launch যাচাই হয়।
- সব gate পাসের পর আলাদা **draft prerelease** `study-portal-v<version>-android-signed` তৈরি হতে পারে। এটি স্বয়ংক্রিয় public publish নয়। Public fingerprint, `ANDROID-VERIFICATION.txt`, checksums, `BUILD-INFO.json`, exact source/run ও checks review করে তারপর publish/site links বদলাতে হবে। পুরোনো beta release/tag/bytes অপরিবর্তিত থাকবে; কেবল প্রধান Android download link নতুন verified signed release-এ যাবে।

Public artifact-এর ফাইল: release APK, `ANDROID-VERIFICATION.txt`, public `ANDROID-SIGNING-CERT.der`, `BUILD-INFO.json`, `SHA256SUMS.txt`। **Private keystore/password বা instrumentation APK নয়।** Secret-bearing runner-এ compromised trusted tool/key-use ঝুঁকি পুরোপুরি দূর হয় না; protected main, reviewed workflow/dependencies ও restricted maintainer access অপরিহার্য। GitHub secrets local backup-এর বিকল্প নয়।

## পুরোনো beta থেকে data/update সতর্কতা

**প্রকাশিত beta.1/beta.2 debug APK-গুলোর key এই নতুন release key নয়।** একই application ID থাকলেও Android ভিন্ন signer-এর APK দিয়ে আগেরটি update করতে দেবে না। শুধু versionCode বাড়ানো বা APK আবার sign করলে সেই নিরাপত্তা বাধা কাটে না। **পুরোনো progress রাখতে app আনইনস্টল বা data clear করবেন না।** পুরোনো app রেখে [অনলাইন সাইট](https://chugc.bond/) বা [feedback form](https://chugc.bond/feedback.html) ব্যবহার করুন। Automatic export, migration, sync বা old-key recovery এখানে দেওয়া হয়নি। নতুন release key একবার স্থির হলে পরের signed version-গুলোতে সেটিই রাখুন; Android update rules কখনো bypass করবেন না।
