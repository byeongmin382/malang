package com.malang.app.core

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt

data class TextSlot(
    val index: Int,
    /** Exact token text (may include attached trailing punctuation like "밤티다 ;;") */
    var raw: String,
    /** Exact whitespace immediately following this token in the original text */
    var trailingSpace: String,
)

data class EmojiSlotPick(
    val index: Int,
    val emoji: String,
)

data class TokenizedText(
    val leadingSpace: String,
    val slots: List<TextSlot>,
)

object EmojiSlots {
    /** Continuing punctuation where emoji belongs BEFORE the mark (e.g. "점이 😵‍💫,"). */
    private val CONTINUING_PUNCT_RE = Regex("([,，、/—–]+)$")

    /** Standalone punctuation token (e.g. ";;", "?!", "...") that should attach to the preceding word. */
    private val STANDALONE_PUNCT_RE = Regex("^[,，、/—–?!…\\.。？！;]+$")

    private val LEADING_SPACE_RE = Regex("^\\s*")
    private val WHITESPACE_SPLIT_RE = Regex("\\s+")
    private val BLOCK_RE = Regex("\\{([^{}]+)\\}")
    private val PAIR_RE = Regex("\"?(\\d+)\"?\\s*:\\s*\"?([^\",}\\]\\n]+)")

    private fun isCoreEmojiCodePoint(cp: Int): Boolean {
        return when (cp) {
            in 0x1F000..0x1FAFF,
            in 0x2600..0x27BF,
            in 0x2300..0x23FF,
            in 0x2B00..0x2BFF,
            in 0x2190..0x21FF,
            in 0x25A0..0x25FF,
            in 0x2934..0x2935,
            0x00A9, 0x00AE, 0x203C, 0x2049, 0x2122, 0x2139,
            0x3030, 0x303D, 0x3297, 0x3299 -> true
            else -> false
        }
    }

    private fun isEmojiJoinOrModifier(cp: Int): Boolean {
        return when (cp) {
            0x200D, // ZWJ
            0xFE0E, 0xFE0F, // Variation selectors
            0x20E3, // Combining enclosing keycap
            in 0x1F3FB..0x1F3FF, // Skin tone modifiers
            in 0xE0020..0xE007F -> true // Tag characters
            else -> false
        }
    }

    /**
     * Extract only valid emoji sequences (pictographs + ZWJ + variation selectors + modifiers).
     * Strips any hallucinated letters, digits, or punctuation so ORIGINAL wording lock is 100% deterministic.
     */
    /**
     * Drop emoji clusters and keep every other character, in order.
     * Used to check that a freeform insert did not add, delete, or reorder text.
     */
    fun withoutEmoji(value: String): String {
        if (value.isEmpty()) return ""
        val sb = StringBuilder(value.length)
        var i = 0
        while (i < value.length) {
            val cp = value.codePointAt(i)
            val charCount = Character.charCount(cp)
            if (isCoreEmojiCodePoint(cp)) {
                i += charCount
                while (i < value.length) {
                    val next = value.codePointAt(i)
                    val nextCount = Character.charCount(next)
                    if (isEmojiJoinOrModifier(next) || isCoreEmojiCodePoint(next)) {
                        i += nextCount
                    } else {
                        break
                    }
                }
            } else {
                sb.appendCodePoint(cp)
                i += charCount
            }
        }
        return sb.toString()
    }

    fun preservesOriginalText(original: String, candidate: String): Boolean {
        return withoutEmoji(candidate) == original
    }

    fun sanitizeEmojiOnly(value: String): String {
        if (value.isEmpty()) return ""
        val sb = StringBuilder(value.length)
        var hasCore = false
        var i = 0
        while (i < value.length) {
            val cp = value.codePointAt(i)
            val charCount = Character.charCount(cp)
            when {
                isCoreEmojiCodePoint(cp) -> {
                    sb.appendCodePoint(cp)
                    hasCore = true
                }
                hasCore && isEmojiJoinOrModifier(cp) -> {
                    sb.appendCodePoint(cp)
                }
            }
            i += charCount
        }
        // Trim any dangling trailing ZWJ
        var result = sb.toString()
        while (result.endsWith("\u200D")) {
            result = result.dropLast(1)
        }
        return if (hasCore) result else ""
    }

