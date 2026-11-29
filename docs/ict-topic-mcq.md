# ICT topology/cable practice and speech-video import

## Reviewed source and scope

This is a **selective content import**, not a Temp merge, live exam-service integration or automatic synchronization.

- Repository: [`numb-netizen/Temp`](https://github.com/numb-netizen/Temp), pinned at **`f7e5613d3d1a267eac896ff07ae2a9cc80423e1d`**.
- ICT content commit: [`3731eb4a7ac5d8760e1c2888b5fa59e77563fdc3`](https://github.com/numb-netizen/Temp/commit/3731eb4a7ac5d8760e1c2888b5fa59e77563fdc3).
- Speech feature commit: [`7c5fcf3ec1a3ea0598ebc944d2eda8b3a01430b5`](https://github.com/numb-netizen/Temp/commit/7c5fcf3ec1a3ea0598ebc944d2eda8b3a01430b5).

Source HTML, CSS, JavaScript, quiz tuples and tests were read in ignored scratch; source scripts were not executed. Only the data, final MP4 and poster are copied byte-for-byte. The local UI is adapted to this site's accepted shell, local fonts, reciprocal links and offline/privacy boundaries. No Clarity, external font loader, Supabase exam key/client/migration, Sheet, student identity or production submission is imported. The existing, independent study-feedback service is unchanged.

| Unchanged source file | Bytes | SHA-256 |
| --- | ---: | --- |
| `data/mcq/ict-topology-cable.json` | 23,404 | `8199cc12fc2fbf40d17b49cda132a2cc78c6793351b0d3b9141d8516cfa50790` |
| `site/assets/hadis-special-speech.mp4` | 9,034,749 | `0e506581cda58c4c62cbe85115e7620386df38b557b49d9ab7e81535e3caaf06` |
| `site/assets/hadis-special-speech-poster.webp` | 19,616 | `d59e8f6bdd4cdb9d7eeee43793b9bb4901e0738b2deeb574be04b55f5babc636` |

These are file checksums, not Git blob IDs.

## ICT topic — not a whole chapter or a replacement Bangla test

`ict-mcq-test.html` is linked from the home feature cards/directory, `ict.html`, and contextual connections. Its subject, class and tracker links return to ICT resources without going through home. The speech is a separate community video, **not an ICT lesson**.

The source has **24 questions with explanations**, covering bus, star, ring, mesh, tree and hybrid topologies and their cables. They belong to a **topic within chapter two, কমিউনিকেশন সিস্টেম ও নেটওয়ার্কিং**. The raw source's `questions.ict["1"]` is its internal chapter index, not a claim of “first chapter.” Local question IDs are stable `ict-topology-cable-001` … `024`; no tracker ID is added or renumbered.

**All 24 remain explicitly AI-written drafts, not teacher-verified or official/board questions.** Their statements/answers/explanations have not received an independent educational fact-check. The page, summary notes, static sheet, home card and result retain that limitation and ask students to check textbooks/teachers. Import/format and answer-remapping tests do not certify the underlying facts.

### Local behavior

- Choose **10, 20 or all 24** unique questions. Questions stay in the bank's own order (topik note order) so the test reads straight through; only the options are shuffled, so the answer position never gives it away.
- Timed mode defaults to **40 seconds per question** and uses an absolute deadline, including after background throttling. Students can switch the limit **off before starting** to practice without a time limit.
- At most **three distinct selections per question**, then it locks. The rule explicitly includes radio-group arrow-key changes; the lock moves focus to the question's message before disabling its radios.
- Manual submission asks for confirmation and states the unanswered count. Cancel/Escape returns to submission. Expiry grades automatically, even while confirmation is open. Results distinguish correct, wrong and skipped answers and show every correct answer/explanation. No negative marks.
- Restart clears only the in-memory attempt. Leaving/reloading the page loses the attempt; no saving, synchronization, proctoring, leaderboard or tamper-resistant exam is promised.
- No name, email, account, network API or browser-storage access is used by the ICT engine/UI. Scores do not tick chapters or change any `hsc2027:` tracker, theme or motion preference.
- All 24 questions/answers/explanations also ship as ordinary HTML in `#ict-question-sheet`. It remains readable with JavaScript disabled, a missing bank script or blocked storage. Interactive controls stay hidden if the local bank cannot validate; the fallback message never claims that an online request is pending.
- The existing **130-question / 26-chapter Bangla bank, exact one-shot playlist, PDF/source rules, CSV and sheet remain independent and unchanged**.

### Data and regeneration

`data/mcq/ict-topology-cable.json` is the exact pinned source; `.gitattributes` fixes LF for its checksum on Windows. `scripts/ict-mcq.cjs` validates it, adds honest draft/provenance metadata and generates `site/assets/ict-mcq-bank.js` plus the marked question-sheet block inside `site/ict-mcq-test.html`. The intentionally separate `ict-mcq-core.js` does not invent PDF references to fit the Bangla-only schema. Text is escaped in static HTML/JS and inserted with `textContent` at runtime.

```bash
node scripts/ict-mcq.cjs
node scripts/site-navigation.cjs
node scripts/generate-sitemap.cjs
node scripts/breadcrumbs.cjs
node scripts/offline-manifest.cjs site
node scripts/ict-mcq.cjs --check
node --test tests/*.test.cjs
```

Changing the pinned source checksum requires reviewing the content and provenance again; it is not a command to silently accept arbitrary data.

## Speech video and offline-size boundary

`hadi-speech.html` plays the final source MP4, not the deleted/failed upload. Its container has H.264/AAC markers, **720 × 720** video and **115.193 seconds** duration, with movie metadata before media data. The web player has native controls, `playsinline`, `preload="none"`, a local poster, no autoplay and a download link. The home teaser does not embed a player or request the MP4. A media error exposes an honest message rather than covering the page.

**The source does not provide verified captions or a full transcript.** The page explicitly discloses that no complete text alternative exists; no fabricated transcript, empty caption track or accessibility-conformance claim is added. This remains an accessibility limitation requiring a checked transcription/captioning follow-up.

The MP4 is website-only:

- The existing offline-manifest allowlist excludes `.mp4`; the page, poster, interface and entire ICT test are included (121 resources after this update).
- Future Android, Electron Full, Windows Lite and Linux Lite packaging excludes MP4 files, preventing an unrequested 9 MB addition to offline apps or the Lite size budget. Lite's payload verifier still compares **every other source file byte-for-byte** and rejects extra/missing payload files; its explicit expected list excludes only `.mp4`.
- In an offline/native renderer the local video may be unavailable or not decodable. The page explains this and offers an explicit, pinned **“মূল ভিডিও (GitHub)”** link that native policies can open in an external browser. This requires internet; no third-party video request is automatic. The web download link alone is not a promise that an offline app contains the video.
- Previously published signed Android and Full/Lite releases, keys, pins, tags, package bytes and download targets are not changed. **No new native package is built or released by changing these content files.** Android content updates still require its existing verified-download/activation flow; desktop snapshots still require a future package to gain new content.

## Tests and limits

- `tests/ict-mcq.test.cjs`: pinned data, draft provenance, unchanged tuples, validation failures, linear question order/remapped option answers, allowed counts, three-pick lock, deadlines/untimed mode, idempotent results, escaped deterministic sheet, offline inclusion, reciprocal links and unchanged ICT chapter IDs.
- `tests/ict-mcq-browser.cjs`: real local 10/20/24 tests, keyboard locking/focus, correct/wrong/skipped scoring, confirmation/cancel, auto-expiry/restart, unchanged storage, blocked-bank/no-JS/storage fallbacks, light/dark 320/1440 px, text spacing and active/result axe checks. Remote requests are blocked; no exam/feedback data is submitted.
- `tests/hadi-speech.test.cjs`: exact media checksums/container, no autoplay/preload, explicit caption limitation, safe fallback, offline manifest and all four native packaging exclusions.
- `tests/hadi-speech-browser.cjs`: no eager MP4 request, actual local video decoding/playback/duration, pause, error/no-JS fallback, mobile/desktop and isolated new-tab behavior. The external link is intercepted with a test fixture.
- Existing shell/graph/theme/motion/numeral/credits guards deliberately cover **37 navigable pages**, not a weakened subset. The full accessibility matrix and existing Bangla, routines, feedback/native-policy, release and signing tests remain in place. Actual native package builds/GUI/signing require their existing platform CI; static exclusions and synthetic release-verifier fixtures are not a substitute.

### Completed local validation

- **221/221 Node tests** and **27/27 Python tests** passed; generator, sitemap/breadcrumb, release-contract and whitespace checks passed.
- All **10 browser suites** passed in local headless Chromium: Android presentation, web-linked, galaxy, text-motion, study-routines, Bangla MCQ, ICT MCQ, speech playback, desktop Lite and accessibility. These are browser/mocked-wrapper checks, not a new native SDK build or device certification.
- Primary accessibility coverage: **164 audits** across 37 navigable pages and fallbacks. Bangla/routines/galaxy/ICT add **47**, totaling **211** automated audits; final home cards also received **6 supplementary** targeted light/dark/reflow audits. Inconclusive `color-contrast`, `link-in-text-block` and `video-caption` findings remain for manual review, not silently counted as conformance.
- A direct byte comparison confirmed **24 existing Bangla, theme/motion, campus photo, routine, release/signing and backend files** are identical to the base. Only generated connection links changed on feedback/tracker/classes/community pages; their functions, data contracts and stored-progress identities did not.

The local results above were recorded before publication. Rollout uses a reviewed pull request: recheck its exact head and CI results, merge only after the required checks succeed, then verify the exact-main Pages deployment and live routes. A content deployment does not republish existing native releases, replace signing keys or automatically update installed desktop packages.
