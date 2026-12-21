#!/usr/bin/env bash
set -euo pipefail
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell wm size 1080x1920
adb shell wm density 440
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb install -t android/app/build/outputs/apk/debug/app-debug.apk
adb install -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w com.cereora.arcade.preview.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/device.log"
if ! grep -q 'OK (.* tests)' "$RUNNER_TEMP/device.log"; then
    adb logcat -d -t 450 | grep -E 'AndroidRuntime|chromium|TestRunner|cr_WebView|Cereora' | tail -80 || true
    exit 1
fi
mkdir -p "$RUNNER_TEMP/device-screens"
adb pull /sdcard/Android/data/com.cereora.arcade.preview/files/screens/. "$RUNNER_TEMP/device-screens/"
ls -lh "$RUNNER_TEMP/device-screens/"
