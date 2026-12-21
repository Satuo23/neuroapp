#!/usr/bin/env bash
set -euo pipefail
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb install -t android/app/build/outputs/apk/debug/app-debug.apk
adb install -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w com.cereora.arcade.preview.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/device.log"
if ! grep -q 'OK (.* tests)' "$RUNNER_TEMP/device.log"; then
    adb logcat -d -t 450 | grep -E 'AndroidRuntime|chromium|TestRunner|cr_WebView|Cereora' | tail -80 || true
    exit 1
fi
