'use strict';
// Cryptographically verified mirror of owner-published releases from
// numb-netizen/Web-Linked-Structure onto chugc/Web-Linked-Structure.
// Reuses the verified release-signed Android APK rather than producing an unsigned/debug beta.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const SOURCE_REPO = 'numb-netizen/Web-Linked-Structure';
const TARGET_REPO = 'chugc/Web-Linked-Structure';

// Ordered chronologically so the primary release-signed Android APK is published last
// and appears first on https://github.com/chugc/Web-Linked-Structure/releases.
const PINNED_RELEASES = [
  {
    tag: 'study-portal-lite-v1.0.0-beta.1',
    targetCommit: '036ad38667d8373e7fd2fb4384d707de8a7acb7e',
    assets: {
      'BUILD-INFO.json': {size: 1354, sha256: '66abf81d3d9fc984536769046515511a64f61c56fe35e24b54bc6df2f5e6a8ec'},
      'CHUGC-Study-Portal-Lite-1.0.0-beta.1-linux.deb': {size: 3801868, sha256: '2e73a2ca9d1522f7f19f1c3f70d6d50534ebc4d3238139a20fdd47a1bb13fa85'},
      'CHUGC-Study-Portal-Lite-1.0.0-beta.1-windows-x64.zip': {size: 4367838, sha256: '6aa2120e93b69243e8096e6ee0f752e1ff267f3535844480168f7b67b088ecce'},
      'SHA256SUMS.txt': {size: 479, sha256: '65868d5bea9fac4d85ead4d30a7489c652213ad10d91f0d1e8df3b901364b8d1'},
      'START-HERE.txt': {size: 3004, sha256: '6763a9180d6c6f065d104df856861a15dba740dffa4883d3111871cd0a6ef53d'},
      'TEST-RESULTS.json': {size: 4234, sha256: '1f292f4e1969e7f00840dfccab72975667934e97670718d7d6fb4f0acbe3d886'},
    },
  },
  {
    tag: 'study-portal-v1.0.0-beta.1',
    targetCommit: 'dc99dab83656f4624b9d75b0c305626808c26aa1',
    assets: {
      'ANDROID-VERIFICATION.txt': {size: 2343, sha256: '75f14d2e894b7585fd8f84d82c4b01fecc5279639ac6fc95aa39b70745bad964'},
      'BUILD-INFO.json': {size: 1280, sha256: 'a559103ab2729a9302adcc14f5716545d80084106410b70aa6aac9b61299ed17'},
      'CHUGC-Study-Portal-1.0.0-beta.1-android-debug.apk': {size: 4218322, sha256: 'e2aa8aa245b726709dd6b898f9d621796c5048e2c8814a401efc3020bd24706e'},
      'CHUGC-Study-Portal-1.0.0-beta.1-linux-x86_64.AppImage': {size: 131336297, sha256: '88d98b54c6e08978b318300dfa171cc5f003b0d5ed98ec953c985a32f876ef4f'},
      'CHUGC-Study-Portal-1.0.0-beta.1-windows-x64-setup.exe': {size: 115438753, sha256: 'cbe8b2430e95d558c27d6aa97d4973fd3d013dc152cb5678581d779a4ed83719'},
      'SHA256SUMS.txt': {size: 529, sha256: '78070ad5018a2254385d2ffd8c229f09d97326cc17423ddba80a3ca68e6a3008'},
    },
  },
  {
    tag: 'study-portal-v1.0.0-beta.2',
    targetCommit: '559deb3ba38a4e746e3445a7499183d242f9cc35',
    assets: {
      'ANDROID-VERIFICATION.txt': {size: 2343, sha256: 'd6c9e6b28ae8eac6d4b5b1b3b00c1ea24d05f31b4ad356da47502e202ab435b3'},
      'BUILD-INFO.json': {size: 1280, sha256: 'e5623ee514c46f2b4932d599988290f646755441edc6cc02fc37cc282f73133d'},
      'CHUGC-Study-Portal-1.0.0-beta.2-android-debug.apk': {size: 4220742, sha256: 'a6b09603dd3679d46121966125503007f0ac70db47258a39a13e7a433befdcc2'},
      'CHUGC-Study-Portal-1.0.0-beta.2-linux-x86_64.AppImage': {size: 131340393, sha256: 'f988e6146423be2e5b8eb327851e775b85de7dd909843dcb467facc26cdf21e9'},
      'CHUGC-Study-Portal-1.0.0-beta.2-windows-x64-setup.exe': {size: 115441704, sha256: 'f41aadbac8884b64cda60047b658ca5394974b32473a0cf3ed163908dbbd3822'},
      'SHA256SUMS.txt': {size: 529, sha256: '1985a3e6b92c907c056d160242e3bf33a77d24da0ac1c025ab66c72771474752'},
    },
  },
  {
    tag: 'study-portal-lite-v1.0.0-beta.2',
    targetCommit: '559deb3ba38a4e746e3445a7499183d242f9cc35',
    assets: {
      'BUILD-INFO.json': {size: 1354, sha256: 'b9e16c5d126ffdd39f90c82ad2a7692c6ed72e43acb2ca6cfdf974d4baee1bab'},
      'CHUGC-Study-Portal-Lite-1.0.0-beta.2-linux.deb': {size: 3804392, sha256: '8eb9a4b330c3530d171ddf87687b5a7ca58694d8a3a736f7cd97c556a63022b3'},
      'CHUGC-Study-Portal-Lite-1.0.0-beta.2-windows-x64.zip': {size: 4371711, sha256: 'bb6c410ee2d9cd2293ea39d416154bdfd72124206c063c92d16ca4d335e35dba'},
      'SHA256SUMS.txt': {size: 479, sha256: '163b69020a65af5a208b101b369ff3cd27b269d5a661046c820ff1a180666ebe'},
      'START-HERE.txt': {size: 3784, sha256: '0af6625fa08dba3a62aed3fdb2e1f3b8838573f9fdbc82509b4e8e81372da695'},
      'TEST-RESULTS.json': {size: 4646, sha256: '41e5ca24d2e96a532599245e66d3b9f40ed6967529840aa0b66c3cb74b599906'},
    },
  },
  {
    tag: 'study-portal-v1.0.0-beta.2-android-signed',
    targetCommit: '6b62d78d10af2a75c6691d8272ef8e50619fc3e1',
    assets: {
      'ANDROID-SIGNING-CERT.der': {size: 1251, sha256: 'b272f92a219ddaa5e9e3b9fc25a5a3d8544080e4bb381e0c7bbe858d301a8fc8'},
      'ANDROID-VERIFICATION.txt': {size: 2349, sha256: '2c078096b88633680bdc7663f57b667875147062d33e6354c80af26ea1979233'},
      'BUILD-INFO.json': {size: 1197, sha256: '867f0e88e25f68011c67114edacbfbeb8335c1801a226fc76947de32261b57d2'},
      'CHUGC-Study-Portal-1.0.0-beta.2-android-release.apk': {size: 4150762, sha256: '3423325779d6d0ae713f5495f3c0d8a9bc70039c6fd3171b38df2f10e5a094ec'},
      'SHA256SUMS.txt': {size: 382, sha256: 'a9ef9bf7ebd4b1398a9d2fd00c88bd6a3942d7ee0de7f1bf0fbaa8dfeb635f48'},
    },
  },
];

