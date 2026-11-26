# CHUGC Study Portal Lite — ছোট system-library সংস্করণ

**প্রধান Android-এর পৃথক signed release**: [`study-portal-v1.0.0-beta.2-android-signed`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.2-android-signed)। এটি Lite বা Windows/Linux-কে sign করে না। [Windows Full/Lite ও Linux signing নির্দেশনা](desktop-signing.md); Lite-এর trusted signing এখনো integrate করা হয়নি।

**পূর্ণ desktop apps/পুরোনো debug Android-এর পৃথক release**: [`study-portal-v1.0.0-beta.4`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.4)। আলাদা Lite release [`study-portal-lite-v1.0.0-beta.4`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-lite-v1.0.0-beta.4), download page https://web.chugc.workers.dev/android-app.html#lite-download । দুই প্যাকেজের exact measured size ও SHA-256 release-এর `BUILD-INFO.json`/`SHA256SUMS.txt`-এ থাকে; একটি archive-ও 12 MiB-এর বেশি হলে publisher ব্যর্থ হয়। এই budget dependency install size নয়।

## System components, সঙ্গে কী নেই

| | Windows Lite | Linux Lite |
| --- | --- | --- |
| Package | x64 portable ZIP; পুরো extract | Debian-compatible `.deb`, `Architecture: all` Python/assets |
| Supported dependency baseline | Windows 10 **1903+** / Windows 11, **.NET Framework 4.8+** | Ubuntu 24.04 / Debian 12+, Python 3.9+, PyGObject, GTK 3 |
| Shared browser engine | Microsoft Edge **WebView2 Runtime** | **WebKitGTK 4.1 (2.40+)** |
| Extra install? | WebView2 সাধারণত থাকে, কিন্তু নিশ্চিত নয়; অনুপস্থিত হলে official Microsoft install। .NET 10 Desktop Runtime লাগে না। | `apt install ./প্যাকেজ.deb` missing system dependency download/install করতে পারে |
| Actually GUI-tested on | Windows Server 2022 x64 GitHub runner / installed shared engine | Ubuntu 24.04 x86_64 GitHub runner / apt-provided shared engine |
| Data profile | `%LOCALAPPDATA%\CHUGCStudyPortalLite` | `$XDG_DATA_HOME/chugc-study-portal-lite`, সাধারণত `~/.local/share/chugc-study-portal-lite` |

Windows 10 1903+ OS component হিসেবে Framework 4.8 আনে; stripped/custom installation-এ অনুপস্থিত component ঠিক করতে হতে পারে। Windows security updates ও distro browser-engine updates ব্যবহারকারীর/OS package manager-এর দায়িত্ব। অ্যাপ কোনো runtime নিজের মতো install করে না। Windows 10-এর প্রতিটি historical release বর্তমান vendor support পাচ্ছে—এমন দাবি নয়। ARM/32-bit Windows binary নেই; Linux-এর architecture-independent package মানে সব distro/architecture-তে পরীক্ষা নয়।

ZIP-এ নিজের ছোট executable, WebView2 **SDK adapter DLL/loader**, তার original license ও public site/fonts থাকে; WebView2 browser/runtime নয়। `.deb`-এ Python source/assets; Python/GTK/WebKit binaries নয়। তাই runtime আগে থেকে থাকলে লাভ বেশি; না থাকলে dependency download/disk space উল্লেখযোগ্য হতে পারে। **ছোট download মানেই কম RAM/মোট install size নয়।** Windows beta unsigned—SmartScreen সতর্কতা, প্রকাশিত checksum ও source দেখে সিদ্ধান্ত নিন; security বন্ধ করবেন না।

## নিরাপত্তা ও offline scope

- Windows WebView2-এর virtual-host mapping `https://chugc.cc.cd/`-কে bundled `site/` folder-এ resolve করে; live homepage fetch নয়, admin/URL ACL/HTTP listener দরকার নেই। নিজের profile browser-এর cookies/progress শেয়ার করে না। নতুন পৃথক CHUGC feedback service এই exact origin গ্রহণ করে; Windows renderer শুধু exact submit URL-এর POST/OPTIONS network request ছাড়ে।
- Linux শুধু public static assets `127.0.0.1:19829`-এ serve করে। Host allowlist, root-bound path resolution, no directory listing, no write API ও symlink-escape rejection আছে। Profile app-data folder-এ, site root-এর মধ্যে নয়। Port occupied হলে fail closed; অন্য process-এর পেজকে app হিসেবে load করে না। পুরোনো Lite-ও একই port নিলে একসঙ্গে চলবে না।
- দুটোতেই default-deny permissions, unsafe URI rejection ও user-initiated external navigation সাধারণ browser-এ। Windows host objects/web messaging বন্ধ; Linux কোনো script-message/native bridge register করে না। System renderer sandbox চালু; app root হিসেবে চালানো বা sandbox-disable-এর নির্দেশনা নেই। Linux CI-তে disposable host-এর AppArmor user-namespace restriction সরানো হয় যাতে প্রকৃত browser sandbox চলতে পারে; app-এ এই host command নেই।
- বাংলা fonts, public reading pages, তিন routine, ১৩০-question MCQ/worksheet ও tracker offline। Feedback, ভিডিও, WhatsApp ও external portal online। Portal password কোথাও নেওয়া/সংরক্ষণ করা হয় না। Native test-এ Windows renderer external resource deny করে; Linux dead proxy দিয়ে non-loopback network unavailable করে।
- Lite, full Electron app, browser, Android ও ঐতিহাসিক HSC Lite-এর profile আলাদা। Automatic import/migration/sync নেই। Existing `hsc2027:*` chapter keys ও theme key অপরিবর্তিত। Profile clear/uninstall cleanup-এ স্থানীয় progress হারাতে পারে—আগের data রেখে দিন। অনলাইনে `https://web.chugc.workers.dev/` থেকে `offline-manifest.json` ও SHA-256 যাচাই করে site content update নেওয়া যায়; কোনো অ্যাপেই binary auto-update নেই।

