package com.malang.app.core

import android.content.Context
import android.content.SharedPreferences

class MalangPrefs(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("malang_prefs", Context.MODE_PRIVATE)

    var rewriteLevel: Int
        get() = prefs.getInt(KEY_REWRITE_LEVEL, MalangPrompts.DEFAULT_REWRITE_LEVEL).coerceIn(0, 5)
        set(value) = prefs.edit().putInt(KEY_REWRITE_LEVEL, value.coerceIn(0, 5)).apply()

    var emojiLevel: Int
        get() = prefs.getInt(KEY_EMOJI_LEVEL, MalangPrompts.DEFAULT_EMOJI_LEVEL).coerceIn(0, 5)
        set(value) = prefs.edit().putInt(KEY_EMOJI_LEVEL, value.coerceIn(0, 5)).apply()

    var preferGpu: Boolean
        get() = prefs.getBoolean(KEY_PREFER_GPU, true)
        set(value) = prefs.edit().putBoolean(KEY_PREFER_GPU, value).apply()

    /** When on, emoji may be inserted inside unspaced runs. Default off keeps word slots. */
    var allowEdits: Boolean
        get() = prefs.getBoolean(KEY_ALLOW_EDITS, false)
        set(value) = prefs.edit().putBoolean(KEY_ALLOW_EDITS, value).apply()

    companion object {
        private const val KEY_REWRITE_LEVEL = "rewrite_level"
        private const val KEY_EMOJI_LEVEL = "emoji_level"
        private const val KEY_PREFER_GPU = "prefer_gpu"
        private const val KEY_ALLOW_EDITS = "allow_edits"
    }
}
