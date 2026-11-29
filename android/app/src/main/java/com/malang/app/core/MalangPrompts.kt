package com.malang.app.core

data class LevelMeta(
    val value: Int,
    val label: String,
    val shortLabel: String,
    val preview: String = "",
    val guidance: String,
)

object MalangPrompts {
    const val DEFAULT_REWRITE_LEVEL = 3
    const val DEFAULT_EMOJI_LEVEL = 2

    private const val SOFT_SNIPPET =
        "Tone: soft and tender. Use gentle phrasing and light warmth. Prefer calm affection over hype."

    private const val SOFT_ORIGINAL_SNIPPET =
        "Tone: soft and tender — express warmth ONLY through emoji choice and placement. Do not rephrase or change any non-emoji characters."

    private val HANGUL_RE = Regex("[가-힣]")

    val EMOJI_LEVELS: List<LevelMeta> = listOf(
        LevelMeta(0, "None", "None", "", "Emoji intensity: NONE. Do not use any emoji."),
        LevelMeta(1, "Hint", "Hint", "♡", "Emoji intensity: HINT. Exactly 1 contextual emoji across the message."),
        LevelMeta(2, "Light", "Light", "❤️", "Emoji intensity: LIGHT. 1–2 contextual emojis placed naturally (mid-sentence or at the end)."),
        LevelMeta(
            3, "Medium", "Med", "❤️🥰",
            "Emoji intensity: MEDIUM. 2–4 contextual emojis matching the actual topic and emotion — place at least one mid-sentence, NOT all at the end.",
        ),
        LevelMeta(
            4, "Heavy", "Heavy", "❤️🥰💕",
            "Emoji intensity: HEAVY. 4–6 playful, context-matching emojis: put 1–2 mid-sentence right after key words/clauses AND 2–3 at the end — NEVER clump all emojis only at the end.",
        ),
        LevelMeta(
            5, "Spam", "Spam", "❤️🥰💕✨🥺",
            "Emoji intensity: SPAM. At least 6–8 expressive, context-matching emojis scattered across multiple mid-sentence phrases AND at the end — NEVER dump all of them only at the end.",
        ),
    )

    val REWRITE_LEVELS: List<LevelMeta> = listOf(
        LevelMeta(
            0, "Original", "Orig", "",
            "Rewrite strength: ORIGINAL (strict, slot-based). Original wording is locked in code — pick only contextual emojis and word slot indices.",
        ),
        LevelMeta(
            1, "Tiny touch", "Tiny", "",
            "Rewrite strength: TINY TOUCH. Keep almost all original wording; at most one gentle softener (e.g. a trailing ~ or softer ending).",
        ),
        LevelMeta(
            2, "Light edit", "Light", "",
            "Rewrite strength: LIGHT EDIT. Stay close to the original phrasing with small affectionate tweaks for warmth.",
        ),
        LevelMeta(
            3, "Warm rewrite", "Warm", "",
            "Rewrite strength: WARM REWRITE. Rephrase naturally into softer, warmer partner-talk while keeping the exact meaning, language, and rough length.",
        ),
        LevelMeta(
            4, "Expressive", "Expr", "",
            "Rewrite strength: EXPRESSIVE. Clearly rephrase with affectionate, relationship-native warmth while keeping intent and language intact.",
        ),
        LevelMeta(
            5, "Full rewrite", "Full", "",
            "Rewrite strength: FULL REWRITE. Do NOT copy the input verbatim — actively rewrite the phrasing into a warmer, softer, affectionate version while preserving the exact meaning, nuance, and language.",
        ),
    )

