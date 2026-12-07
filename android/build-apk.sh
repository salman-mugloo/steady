#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")" && pwd)"
sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/Users/salmanmugloo/Documents/Codex/2026-11-16/i-have-x20/work/sdk}}"
if [ -d "$sdk_root/android-15" ]; then
  build_tools="$sdk_root/android-15"
  android_jar="$sdk_root/android-35/android.jar"
else
  build_tools="$(ls -d "$sdk_root"/build-tools/35.* 2>/dev/null | sort -V | tail -n 1)"
  android_jar="$sdk_root/platforms/android-35/android.jar"
fi
output_dir="$project_dir/build"
mkdir -p "$project_dir/build/tmp"
temporary_dir="$(mktemp -d "$project_dir/build/tmp/steady.XXXXXX")"
trap 'rm -rf "$temporary_dir"' EXIT

mkdir -p "$temporary_dir/gen" "$temporary_dir/classes" "$output_dir"
"$build_tools/aapt2" compile --dir "$project_dir/app/src/main/res" -o "$temporary_dir/resources.zip"
"$build_tools/aapt2" link -I "$android_jar" --min-sdk-version 26 --target-sdk-version 35 --version-code 3 --version-name 0.3 --manifest "$project_dir/app/src/main/AndroidManifest.xml" --java "$temporary_dir/gen" -o "$temporary_dir/base.apk" "$temporary_dir/resources.zip"
javac -source 8 -target 8 -bootclasspath "$android_jar:$build_tools/core-lambda-stubs.jar" -d "$temporary_dir/classes" "$project_dir"/app/src/main/java/local/steady/android/*.java "$temporary_dir"/gen/local/steady/android/R.java
jar cf "$temporary_dir/code.jar" -C "$temporary_dir/classes" .
"$build_tools/d8" --min-api 26 --lib "$android_jar" --output "$temporary_dir" "$temporary_dir/code.jar"
(cd "$temporary_dir" && zip -q base.apk classes.dex)
mkdir -p "$temporary_dir/assets"
cp -R "$project_dir/app/src/main/assets/." "$temporary_dir/assets/"
(cd "$temporary_dir" && zip -q -r base.apk assets)
"$build_tools/zipalign" -f 4 "$temporary_dir/base.apk" "$temporary_dir/aligned.apk"
key_file="$output_dir/steady-android.keystore"
if [ ! -f "$key_file" ]; then
  keytool -genkeypair -keystore "$key_file" -storepass steady-local -keypass steady-local -alias steady -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Steady Local, OU=Personal, O=Steady, C=IN"
fi
"$build_tools/apksigner" sign --ks "$key_file" --ks-pass pass:steady-local --key-pass pass:steady-local --out "$output_dir/Steady-Android.apk" "$temporary_dir/aligned.apk"
"$build_tools/apksigner" verify --verbose "$output_dir/Steady-Android.apk"
echo "$output_dir/Steady-Android.apk"
