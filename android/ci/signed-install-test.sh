#!/bin/bash
set -euo pipefail
# This job receives only public release files, NEVER the private signing key.
: "${RUNNER_TEMP:?}"
apk=$(find release/android-signed -maxdepth 1 -name '*-android-release.apk' -type f)
test -n "$apk"
adb shell svc wifi disable
adb shell svc data disable
adb install "$apk"
adb shell am start -W -n bd.edu.chugc.studyportal/bd.edu.hsc2027.MainActivity | tee "$RUNNER_TEMP/signed-launch.txt"
grep -F 'Status: ok' "$RUNNER_TEMP/signed-launch.txt"
adb shell pidof bd.edu.chugc.studyportal
# A production-signed release must not enable run-as/data debugging.
if adb shell run-as bd.edu.chugc.studyportal id > "$RUNNER_TEMP/run-as.txt" 2>&1; then
  echo '::error::Signed release unexpectedly permits run-as.'
  exit 1
fi
echo 'Signed release installed and launched offline; run-as is disabled.'
