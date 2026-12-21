# Cereora for Android

The Play edition packages the public arcade from this commit. It runs from a local AndroidX WebViewAssetLoader under the existing HTTPS origin. Only the named account, game and multiplayer endpoints go online. The UI and games update through new app builds. Sign-in can restore synced progress, while each installation has its own guest saves. The preview talks to the real service when online. Use a disposable game account for tests. This branch has no deployment step.

## Reproduce

From the root of a full checkout, use Node 24, JDK 17, Gradle 8.13, Android platform 36, matching build tools and a current Android System WebView. Android Studio can also open this folder. Install a local Gradle distribution if needed. Run the following from the repository root.

```sh
node scripts/update-offline.mjs --check
node android/stage.mjs
gradle -p android :app:assembleDebug :app:bundleRelease :app:assembleDebugAndroidTest
```

The preview APK uses com.cereora.arcade.preview and a temporary debug signing identity. A build from a different runner can require uninstalling the older preview and losing its local guest data. The proposed store ID is com.cereora.arcade. Its release AAB is unsigned. The workflow uses no Play publisher credentials or production signing secrets. Keep the upload keystore outside the project and out of CI artifacts. Use the developer account owner's upload key and Play App Signing when preparing a release. Increase the version code after each upload.

## Verification

The workflow runs browser tests against staged assets with all network calls mocked. The instrumentation tests run on a disposable Android 16 emulator. The test-device script turns off that emulator's network and changes its screen size. Do not run this script on a personal device. The account, export and multiplayer service flows still need end-to-end device testing before release. Preserve the first-party API allowlist and the separation from Stripe checkout when updating the web code. Check Android-specific replacements in stage.mjs after every merge.

Before uploading, review the public privacy policy and account deletion pages, health declaration, Data safety, reviewer access, account type, store listing, rating, target countries and the current Play requirements with the publisher.
