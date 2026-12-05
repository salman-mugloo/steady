#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
workspace_dir="$(cd "$project_dir/.." && pwd)"
app_dir="$workspace_dir/outputs/Steady Focus 0.2.app"
mkdir -p "$app_dir/Contents/MacOS" "$workspace_dir/work/focus-build"
swiftc -module-cache-path "$workspace_dir/work/swift-module-cache" -parse-as-library -O -target arm64-apple-macosx14.0 "$project_dir/native/SteadyFocus.swift" -o "$workspace_dir/work/focus-build/SteadyFocus" -framework SwiftUI -framework AppKit
mv "$workspace_dir/work/focus-build/SteadyFocus" "$app_dir/Contents/MacOS/SteadyFocus"
python3 - "$app_dir" "$project_dir" <<'PY'
import plistlib,sys
with open(sys.argv[1]+'/Contents/Info.plist','wb') as f:
 plistlib.dump({'CFBundleExecutable':'SteadyFocus','CFBundleIdentifier':'local.steady.focus.custom','CFBundleName':'Steady Focus','CFBundlePackageType':'APPL','CFBundleVersion':'2','CFBundleShortVersionString':'0.2','LSMinimumSystemVersion':'14.0','LSUIElement':True,'NSHighResolutionCapable':True,'SteadyStartScript':sys.argv[2]+'/scripts/start-local.sh'},f)
PY
codesign --force --sign - "$app_dir"
echo "$app_dir"
