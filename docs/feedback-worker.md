# Repeated feedback workflow failures / email notifications

## Verified cause, not a Gmail configuration change

The shared feedback queue's deployed function authorizes **only** the signed OIDC identity:

- repository `numb-netizen/Temp`;
- `refs/heads/main`;
- `numb-netizen/Temp/.github/workflows/feedback-issues.yml@refs/heads/main`;
- `schedule` / `workflow_dispatch`, the exact existing audience, valid signature and expiration.

A copied five-minute scheduler in **Web-Linked-Structure** was invoking the same queue using the wrong repository/workflow identity. The last 40 inspected scheduled runs failed, including [run 44927532462](https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/44927532462). The original authorized [Temp run 44927808173](https://github.com/numb-netizen/Temp/actions/runs/44927808173) succeeded, as did its preceding runs. Deployed function version 2 was read without reading queue contents; its identity gate matches the source. Regression tests reproduce HTTP 401 for a correctly signed but wrong-repository token, before database access.

The old run's full log download is unavailable in the agent's restricted network (GitHub redirects to a separate results host); only generic exit-1 annotations could be retrieved. Thus an exact old console message is **not** claimed. The copied job is provably misconfigured regardless, and must not be granted queue access just to make it green. Its repository-scoped `GITHUB_TOKEN` is also not a credential for creating issues in Temp.

Gmail is not connected in this session: no mail was read, deleted or marked read. A match to the user's exact message remains conditional on its subject/error text. A notification naming **Deliver site feedback to GitHub Issues** corresponds to this verified recurring failure; another subject should be investigated separately.

## Repair

1. Immediately paused only the misconfigured workflow in Web-Linked-Structure with `gh workflow disable feedback-issues.yml`. Temp's authorized scheduled worker remains active and unchanged. This stops new duplicate attempts while the source correction is reviewed; global GitHub/email notifications were not muted.
2. Removed this repository's duplicate cron. The retained manual-only workflow explains ownership; its diagnostic job has only `contents: read`, no issue/OIDC token permissions.
3. Added an exact repository/ref/workflow/event guard **before any network/token access** in the processor. Unrelated contexts return an explicit diagnostic result. Errors in the authorized context still fail loudly; no `continue-on-error` or blanket error swallowing was added.
4. Tests retain signature/audience/main/event/expiry enforcement, feedback validation/public CORS, escaping and issue deduplication, and add zero-network duplicate-context checks and the signed wrong-repository 401 regression.

The deployed function, DB schema, private queue, frontend endpoint, rate limit, CORS allowlist and existing Temp delivery path were not modified. No student data, messages or secrets were accessed. No feedback was submitted just to test a production queue.

After the manual-only workflow lands on main, it may be enabled again and dispatched once to verify its diagnostic is green; there is no longer a schedule in this repository. Monitor the **Temp** worker for actual queue delivery. Do not replay old unauthorized runs or change the OIDC allowlist to accept arbitrary forks. Stopping duplicate failures cannot recall notification emails already sent or guarantee that unrelated future errors will not generate mail.
