package com.malang.app.ime

import android.text.InputType
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.ExtractedTextRequest
import android.view.inputmethod.InputConnection

data class CapturedDraft(
    val text: String,
    /** True when the user highlighted a specific selection rather than replacing the full field. */
    val isSelection: Boolean,
)

/**
 * Pure, testable helpers for reading and atomically replacing drafts over Android's InputConnection.
 * Handles Hangul composing text, KakaoTalk/Chrome fallback reads, and password field privacy checks.
 */
object InputFieldHelper {
    private const val MAX_SCAN_CHARS = 10_000

    fun isSensitiveInputType(inputType: Int): Boolean {
        val cls = inputType and InputType.TYPE_MASK_CLASS
        val variation = inputType and InputType.TYPE_MASK_VARIATION
        if (cls == InputType.TYPE_CLASS_TEXT) {
            return variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
        }
        if (cls == InputType.TYPE_CLASS_NUMBER) {
            return variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
        }
        return false
    }

    fun isSensitiveField(editorInfo: EditorInfo?): Boolean {
        if (editorInfo == null) return false
        return isSensitiveInputType(editorInfo.inputType)
    }

    /**
     * Captures either the currently selected text or the full text of the active input field.
     * Flushes composing Hangul syllables first so trailing characters aren't lost.
     */
    fun captureDraft(ic: InputConnection?): CapturedDraft? {
        if (ic == null) return null

        // Finish any active Korean Hangul composition before reading.
        ic.finishComposingText()

        val selected = ic.getSelectedText(0)?.toString()?.trim()
        if (!selected.isNullOrEmpty()) {
            return CapturedDraft(text = selected, isSelection = true)
        }

        val extracted = ic.getExtractedText(ExtractedTextRequest(), 0)?.text?.toString()
        val full = if (!extracted.isNullOrEmpty()) {
            extracted
        } else {
            val before = ic.getTextBeforeCursor(MAX_SCAN_CHARS, 0)?.toString().orEmpty()
            val after = ic.getTextAfterCursor(MAX_SCAN_CHARS, 0)?.toString().orEmpty()
            before + after
        }

        val trimmed = full.trim()
        if (trimmed.isEmpty()) return null
        return CapturedDraft(text = trimmed, isSelection = false)
    }

    /**
     * Atomically replaces either the current selection or the entire field text with [replacement].
     * Returns true if committed to the InputConnection.
     */
    fun replaceDraft(
        ic: InputConnection?,
        replacement: String,
        replaceSelectionOnly: Boolean,
    ): Boolean {
        if (ic == null) return false
        ic.beginBatchEdit()
        return try {
            ic.finishComposingText()
            if (replaceSelectionOnly) {
                ic.commitText(replacement, 1)
            } else {
                val beforeLen = ic.getTextBeforeCursor(MAX_SCAN_CHARS, 0)?.length ?: 0
                val afterLen = ic.getTextAfterCursor(MAX_SCAN_CHARS, 0)?.length ?: 0
                if (beforeLen > 0 || afterLen > 0) {
                    ic.deleteSurroundingText(beforeLen, afterLen)
                }
                ic.commitText(replacement, 1)
            }
            true
        } finally {
            ic.endBatchEdit()
        }
    }
}
