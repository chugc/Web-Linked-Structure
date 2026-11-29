#!/usr/bin/env bash
# Mirror published beta installers into GitHub Packages as OCI artifacts.
#
# Each release asset group becomes its own package under ghcr.io/<owner>/<repo>/,
# tagged with the app version, so the Packages tab lists Android, Windows, Linux
# and Lite separately. The bytes are never rebuilt — they are downloaded back from
# the release, which keeps the published SHA-256 sums authoritative.
#
# Usage: RELEASE_TAG=study-portal-v1.0.0-beta.4 REGISTRY_PATH=ghcr.io/o/r \
#          bash scripts/publish-packages.sh
#   RELEASE_TAG empty -> every pre-release in the repository is mirrored.
set -euo pipefail

: "${REGISTRY_PATH:?REGISTRY_PATH is required}"
RELEASE_TAG="${RELEASE_TAG:-}"
REGISTRY_PATH="$(printf '%s' "${REGISTRY_PATH}" | tr '[:upper:]' '[:lower:]')"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT

if ! command -v oras >/dev/null 2>&1; then
  echo "oras is required (https://oras.land)"; exit 1
fi

if [ -z "${RELEASE_TAG}" ]; then
  mapfile -t TAGS < <(gh release list --limit 50 --json tagName,isPrerelease \
    --jq '.[] | select(.isPrerelease) | .tagName')
else
  TAGS=("${RELEASE_TAG}")
fi
[ "${#TAGS[@]}" -gt 0 ] || { echo "no release to mirror"; exit 0; }

# Split one downloaded release directory into package payloads.
# Echoes "package-suffix<space>glob<space>annotation" lines.
plan_for() {
  case "$1" in
    *-lite-*)          echo "lite-linux .deb lite-linux Linux .deb, system WebView"
                       echo "lite-windows .zip lite-windows Windows x64 .zip, system WebView" ;;
    *-android-signed*) echo "android .apk android Release-signed, non-debuggable Android APK" ;;
    *-android*)        echo "android-debug .apk android-debug Debug-signed Android APK" ;;
    *)                 echo "windows .exe windows Windows x64 installer"
                       echo "linux .AppImage linux Linux x86_64 AppImage"
                       echo "android-debug .apk android-debug Debug-signed Android APK" ;;
  esac
}

for tag in "${TAGS[@]}"; do
  # Tags look like <app>-v<version>[-flavour]; keep the version only.
  version="$(printf '%s' "${tag}" | sed -E 's/.*-v([0-9].*)$/\1/' | sed -E 's/-(android-signed|android|signed)$//')"
  dir="${WORK}/${tag}"
  mkdir -p "${dir}"
  echo "::group::${tag} -> ${version}"
  gh release download "${tag}" --dir "${dir}" --clobber

  # Every package also carries the checksums and build provenance when present.
  extras=()
  for name in SHA256SUMS.txt BUILD-INFO.json ANDROID-VERIFICATION.txt START-HERE.txt; do
    [ -f "${dir}/${name}" ] && extras+=("${name}")
  done

  while read -r suffix pattern title; do
    mapfile -t files < <(find "${dir}" -maxdepth 1 -iname "*${pattern}" -type f | sort)
    if [ "${#files[@]}" -eq 0 ]; then
      echo "skip ${suffix}: no *${pattern} in ${tag}"; continue
    fi
    echo "pushing ${REGISTRY_PATH}/${suffix}:${version}  (${#files[@]} file(s) + ${#extras[@]} extras)"
    # oras refuses absolute paths, so push with relative names from the release dir.
    (
      cd "${dir}"
      oras push "${REGISTRY_PATH}/${suffix}:${version}" \
        --artifact-type application/vnd.chugc.study-portal.app.v1 \
        --annotation "org.opencontainers.image.title=${title}" \
        --annotation "org.opencontainers.image.version=${version}" \
        --annotation "org.opencontainers.image.source=https://github.com/${GITHUB_REPOSITORY:-chugc/Web-Linked-Structure}" \
        --annotation "org.opencontainers.image.licenses=proprietary" \
        "${files[@]##*/}" "${extras[@]##*/}"
    )
    # A moving channel tag makes the newest beta discoverable without a version.
    oras tag "${REGISTRY_PATH}/${suffix}:${version}" beta
  done < <(plan_for "${tag}")
  echo "::endgroup::"
done
