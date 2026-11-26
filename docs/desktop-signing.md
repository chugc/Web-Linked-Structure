# Windows ও Linux app signing — কীভাবে করবেন

Android-এর keystore **Windows বা Linux-এর জন্য ব্যবহার করবেন না**। তিন platform-এর trust/update model আলাদা। বর্তমান Android release-signed APK-এর link [download page](https://web.chugc.workers.dev/android-app.html)-এ; Windows Full/Lite এখনো unsigned এবং Linux package-এ এখানে নতুন signature যোগ করা হয়নি। নিচের কাজগুলো owner-এর নিজের device/provider-এ করতে হবে; private key/password/PFX/token chat, Git বা public artifact-এ নয়। পুরোনো release/tag/asset overwrite করবেন না।

## Windows: trusted Authenticode certificate লাগবে

### ১. Certificate/provider বেছে নিন

Windows-এ বিশ্বস্ত code-signing certificate অথবা Windows-স্বীকৃত CA/cloud-HSM signing service নিন; issuer/provider-এর identity verification, key custody ও প্রয়োজনীয় account setup সম্পূর্ণ করুন। Android-এর মতো নিজে self-signed certificate বানালেই Windows-এ trusted publisher হয় না। CA policy অনুযায়ী অনেক private key hardware token/HSM-এ non-exportable থাকে—জোর করে PFX export করবেন না।

- **বৈধ exportable PFX থাকলে:** নিচের বিদ্যমান Full workflow ব্যবহার করা যায়। এটি non-exportable HSM/cloud key-এর integration নয়।
- **Hardware/cloud provider হলে:** provider-এর supported signing client/identity (সম্ভব হলে narrowly scoped OIDC) দিয়ে আলাদা integration লাগবে। Provider-এর **নাম ও key type** জানালে সেটির জন্য setup করা যাবে; private key, access token বা password পাঠাবেন না।
- Self-signed test signature-কে trusted বলবেন না, certificate root store-এ install করতে ব্যবহারকারীকে বলবেন না এবং SmartScreen/security বন্ধ করবেন না। Trusted signature থাকলেও reputation/policy-র কারণে SmartScreen সতর্ক করতে পারে।

### ২. Exportable PFX-এর জন্য Full app workflow

[Repository Settings → Environments](https://github.com/numb-netizen/Web-Linked-Structure/settings/environments)-এ `windows-signing` environment তৈরি করুন। Deployment শুধু `main` branch-এ সীমিত করুন; সম্ভব হলে required reviewer দিন। Main/workflows/dependencies review ও branch protection রাখুন।

Environment secrets:

| নাম | কী থাকবে |
| --- | --- |
| `WINDOWS_SIGNING_PFX_BASE64` | password-protected code-signing PFX-এর সম্পূর্ণ single-line base64 |
| `WINDOWS_SIGNING_PFX_PASSWORD` | ওই PFX-এর password |

Environment variable `WINDOWS_SIGNING_CERT_SHA1`: নিজের certificate-এর **40 hex public thumbprint**, colon/space ছাড়া। এখানে SHA-1 কেবল certificate শনাক্ত করার thumbprint; APK certificate fingerprint বা file checksum নয়। কোনো private value repository variable-এ নয়। Owner-এর local `gh secret set --env windows-signing ...` stdin অথবা GitHub Settings ব্যবহার করুন; secret terminal-এ echo করবেন না।

[Actions → Sign Windows desktop beta](https://github.com/numb-netizen/Web-Linked-Structure/actions/workflows/windows-signing.yml) → `main` থেকে চালান:

1. প্রথমে `publish_signed_beta=false` রেখে build/test artifact review করুন।
2. Workflow নিজের app executable **ও NSIS installer**, দুটিতেই signature বাধ্যতামূলক করে। Expected signer, currently trusted Authenticode status ও timestamp ছাড়া verifier পাস করে না; signed app offline smoke test-ও চলে।
3. Review শেষে আলাদা signed prerelease চাইলে `publish_signed_beta=true` দিন। Existing tag/release পুনর্ব্যবহার নয়; নতুন version প্রয়োজন হলে আগে ঠিক করুন। বর্তমান workflow এই opt-in-এ public prerelease তৈরি করে, Android-এর মতো শুধু draft নয়—অনিচ্ছায় tick দেবেন না।
4. প্রকাশিত asset-এর SHA-256, source/run, signer ও timestamp যাচাই করে তারপর site link বদলান। Signature মানেই SmartScreen warning থাকবে না—এমন দাবি নয়।

**এই বিদ্যমান workflow শুধু Electron Full Windows app-এর জন্য; Lite ZIP-কে sign করে না।**

### ৩. Windows Lite-এর ক্ষেত্রে

একই উপযুক্ত trusted certificate/provider দিয়ে **নিজেদের `CHUGC-Study-Portal-Lite.exe`** sign করুন, তারপর ZIP নতুন করে তৈরি করুন। ZIP নিজে Authenticode executable নয়। Third-party Microsoft/WebView2 loader/SDK DLL-এর vendor signature/license বদলাবেন না। অন্য publisher-এর file-কে নিজেদের নামে sign করবেন না।

Windows SDK-এর `signtool` এবং Windows certificate store/HSM-এ provider-সমর্থিতভাবে key প্রস্তুত থাকলে নিজের local PowerShell-এ signing-এর ধরন হবে:

```powershell
# Public configuration only; set these locally from your certificate/provider.
if (!$env:SIGNING_CERT_THUMBPRINT -or !$env:SIGNING_TIMESTAMP_URL) {
    throw 'Set the public signer thumbprint and provider RFC3161 timestamp URL first.'
}
signtool sign /fd SHA256 /sha1 $env:SIGNING_CERT_THUMBPRINT `
    /tr $env:SIGNING_TIMESTAMP_URL /td SHA256 .\CHUGC-Study-Portal-Lite.exe
if ($LASTEXITCODE -ne 0) { throw 'Signing failed.' }
signtool verify /pa /all /v .\CHUGC-Study-Portal-Lite.exe
if ($LASTEXITCODE -ne 0) { throw 'Signature verification failed.' }
Get-AuthenticodeSignature .\CHUGC-Study-Portal-Lite.exe |
    Format-List Status,SignerCertificate,TimeStamperCertificate
```

এটি certificate-store/provider উদাহরণ, সব cloud-HSM client-এর universal command নয়। Timestamp URL issuer/provider-এর official নির্দেশনা থেকে নিন; password `/p ...` বা shell history-তে লিখবেন না। `Status=Valid`, সঠিক signer, timestamp এবং actual extracted/installed Lite app test পাস করিয়ে নতুন versioned ZIP/checksum/provenance প্রকাশ করুন। Lite-এর protected CI integration certificate/provider জানা পর্যন্ত বাকি; শুধু এই নির্দেশনা যোগ হলে Lite signed হয়ে যায় না।

## Linux: free detached GPG signature দেওয়া যায়

AppImage ও `.deb`-এর জন্য CA certificate কেনা বাধ্যতামূলক নয়। সহজ পথ হলো **ঠিক যে package bytes প্রকাশ করবেন সেগুলোর checksum manifest sign করা**। এতে existing package bytes পাল্টায় না। এটি Windows Authenticode নয় এবং নিজে থেকে apt/OS-এর trusted software হয়ে যায় না।

### ১. নিজের স্থায়ী release key তৈরি/backup

নিজের private local terminal-এ GnuPG (`gpg`) ব্যবহার করুন; নতুন permanent key এই agent-এর sandbox বা transient CI-তে তৈরি করবেন না:

```sh
gpg --full-generate-key
gpg --list-secret-keys --keyid-format LONG --with-subkey-fingerprint
```

একটি signing-capable key বেছে নিন; full fingerprint লিখে রাখুন, short key ID নয়। Passphrase pinentry-তে দিন, command line/chat-এ নয়। ব্যবহার শুরুর আগে private key ও revocation certificate-এর **encrypted offline backup**, এবং passphrase-এর আলাদা নিরাপদ backup রাখুন। Backup recovery যাচাই করুন। Existing release key থাকলে নতুন key নয়, সেটিই ব্যবহার করুন।

### ২. Public key ও signature তৈরি

একটি আলাদা staging directory-তে যাচাইকৃত বর্তমান Linux Full AppImage ও Lite `.deb` রাখুন। এখানে দেওয়া beta.2 filenames কেবল বর্তমান package-এর উদাহরণ; পরের version-এ ঠিক সেই version-এর explicit filenames ব্যবহার করুন। Key-এর full public fingerprint নিজের terminal-এ `GPG_FINGERPRINT` environment variable-এ দিন।

```sh
: "${GPG_FINGERPRINT:?Set your full public signing fingerprint locally}"
gpg --armor --export "$GPG_FINGERPRINT" > CHUGC-RELEASE-KEY.asc
sha256sum -- \
  CHUGC-Study-Portal-1.0.0-beta.2-linux-x86_64.AppImage \
  CHUGC-Study-Portal-Lite-1.0.0-beta.2-linux.deb > LINUX-SHA256SUMS.txt
gpg --armor --local-user "$GPG_FINGERPRINT" --detach-sign LINUX-SHA256SUMS.txt
```

`--export` এখানে **public key** export করে; private export নয়। প্রকাশ্য ফাইল তিনটি: `CHUGC-RELEASE-KEY.asc`, `LINUX-SHA256SUMS.txt`, `LINUX-SHA256SUMS.txt.asc`। Package দুটির hashes আগে তাদের existing trusted release checksums-এর সঙ্গে মিলিয়ে নিন; ভুল/পরিবর্তিত downloaded file যাচাই না করে sign করবেন না।

পুরোনো assets না বদলে নতুন versioned verification release/tag-এ এগুলো দিন, কোন package URL/source/run/hash cover হচ্ছে স্পষ্ট লিখুন। Owner-controlled site/README-তে full public fingerprint প্রকাশ করুন। একই জায়গা থেকে key ও signature পেলেই মালিকানার প্রমাণ হয় না—ব্যবহারকারীকে পরিচিত/বিশ্বস্ত পৃথক পথে fingerprint মিলিয়ে নিতে হবে। Private key বা revocation certificate public release-এ দেবেন না।

### ৩. ব্যবহারকারী যেভাবে যাচাই করবেন

```sh
gpg --show-keys --with-fingerprint CHUGC-RELEASE-KEY.asc
# First compare the FULL fingerprint with an independently trusted owner publication.
gpg --import CHUGC-RELEASE-KEY.asc
gpg --verify LINUX-SHA256SUMS.txt.asc LINUX-SHA256SUMS.txt &&
    sha256sum --check LINUX-SHA256SUMS.txt
```

ভুল fingerprint, signature failure বা checksum mismatch হলে app চালাবেন না। `gpg --verify` সফল মানেই key-owner identity যাচাই বা package security audit সম্পূর্ণ নয়। এই কাজের জন্য root permission লাগে না।

**APT caveat:** detached manifest signature `.deb`-কে নিজে থেকে `apt install ./file.deb`-তে trusted repository package বানায় না। নিজস্ব APT repository করলে `Release/InRelease` metadata signing ও scoped repository-key trust আলাদা কাজ; এখানে কোনো নতুন APT repository/global trusted key setup করা হয়নি। AppImage FUSE/system-library/sandbox requirements-ও অপরিবর্তিত।

## এরপর কী জানাবেন

- Windows: **provider/certificate-এর নাম ও PFX না hardware/cloud key**, শুধু এই public তথ্য।
- Linux: local key/backup তৈরি হলে **full public fingerprint**; private key/passphrase নয়।

এগুলো প্রস্তুত হলে platform অনুযায়ী protected workflow/signature publication যোগ করা যাবে। Android-এর চলমান key/secrets বা পুরোনো app/data মুছে কোনো platform-এর signing ঠিক করবেন না।
