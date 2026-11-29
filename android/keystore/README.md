# Debug signing key

`debug.keystore` is a **debug-only** key checked into this public repo so every GitHub Actions debug APK has the same signature. Android can then install a newer APK over the previous one and keep app data, including the downloaded Gemma 4 E2B model.

It is not a Play Store or release key. The store password, key password, and alias are `malang-debug` / `malang-debug` / `malangdebug`.
