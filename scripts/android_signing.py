#!/usr/bin/env python3
"""Local key custody and fail-closed Android release signing. Never prints secrets."""
import argparse
import base64
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "data/app-release.json").read_text(encoding="utf-8"))
REPO = CONFIG["repository"]
ALIAS = "chugc-study-portal"
ENVIRONMENT = "android-signing"
FINGERPRINT_VAR = "ANDROID_SIGNING_CERT_SHA256"
KEY_SECRET = "ANDROID_SIGNING_KEYSTORE_BASE64"
PASSWORD_SECRET = "ANDROID_SIGNING_PASSWORD"
APK_NAME = f'CGC-Study-Platform-{CONFIG["version"]}-android-release.apk'
PUBLIC_FILES = {APK_NAME, "ANDROID-VERIFICATION.txt", "ANDROID-SIGNING-CERT.der", "BUILD-INFO.json", "SHA256SUMS.txt"}


class SigningError(Exception):
    pass


def run(args, *, password=None, data=None):
    env = os.environ.copy()
    # Key bytes are never inherited by Java, Gradle, gh or any other subprocess.
    env.pop(KEY_SECRET, None)
    env.pop(PASSWORD_SECRET, None)
    if password is not None:
        env["CHUGC_KEY_PASSWORD"] = password
    result = subprocess.run([str(arg) for arg in args], input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, env=env, check=False)
    if result.returncode:
        # Tool errors may echo command arguments/configuration. Do not print them.
        raise SigningError(f"{Path(str(args[0])).name} failed; no key/password or raw tool log was printed.")
    return result.stdout


def fingerprint(value):
    if not re.fullmatch(r"[a-fA-F0-9]{64}", value or ""):
        raise SigningError("Expected a 64-hex-digit public certificate SHA-256 fingerprint.")
    return value.lower()