## Build ও tests

Windows runner-এ .NET SDK 8 এবং Framework 4.8 reference assemblies দিয়ে OS framework-এর executable compile হয়:

```powershell
pwsh desktop-lite/windows/build.ps1
pwsh desktop-lite/windows/test-package.ps1  # RUNNER_TEMP ও GitHub provenance environment প্রয়োজন
```

দ্বিতীয় script final ZIP extract করে; শুধু build output চালিয়ে থামে না। Native navigation policy self-test, সব shared smoke checks ও একই isolated profile-এ দ্বিতীয় process চালিয়ে persistence যাচাই করে। Runtime missing হলে fail; test-এর সুবিধায় runtime package bundle করা হয় না।

Linux build/test:

```bash
node scripts/lite-release.cjs --check
node --test tests/*.test.cjs
python3 -m unittest discover -s tests -p 'desktop_lite*.py' -v
desktop-lite/linux/build-deb.sh
node scripts/lite-release.cjs --verify-linux desktop-lite/dist/CHUGC-Study-Portal-Lite-1.0.0-beta.4-linux.deb
sudo apt install ./desktop-lite/dist/CHUGC-Study-Portal-Lite-1.0.0-beta.4-linux.deb
chugc-study-portal-lite
```

`desktop-lite/smoke-checks.json` দুটো native wrapper এবং Chrome regression-এ একই test expressions সরবরাহ করে: bundled home/fonts, persistent physics chapter/theme, **তিনটি সাত দিনের routine**, **১৩০-question MCQ start/answer/submit/review**, worksheet, full+Lite links, feedback-এর actual blocked offline attempt ও mocked acceptance/quota/failure/edit retention, শেষে tracker অক্ষত। Shared `tests/fixtures/feedback-smoke.js` কেবল smoke mode-এ চলে; production submission হয় না। একই profile দ্বিতীয় process-এ প্রথমে seed না করে persistence পড়তে হয়। Pure Python tests unsafe navigation, Host/DNS-rebinding, directory/traversal/symlink এবং write-API denial যাচাই করে। Signing/hardware/সব OS version-এর পূর্ণ QA বা accessibility certification দাবি নয়।

## Immutable draft publication

`data/lite-release.json` নাম/version/architecture/filename-এর একমাত্র release contract; full-app contract আলাদা। `scripts/lite-release.cjs` দুই actual archive-এর metadata, bundled source/fonts, no-runtime rules, native verification hashes এবং exact source/run মেলায়। প্রত্যেক archive-এ tested snapshot একই থাকতে হবে। `TEST-RESULTS.json`-এ actual engine version ও প্রথম launch/restart tests থাকে; private profile/credentials/logs public asset নয়।

1. বর্তমান working branch push করে **Build lightweight desktop apps** ও website/native/browser checks green করুন।
2. সেই exact branch/SHA-এ workflow dispatch `prepare_release=true` দিন। এটি দুই package পুনরায় test করে **draft prerelease** প্রস্তুত করে—automatic public publish নয়। Artifact reuse করে অন্য source-এর package publish করার shortcut নেই। পুরোনো unsafe `desktop-lite-publish.yml` সরানো হয়েছে।
3. Draft-এর source SHA/run, ঠিক দুই package + `SHA256SUMS.txt`, `BUILD-INFO.json`, `TEST-RESULTS.json`, `START-HERE.txt` review করুন। Tag/release আগে থাকলে publisher ব্যর্থ হবে; assets কখনো clobber নয়। Rebuild-এ নতুন version দিন।
4. সব relevant checks সফল হলে explicit Lite tag দিয়ে draft public করুন; PR merge/deployment-এর পর live download URLs verify করুন। আগের Full/Lite beta.1 releases অপরিবর্তিত থাকবে; বর্তমান Full beta.2-ও আলাদা contract/run-এ তৈরি হয়। Release metadata-র byte sizes dependency downloads অন্তর্ভুক্ত করে না।
