"""Offline tests; no real key creation, GitHub calls, submissions or secret provisioning."""
import base64
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import warnings
import zipfile

SPEC = importlib.util.spec_from_file_location('android_signing', Path(__file__).resolve().parents[1] / 'scripts/android_signing.py')
signing = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(signing)
DER = b'public-certificate-fixture'
SHA = hashlib.sha256(DER).hexdigest()
CONTEXT = {'GITHUB_ACTIONS': 'true', 'GITHUB_REPOSITORY': signing.REPO, 'GITHUB_REF': 'refs/heads/main',
           'GITHUB_WORKFLOW_REF': f'{signing.REPO}/.github/workflows/android-signing.yml@refs/heads/main',
           'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_SHA': 'a' * 40, 'GITHUB_RUN_ID': '123'}
BADGING = (f"package: name='{signing.CONFIG['android']['applicationId']}' "
           f"versionCode='{signing.CONFIG['android']['versionCode']}' versionName='{signing.CONFIG['version']}'\n")
VERIFIED = (f'Verified using v1 scheme (JAR signing): true\nVerified using v2 scheme (APK Signature Scheme v2): true\n'
            f'Signer #1 certificate DN: CN=CHUGC Study Portal\nSigner #1 certificate SHA-256 digest: {SHA}\n')


def apk(path, *, asset=b'offline-content', signatures=False):
    with zipfile.ZipFile(path, 'w') as archive:
        archive.writestr('AndroidManifest.xml', b'release-manifest')
        archive.writestr('assets/index.html', asset)
        archive.writestr('META-INF/library.kotlin_module', b'keep-library-metadata')
        if signatures:
            archive.writestr('META-INF/CHUGC.SF', b'public-signature')
            archive.writestr('META-INF/CHUGC.RSA', b'public-signature')
            archive.writestr('META-INF/MANIFEST.MF', b'public-signature')


