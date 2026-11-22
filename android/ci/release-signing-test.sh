#!/bin/bash
set -euo pipefail
# No production key/secret may enter this job. Both APKs use a disposable key.
: "${RUNNER_TEMP:?}" "${GITHUB_SHA:?}"
unsigned=android/app/build/outputs/apk/release/app-release-unsigned.apk
test_apk=android/app/build/outputs/apk/androidTest/release/app-release-androidTest.apk
python3 scripts/android_signing.py smoke-sign --input "$unsigned" --test-apk "$test_apk" --output "$RUNNER_TEMP/throwaway-android"
adb shell svc wifi disable
adb shell svc data disable
adb install "$RUNNER_TEMP/throwaway-android/app.apk"
adb install -t "$RUNNER_TEMP/throwaway-android/test.apk"
adb shell am instrument -w -r \
  -e class bd.edu.hsc2027.OfflineSiteTest -e requireOffline true \
  bd.edu.chugc.studyportal.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/release-instrumentation.txt"
if ! grep -Eq '^OK \([1-9][0-9]* tests?\)' "$RUNNER_TEMP/release-instrumentation.txt" || grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' "$RUNNER_TEMP/release-instrumentation.txt"; then
  echo '::error::Non-debuggable release offline instrumentation failed.'
  exit 1
fi
mkdir unsigned-candidate
cp "$unsigned" unsigned-candidate/app-release-unsigned.apk
python3 - <<'PY'
import hashlib, json, os
from pathlib import Path
apk = Path('unsigned-candidate/app-release-unsigned.apk')
report = {'sourceCommit': os.environ['GITHUB_SHA'], 'unsignedApkSha256': hashlib.sha256(apk.read_bytes()).hexdigest(),
          'releaseOfflineInstrumentation': 'passed', 'signer': 'throwaway-test-key'}
Path('unsigned-candidate/RELEASE-TEST-RESULTS.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
PY
# Test APKs and the disposable private key are deliberately NOT uploaded.
