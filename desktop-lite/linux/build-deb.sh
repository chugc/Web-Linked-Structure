#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Names and Debian metadata come from the same version contract as the site/CI.
mapfile -t meta < <(node -e 'const c=require("./data/lite-release.json"); for(const v of [c.linux.packageName,c.linux.debianVersion,c.linux.file]) console.log(v)')
pkg="${meta[0]}"; version="${meta[1]}"; file="${meta[2]}"
out="${1:-desktop-lite/dist}"
mkdir -p "$out"
out="$(realpath "$out")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
app="$tmp/opt/$pkg"
mkdir -p "$tmp/DEBIAN" "$app/site" "$tmp/usr/bin" "$tmp/usr/share/applications" \
  "$tmp/usr/share/icons/hicolor/256x256/apps" "$tmp/usr/share/doc/$pkg"
cp -a site/. "$app/site/"
# Website-only video must not inflate the small offline package.
find "$app/site" -type f -name '*.mp4' -delete
cp desktop-lite/linux/{hsc-lite.py,policy.py,server.py,updater.py} "$app/"
cp desktop-lite/smoke-checks.json "$app/"
cp tests/fixtures/feedback-smoke.js "$app/"
cp desktop-lite/START-HERE.txt "$tmp/usr/share/doc/$pkg/"
cp LICENSE "$tmp/usr/share/doc/$pkg/copyright"
chmod 755 "$app/hsc-lite.py"
ln -s "/opt/$pkg/hsc-lite.py" "$tmp/usr/bin/$pkg"
cp desktop/build-resources/icon.png "$tmp/usr/share/icons/hicolor/256x256/apps/$pkg.png"
cat > "$tmp/DEBIAN/control" <<CONTROL
Package: $pkg
Version: $version
Section: education
Priority: optional
Architecture: all
Maintainer: CGC Study Platform contributors
Homepage: https://github.com/chugc/Web-Linked-Structure
Depends: python3 (>= 3.9), python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 (>= 2.40)
Installed-Size: $(du -sk "$tmp/opt" "$tmp/usr" | awk '{s+=$1} END {print s}')
Description: CGC Study Platform Lite (system WebKitGTK)
 Offline Bengali study pages, chapter tracker, three study routines and MCQ.
 Uses shared system Python, GTK and WebKitGTK, not a bundled browser engine.
CONTROL
cat > "$tmp/usr/share/applications/$pkg.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=CGC Study Platform Lite
Comment=Offline Bengali study companion using system WebKitGTK
Exec=$pkg
Icon=$pkg
Categories=Education;
Terminal=false
StartupNotify=true
DESKTOP
# No maintainer scripts, automatic downloads, custom apt sources or root launcher.
dpkg-deb --root-owner-group -Zxz --build "$tmp" "$out/$file"
