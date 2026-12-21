#!/usr/bin/env bash
set -euo pipefail
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb install -t android/app/build/outputs/apk/debug/app-debug.apk
adb install -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb logcat -v brief TestRunner:I AndroidRuntime:E chromium:W ActivityManager:E "*:S" > "$RUNNER_TEMP/test-system.log" 2>/dev/null &
LOG_PID=$!
trap 'kill "$LOG_PID" 2>/dev/null || true' EXIT
adb shell am instrument -w com.cereora.arcade.preview.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/device.log" || true
if ! grep -q 'OK (.* tests)' "$RUNNER_TEMP/device.log"; then
    tail -120 "$RUNNER_TEMP/test-system.log" || true
    exit 1
fi
mkdir -p "$RUNNER_TEMP/device-screens"
adb pull /sdcard/Android/data/com.cereora.arcade.preview/files/screens/. "$RUNNER_TEMP/device-screens/"
ls -lh "$RUNNER_TEMP/device-screens/"

cd "$RUNNER_TEMP/device-screens"
files=(*.png)
test "${#files[@]}" -eq 5
test "$(sha256sum *.png | cut -d ' ' -f1 | sort -u | wc -l)" -eq 5
