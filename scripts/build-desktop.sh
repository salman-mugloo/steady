#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
workspace_dir="$(cd "$project_dir/.." && pwd)"
app_dir="$workspace_dir/outputs/Steady.app"
mkdir -p "$app_dir/Contents/MacOS" "$workspace_dir/work/desktop-build"
swiftc -module-cache-path "$workspace_dir/work/swift-module-cache" -parse-as-library -O -target arm64-apple-macosx14.0 "$project_dir/native/SteadyDesktop.swift" "$project_dir/native/TaskReminders.swift" "$project_dir/native/LocalBackups.swift" -o "$workspace_dir/work/desktop-build/SteadyDesktop" -framework AppKit -framework WebKit -framework UserNotifications
mv "$workspace_dir/work/desktop-build/SteadyDesktop" "$app_dir/Contents/MacOS/SteadyDesktop"
python3 - "$app_dir" "$project_dir" "$workspace_dir" <<'PY'
import plistlib,sys
with open(sys.argv[1]+'/Contents/Info.plist','wb') as f:
 plistlib.dump({'CFBundleExecutable':'SteadyDesktop','CFBundleIconFile':'Steady.icns','CFBundleIdentifier':'local.steady.desktop','CFBundleName':'Steady','CFBundlePackageType':'APPL','CFBundleVersion':'2','CFBundleShortVersionString':'0.1','LSMinimumSystemVersion':'14.0','NSHighResolutionCapable':True,'NSAppTransportSecurity':{'NSAllowsLocalNetworking':True},'SteadyStartScript':sys.argv[2]+'/scripts/start-local.sh','SteadyFocusApp':sys.argv[3]+'/outputs/Steady Focus 0.2.app'},f)
PY
mkdir -p "$app_dir/Contents/Resources"
cp "$project_dir/native/assets/SteadyAzan.wav" "$app_dir/Contents/Resources/SteadyAzan.wav"
cp "$project_dir/native/assets/Steady.icns" "$app_dir/Contents/Resources/Steady.icns"
codesign --force --sign - "$app_dir"
echo "$app_dir"
