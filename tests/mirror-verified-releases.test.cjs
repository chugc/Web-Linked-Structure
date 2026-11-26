'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const signed = require('../data/android-signed-release.json');
const {
  SOURCE_REPO,
  TARGET_REPO,
  PINNED_RELEASES,
  rewriteReleaseNotes,
  verifyDownloadedRelease,
} = require('../scripts/mirror-verified-releases.cjs');

const ROOT = path.resolve(__dirname, '..');

test('pinned release mirror preserves the exact release-signed Android APK and target commits', () => {
  assert.equal(SOURCE_REPO, 'numb-netizen/Web-Linked-Structure');
  assert.equal(TARGET_REPO, 'chugc/Web-Linked-Structure');
  assert.equal(PINNED_RELEASES.length, 5);
  assert.equal(PINNED_RELEASES.at(-1).tag, 'study-portal-v1.0.0-beta.2-android-signed');

  // The mirror is a one-time backfill of the five releases that were published in
  // numb-netizen/Web-Linked-Structure. Later signed Android betas (e.g. beta.4) are
  // produced natively in this repository, so they are deliberately absent here and
  // data/android-signed-release.json must not be required to appear in the mirror.
  const mirroredSignedTag = 'study-portal-v1.0.0-beta.2-android-signed';
  const signedSpec = PINNED_RELEASES.find(r => r.tag === mirroredSignedTag);
  assert.ok(signedSpec, 'the historical mirrored signed APK stays pinned');
  assert.equal(signedSpec.targetCommit, '6b62d78d10af2a75c6691d8272ef8e50619fc3e1');
  assert.equal(signedSpec.assets['ANDROID-SIGNING-CERT.der'].sha256, signed.android.certificateSha256,
    'the pinned certificate is the same persistent key that signs the current beta');
  assert.ok(!PINNED_RELEASES.some(r => r.tag === signed.tag) || signed.tag === mirroredSignedTag,
    'a natively produced signed release is never listed as a mirror source');

  for (const spec of PINNED_RELEASES) {
    assert.match(spec.targetCommit, /^[a-f0-9]{40}$/, spec.tag);
  }

  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/mirror-verified-releases.yml'), 'utf8');
  assert.match(workflow, /github\.repository == 'chugc\/Web-Linked-Structure'/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /github\.event_name == 'workflow_dispatch'/);
  assert.doesNotMatch(workflow, /--clobber|pull_request_target/);
});

test('release verifier enforces exact filenames, byte sizes, SHA-256 digests and honest provenance links', async () => {
  const sampleBody = [
    'Download: https://github.com/numb-netizen/Web-Linked-Structure/releases/download/study-portal-v1.0.0-beta.2-android-signed/CHUGC-Study-Portal-1.0.0-beta.2-android-release.apk',
    'Producing run: https://github.com/numb-netizen/Web-Linked-Structure/actions/runs/45046015701',
  ].join('\n');
  const rewritten = rewriteReleaseNotes(sampleBody);
  assert.match(rewritten, /https:\/\/github\.com\/chugc\/Web-Linked-Structure\/releases\/download\//);
  assert.match(rewritten, /https:\/\/github\.com\/numb-netizen\/Web-Linked-Structure\/actions\/runs\/45046015701/);

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-mirror-test-'));
  try {
    const payload = Buffer.from('verified-payload-bytes');
    const payloadSha = crypto.createHash('sha256').update(payload).digest('hex');
    const sumsContent = `${payloadSha}  sample.bin\n`;
    const sumsSha = crypto.createHash('sha256').update(sumsContent).digest('hex');

    fs.writeFileSync(path.join(temp, 'sample.bin'), payload);
    fs.writeFileSync(path.join(temp, 'SHA256SUMS.txt'), sumsContent);

    const spec = {
      tag: 'test-tag',
      assets: {
        'sample.bin': {size: payload.length, sha256: payloadSha},
        'SHA256SUMS.txt': {size: Buffer.byteLength(sumsContent), sha256: sumsSha},
      },
    };
    await verifyDownloadedRelease(temp, spec);

    fs.writeFileSync(path.join(temp, 'sample.bin'), Buffer.from('tampered-payload-bytes'));
    await assert.rejects(() => verifyDownloadedRelease(temp, spec), /SHA-256 mismatch/);
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
});
