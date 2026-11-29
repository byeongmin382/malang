# Malang Android POC

On-device **Gemma 4 E2B** Android rewrite keyboard powered by Google AI Edge **LiteRT-LM** (`com.google.ai.edge.litertlm:litertlm-android`).

## Milestones

- **Milestone 1:** Core Kotlin port (`MalangPrompts`, `EmojiSlots`, `RewriteParser`), resumable in-app downloader for `gemma-4-E2B-it.litertlm` (~2.58 GB, Apache-2.0), LiteRT-LM GPU→CPU engine, and Compose sandbox with TTFT & latency stats.
- **Milestone 2 (this branch):** `MalangImeService` switch-to-Malang rewrite keyboard (`InputMethodService`), process-wide shared warm engine (`MalangApp`) with 5-min idle unload & `onTrimMemory`, `InputConnection` draft/selection capture, atomic replacement, 1-tap **Undo**, password-field privacy guard, and 1-tap **Back ⌨️** (`switchToPreviousInputMethod()`).

## Install & enable on your Android phone (no `adb` required)

1. Open the latest green **Android CI** run in GitHub Actions.
2. Download the **`malang-0.2.<versionCode>-debug`** artifact, unzip `malang-0.2.<versionCode>-debug.apk`, and tap to install. The version matches the APK `versionName`.
   - Debug APKs are signed with the stable key in `android/keystore/debug.keystore`, and each CI build gets a higher `versionCode`.
   - The APK already on your phone was signed with an older one-off CI key, so **this next install still needs one uninstall**. After that, later APKs update in place and keep the downloaded Gemma 4 E2B model.
3. Open **Malang · 말랑** → tap **Enable Malang Keyboard** → toggle **Malang · 말랑** ON in Android Keyboard Settings.
4. Open KakaoTalk, Messages, Notes (or the test box inside Malang), type your plain draft in Samsung Keyboard / Gboard, tap the **keyboard / globe** icon → choose **Malang · 말랑**.
5. Pick Rewrite & Emoji levels, tap **Malang it**, tap any option card to replace your draft (or **Undo** to revert), then tap **Back ⌨️** to send!

## Build locally with Android Studio / Gradle

Open `android/` in Android Studio (JDK 17, Android SDK 35) or run with Gradle 8.14.4:

```bash
cd android
gradle testDebugUnitTest assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.
