# Malang Android POC

On-device **Gemma 4 E2B** Android POC powered by Google AI Edge **LiteRT-LM** (`com.google.ai.edge.litertlm:litertlm-android`).

## Milestones

- **Milestone 1 (this branch):** Core Kotlin port (`MalangPrompts`, `EmojiSlots`, `RewriteParser`), resumable in-app downloader for `gemma-4-E2B-it.litertlm` (~2.58 GB, Apache-2.0, no HuggingFace token needed), LiteRT-LM GPU→CPU engine, and a local Compose sandbox with TTFT & latency stats.
- **Milestone 2 (next):** `MalangImeService` (`InputMethodService`) switch-to-Malang rewrite keyboard with `InputConnection` draft extraction, atomic replacement, Undo, and 1-tap switch back.

## Install on your Android phone (no `adb` required)

1. Open the latest green **Android CI** run in GitHub Actions.
2. Download the **`malang-android-debug-apk`** artifact and unzip `app-debug.apk` on your phone (Galaxy Z Fold 8).
3. Tap `app-debug.apk` to install (allow install from your browser/Files app if prompted).
4. Open **Malang · 말랑**, tap **Download Gemma 4 E2B** over Wi-Fi (~2.58 GB, resumable if paused), then test rewrites directly on-device!

## Build locally with Android Studio / Gradle

Open the `android/` directory in Android Studio (JDK 17, Android SDK 35) or run with Gradle 8.14.4:

```bash
cd android
gradle testDebugUnitTest assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.
