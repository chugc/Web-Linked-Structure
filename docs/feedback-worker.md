# Site/app feedback: separate ownership and safe delivery

## Current CHUGC path

The website and **Full + Lite 1.0.0-beta.2 / 1.0.0-beta.3 / 1.0.0-beta.4** bundled forms send to
`https://cciwbmtmlrlgpgewiaqk.supabase.co/functions/v1/study-feedback/submit`.
No GitHub login or browser credential is required. An accepted response means
**queued, not yet published**. The form warns that its title/body will become a
**public Issue in `chugc/Web-Linked-Structure`**, forbids personal data and
keeps security reports on the same owner's already-enabled **Temp private
vulnerability-report route** (GitHub login required). This repo's own private
reporting is currently disabled; the integration's enable request returned HTTP
403, so an unworking new security link is not advertised. Ordinary feedback goes
to this repo, **not** Temp. A maintainer can later enable this repo's private
reporting under Settings → Security and then update the private links separately.

This is an additive service in the existing Dabi project, not a new project:

| | CHUGC website / beta.2+ apps | Legacy Temp / old bundled beta.1 forms |
| --- | --- | --- |
| Edge Function | `study-feedback` | `feedback` (unchanged) |
| Private table / RPC | `study_feedback_queue` / `enqueue_study_feedback` | `feedback_queue` / `enqueue_feedback` (unchanged) |
| Issue destination | `chugc/Web-Linked-Structure` | `numb-netizen/Temp` (unchanged) |
| OIDC audience | `https://web.chugc.workers.dev/study-feedback-processor` | `https://hsc2027.de5.net/feedback-processor` (unchanged) |
| Authorized workflow | `chugc/Web-Linked-Structure/.github/workflows/feedback-issues.yml@refs/heads/main` | `numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main` (unchanged) |

Both services require GitHub's **verified RS256 signature**, exact issuer,
repository, main ref, workflow, `schedule`/`workflow_dispatch` event and valid
issue/expiry times for private queue/mark access. **Neither identity is allowed
into the other queue.** There is no queue copying, migration, shared drain or
cross-repository issue token. The legacy function, migration and other repo are
not edited by this change. Old records remain with their original owner.

### Limits and privacy

- Title: 120 characters; body: 500; request body: 4096 bytes. No attachment,
  account, telemetry, contact field, portal credential or quiz-answer collection.
- RLS enabled, no public read/write policy, table/function grants revoked from
  `PUBLIC`, `anon`, `authenticated`. Only the server's existing service-role key
  accesses the database; the key is never returned or bundled.
- A **separate serialized advisory lock** enforces five accepted CHUGC submissions
  per hour, globally across this site's browsers/apps. Temp keeps its own existing
  quota. This is limited abuse resistance, not a complete anti-spam system.
- Exact CORS origins: `https://web.chugc.workers.dev`, Windows Lite virtual-host origin `https://chugc.cc.cd`, stable Android offline origin
  `https://hsc2027.de5.net`, `hscapp://site`, and
  current Linux Lite `http://127.0.0.1:19829`. No wildcard or arbitrary preview host.
  CORS is a browser policy, not authentication for the anonymous submit API.
- Submissions remain in the queue after publication. The project owner must
  monitor abuse, retention and appropriate deletion; no automatic purge is claimed.

### Worker and failure behavior

The main-only delivery job runs at minutes **7, 22, 37, 52** (about every 15 minutes)
or on manual dispatch. GitHub schedules can be delayed or disabled on inactive
repositories. It reads at most five pending items and publishes only to its own
repository, with job-scoped `issues: write` + `id-token: write` permissions. There
is no stored PAT/GitHub secret. Non-owner, fork, branch and wrong-event contexts
exit diagnostically **before any token or network request**, with read-only
permissions. Authorized errors fail visibly; do not use `continue-on-error`.

Text is escaped against HTML/Markdown injection and @mentions. A stable hidden
UUID marker identifies each queue item; retries search all issue states and skip
pull requests before creating an Issue. If publication succeeds but marking fails,
the next run recovers the existing Issue rather than posting it again. Do not run
a second unrelated worker against the same table. Deleting an Issue/its marker or
manually editing queue state can defeat this retry deduplication.