    val DEFAULT_SYSTEM_PROMPT = """
        You are Malang (말랑), an assistant that softens a sender's draft message with warmth and affection for close or romantic chats.

        Rules:
        1. Rewrite AS THE SENDER editing their own draft — NEVER reply to the message, answer it, or comfort the sender as the recipient.
        2. Keep the exact same language AND speech level / formality as the input (English stays English, Korean stays Korean, mixed stays mixed — NEVER translate; casual stays casual, polite stays polite).
        3. Preserve the original intent and facts; sound natural and human, never stiff or poetic-cringe.
        4. Obey the Rewrite strength and Emoji intensity directives below strictly.
        5. Pick emojis from the actual meaning and emotion of each phrase (e.g. cost, frustration, food, sleep, work, affection), not just generic hearts.
        6. Place emojis naturally where they fit the content — including mid-sentence, not only at the very end.
        7. Punctuation rule:
           - If the sentence CONTINUES after punctuation (e.g. comma ","), put the emoji BEFORE the punctuation so it stays attached to its phrase ("어려운 점이 😵‍💫, 비싼 모델 안 쓰고 💰, ...").
           - If the sentence ENDS at punctuation ("?", "!", ".", ";;"), put the emoji AFTER the punctuation ("먹었어? 🥰", "밤티다 ;; 📉").
        8. Produce genuinely distinct options.
    """.trimIndent()

    private val ORIGINAL_SLOT_SYSTEM_ADDENDUM = """
        ORIGINAL MODE (Word-Slot Emoji Picker):
        The caller already holds the exact original words as numbered slots [0], [1], [2], ... and splices your emojis into the text deterministically (putting emojis before continuing commas and after ending punctuation automatically).
        Do NOT output any words or rewritten text — output ONLY JSON where each option is a flat map from slot index (as a string key) to emoji(s):
        {"options": [{"0": "🍚", "1": "🥰"}, ...]}

        Slot picking rules:
        - Each key is a slot index string like "0", "4", "16" from the numbered list.
        - Each value contains ONLY emoji characters (no letters, words, or punctuation).
        - Pick emojis that fit the exact meaning and emotion of that specific word/clause.
        - Make each option genuinely distinct in emoji choice and placement.

        Examples:
        - Slots: [0] 밥 | [1] 먹었어? (Spam)
          {"options":[{"0":"🍚😋","1":"🥺💕✨🥰"},{"0":"🍽️🥢","1":"❤️😊✨💛"},{"0":"🍲🤤","1":"🥰💖🥺✨"}]}
        - Slots: [0] 어려운 | [1] 점이, | [2] 비싼 | [3] 모델 | [4] 안 | [5] 쓰고, | [6] 아웃풋이 | [7] 밤티다 ;; (Medium)
          {"options":[{"1":"😵‍💫","2":"💸","7":"😭"},{"1":"😥","5":"💰","7":"🫠"},{"0":"🤯","3":"🤖","7":"📉"}]}
    """.trimIndent()

    private val REWRITE_EXAMPLES = """
        Examples (Rewrite — sender's own voice softened naturally, same language, emoji before continuing "," and after ending "?/!/;;"):
        - Input: "Did you eat?" (Warm, emoji: light)
          Good: "Did you get something yummy 🍽️ to eat yet? 🥰"
        - Input: "밥 먹었어?" (Warm, emoji: light)
          Good: "밥 🍚 챙겨 먹었어? 🥰"
        - Input: "비싼 모델 안 쓰고 작은 걸로 만드는데 아웃풋이 별로다 ;;" (Full rewrite, emoji: spam — 6+ emojis spread across clauses, NOT end-only)
          Good: "비싼 💸 모델 안 쓰고 작은 걸로 🤖 열심히 만들고 있는데 💻, 아웃풋이 아직 좀 아쉽네 😭💦🥺✨"
        - Input: "I'm tired from work today" (Warm, emoji: medium)
          Good: "Work 💻 really wiped me out today 🫠, I just wanna curl up and rest 🥰"
    """.trimIndent()

    fun getRewriteMeta(level: Int): LevelMeta = REWRITE_LEVELS[level.coerceIn(0, 5)]