class SigningTests(unittest.TestCase):
    def test_fingerprint_is_exact_public_sha256(self):
        self.assertEqual(signing.fingerprint('A' * 64), 'a' * 64)
        for value in (None, '', 'aa:' * 32, 'x' * 64, 'a' * 63, 'a' * 64 + '\n'):
            with self.subTest(value=value), self.assertRaises(signing.SigningError):
                signing.fingerprint(value)

    def test_private_directory_must_be_outside_checkout_including_symlinks(self):
        for path in (signing.ROOT, signing.ROOT / '.cache/keys', signing.ROOT / 'android/key.p12'):
            with self.assertRaises(signing.SigningError):
                signing.outside_checkout(path)
        with tempfile.TemporaryDirectory() as temporary:
            link = Path(temporary) / 'checkout-link'
            link.symlink_to(signing.ROOT, target_is_directory=True)
            with self.assertRaises(signing.SigningError):
                signing.outside_checkout(link / 'key.p12')

    def test_weak_password_rejected_before_directory_creation(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary) / 'key'
            for password in ('short', 'has spaces even though long', 'বাংলা-password-long'):
                with self.assertRaises(signing.SigningError):
                    signing.generate_key(directory, password)
                self.assertFalse(directory.exists())

    def test_key_generation_never_overwrites_and_uses_password_environment(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary) / 'key'
            password = 'unique-local-test-password'
            def fake_run(args, **kwargs):
                self.assertNotIn(password, ' '.join(map(str, args)))
                self.assertEqual(kwargs['password'], password)
                self.assertIn('-storepass:env', args)
                Path(args[args.index('-keystore') + 1]).write_bytes(b'encrypted-key-fixture')
                return b''
            with patch.object(signing, 'keytool', return_value='keytool'), patch.object(signing, 'run', side_effect=fake_run), patch.object(signing, 'certificate', return_value=DER):
                key = signing.generate_key(directory, password)
                self.assertEqual(key.stat().st_mode & 0o777, 0o600)
                self.assertEqual(json.loads((directory / 'PUBLIC-INFO.json').read_text())['certificateSha256'], SHA)
                with self.assertRaises(FileExistsError):
                    signing.generate_key(directory, password)
                self.assertEqual(key.read_bytes(), b'encrypted-key-fixture')
                self.assertNotIn(password.encode(), b''.join(p.read_bytes() for p in directory.iterdir()))

    def test_child_process_strips_raw_secret_env_and_failure_output(self):
        secrets = {signing.KEY_SECRET: 'private-b64', signing.PASSWORD_SECRET: 'private-pass'}
        with patch.dict(os.environ, secrets), patch.object(signing.subprocess, 'run') as child:
            child.return_value = subprocess.CompletedProcess([], 0, b'ok', b'')
            self.assertEqual(signing.run(['tool'], password='test-password'), b'ok')
            env = child.call_args.kwargs['env']
            self.assertNotIn(signing.KEY_SECRET, env)
            self.assertNotIn(signing.PASSWORD_SECRET, env)
            self.assertEqual(env['CHUGC_KEY_PASSWORD'], 'test-password')
            child.return_value = subprocess.CompletedProcess([], 1, b'private-b64', b'private-pass')
            with self.assertRaises(signing.SigningError) as error:
                signing.run(['tool'])
            self.assertNotIn('private', str(error.exception))

    def test_environment_must_preexist_and_allow_exactly_main_branch(self):
        good = {'deployment_branch_policy': {'protected_branches': False, 'custom_branch_policies': True}}
        cases = [(None, None), ({}, None),
                 (good, {'total_count': 0, 'branch_policies': []}),
                 (good, {'total_count': 1, 'branch_policies': [{'name': '*', 'type': 'branch'}]}),
                 (good, {'total_count': 1, 'branch_policies': [{'name': 'main', 'type': 'tag'}]}),
                 (good, {'total_count': 2, 'branch_policies': [{'name': 'main', 'type': 'branch'}]})]
        for environment, policies in cases:
            with self.subTest(environment=environment, policies=policies), patch.object(signing, 'gh_json', side_effect=[environment, policies]), self.assertRaises(signing.SigningError):
                signing.check_environment()
        with patch.object(signing, 'gh_json', side_effect=[good, {'total_count': 1, 'branch_policies': [{'name': 'main', 'type': 'branch'}]}]):
            self.assertEqual(signing.check_environment(), good)

    def test_metadata_permission_errors_are_not_treated_as_missing_configuration(self):
        with patch.object(signing.subprocess, 'run', return_value=subprocess.CompletedProcess([], 1, b'', b'HTTP 403')):
            with self.assertRaises(signing.SigningError):
                signing.gh_json('/metadata', optional=True)
        with patch.object(signing.subprocess, 'run', return_value=subprocess.CompletedProcess([], 1, b'', b'HTTP 404')):
            self.assertIsNone(signing.gh_json('/metadata', optional=True))

    def test_provision_rejects_rotation_and_unpinned_existing_secrets(self):
        with tempfile.TemporaryDirectory() as temporary:
            key = Path(temporary) / 'key.p12'
            key.write_bytes(b'encrypted-fixture')
            for old, names in (({'value': 'b' * 64}, []), (None, [{'name': signing.KEY_SECRET}])):
                with patch.object(signing, 'certificate', return_value=DER), patch.object(signing, 'check_environment'), patch.object(signing, 'gh_json', side_effect=[old, {'secrets': names}]), patch.object(signing, 'run') as child:
                    with self.assertRaises(signing.SigningError):
                        signing.provision(key, 'local-password')
                    child.assert_not_called()

    def test_provision_pins_before_sending_secrets_only_over_stdin(self):
        with tempfile.TemporaryDirectory() as temporary:
            key = Path(temporary) / 'key.p12'
            key.write_bytes(b'encrypted-fixture')
            with patch.object(signing, 'certificate', return_value=DER), patch.object(signing, 'check_environment'), patch.object(signing, 'gh_json', side_effect=[None, {'secrets': []}]), patch.object(signing, 'run') as child, contextlib.redirect_stdout(io.StringIO()) as output:
                signing.provision(key, 'local-password')
                calls = child.call_args_list
                self.assertEqual(calls[0].args[0][:4], ['gh', 'api', '--method', 'POST'])
                self.assertEqual(calls[0].args[0][-2:], ['--input', '-'])
                self.assertEqual(json.loads(calls[0].kwargs['data']), {'name': signing.FINGERPRINT_VAR, 'value': SHA})
                self.assertEqual(calls[1].kwargs['data'], b'local-password')
                self.assertEqual(calls[2].kwargs['data'], base64.b64encode(b'encrypted-fixture'))
                self.assertNotIn('local-password', output.getvalue())
                self.assertNotIn('encrypted-fixture', output.getvalue())

    def test_same_key_resume_patches_public_variable_using_legacy_gh_compatible_rest(self):
        with tempfile.TemporaryDirectory() as temporary:
            key = Path(temporary) / 'key.p12'
            key.write_bytes(b'encrypted-fixture')
            with patch.object(signing, 'certificate', return_value=DER), patch.object(signing, 'check_environment'), patch.object(signing, 'gh_json', side_effect=[{'value': SHA}, {'secrets': [{'name': signing.KEY_SECRET}]}]), patch.object(signing, 'run') as child, contextlib.redirect_stdout(io.StringIO()):
                signing.provision(key, 'local-password')
                self.assertEqual(child.call_args_list[0].args[0][:4], ['gh', 'api', '--method', 'PATCH'])
                self.assertTrue(child.call_args_list[0].args[0][4].endswith('/variables/' + signing.FINGERPRINT_VAR))
                self.assertEqual(json.loads(child.call_args_list[0].kwargs['data'])['value'], SHA)

    def test_private_key_entry_required_not_a_public_certificate_only(self):
        with patch.object(signing, 'keytool', return_value='keytool'), patch.object(signing, 'run', return_value=b'trustedCertEntry'):
            with self.assertRaises(signing.SigningError):
                signing.certificate(Path('/unused'), 'password')

    def test_production_context_is_manual_own_main_exact_workflow_only(self):
        with patch.dict(os.environ, CONTEXT, clear=True):
            signing.release_context()
        changes = {'GITHUB_ACTIONS': 'false', 'GITHUB_REPOSITORY': 'some/fork', 'GITHUB_REF': 'refs/tags/main',
                   'GITHUB_EVENT_NAME': 'pull_request', 'GITHUB_WORKFLOW_REF': 'another-workflow@refs/heads/main',
                   'GITHUB_SHA': 'main', 'GITHUB_RUN_ID': '0'}
        for name, value in changes.items():
            with self.subTest(name=name), patch.dict(os.environ, {**CONTEXT, name: value}, clear=True), self.assertRaises(signing.SigningError):
                signing.release_context()

    def test_payload_hash_ignores_only_signature_metadata_and_rejects_duplicate_entries(self):
        with tempfile.TemporaryDirectory() as temporary:
            a, b = Path(temporary) / 'a.apk', Path(temporary) / 'b.apk'
            apk(a)
            apk(b, signatures=True)
            self.assertEqual(signing.payload_hash(a), signing.payload_hash(b))
            apk(b, asset=b'changed', signatures=True)
            self.assertNotEqual(signing.payload_hash(a), signing.payload_hash(b))
            with warnings.catch_warnings(), zipfile.ZipFile(b, 'a') as archive:
                warnings.simplefilter('ignore', UserWarning)
                archive.writestr('assets/index.html', b'duplicate')
            with self.assertRaises(signing.SigningError):
                signing.payload_hash(b)

    def test_apk_identity_rejects_debug_test_only_and_wrong_identity(self):
        sdk = {'aapt': 'aapt'}
        for badging, manifest in ((BADGING + 'application-debuggable', ''), (BADGING.replace('versionCode=', 'wrong='), ''),
                                 (BADGING, 'A: android:testOnly(0x01010272)=(type 0x12)0xffffffff'),
                                 (BADGING, 'A: android:debuggable(0x0101000f)=(type 0x12)0xffffffff')):
            with patch.object(signing, 'run', side_effect=[badging.encode(), manifest.encode()]), self.assertRaises(signing.SigningError):
                signing.apk_identity(Path('app.apk'), sdk)
        with patch.object(signing, 'run', side_effect=[BADGING.encode(), b'A: android:debuggable(0x0101000f)=(type 0x12)0x0']):
            self.assertEqual(signing.apk_identity(Path('app.apk'), sdk), BADGING)

    def test_signature_requires_one_pinned_non_debug_signer_v1_v2_and_alignment(self):
        sdk = {'apksigner': 'apksigner', 'zipalign': 'zipalign'}
        for value in (VERIFIED.replace(SHA, 'b' * 64), VERIFIED + f'Signer #2 certificate SHA-256 digest: {SHA}\n',
                      VERIFIED.replace('CN=CHUGC Study Portal', 'CN=Android Debug'), VERIFIED.replace('true', 'false', 1)):
            with patch.object(signing, 'apk_identity', return_value=BADGING), patch.object(signing, 'run', return_value=value.encode()), self.assertRaises(signing.SigningError):
                signing.verify_apk(Path('app.apk'), SHA, sdk)
        with patch.object(signing, 'apk_identity', return_value=BADGING), patch.object(signing, 'run', side_effect=[VERIFIED.encode(), b'']) as child:
            signing.verify_apk(Path('app.apk'), SHA, sdk)
            self.assertEqual(child.call_args.args[0][:4], ['zipalign', '-c', '-p', '4'])

    def test_throwaway_test_rejects_any_production_secret(self):
        for name in (signing.KEY_SECRET, signing.PASSWORD_SECRET):
            with patch.dict(os.environ, {name: 'secret'}, clear=True), self.assertRaises(signing.SigningError):
                signing.smoke_sign(None, None, None)

    def test_signing_requires_exact_tested_source_and_never_falls_back_without_secrets(self):
        with tempfile.TemporaryDirectory() as temporary, patch.dict(os.environ, {**CONTEXT, signing.FINGERPRINT_VAR: SHA}, clear=True), patch.object(signing, 'tools'), patch.object(signing, 'apk_identity'):
            source = Path(temporary) / 'unsigned.apk'
            apk(source)
            report = Path(temporary) / 'test.json'
            output = Path(temporary) / 'output'
            value = {'sourceCommit': CONTEXT['GITHUB_SHA'], 'unsignedApkSha256': signing.digest(source),
                     'releaseOfflineInstrumentation': 'passed', 'signer': 'throwaway-test-key'}
            report.write_text(json.dumps({**value, 'sourceCommit': 'b' * 40}))
            with self.assertRaisesRegex(signing.SigningError, 'exact unsigned'):
                signing.sign_release(source, report, output)
            report.write_text(json.dumps(value))
            with self.assertRaisesRegex(signing.SigningError, 'refusing unsigned/debug fallback'):
                signing.sign_release(source, report, output)
            self.assertFalse(output.exists())

    def test_public_output_cleanup_pin_checks_payload_metadata_and_private_file_rejection(self):
        with tempfile.TemporaryDirectory() as temporary, patch.dict(os.environ, {**CONTEXT, signing.FINGERPRINT_VAR: SHA,
                signing.KEY_SECRET: base64.b64encode(b'fixture-encrypted-key' * 100).decode(), signing.PASSWORD_SECRET: 'local-password'}, clear=True), patch.object(signing, 'tools', return_value={}), patch.object(signing, 'apk_identity'), patch.object(signing, 'certificate', return_value=DER), patch.object(signing, 'verify_apk', return_value=VERIFIED):
            source = Path(temporary) / 'unsigned.apk'
            apk(source)
            report = Path(temporary) / 'test.json'
            report.write_text(json.dumps({'sourceCommit': CONTEXT['GITHUB_SHA'], 'unsignedApkSha256': signing.digest(source),
                                         'releaseOfflineInstrumentation': 'passed', 'signer': 'throwaway-test-key'}))
            output = Path(temporary) / 'output'
            private_paths = []
            def fake_sign(source, target, key, password, sha, sdk):
                self.assertEqual(key.stat().st_mode & 0o777, 0o600)
                private_paths.append(key)
                apk(target, signatures=True)
                return VERIFIED
            with patch.object(signing, 'sign_apk', side_effect=fake_sign), contextlib.redirect_stdout(io.StringIO()):
                signing.sign_release(source, report, output)
            self.assertTrue(all(not p.exists() for p in private_paths))
            self.assertNotIn(signing.KEY_SECRET, os.environ)
            self.assertNotIn(signing.PASSWORD_SECRET, os.environ)
            self.assertEqual({p.name for p in output.iterdir()}, signing.PUBLIC_FILES)
            signing.verify_output(output, SHA)
            private = output / 'private.p12'
            private.write_bytes(b'never-upload')
            with self.assertRaisesRegex(signing.SigningError, 'allowlisted'):
                signing.verify_output(output, SHA)
            private.unlink()
            with (output / signing.APK_NAME).open('ab') as target:
                target.write(b'tampered')
            with self.assertRaisesRegex(signing.SigningError, 'hashes do not match'):
                signing.verify_output(output, SHA)

    def test_failed_signature_destroys_public_candidate_and_temporary_private_key(self):
        with tempfile.TemporaryDirectory() as temporary, patch.dict(os.environ, {**CONTEXT, signing.FINGERPRINT_VAR: SHA,
                signing.KEY_SECRET: base64.b64encode(b'fixture-encrypted-key' * 100).decode(), signing.PASSWORD_SECRET: 'local-password'}, clear=True), patch.object(signing, 'tools', return_value={}), patch.object(signing, 'apk_identity'), patch.object(signing, 'certificate', return_value=DER):
            source, report, output = Path(temporary) / 'unsigned.apk', Path(temporary) / 'test.json', Path(temporary) / 'output'
            apk(source)
            report.write_text(json.dumps({'sourceCommit': CONTEXT['GITHUB_SHA'], 'unsignedApkSha256': signing.digest(source),
                                         'releaseOfflineInstrumentation': 'passed', 'signer': 'throwaway-test-key'}))
            paths = []
            def fail(source, target, key, *args):
                paths.append(key)
                raise signing.SigningError('signature verification failed')
            with patch.object(signing, 'sign_apk', side_effect=fail), self.assertRaises(signing.SigningError):
                signing.sign_release(source, report, output)
            self.assertFalse(output.exists())
            self.assertTrue(all(not p.exists() for p in paths))

    def test_password_prompt_requires_private_interactive_terminal(self):
        with patch.object(signing.sys.stdin, 'isatty', return_value=False), self.assertRaises(signing.SigningError):
            signing.prompt_password()


if __name__ == '__main__':
    unittest.main()