async function sha256File(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function parseSha256Sums(content) {
  const entries = new Map();
  for (const raw of content.trim().split(/\r?\n/)) {
    const match = /^([a-f0-9]{64})  ([^\s/\\]+)$/.exec(raw);
    assert.ok(match, `Malformed SHA256SUMS line: ${raw}`);
    assert.ok(!entries.has(match[2]), `Duplicate SHA256SUMS entry: ${match[2]}`);
    entries.set(match[2], match[1]);
  }
  assert.ok(entries.size > 0, 'Empty SHA256SUMS.txt');
  return entries;
}

function rewriteReleaseNotes(body) {
  // Point release download/tag links inside mirrored release notes to chugc/Web-Linked-Structure
  // while keeping original GitHub Actions run provenance URLs intact.
  return String(body || '').replace(
    /https:\/\/github\.com\/numb-netizen\/Web-Linked-Structure\/releases\//g,
    `https://github.com/${TARGET_REPO}/releases/`
  );
}

async function verifyDownloadedRelease(directory, spec) {
  const expectedNames = Object.keys(spec.assets).sort();
  const actualNames = fs.readdirSync(directory).sort();
  assert.deepEqual(actualNames, expectedNames, `${spec.tag}: unexpected or missing release files`);

  for (const name of expectedNames) {
    const file = path.join(directory, name);
    const stat = fs.lstatSync(file);
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${spec.tag}/${name} must be a regular file`);
    assert.equal(stat.size, spec.assets[name].size, `${spec.tag}/${name} byte count mismatch`);
    const actualSha = await sha256File(file);
    assert.equal(actualSha, spec.assets[name].sha256, `${spec.tag}/${name} SHA-256 mismatch`);
  }

  const sums = parseSha256Sums(fs.readFileSync(path.join(directory, 'SHA256SUMS.txt'), 'utf8'));
  for (const [name, digest] of sums.entries()) {
    assert.ok(spec.assets[name], `${spec.tag}: SHA256SUMS references unexpected file ${name}`);
    assert.equal(digest, spec.assets[name].sha256, `${spec.tag}: SHA256SUMS mismatch for ${name}`);
  }
}

function releaseExists(repo, tag) {
  try {
    execFileSync('gh', ['api', `repos/${repo}/releases/tags/${tag}`, '--jq', '.id'], {stdio: ['ignore', 'pipe', 'pipe']});
    return true;
  } catch {
    return false;
  }
}

async function mirrorAll() {
  assert.equal(process.env.GITHUB_REPOSITORY, TARGET_REPO, `Must run in ${TARGET_REPO}`);
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main', 'Must run from refs/heads/main');
  assert.equal(process.env.GITHUB_EVENT_NAME, 'workflow_dispatch', 'Must run via workflow_dispatch');

  const summary = [];
  for (const spec of PINNED_RELEASES) {
    execFileSync('git', ['cat-file', '-e', `${spec.targetCommit}^{commit}`], {stdio: 'ignore'});
    if (releaseExists(TARGET_REPO, spec.tag)) {
      console.log(`Skipping existing release ${spec.tag} on ${TARGET_REPO} (immutable)`);
      summary.push({tag: spec.tag, action: 'skipped-existing'});
      continue;
    }

    const metaRaw = execFileSync('gh', ['api', `repos/${SOURCE_REPO}/releases/tags/${spec.tag}`], {encoding: 'utf8'});
    const meta = JSON.parse(metaRaw);
    assert.equal(meta.draft, false, `${spec.tag}: refusing to mirror draft release`);
    assert.equal(meta.target_commitish, spec.targetCommit, `${spec.tag}: target commit mismatch`);

    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-mirror-'));
    try {
      const assetsDir = path.join(temp, 'assets');
      fs.mkdirSync(assetsDir);
      execFileSync('gh', ['release', 'download', spec.tag, '--repo', SOURCE_REPO, '--dir', assetsDir], {stdio: 'inherit'});
      await verifyDownloadedRelease(assetsDir, spec);

      const notesFile = path.join(temp, 'RELEASE-NOTES.md');
      fs.writeFileSync(notesFile, rewriteReleaseNotes(meta.body), 'utf8');
      const assetPaths = Object.keys(spec.assets).sort().map(name => path.join(assetsDir, name));

      execFileSync('gh', [
        'release', 'create', spec.tag,
        ...assetPaths,
        '--repo', TARGET_REPO,
        '--title', meta.name || spec.tag,
        '--notes-file', notesFile,
        '--target', spec.targetCommit,
        '--prerelease',
      ], {stdio: 'inherit'});

      const createdId = execFileSync('gh', ['api', `repos/${TARGET_REPO}/releases/tags/${spec.tag}`, '--jq', '.id'], {encoding: 'utf8'}).trim();
      console.log(`Published verified release ${spec.tag} on ${TARGET_REPO} (releaseId=${createdId})`);
      summary.push({tag: spec.tag, action: 'published', releaseId: Number(createdId)});
    } finally {
      fs.rmSync(temp, {recursive: true, force: true});
    }
  }
  console.log(JSON.stringify({repository: TARGET_REPO, releases: summary}, null, 2));
}

if (require.main === module) {
  mirrorAll().catch(error => {
    console.error(error && error.stack ? error.stack : error);
    process.exitCode = 1;
  });
}

module.exports = {
  SOURCE_REPO,
  TARGET_REPO,
  PINNED_RELEASES,
  parseSha256Sums,
  rewriteReleaseNotes,
  verifyDownloadedRelease,
};
