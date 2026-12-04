# নিরাপত্তা নীতি / Security policy

## কোন সংস্করণ নিয়ে রিপোর্ট করবেন

এই সংগ্রহস্থলের সর্বশেষ `main` শাখা ও প্রকাশিত ওয়েবসাইট, এবং সর্বশেষ প্রকাশিত Android ও desktop beta-তে নিরাপত্তাজনিত সমস্যা জানাতে পারেন। পুরোনো বা পরিবর্তিত third-party build-এর জন্য সমাধান নিশ্চিত নয়। অ্যাপগুলো পরীক্ষামূলক; প্রধান [Android release-signed beta](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.5-android-signed) non-debuggable ও স্থায়ী maintainer key দিয়ে signed, কিন্তু archive-এর Android beta.1/beta.2 debug APK-গুলো debug-signed/debuggable। Windows Full/Lite এখনো unsigned; Linux-এ এই Android signature প্রযোজ্য নয়। শুধু বিশ্বস্ত release থেকে ডাউনলোড করে checksum ও Android signer fingerprint যাচাই করুন; signed beta Play Store certification বা warning-মুক্তির নিশ্চয়তা নয়। [Public signer/hash/provenance](docs/android-signed-release-notes.md)।
প্রকাশিত Android release-signed build: [`study-portal-v1.0.0-beta.6-android-signed`](https://github.com/chugc/Web-Linked-Structure/releases/tag/study-portal-v1.0.0-beta.6-android-signed)। SHA-256 যাচাই করে ইনস্টল করুন; পুরোনো progress রাখতে app আনইনস্টল করবেন না।

পুরোনো debug Android install-এর signer আলাদা বলে নতুন signed APK দিয়ে সরাসরি update হবে না। Tracker progress রাখতে পুরোনো app আনইনস্টল/data clear করবেন না; automatic migration/sync নেই।

## গোপনে নিরাপত্তা সমস্যা জানানো

পাবলিক Issue বা যেকোনো প্রকাশ্য আলোচনায় দুর্বলতার বিস্তারিত, ব্যক্তিগত তথ্য, পাসওয়ার্ড, token, private key বা অন্যের তথ্য দেবেন না। নিরাপত্তার সমস্যা জানাতে [মতামত পেজ](https://chugc.bond/feedback.html) ব্যবহার করুন — সেখানে লেখা **সরাসরি সাইট পরিচালকের ইমেইলে** যায়, প্রকাশ্যে কোথাও যায় না। তাই এখন আর কোনো আলাদা private advisory পথের দরকার নেই। রিপোর্টে `Web-Linked-Structure / CHUGC Study Portal` ও প্রভাবিত সংস্করণ লিখুন।

রিপোর্টে প্রভাবিত পৃষ্ঠা/সংস্করণ, প্রভাব, নিরাপদে পুনরায় দেখার ধাপ এবং সম্ভব হলে প্রতিকারের ধারণা দিন। প্রকৃত ব্যবহারকারীর তথ্য বা সিস্টেমের ক্ষতি না করে পরীক্ষা করুন। গোপন তথ্য পেয়ে থাকলে সেটি রিপোর্টে সরাসরি না দিয়ে রক্ষণাবেক্ষণকারীর নিরাপদ নির্দেশনার জন্য অপেক্ষা করুন। প্রকাশের আগে সমন্বয়ের সুযোগ দিন; প্রতিকারের নির্দিষ্ট সময় বা পুরস্কারের নিশ্চয়তা দেওয়া হচ্ছে না।

সাধারণ ভুল, বৈশিষ্ট্যের অনুরোধ ও সাইট-সংক্রান্ত মতামতের জন্যও একই [মতামত পেজ](https://chugc.bond/feedback.html) ব্যবহার করুন — সেটাই একমাত্র চ্যানেল এবং এটি ব্যক্তিগত। `numb-netizen/Web-Linked-Structure` ও `chugc.cc.cd` পুরোনো ঠিকানা—সেখানে কিছু পাঠাবেন না।

## Reporting in English

Report suspected vulnerabilities through the same [feedback page](https://chugc.bond/feedback.html), not a public issue: every message goes straight to the site owner's private inbox. Include affected versions, impact and safe reproduction steps; do not include credentials or other people's personal data. There is no separate advisory route any more, and no guaranteed response or fix timeline, or bounty.