    /**
     * Tokenize text into numbered word slots while preserving exact original whitespace.
     * Standalone punctuation tokens (like ";;" in "밤티다 ;;") merge onto the preceding slot.
     */
    fun tokenize(text: String): TokenizedText {
        val leadingMatch = LEADING_SPACE_RE.find(text)
        val leadingSpace = leadingMatch?.value.orEmpty()
        val rest = text.substring(leadingSpace.length)
        if (rest.isEmpty()) return TokenizedText(leadingSpace, emptyList())

        val slots = mutableListOf<TextSlot>()
        var cursor = 0
        val matches = WHITESPACE_SPLIT_RE.findAll(rest).toList()

        fun addToken(token: String, trailingSpace: String) {
            if (token.isEmpty()) return
            if (slots.isNotEmpty() && STANDALONE_PUNCT_RE.matches(token)) {
                val prev = slots.last()
                prev.raw = "${prev.raw}${prev.trailingSpace}$token"
                prev.trailingSpace = trailingSpace
            } else {
                slots.add(TextSlot(slots.size, token, trailingSpace))
            }
        }

        for (m in matches) {
            val token = rest.substring(cursor, m.range.first)
            addToken(token, m.value)
            cursor = m.range.last + 1
        }
        if (cursor < rest.length) {
            addToken(rest.substring(cursor), "")
        }

        return TokenizedText(leadingSpace, slots)
    }

    fun formatSlotsForPrompt(slots: List<TextSlot>): String {
        return slots.joinToString(" | ") { "[${it.index}] ${it.raw}" }
    }

    /**
     * Deterministically splice emoji picks into the original text:
     * - Never modifies any non-emoji character or whitespace of the original message.
     * - Continuing punctuation (",", "—", "/"): emoji goes BEFORE the punctuation ("점이 😵‍💫,").
     * - Sentence-ending punctuation ("?", "!", ".", ";;") or plain word: emoji goes AFTER ("먹었어? 🥰", "밤티다 ;; 📉").
     */
    fun applyEmojiSlots(text: String, picks: List<EmojiSlotPick>): String {
        val (leadingSpace, slots) = tokenize(text)
        if (slots.isEmpty() || picks.isEmpty()) return text

        val byIndex = LinkedHashMap<Int, MutableList<String>>()
        for (pick in picks) {
            val idx = pick.index
            if (idx !in slots.indices) continue
            val clean = sanitizeEmojiOnly(pick.emoji)
            if (clean.isEmpty()) continue
            byIndex.getOrPut(idx) { mutableListOf() }.add(clean)
        }
        if (byIndex.isEmpty()) return text

        val out = StringBuilder(text.length + 32)
        out.append(leadingSpace)
        for (slot in slots) {
            val emojis = byIndex[slot.index]
            if (emojis.isNullOrEmpty()) {
                out.append(slot.raw).append(slot.trailingSpace)
                continue
            }

            val joinedEmoji = emojis.joinToString("")
            val contMatch = CONTINUING_PUNCT_RE.find(slot.raw)
            if (contMatch != null && contMatch.range.first > 0) {
                val stem = slot.raw.substring(0, contMatch.range.first)
                val punct = contMatch.groupValues[1]
                out.append(stem).append(' ').append(joinedEmoji).append(punct).append(slot.trailingSpace)
            } else {
                out.append(slot.raw).append(' ').append(joinedEmoji).append(slot.trailingSpace)
            }
        }
        return out.toString()
    }

    fun slotBudgetGuidance(emojiLevel: Int, slotCount: Int): String {
        val lastIdx = maxOf(0, slotCount - 1)
        val spreadHint = if (slotCount >= 2) {
            "Include at least one mid-sentence key (< \"$lastIdx\") AND \"$lastIdx\" — never put emojis only on \"$lastIdx\"."
        } else {
            "Use key \"0\"."
        }

        return when (emojiLevel.coerceIn(0, 5)) {
            0 -> "Place 0 emojis."
            1 -> "Use exactly 1 key with 1 emoji."
            2 -> if (slotCount >= 2) {
                "Use 1–2 keys with 1 emoji each (mid-sentence or \"$lastIdx\")."
            } else {
                "Use key \"0\" with 1–2 emojis."
            }
            3 -> "Use 2–3 different keys with 1 emoji per key (2–4 emojis total). $spreadHint"
            4 -> "Use 2–4 different keys with 1–2 emojis per key (4–6 emojis total). $spreadHint"
            else -> "Use multiple keys with 1–3 emojis per key (6–9 emojis total, mixing mid-sentence phrases and \"$lastIdx\"). $spreadHint"
        }
    }

