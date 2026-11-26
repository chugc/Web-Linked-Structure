<!--
  PR লেখার সংক্ষিপ্ত নিয়ম। বিস্তারিত: CONTRIBUTING অংশ README-তে।
  নিরাপত্তা-সংবেদনশীল পরিবর্তন (signing, secrets, workflows) আগে maintainer-এর সাথে আলোচনা করো।
-->

## কী বদলেছে

<!-- সংক্ষেপে: কোন পেজ/স্ক্রিপ্ট/ডেটা/ওয়ার্কফ্লো, আর কেন -->

## যাচাই

- [ ] `node --test tests/*.test.cjs` পাস
- [ ] `python3 -m unittest discover -s tests -p '*_test.py'` পাস
- [ ] প্রযোজ্য `--check` স্ক্রিপ্ট পাস (`app-release`, `lite-release`, `breadcrumbs`, `site-navigation`, `site-shell`, `generate-sitemap`)
- [ ] `site/` বদলালে `site/offline-manifest.json` রিজেনারেট হয়েছে

## নিশ্চিতকরণ

- [ ] কোনো পাসওয়ার্ড, token, private key, keystore/PFX বা ব্যক্তিগত তথ্য এই PR-এ নেই
- [ ] নতুন external link-এ `rel="noopener noreferrer"` আছে এবং উৎস স্পষ্ট
- [ ] স্ক্রিন/ডক বদলালে দাবি আসল অবস্থার সাথে মেলে (unsupported claim নেই)

## সম্পর্কিত Issue

<!-- Closes #... / Refs #... -->