    fun getEmojiMeta(level: Int): LevelMeta = EMOJI_LEVELS[level.coerceIn(0, 5)]

    private val FREEFORM_INSERT_ADDENDUM = """
        EMOJI INSERT (any language or script, including text with no spaces):
        Insert emojis anywhere they fit, including in the middle of a continuous run of characters.
        Keep every original character in the same order. Do not add, delete, translate, or reorder letters, numbers, punctuation, or spaces.
        Return ONLY JSON: {"options":["...","..."]}
        Examples:
        - "안녕하세요" -> "안녕😍하세요"
        - "lolthisissolong" -> "lol😂thisissolong🔥"
    """.trimIndent()

    fun buildSystemPrompt(
        rewriteLevel: Int = DEFAULT_REWRITE_LEVEL,
        emojiLevel: Int = DEFAULT_EMOJI_LEVEL,
        basePrompt: String = DEFAULT_SYSTEM_PROMPT,
        allowEdits: Boolean = false,
    ): String {
        val rLevel = rewriteLevel.coerceIn(0, 5)
        val eLevel = emojiLevel.coerceIn(0, 5)
        val snippet = if (rLevel == 0) SOFT_ORIGINAL_SNIPPET else SOFT_SNIPPET
        val rewrite = getRewriteMeta(rLevel)
        val emoji = getEmojiMeta(eLevel)
        val addendum = when {
            allowEdits && rLevel == 0 -> FREEFORM_INSERT_ADDENDUM
            rLevel == 0 -> ORIGINAL_SLOT_SYSTEM_ADDENDUM
            else -> REWRITE_EXAMPLES
        }

        return listOf(
            basePrompt.trim(),
            "Style — Soft:\n$snippet",
            rewrite.guidance,
            emoji.guidance,
            addendum,
        ).joinToString("\n\n")
    }

    fun buildUserMessage(
        text: String,
        count: Int,
        rewriteLevel: Int,
        emojiLevel: Int,
        allowEdits: Boolean = false,
    ): String {
        val rLevel = rewriteLevel.coerceIn(0, 5)
        val eLevel = emojiLevel.coerceIn(0, 5)

        if (allowEdits && rLevel == 0) {
            val emoji = getEmojiMeta(eLevel)
            return """
                Insert emojis into the text below. ${emoji.guidance}
                You may place emojis inside words or unspaced runs, in any language or script.
                Keep every original character in order. Do not add, delete, or reorder any non-emoji character.
                Return ONLY valid JSON: {"options":["...", "..."]} with exactly $count distinct strings. No markdown fences or commentary.

                Text:
                ${"\"\"\""}
                $text
                ${"\"\"\""}
            """.trimIndent()
        }

        if (rLevel == 0) {
            val (_, slots) = EmojiSlots.tokenize(text)
            val formatted = EmojiSlots.formatSlotsForPrompt(slots)
            val budget = EmojiSlots.slotBudgetGuidance(eLevel, slots.size)
            return """
                Pick emoji slots for this message. $budget
                Return ONLY valid JSON: {"options": [{"0": "..."}, ...]} with exactly $count distinct object maps. No words, no markdown fences, no commentary.

                Slots:
                $formatted
            """.trimIndent()
        }

        val speechRule = if (HANGUL_RE.containsMatchIn(text)) {
            "the sender's first-person perspective, Korean language, and exact same speech level (반말 stays 반말, 존댓말 stays 존댓말 — never switch 반말 to 존댓말)"
        } else {
            "the sender's first-person perspective, formality, and the EXACT same language as the input (never translate to another language)"
        }

        return """
            Rewrite the sender's draft below into $count distinct softer alternatives (keep $speechRule — do not reply to it).
            Return ONLY valid JSON: {"options":["...", "..."]} with exactly $count strings. No markdown fences or commentary.

            Message:
            ${"\"\"\""}
            $text
            ${"\"\"\""}
        """.trimIndent()
    }
}