def digest(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def outside_checkout(path):
    resolved = Path(path).expanduser().resolve()
    if resolved == ROOT or ROOT in resolved.parents:
        raise SigningError("Private keys must be stored OUTSIDE this checkout, not even in an ignored directory.")
    return resolved


def keytool():
    tool = shutil.which("keytool")
    if not tool:
        raise SigningError("Install JDK 17+ and put keytool on PATH on your own computer.")
    return tool


def certificate(key, password):
    info = run([keytool(), "-J-Duser.language=en", "-J-Duser.country=US", "-list", "-v", "-alias", ALIAS,
                "-keystore", key, "-storetype", "PKCS12", "-storepass:env", "CHUGC_KEY_PASSWORD"], password=password)
    if b"PrivateKeyEntry" not in info:
        raise SigningError("The keystore must contain this app's private-key entry, not only a public certificate.")
    return run([keytool(), "-exportcert", "-alias", ALIAS, "-keystore", key, "-storetype", "PKCS12",
                "-storepass:env", "CHUGC_KEY_PASSWORD"], password=password)


def generate_key(directory, password, *, test_only=False):
    directory = outside_checkout(directory)
    if len(password) < 16 or not password.isascii() or any(ord(c) < 33 or ord(c) > 126 for c in password):
        raise SigningError("Use a unique password of at least 16 printable ASCII characters, without spaces.")
    directory.mkdir(mode=0o700, parents=False, exist_ok=False)
    key = directory / "chugc-release.p12"
    try:
        # Passwords are passed through the child environment, never process arguments.
        run([keytool(), "-genkeypair", "-noprompt", "-storetype", "PKCS12", "-alias", ALIAS,
             "-keyalg", "RSA", "-keysize", "4096", "-validity", "10000", "-dname",
             # The release certificate identity must never change: Android treats a
             # different signer as a different app and refuses it as an update.
             # A rename changes the display name, never this distinguished name.
             "CN=CHUGC Signing Test" if test_only else "CN=CHUGC Study Portal",
             "-keystore", key, "-storepass:env", "CHUGC_KEY_PASSWORD", "-keypass:env", "CHUGC_KEY_PASSWORD"],
            password=password)
        key.chmod(0o600)
        der = certificate(key, password)
        (directory / "PUBLIC-CERT.der").write_bytes(der)
        (directory / "PUBLIC-INFO.json").write_text(json.dumps({"alias": ALIAS, "storeType": "PKCS12",
            "certificateSha256": hashlib.sha256(der).hexdigest(), "testOnly": test_only}, indent=2) + "\n", encoding="utf-8")
    except Exception:
        # Preserve a possibly created keystore; never silently replace or regenerate it.
        raise SigningError("Key setup failed. Inspect the private directory locally; it was not overwritten or uploaded.") from None
    return key


def gh_json(endpoint, *, optional=False):
    result = subprocess.run(["gh", "api", endpoint], stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if optional and result.returncode and b"HTTP 404" in result.stderr:
        return None
    if result.returncode:
        raise SigningError("GitHub metadata access failed. Check gh authentication/permissions locally; never send tokens in chat.")
    return json.loads(result.stdout)


def check_environment():
    env = gh_json(f"repos/{REPO}/environments/{ENVIRONMENT}", optional=True)
    if env is None:
        raise SigningError("Create the android-signing GitHub environment first, with deployment branch policy main only.")
    policy = env.get("deployment_branch_policy") or {}
    if policy.get("protected_branches") or policy.get("custom_branch_policies") is not True:
        raise SigningError("android-signing must use a custom deployment-branch policy allowing only main.")
    policies = gh_json(f"repos/{REPO}/environments/{ENVIRONMENT}/deployment-branch-policies")
    entries = policies.get("branch_policies", [])
    if policies.get("total_count") != 1 or len(entries) != 1 or entries[0].get("name") != "main" or entries[0].get("type", "branch") != "branch":
        raise SigningError("android-signing must allow exactly the main branch, not tags or wildcard branches.")
    return env


def provision(key, password):
    key = outside_checkout(key)
    if not key.is_file() or key.is_symlink():
        raise SigningError("Use the locally backed-up regular keystore file, outside the checkout.")
    der = certificate(key, password)
    sha = hashlib.sha256(der).hexdigest()
    check_environment()
    base = f"repos/{REPO}/environments/{ENVIRONMENT}"
    old = gh_json(f"{base}/variables/{FINGERPRINT_VAR}", optional=True)
    secrets = gh_json(f"{base}/secrets")
    names = {s["name"] for s in secrets.get("secrets", [])}
    if secrets.get("total_count", len(names)) != len(names):
        raise SigningError("Environment secret metadata was truncated; review existing configuration manually before provisioning.")
    if old and fingerprint(old.get("value")) != sha:
        raise SigningError("A DIFFERENT release signer is already pinned. Refusing automatic key rotation.")
    if not old and names.intersection({KEY_SECRET, PASSWORD_SECRET}):
        raise SigningError("Signing secrets already exist without a pinned public fingerprint. Review them manually; refusing overwrite.")
    # Pin first: an interrupted setup can only be resumed with this SAME key.
    # Use stable REST support: gh 2.23 has no `gh variable` command.
    variable_url = f"{base}/variables" + (f"/{FINGERPRINT_VAR}" if old else "")
    run(["gh", "api", "--method", "PATCH" if old else "POST", variable_url, "--input", "-"],
        data=json.dumps({"name": FINGERPRINT_VAR, "value": sha}).encode())
    run(["gh", "secret", "set", PASSWORD_SECRET, "--repo", REPO, "--env", ENVIRONMENT], data=password.encode())
    run(["gh", "secret", "set", KEY_SECRET, "--repo", REPO, "--env", ENVIRONMENT], data=base64.b64encode(key.read_bytes()))
    print("Protected Android signing secrets configured. Public certificate SHA-256: " + sha)


def tools():
    home = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not home:
        raise SigningError("ANDROID_HOME must point to an SDK with build-tools 35.0.0.")
    folder = Path(home) / "build-tools/35.0.0"
    return {name: folder / name for name in ("aapt", "zipalign", "apksigner")}


def apk_identity(apk, sdk):
    badging = run([sdk["aapt"], "dump", "badging", apk]).decode()
    expected = (f'package: name=\'{CONFIG["android"]["applicationId"]}\' '
                f'versionCode=\'{CONFIG["android"]["versionCode"]}\' versionName=\'{CONFIG["version"]}\'')
    manifest = run([sdk["aapt"], "dump", "xmltree", apk, "AndroidManifest.xml"]).decode()
    unsafe_flag = re.search(r"android:(?:debuggable|testOnly)\([^\n]*=\(type 0x12\)0xffffffff", manifest)
    if expected not in badging or "application-debuggable" in badging or "application-testOnly" in badging or unsafe_flag:
        raise SigningError("Refusing a debuggable/test-only APK or the wrong package/version.")
    return badging


def payload_hash(apk):
    result = hashlib.sha256()
    with zipfile.ZipFile(apk) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise SigningError("Duplicate APK ZIP entries are forbidden.")
        for name in sorted(names):
            if re.fullmatch(r"META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))", name, re.I):
                continue
            result.update(name.encode() + b"\0" + hashlib.sha256(archive.read(name)).digest())
    return result.hexdigest()


def verify_apk(apk, expected, sdk, *, release=True):
    expected = fingerprint(expected)
    badging = apk_identity(apk, sdk) if release else ""
    output = run([sdk["apksigner"], "verify", "--verbose", "--print-certs", "--min-sdk-version", "23", apk]).decode()
    signers = re.findall(r"^Signer #[0-9]+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$", output, re.M)
    if [s.lower() for s in signers] != [expected] or "CN=Android Debug" in output:
        raise SigningError("APK signer does not match the pinned release certificate.")
    for scheme in (1, 2):
        if not re.search(rf"^Verified using v{scheme} scheme .*: true$", output, re.M):
            raise SigningError("APK must verify with both v1 (Android 6) and v2 signing.")
    run([sdk["zipalign"], "-c", "-p", "4", apk])
    return badging + "\n" + output


def sign_apk(source, target, key, password, sha, sdk, *, release=True):
    before = payload_hash(source)
    with tempfile.TemporaryDirectory(prefix="chugc-align-") as temporary:
        aligned = Path(temporary) / "aligned.apk"
        run([sdk["zipalign"], "-f", "-p", "4", source, aligned])
        run([sdk["apksigner"], "sign", "--ks", key, "--ks-key-alias", ALIAS,
             "--ks-pass", "env:CHUGC_KEY_PASSWORD", "--key-pass", "env:CHUGC_KEY_PASSWORD",
             "--v1-signing-enabled", "true", "--v2-signing-enabled", "true", "--out", target, aligned], password=password)
    report = verify_apk(target, sha, sdk, release=release)
    if payload_hash(target) != before:
        raise SigningError("Signing changed the tested APK payload.")
    # v4 sidecars are not necessary for sideloading and are never release assets.
    Path(str(target) + ".idsig").unlink(missing_ok=True)
    return report


def release_context():
    env = os.environ
    if not (env.get("GITHUB_ACTIONS") == "true" and env.get("GITHUB_REPOSITORY") == REPO
            and env.get("GITHUB_REF") == "refs/heads/main" and env.get("GITHUB_EVENT_NAME") == "workflow_dispatch"
            and env.get("GITHUB_WORKFLOW_REF") == f"{REPO}/.github/workflows/android-signing.yml@refs/heads/main"
            and re.fullmatch(r"[a-f0-9]{40}", env.get("GITHUB_SHA", ""))
            and re.fullmatch(r"[1-9][0-9]*", env.get("GITHUB_RUN_ID", ""))):
        raise SigningError("Production signing is restricted to this repository's manually dispatched main workflow.")


def sign_release(source, test_report, directory):
    release_context()
    sdk = tools()
    apk_identity(source, sdk)
    tested = json.loads(Path(test_report).read_text(encoding="utf-8"))
    if tested != {"sourceCommit": os.environ["GITHUB_SHA"], "unsignedApkSha256": digest(source),
                  "releaseOfflineInstrumentation": "passed", "signer": "throwaway-test-key"}:
        raise SigningError("The exact unsigned release APK must have passed offline release instrumentation first.")
    expected = fingerprint(os.environ.get(FINGERPRINT_VAR))
    password = os.environ.get(PASSWORD_SECRET, "")
    encoded = os.environ.pop(KEY_SECRET, "")
    if not password or not encoded:
        raise SigningError("Protected Android signing secrets are not configured; refusing unsigned/debug fallback.")
    try:
        material = base64.b64decode(encoded, validate=True)
    except ValueError:
        raise SigningError("Invalid keystore encoding.") from None
    if not 1000 < len(material) < 1024 * 1024:
        raise SigningError("Invalid keystore size.")
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=False)
    try:
        with tempfile.TemporaryDirectory(prefix="chugc-private-signing-") as temporary:
            key = Path(temporary) / "release.p12"
            key.write_bytes(material)
            key.chmod(0o600)
            del material, encoded
            der = certificate(key, password)
            if hashlib.sha256(der).hexdigest() != expected:
                raise SigningError("Private keystore does not match the pinned public fingerprint.")
            report = sign_apk(source, directory / APK_NAME, key, password, expected, sdk)
        (directory / "ANDROID-VERIFICATION.txt").write_text(report, encoding="utf-8")
        (directory / "ANDROID-SIGNING-CERT.der").write_bytes(der)
        info = {"schemaVersion": 1, "productName": CONFIG["productName"], "version": CONFIG["version"],
                "sourceCommit": os.environ["GITHUB_SHA"], "repository": REPO,
                "workflowRun": f'https://github.com/{REPO}/actions/runs/{os.environ["GITHUB_RUN_ID"]}',
                "android": {**{k: CONFIG["android"][k] for k in ("applicationId", "versionCode", "minSdk")},
                            "debuggable": False, "debugSigned": False, "certificateSha256": expected},
                "testedUnsignedApkSha256": digest(source), "payloadSha256": payload_hash(source),
                "file": APK_NAME, "sha256": digest(directory / APK_NAME), "releasePayloadTests": tested,
                "automaticProgressMigration": False}
        (directory / "BUILD-INFO.json").write_text(json.dumps(info, indent=2) + "\n", encoding="utf-8")
        (directory / "SHA256SUMS.txt").write_text("".join(f"{digest(directory / f)}  {f}\n" for f in sorted(PUBLIC_FILES - {"SHA256SUMS.txt"})), encoding="utf-8")
        verify_output(directory, expected)
    except Exception:
        shutil.rmtree(directory)
        raise
    finally:
        os.environ.pop(PASSWORD_SECRET, None)
    print("Release APK signed and verified; only five allowlisted public files were prepared. No private key was uploaded.")


def verify_output(directory, expected):
    directory = Path(directory)
    if {p.name for p in directory.iterdir()} != PUBLIC_FILES or any(p.is_symlink() or not p.is_file() for p in directory.iterdir()):
        raise SigningError("Public output must contain exactly the five allowlisted files, no test APKs or private keys.")
    info = json.loads((directory / "BUILD-INFO.json").read_text(encoding="utf-8"))
    if info["android"]["certificateSha256"] != fingerprint(expected) or info["android"]["debuggable"] is not False or info["android"]["debugSigned"] is not False:
        raise SigningError("Invalid signed-release metadata.")
    for name in ("applicationId", "versionCode", "minSdk"):
        if info["android"][name] != CONFIG["android"][name]:
            raise SigningError("Signed-release identity/version metadata mismatch.")
    if (info["repository"] != REPO or info["version"] != CONFIG["version"] or info["file"] != APK_NAME
            or not re.fullmatch(r"[a-f0-9]{40}", info["sourceCommit"])
            or not re.fullmatch(rf"https://github\.com/{re.escape(REPO)}/actions/runs/[1-9][0-9]*", info["workflowRun"])
            or (os.environ.get("GITHUB_SHA") and info["sourceCommit"] != os.environ["GITHUB_SHA"])
            or info["payloadSha256"] != payload_hash(directory / APK_NAME)
            or info["releasePayloadTests"] != {"sourceCommit": info["sourceCommit"], "unsignedApkSha256": info["testedUnsignedApkSha256"],
                                             "releaseOfflineInstrumentation": "passed", "signer": "throwaway-test-key"}):
        raise SigningError("Signed-release source/payload/test provenance mismatch.")
    actual = "".join(f"{digest(directory / f)}  {f}\n" for f in sorted(PUBLIC_FILES - {"SHA256SUMS.txt"}))
    if (directory / "SHA256SUMS.txt").read_text(encoding="utf-8") != actual or info["sha256"] != digest(directory / APK_NAME):
        raise SigningError("Public artifact hashes do not match.")
    if hashlib.sha256((directory / "ANDROID-SIGNING-CERT.der").read_bytes()).hexdigest() != fingerprint(expected):
        raise SigningError("Public signing certificate does not match.")
    verify_apk(directory / APK_NAME, expected, tools())


def smoke_sign(source, test_apk, directory):
    if os.environ.get(KEY_SECRET) or os.environ.get(PASSWORD_SECRET):
        raise SigningError("Throwaway tests must NEVER receive production signing secrets.")
    sdk = tools()
    apk_identity(source, sdk)
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=False)
    with tempfile.TemporaryDirectory(prefix="chugc-test-only-") as temporary:
        password = __import__("secrets").token_hex(24)
        key = generate_key(Path(temporary) / "key", password, test_only=True)
        sha = hashlib.sha256(certificate(key, password)).hexdigest()
        sign_apk(source, directory / "app.apk", key, password, sha, sdk)
        sign_apk(test_apk, directory / "test.apk", key, password, sha, sdk, release=False)
    print("Throwaway release/test APK signatures verified. These test APKs must not be published.")