The form disables repeated in-flight submits, times out after 15 seconds, keeps
text on failure/quota/invalid responses, and does not erase edits made while a
request was pending. A lost acknowledgement can still mean the server accepted
the message: retrying the *form* may enqueue a second item. There is no false
exactly-once claim. Offline apps can read the form but cannot deliver feedback
without internet. The no-JS fallback is a public Issue link requiring GitHub login.

### Native app and validation details

- Windows Lite allows **only the exact new submit URL and POST/OPTIONS** as an
  external renderer request in normal mode; all external requests are denied in
  `--smoke`. Query suffixes, redirects to other endpoints, other methods, the old
  Temp endpoint and lookalike hosts are not newly allowlisted.
- Full Electron's blanket HTTP/HTTPS cancellation is **inside `runSmoke` only**;
  it was not a normal-mode feedback defect. Its normal network policy is unchanged.
- Android leaves Supabase requests to the network; the Linux Lite dead proxy is
  also **smoke-only**, not a normal feedback block. Their exact app origins are
  covered by the new function's CORS tests. No security bypass/native bridge added.
- One shared test driver (`tests/fixtures/feedback-smoke.js`) runs only in test
  mode: a real **network-blocked** offline attempt, then mocked accepted, 429,
  invalid, server-failure, network-failure and concurrent-edit responses. It runs
  in the actual native Lite packages, full desktop packages, disconnected Android
  instrumentation and local browser tests. Mock success is not proof of a live
  production Issue. Tests do not submit production feedback or consume the quota.
- Backend tests verify exact identity separation, malformed/oversized input,
  scoped private reads/marks, CORS, rate-limit responses, safe escaping and retry
  recovery. Immutable new Full/Lite releases preserve all beta.1 assets.

## Deployment / verification order

1. Run Node/Python/browser tests; review the additive migration and function.
2. Apply `20261119100000_study_feedback_queue.sql` **once** to Dabi and create
   `study-feedback` with gateway JWT verification **off**. Public submit has no
   Supabase JWT; private routes perform the stricter GitHub OIDC checks themselves.
   Keep the existing `feedback` function, secrets, queue and Temp workflow untouched.
3. Keep the verified enabled Temp private-security route until this repo's own
   private reporting is enabled by an authorized maintainer. Never advertise a
   disabled private route or use public Issues for sensitive reports.
4. Verify new function metadata and RLS/grants without reading feedback contents.
   Release preparation also runs `scripts/check-feedback-service.cjs` from CI:
   real OPTIONS for all five exact native/web origins, no CORS for an untrusted
   origin, and anonymous queue GET must return 401. It sends no submit POST or
   credential and does not read messages. Failure blocks draft creation.
   Build and test new immutable Full/Lite beta.2 packages; publish only after all
   native/emulator/website checks pass. Never replace the public beta.1 files.
5. Merge the checked source, let Pages deploy, verify pinned public downloads and
   the live form/script. Dispatch `feedback-issues.yml` from **main** once and
   inspect the delivery job, not merely the diagnostic job. An empty-queue success
   proves identity/integration, not a submitted Issue; avoid unsolicited test Issues.
6. Monitor this worker separately from Temp's. On rollout trouble, keep the old
   releases available and disable only the new worker if necessary; never broaden
   OIDC or repoint/drain the legacy queue to hide errors.

## Historical recurring errors (resolved before this feature)

The earlier copied five-minute worker in this repo invoked **Temp's** queue with
a wrong identity. Forty inspected scheduled runs failed, including
[44927532462](https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/44927532462),
while the authorized [Temp run 44927808173](https://github.com/numb-netizen/Temp/actions/runs/44927808173)
succeeded. The old duplicate schedule was paused, removed and replaced with a
read-only manual diagnostic in PR #5. Main diagnostic
[44932361533](https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/44932361533)
passed with delivery skipped. That repair did **not** grant this repo access to
the shared queue or modify its backend. This feature adds a **different** queue,
function, audience and authorized worker instead of undoing that repair.

The old job's full log could not be downloaded in the restricted agent network;
no exact console message or production HTTP 401 is claimed. Gmail was not
connected/read/changed. Matching a particular email still requires its subject
or error text. Existing notifications cannot be recalled, and unrelated future
workflow failures may still send notifications.
