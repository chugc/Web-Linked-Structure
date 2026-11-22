const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('production signing is manually dispatched, main-only and protected by an environment', () => {
  const workflow = read('.github/workflows/windows-signing.yml');
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s*(push|pull_request):/m);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /environment: windows-signing/);
  assert.match(workflow, /secrets\.WINDOWS_SIGNING_PFX_BASE64/);
  assert.match(workflow, /secrets\.WINDOWS_SIGNING_PFX_PASSWORD/);
  assert.match(workflow, /vars\.WINDOWS_SIGNING_CERT_SHA1/);
  assert.match(workflow, /verify-signature\.ps1/);
  assert.doesNotMatch(workflow, /-AllowUntrustedTestCertificate/);
  assert.match(workflow, /needs: sign/);
  assert.match(workflow, /study-portal-v.*windows-signed/);
});

test('forced signing, trusted verification and isolated dummy CI build are all required', () => {
  const build = read('desktop/scripts/build-signed.ps1');
  const verify = read('desktop/scripts/verify-signature.ps1');
  const testScript = read('desktop/scripts/test-signing.ps1');
  for (const required of ['WINDOWS_SIGNING_PFX_BASE64','WINDOWS_SIGNING_PFX_PASSWORD','WINDOWS_SIGNING_CERT_SHA1','HasPrivateKey','EphemeralKeySet','--config.win.signAndEditExecutable=true','--config.forceCodeSigning=true','Remove-Item -LiteralPath $pfx']) assert.ok(build.includes(required), required);
  for (const required of ['Get-AuthenticodeSignature','SignerCertificate.Thumbprint','TimeStamperCertificate',"else { @('Valid') }"]) assert.ok(verify.includes(required), required);
  assert.match(testScript, /dist-ci-signed/);
  assert.match(testScript, /Production verifier accepted the untrusted test certificate/);
  assert.match(read('.github/workflows/desktop.yml'), /\.\/scripts\/test-signing\.ps1/);
  assert.equal(require('../desktop/package.json').build.win.signAndEditExecutable, false, 'normal beta remains explicitly unsigned');
});

test('Windows Full/Lite and Linux instructions distinguish trust, provider custody and verification without claiming completed signing', () => {
  const docs = read('docs/desktop-signing.md');
  for (const token of ['Windows Full/Lite এখনো unsigned', 'windows-signing', 'WINDOWS_SIGNING_PFX_BASE64', 'WINDOWS_SIGNING_PFX_PASSWORD', 'WINDOWS_SIGNING_CERT_SHA1', 'publish_signed_beta=false', 'publish_signed_beta=true', 'non-exportable', 'HSM', 'SmartScreen', 'Full Windows', 'Lite ZIP', 'signtool verify /pa /all /v', 'gpg --full-generate-key', 'gpg --armor --export', 'gpg --verify', 'sha256sum --check', 'full public fingerprint', 'encrypted offline backup', 'InRelease', 'private key/passphrase নয়']) assert.ok(docs.includes(token), token);
  assert.doesNotMatch(docs, /gpg --export-secret|--trust-model always|--allow-unauthenticated|Set-ExecutionPolicy Unrestricted/);
  assert.ok(read('README.md').includes('docs/desktop-signing.md'));
  assert.ok(read('docs/lite-applications.md').includes('desktop-signing.md'));
});