def prompt_password(confirm=False):
    if not sys.stdin.isatty():
        raise SigningError("Run this command in a private local terminal; password input must not be echoed or piped.")
    password = getpass.getpass("Keystore password (never printed or saved): ")
    if confirm and password != getpass.getpass("Repeat password: "):
        raise SigningError("Passwords did not match.")
    return password


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    for name, option in (("create-key", "--directory"), ("provision", "--keystore")):
        item = sub.add_parser(name)
        item.add_argument(option, type=Path, required=True)
    sub.add_parser("check-environment")
    for name in ("sign", "smoke-sign"):
        item = sub.add_parser(name)
        item.add_argument("--input", type=Path, required=True)
        item.add_argument("--output", type=Path, required=True)
        item.add_argument("--test-report" if name == "sign" else "--test-apk", type=Path, required=True)
    item = sub.add_parser("verify-output")
    item.add_argument("--directory", type=Path, required=True)
    item.add_argument("--fingerprint", required=True)
    args = parser.parse_args()
    if args.command == "create-key":
        if os.environ.get("CI") or os.environ.get("GITHUB_ACTIONS"):
            raise SigningError("Create/back up the permanent key on your own computer, not in CI or this agent's sandbox.")
        key = generate_key(args.directory, prompt_password(confirm=True))
        print(f"Private keystore created locally: {key}\nBack up it AND its password securely before provisioning. Nothing was uploaded.")
    elif args.command == "provision":
        provision(args.keystore, prompt_password())
    elif args.command == "check-environment":
        check_environment()
        print("Existing android-signing environment permits exactly the main branch.")
    elif args.command == "sign":
        sign_release(args.input, args.test_report, args.output)
    elif args.command == "smoke-sign":
        smoke_sign(args.input, args.test_apk, args.output)
    elif args.command == "verify-output":
        verify_output(args.directory, args.fingerprint)


if __name__ == "__main__":
    try:
        main()
    except (SigningError, OSError, ValueError, KeyError, zipfile.BadZipFile):
        # No raw tracebacks: they may expose local configuration or secret material.
        print("Android signing failed safely. " + (str(sys.exc_info()[1]) if isinstance(sys.exc_info()[1], SigningError) else "Check paths, configuration and required tools locally; no raw secret/tool log was printed."), file=sys.stderr)
        sys.exit(1)