    private fun extractPicksFromJsonElement(opt: Any?): List<EmojiSlotPick> {
        val picks = mutableListOf<EmojiSlotPick>()
        when (opt) {
            is JSONArray -> {
                for (k in 0 until opt.length()) {
                    val item = opt.optJSONObject(k) ?: continue
                    val idxVal = when {
                        item.has("i") -> item.optDouble("i", Double.NaN)
                        item.has("index") -> item.optDouble("index", Double.NaN)
                        item.has("slot") -> item.optDouble("slot", Double.NaN)
                        else -> Double.NaN
                    }
                    val emojiRaw = item.optString("e", "")
                        .ifEmpty { item.optString("emoji", "") }
                        .ifEmpty { item.optString("emojis", "") }
                    if (!idxVal.isNaN() && emojiRaw.isNotEmpty()) {
                        val clean = sanitizeEmojiOnly(emojiRaw)
                        if (clean.isNotEmpty()) {
                            picks.add(EmojiSlotPick(idxVal.roundToInt(), clean))
                        }
                    }
                }
            }
            is JSONObject -> {
                val keys = opt.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    val idx = key.trim().toIntOrNull() ?: continue
                    val emojiRaw = opt.optString(key, "")
                    val clean = sanitizeEmojiOnly(emojiRaw)
                    if (clean.isNotEmpty()) {
                        picks.add(EmojiSlotPick(idx, clean))
                    }
                }
            }
        }
        return picks
    }

    private fun tryParseOptionsArray(cleaned: String): JSONArray? {
        val start = cleaned.indexOf('{')
        val end = cleaned.lastIndexOf('}')
        if (start == -1 || end <= start) return null

        val slice = cleaned.substring(start, end + 1)
        val candidates = listOf(
            slice,
            slice.replace(Regex("\\}\\s*\\}$"), "}]}"),
            slice.replace(Regex("\\]\\s*\\}$"), "]]}"),
        )

        for (candidate in candidates) {
            try {
                val obj = JSONObject(candidate)
                val arr = obj.optJSONArray("options")
                if (arr != null) return arr
            } catch (_: Exception) {
                // try next candidate
            }
        }
        return null
    }

    private fun fallbackExtractSlotGroups(cleaned: String): List<List<EmojiSlotPick>> {
        val groups = mutableListOf<List<EmojiSlotPick>>()
        val inner = cleaned.replace(Regex("^[\\s\\S]*?\"options\"\\s*:\\s*\\[?"), "")
        for (block in BLOCK_RE.findAll(inner)) {
            val picks = mutableListOf<EmojiSlotPick>()
            for (pair in PAIR_RE.findAll(block.groupValues[1])) {
                val idx = pair.groupValues[1].toIntOrNull() ?: continue
                val clean = sanitizeEmojiOnly(pair.groupValues[2])
                if (clean.isNotEmpty()) {
                    picks.add(EmojiSlotPick(idx, clean))
                }
            }
            if (picks.isNotEmpty()) {
                groups.add(picks)
            }
        }
        return groups
    }

    /**
     * Parse structured slot-based JSON:
     *   Primary (flat map per option): {"options": [{"0":"🍚","1":"🥰"}, ...]}
     *   Also supports array-of-objects: {"options": [[{"i":0,"e":"🍚"}], ...]}
     *   Falls back to lenient `{...}` extraction if a small model omits a quote/bracket.
     */
    fun parseSlotOptions(content: String, text: String, count: Int): List<String> {
        val cleaned = content
            .replace(Regex("```(?:json)?", RegexOption.IGNORE_CASE), "")
            .replace("```", "")
            .trim()

        val rawOptions = tryParseOptionsArray(cleaned)
        if (rawOptions != null) {
            val results = mutableListOf<String>()
            for (k in 0 until rawOptions.length()) {
                val picks = extractPicksFromJsonElement(rawOptions.opt(k))
                if (picks.isNotEmpty()) {
                    results.add(applyEmojiSlots(text, picks))
                }
            }
            if (results.isNotEmpty()) return results.take(count)
        }

        return fallbackExtractSlotGroups(cleaned)
            .map { picks -> applyEmojiSlots(text, picks) }
            .take(count)
    }
}
