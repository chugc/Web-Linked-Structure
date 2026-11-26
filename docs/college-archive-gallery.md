# Dated college archive, consent-only gallery and teacher-source notes

## Scope and source dates

Target: the existing **`chugc/Web-Linked-Structure` / https://web.chugc.workers.dev/** website. An earlier revision of this document named the previous `numb-netizen/Web-Linked-Structure` / `chugc.cc.cd` deployment; that origin is now only the **Windows Lite WebView2 virtual-host mapping** (bundled offline snapshot, not a live fetch), so this note always refers to the current public origin, and requested **verified-only teacher social links**.

This is a small, attributed historical supplement inside existing pages, not an import of the WordPress website, staff database, form service or a claim that old notices are current.

| Material | Original publication / content date | Actual archive capture |
| --- | --- | --- |
| [College homepage](https://web.archive.org/web/20260414142643/https://chugc.edu.bd/) | Last content update unknown; contains material of several ages | 14 April 2026, 14:26:43 UTC |
| [Scholarship-fraud warning](https://web.archive.org/web/20260118170916/https://chugc.edu.bd/?p=984) | 31 December 2023; refers to the 2023–24 academic year | 18 January 2026, 17:09:16 UTC |
| 2025–26 class-eleven stipend form listing on that homepage | Listed 3 February 2026; form body/current eligibility not verified | Same 14 April homepage capture |
| [Legacy `?page_id=167`](https://web.archive.org/web/20260414160043/https://chugc.edu.bd/?page_id=167) | Page title **পরীক্ষার ফলাফল**, not a college-profile page | 14 April 2026, 16:00:43 UTC |

The supplied URL's `20260414` is a capture date, not proof that every fact was updated then or a reason to call all material exactly 1.8 years old. Wayback can redirect subpages to captures on different dates; the actual resolved dates above are retained.

## What is displayed

- `college-info.html#archive-info`: archive-labelled EIIN/address and an expandable historical phone/email. The old phone **is not a new click-to-call contact** and does not overwrite the booklet's existing number. Original booklet history, founding/governmentalization dates, NU code, portal links and weekly vigilance teams remain unchanged.
- Two dated historical-notice summaries. No old application form is presented as currently valid; no deadline, fee, scholarship entitlement or policy is inferred.
- Corrected the misleading attribution of `?page_id=167`: its original link is retained as a legacy **results** page with the actual captured source, rather than calling it an online college introduction.
- `teachers.html#teacher-sources`: dated source and social-identity policy. All **14 existing photographed teacher/contact cards, four council contacts, IDs and phone numbers** remain unchanged and collapsed by default. Two pre-existing extra names from the old online list remain explicitly historical; no current appointment, promotion or posting is asserted.
- Direct home → gallery/archive and gallery ↔ teacher-source connections. No new page or tracker identity is created; the existing 37 navigable / 34 indexed page coverage remains.

## Gallery sources and honest network boundary

`college-info.html#photo-gallery` has three entries:

1. The existing **user-provided** 1000×400 campus photo, `assets/college-campus.webp`, SHA-256 `6f59c08d3eb4b5ccdaf398758970678088fd2ad11edb29315311cd3f00a63892`. The original upload and accepted background styling are unchanged. This photo is **not** attributed to Wayback. No rejected gate photo or separate home photo card is reintroduced.
2. Victory Day 2025, whose archived homepage caption says a tribute to the martyrs. [Exact image URL from that source](https://web.archive.org/web/20260414142643im_/https://chugc.edu.bd/wp-content/uploads/2025/12/IMG-20251216-WA0025.jpg).
3. Martyred Intellectuals Day 2025, whose homepage caption says a floral tribute. [Exact image URL from that source](https://web.archive.org/web/20260414142643im_/https://chugc.edu.bd/wp-content/uploads/2025/12/IMG-20251214-WA0006.jpg).

**The two archival JPEG binaries could not be downloaded/visually inspected in this agent environment.** Direct custom-domain/Wayback TLS access is unavailable; the markdown fetch service cannot supply a usable binary here. The source homepage, original photo URLs and captions were read; that is not independent verification of image pixels, people, exact photography dates or current remote availability. No searched/AI replacement, misleading local placeholder photo or invented identity/date has been substituted.

The UI therefore makes the boundary explicit:

- Only the existing local campus photo has an initial image `src`. The two archival photos have **no image element/request until an explicit per-photo button click**. JavaScript creates their image elements only in that click handler.
- No eager Wayback, Facebook, CDN, social SDK, iframe, tracking-pixel or image request. Source links are normal anchors with `noopener noreferrer` and `referrerpolicy="no-referrer"`; requested images also suppress referrers.
- Captions explicitly come from the historical source, not a new current event or an independently established photography date.
- Loading/failure status is announced politely. Keyboard focus stays on the triggering button; hide/show reuses the already loaded image. A **15-second UI timeout** restores a usable retry/source path; there is no automatic retry/polling.
- With JavaScript disabled or the enhancement blocked, the local photo, captions and exact external image links still work as ordinary HTML. Failed images are removed, not left as broken-image icons covering the captions.
- Internet and a working archive server are required. Native Full desktop deliberately blocks HTTP subresources; offline/native environments may fail to load these images. The explicit source links can open outside the app. **No native policy/allowlist is weakened.**
- Remote images are not downloaded into offline manifests or native packages. The local page/style/script/campus image are included; the manifest has **123 local resources** after this update. Existing large speech MP4 exclusions remain.

Rights remain with the original rights holders. Neither a user's link nor an archived official page establishes an open-content licence, user authorship or college endorsement. This update links to the historical files instead of redistributing unverified originals.

## Teacher Facebook/profile links

**No verified teacher Facebook URL was established from the reviewed source**, and several archived profile subpages could not be retrieved. This does not prove that teachers have no social accounts. It means none can honestly be added under the user's verified-only instruction.

`teacherSocialLinks` is intentionally empty. The generator rejects nonempty automatic additions pending a separate identity/source review. No same-name search result, guessed username, fake link, Facebook login, embedded social widget, new personal phone or extra contact record is added.

## Implementation and regeneration

- `data/college-archive.json`: reviewed facts, exact sources/capture dates, unknown update date, caption provenance and empty verified-social list.
- `scripts/college-archive.cjs`: validation, escaping and deterministic marked HTML blocks for college/teacher pages. Rejects arbitrary source origins, unreviewed socials, changed campus image and duplicate photo IDs.
- `site/assets/college-archive.css`: scoped, responsive light/dark layout and visible keyboard focus; no remote CSS/font/image dependency or extra animation loop.
- `site/assets/college-gallery.js`: explicit-click image enhancement with hard allowlist for only the two reviewed image URLs; no storage, credentials, API/client or score/progress changes.

```bash
node scripts/college-archive.cjs
node scripts/offline-manifest.cjs site
node scripts/college-archive.cjs --check
node --test tests/*.test.cjs
```

## Validation and limits

`tests/college-archive.test.cjs` adds eight Node checks for dating, unchanged booklet contacts/history, strict source validation, HTML escaping, preserved teacher records, no guessed social link, no eager/unsafe requests and exact offline inclusion.

`tests/college-archive-browser.cjs` covers explicit requests, hide/show without a second request, source-tab isolation, per-photo error, 15-second timeout/no retry, keyboard focus, unchanged storage, no-JS/missing-script/blocked-storage, light/dark at 320/1440 px, text spacing and **eight default axe + WCAG 2.2 target-size audits**. External image/source requests are intercepted with clearly named test fixtures, not sent to Wayback/Facebook. Passing fixture tests do **not** prove actual remote archival image availability or accessibility of uninspected photo contents.

The website workflow retains the original ten browser suites and adds this one (eleven total). Primary 164 all-page/fallback audits plus existing 47 interactive audits plus the eight archive/gallery audits give **219 automated audits**; inconclusive findings and the existing missing video captions remain manual-review limitations, not WCAG certification.

This website update does not publish/replace/re-sign a native binary, change any of the five historical releases/tags/29 assets, create/recover keys, touch backend/Sheets/Notion/Supabase records or make a production feedback submission. Automatic package/test artifacts are distinct from published releases. Deployment uses a checked PR and exact-main Pages verification.
